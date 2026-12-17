const GROQ_API_KEY = "YOUR_GROQ_API_KEY_HERE"; // Starts with gsk_

// Regex to skip personal / demographic fields
const DEMOGRAPHIC_REGEX = /^(email|e-mail|name|full name|first name|last name|roll|roll no|roll number|reg no|registration number|class|section|date|phone|mobile|student id|id number|enter your name|enter your email)/i;

document.addEventListener('keydown', async function(event) {
    const isG = event.altKey && (event.code === 'KeyG' || event.key.toLowerCase() === 'g');

    if (isG) {
        event.preventDefault();
        console.log("[GForms Auto-Filler] Groq (Alt+G) triggered!");

        const formQuestions = extractQuestions();
        console.log(`[GForms Auto-Filler] Extracted ${formQuestions.length} academic questions.`);

        if (formQuestions.length === 0) {
            console.warn("[GForms Auto-Filler] No academic questions found!");
            return;
        }

        try {
            const BATCH_SIZE = 20;
            let allAnswers = [];

            for (let i = 0; i < formQuestions.length; i += BATCH_SIZE) {
                const chunk = formQuestions.slice(i, i + BATCH_SIZE);
                console.log(`[GForms Auto-Filler] Solving batch ${Math.floor(i / BATCH_SIZE) + 1} of ${Math.ceil(formQuestions.length / BATCH_SIZE)}...`);
                const batchAnswers = await fetchAnswersFromGroq(chunk);
                allAnswers = allAnswers.concat(batchAnswers);
            }

            fillAnswers(allAnswers);
            console.log("[GForms Auto-Filler] Successfully filled form using Groq!");
        } catch (err) {
            console.error("[GForms Auto-Filler] Groq Error:", err.message);
        }
    }
});

function extractQuestions() {
    let questions = [];
    let blocks = document.querySelectorAll('.geS5n');

    blocks.forEach(b => b.removeAttribute('data-gform-qindex'));

    blocks.forEach((block) => {
        let heading = block.querySelector('[role="heading"]');
        let questionText = heading ? heading.innerText.trim() : "";
        let cleanTitle = questionText.replace(/\s*\*$/, '').trim();

        // Skip personal info fields
        if (DEMOGRAPHIC_REGEX.test(cleanTitle) || DEMOGRAPHIC_REGEX.test(cleanTitle.split('\n')[0])) {
            console.log(`[GForms Auto-Filler] Ignored personal field: "${cleanTitle}"`);
            return;
        }

        let radios = block.querySelectorAll('div[role="radio"]');
        let checkboxes = block.querySelectorAll('div[role="checkbox"]');
        let textInput = block.querySelector('input[type="text"].whsOnd, input[type="text"]:not([aria-label*="other"])');
        let textArea = block.querySelector('textarea.KHfeUd');

        let options = [];
        let type = '';

        if (radios.length > 0) {
            type = 'single';
            radios.forEach(r => {
                let val = r.getAttribute('data-value') || r.innerText.trim();
                if (val) options.push(val);
            });
        } else if (checkboxes.length > 0) {
            type = 'multiple';
            checkboxes.forEach(c => {
                let val = c.getAttribute('data-value') || c.innerText.trim();
                if (val) options.push(val);
            });
        } else if (textInput || textArea) {
            type = 'text';
        }

        if (type) {
            let qIndex = questions.length;
            block.setAttribute('data-gform-qindex', qIndex.toString());

            questions.push({
                index: qIndex,
                type: type,
                question: questionText,
                options: options
            });
        }
    });

    return questions;
}

async function fetchAnswersFromGroq(questions) {
    const prompt = getPrompt(questions);

    // Fetch active models dynamically from Groq
    let activeModels = [];
    try {
        const res = await fetch("https://api.groq.com/openai/v1/models", {
            headers: { "Authorization": `Bearer ${GROQ_API_KEY.trim()}` }
        });
        if (res.ok) {
            const data = await res.json();
            activeModels = (data.data || []).map(m => m.id);
        }
    } catch (e) {
        console.warn("[Groq] Dynamic model lookup failed, using defaults.");
    }

    // Current free-tier text models prioritized first
    const primaryModels = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"];
    const candidateModels = Array.from(new Set([...primaryModels, ...activeModels]))
        .filter(id => !id.includes("whisper") && !id.includes("guard") && !id.includes("orpheus"));

    let lastError = null;
    for (const model of candidateModels) {
        try {
            console.log(`[Groq] Trying model: ${model}`);
            const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${GROQ_API_KEY.trim()}`
                },
                body: JSON.stringify({
                    model: model,
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.0,
                    max_tokens: 4096
                })
            });

            if (!response.ok) {
                const errJson = await response.json().catch(() => ({}));
                throw new Error(errJson.error?.message || `HTTP ${response.status}`);
            }

            const data = await response.json();
            let text = data.choices[0].message.content;
            text = cleanJSONText(text);
            return JSON.parse(text);
        } catch (err) {
            console.warn(`[Groq] Model ${model} failed (${err.message}). Trying next...`);
            lastError = err;
        }
    }
    throw new Error(`Groq failed: ${lastError ? lastError.message : 'Unknown'}`);
}

function getPrompt(questions) {
    return `You are an expert academic test solver. Answer all questions accurately based on type.
Double-check unit conversions, calculations, and trick wording ('NOT', 'EXCEPT').

Question Types:
- 'single': Select 1 exact option text from the provided options array.
- 'multiple': Select ALL matching correct option texts from the options array.
- 'text': Provide a direct, concise text answer (for fill-in-the-blanks, numerical, or short answer questions).

Return ONLY a raw JSON array of objects without markdown or commentary.
Format:
[
  {"index": 0, "type": "single", "selectedOptions": ["Option text"]},
  {"index": 1, "type": "text", "textAnswer": "Concise answer"}
]

Questions:
${JSON.stringify(questions)}`;
}

function cleanJSONText(text) {
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
    text = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    return text;
}

function fillAnswers(answers) {
    answers.forEach(ans => {
        let block = document.querySelector(`.geS5n[data-gform-qindex="${ans.index}"]`);
        if (!block) return;

        if (ans.type === 'text' || ans.textAnswer !== undefined) {
            let input = block.querySelector('input[type="text"].whsOnd, input[type="text"]:not([aria-label*="other"]), textarea.KHfeUd');
            if (input && ans.textAnswer) {
                input.value = ans.textAnswer;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                input.dispatchEvent(new Event('blur', { bubbles: true }));
            }
        } else {
            let selectedList = ans.selectedOptions || [];
            let targetVals = selectedList.map(s => s.trim().toLowerCase());

            let items = block.querySelectorAll('div[role="radio"], div[role="checkbox"]');
            items.forEach(item => {
                let val = (item.getAttribute('data-value') || item.innerText.trim()).trim().toLowerCase();
                let isChecked = item.getAttribute('aria-checked') === 'true';
                let shouldBeChecked = targetVals.some(t => val === t || val.includes(t));

                if (shouldBeChecked && !isChecked) {
                    toggleItem(item);
                } else if (!shouldBeChecked && isChecked) {
                    toggleItem(item);
                }
            });
        }
    });
}

function toggleItem(item) {
    item.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    item.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    item.click();
}
