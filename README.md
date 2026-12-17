# GForms Auto-Filler (Groq Edition)

A lightweight, client-side Chrome extension (Manifest V3) that extracts questions from Google Forms, queries the [Groq API](https://console.groq.com/) in controlled batches, and populates the DOM using synthetic browser events. Press **`Alt + G`** on any Google Form to run it on demand while automatically skipping personal information fields. If you like this, star this repository.

For a full technical breakdown of the architecture, event dispatching, and troubleshooting, see [`manual.tex`](manual.tex) (or compile it to PDF).

## Features

- **Multi-Format Question Support:** Parses and populates single-choice radio groups (`div[role="radio"]`), multi-choice checkbox groups (`div[role="checkbox"]`), and text-based inputs (short answer, paragraph, fill-in-the-blank, and numerical fields).
- **Demographic Field Isolation:** Automatically skips personal identity fields (Name, Email, Roll Number, Registration Number, Class, Section, Date, Phone Number) using a configurable regex (`DEMOGRAPHIC_REGEX`).
- **Deterministic DOM Tagging:** Tags each extracted academic question block with `data-gform-qindex` before inference so skipped fields never cause index misalignment.
- **Dynamic Model Discovery:** Queries `GET /openai/v1/models` at runtime to enumerate active models on your account and falls back across prioritized free-tier candidates (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`) if a model is rate-limited or retired.
- **Batched Execution:** Splits large forms (e.g., 100+ questions) into serial batches of 20 (`BATCH_SIZE`) to stay within per-request token limits and avoid concurrency spikes.
- **JSON Sanitization:** Strips `<think>...</think>` reasoning blocks and Markdown code fences before parsing responses.

## Repository Structure

```text
GForms-AutoFiller/
├── manifest.json     # Manifest V3 config (host_permissions: api.groq.com)
├── content.js        # Extraction, tagging, Groq API orchestration, DOM injection
├── manual.tex        # LaTeX technical user manual & architecture guide
├── README.md         # Project overview and quick-start guide
├── CONTRIBUTING.md   # Contribution and testing guidelines
├── SECURITY.md       # API key handling and security policy
├── CHANGELOG.md      # Version history
├── LICENSE           # MIT License
└── .gitignore        # Ignored local secrets, archives, and editor files
```

## Security & Responsible Use

- Never commit real gsk_ API keys to version control; revoke any exposed key immediately in GroqCloud.
- Provided for educational, testing, and automation research purposes. Users are responsible for complying with institutional policies, applicable laws, and Google's Terms of Service.

## License

Licensed under the **MIT License**.
