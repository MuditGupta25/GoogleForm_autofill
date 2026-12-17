# Security Policy

## API Key Safety

- This extension runs client-side in your browser. Your Groq API key is stored locally inside `content.js`.
- **Never push your real API key to a public repository.**
- If you suspect your key has been exposed, immediately revoke it in the [GroqCloud Console](https://console.groq.com/keys) and generate a new one.

## Permissions

This extension requests only the minimum required permissions in `manifest.json`:
- `host_permissions`: `https://api.groq.com/*` (to send requests to Groq's API).
- `content_scripts`: `https://docs.google.com/forms/*` (to read and fill Google Forms).

## Reporting a Vulnerability

If you discover a security issue in this repository, please open a private security advisory on GitHub or contact the repository maintainer directly rather than posting sensitive details publicly.
