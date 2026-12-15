# Review Atlas – AI Review Summarizer

A Chrome extension that instantly summarizes Google Maps reviews using AI.
On a capable computer it works **with no setup at all**, using the on-device model built
into Chrome, so nothing leaves your machine. It also runs against **any local model** —
Ollama, LM Studio, llama.cpp, Jan, vLLM and other OpenAI-compatible servers — or against a
cloud provider (OpenAI, Anthropic Claude, Google Gemini, Groq, xAI Grok) if you prefer.

> **Not a developer?** Start with the **[quick start guide](https://lauming1111.github.io/ReviewAtlas/guide.html)**
> ([`docs/guide.html`](./docs/guide.html)). It covers installing, choosing an AI and reading
> your first summary in plain language — the rest of this README assumes a terminal.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)

---

## Features

- **Instant place info** — opens to place name, rating, review count, address, and phone with no delay
- **Auto-scroll** — automatically scrolls the reviews panel to collect up to 1,000 reviews (adjustable)
- **AI summary** — returns pros, cons, top themes, overall sentiment, and frequently mentioned staff (why each is mentioned, in how many reviews, and over what period)
- **Early summary** — a first summary after 15 reviews, refreshed at 100, 175, 250, 500, 750 and 1,000 reviews and then every 300, while collection continues; the full summary replaces it at the end (can be turned off)
- **No setup on capable computers** — the Built-in provider uses Chrome's on-device model: no server, no API key, and the reviews never leave the device. Chrome downloads the model once, while the first analysis collects reviews
- **Bring your own model** — Ollama or any OpenAI-compatible local server (LM Studio, llama.cpp, Jan, vLLM, KoboldCpp, LocalAI, text-generation-webui), with one-click endpoint presets, a model picker read from the server itself, and full sampling control
- **Cloud providers too** — OpenAI, Anthropic Claude, Google Gemini, Groq, xAI Grok
- **Encrypted key storage** — API keys are encrypted at rest with AES-GCM-256; never exposed in the DOM
- **Cached results** — analysis is cached for 24 hours; history screen lets you browse and re-open past summaries
- **Time-based filtering** — analyze all reviews, the most recent N, or reviews from the last 1/3/6/12 months
- **Wrong-page detection** — friendly prompt when the extension is opened on a non-Maps tab
- **Accessible** — WCAG AA contrast throughout and a visible keyboard focus ring on every control
- **Fully offline UI** — fonts are bundled, so the popup makes no third-party requests

## Screenshots

<img src="store-assets/screenshot-1-summary.png" width="420" alt="Summary showing pros, cons and themes" />
<img src="store-assets/screenshot-3-local-model.png" width="420" alt="Local server setup with runtime presets" />

## Website

Landing page, quick start guide (written for non-technical users), setup guide,
privacy policy, changelog and the uninstall survey live in [`docs/`](./docs) and are
published with GitHub Pages:
**<https://lauming1111.github.io/ReviewAtlas/>**

---

## Requirements

- Google Chrome (or any Chromium-based browser)
- **One of the following AI backends:**
  - **Nothing to install — the built-in model.** Needs a recent Chrome (138 or later) on
    Windows 10/11, macOS 13+, Linux or ChromeOS Plus, about 22 GB free disk (Chrome removes
    the model again below 10 GB), and either a GPU with more than 4 GB VRAM or 16 GB RAM and
    4 CPU cores. The one-time download (a few GB) needs an unmetered connection. The model
    writes English, Japanese, Spanish, French and German; other output languages fall back
    to English
  - A local model server — [Ollama](https://ollama.com), [LM Studio](https://lmstudio.ai),
    [llama.cpp](https://github.com/ggml-org/llama.cpp), [Jan](https://jan.ai),
    [vLLM](https://docs.vllm.ai), KoboldCpp, LocalAI, or text-generation-webui (free, private)
  - Or an API key for OpenAI, Anthropic, Google Gemini, Groq, or xAI

---

## Installation

### 1. Set up an AI backend (optional on capable computers)

**Built-in (no setup):** skip this step. On a computer that meets the requirements above,
a new install starts on the **Built-in** provider; the first **Analyze** starts Chrome's
one-time model download and the summary follows once it finishes. Settings → **Built-in** →
**Check availability** tells you whether this computer qualifies.

**Ollama (local, recommended):**

```bash
# Pull a model
ollama pull llama3.2

# Start the server (runs on port 11434 by default)
ollama serve
```

**Any other local server (LM Studio, llama.cpp, Jan, vLLM, …):** start it with its
OpenAI-compatible API enabled, then in the extension pick **Local server**, choose your
runtime from the preset list to fill in its address, and hit **Test connection** — the
model list loads from the server itself.

**Cloud provider:** obtain an API key from your chosen provider and add it in the extension settings after installation.

### 2. Build the extension

```bash
cd review-atlas
npm install
npm run build
```

This compiles TypeScript and copies the output to `review-atlas-extension/`.

### 3. Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `review-atlas-extension/` folder

---

## Usage

1. Navigate to a business page on **Google Maps** (`google.com/maps` or `maps.google.com`)
2. Click the **Review Atlas** extension icon
3. The popup shows the place name, rating, and total review count
4. Click **Analyze Reviews** — the extension scrolls through reviews automatically; a first summary appears after 15 reviews and is refreshed while the rest load, then replaced by the full summary
5. View the summary, pros, cons, top themes, and frequently mentioned staff
6. Reopen the popup within 24 hours to load the cached result instantly

### Settings

Click ⚙ in the top-right to configure:

| Setting | Description |
|---|---|
| **AI Provider** | Built-in (on-device, no setup) · Ollama · Local server (LM Studio, llama.cpp, Jan, vLLM, …) · OpenAI · Anthropic · Gemini · Groq · xAI Grok |
| **Check availability** / **Download now** | Built-in only: whether this computer can run the on-device model, and a button to fetch it ahead of the first analysis |
| **Runtime preset** | Fills in the default address for your local runtime |
| **Model** | Provider-specific selector; the Ollama field autocompletes from your installed models |
| **Test connection** | Validates the key or endpoint before running an analysis |
| **Ollama endpoint** | Base URL of your Ollama server — change it to reach another port or machine |
| **Model parameters** | Temperature, top-p, top-k, repeat penalty, context window — for Ollama *and* any local server |
| **Review scope** | All (most relevant) · Recent (newest first) · Last 1/3/6/12 months |
| **Maximum reviews** | How many reviews to collect (10–10,000, default 1000) |
| **Analysis depth** | Quick / Balanced / Thorough — how many collected reviews reach the model |
| **Output language** | Auto (match the reviews) or a specific language |

### How reviews are analyzed

The extension collects reviews by scrolling the page, then sends a **bounded sample** to the model rather than every review. All 1–2★ reviews are kept (complaints carry the most signal), and the rest are sampled evenly across the full time range up to a character budget that fits the model's context window. The result header shows exactly how many were analyzed, e.g. *"113 of 1,043 reviews analyzed"*.

Scraped reviews are cached for 24 hours, so **↺ Re-analyze** and switching providers skip the slow scrolling phase. Use **⟳ Fresh** to force a re-scrape.

### API Key Security

Keys entered in settings are encrypted with AES-GCM-256 before being written to Chrome's local storage. They are never loaded back into the input field — a `✓ Saved` badge confirms a stored key. Use the `✕` button beside a key field to revoke it.

### Privacy and feedback

The extension has no server of its own. Review text goes only to the AI you picked, or nowhere
with the Built-in model.

When you remove the extension, Chrome opens a short, optional survey page
(`docs/uninstall.html`). The address carries the extension version, an install-age range and
whether a summary ever worked; unknown values are left out. Opening the page is counted once,
and nothing else is sent unless you press **Send**. Then the page posts your chosen reasons,
your note, the version and those two facts to a small Cloudflare Worker
([`survey-worker/`](./survey-worker)), which stores them with the date only. Your IP address,
email and any identifier are never stored. The full detail is in the
[privacy policy](https://lauming1111.github.io/ReviewAtlas/privacy.html#uninstall-survey).

For bugs and ideas, [open a GitHub issue](https://github.com/lauming1111/ReviewAtlas/issues).

---

## Project Structure

```
review-atlas/
├── src/
│   ├── background.ts         # Service worker — calls the AI APIs, sets the uninstall survey URL
│   ├── summarize.ts          # Shared review filtering, prompt and result parsing
│   ├── builtin.ts            # Built-in on-device model (runs in the popup)
│   ├── content.ts            # Injected into Maps — scrapes & auto-scrolls reviews
│   ├── popup.ts              # Popup UI logic
│   ├── crypto.ts             # AES-GCM-256 API key encryption
│   ├── config.ts             # Centralised constants and defaults
│   └── types.ts              # Shared types & message contracts
├── popup.html                # Popup UI (dark theme)
├── fonts/                    # Self-hosted Syne + DM Sans (variable woff2)
├── manifest.json             # Extension manifest (MV3)
├── build.js                  # Post-compile copy script
├── tsconfig.json
├── package.json
├── docs/                     # Website on GitHub Pages, including uninstall.html
├── survey-worker/            # Cloudflare Worker + D1 that stores survey answers (own package)
└── review-atlas-extension/   # Built extension (git-ignored) — load this in Chrome
```

`survey-worker/` is never part of the extension build. Its
[README](./survey-worker/README.md) covers local runs, deploys and reading the answers.

---

## Development

```bash
cd review-atlas

# One-time build
npm run build

# Watch mode (TypeScript only; run build.js manually after)
npm run watch
```

After changing any `.ts` file or `popup.html`, run `npm run build` and then click **↺** on the extension card in `chrome://extensions` to reload.

---

## Contributing

Contributions are welcome, but **require prior approval**. Please open a GitHub Issue to discuss your idea before writing any code. See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## License

Source Available — Contribution by Permission. You may view and study the code, but you may not copy, fork, redistribute, or use it in other projects without permission. See [LICENSE](./LICENSE) for details.
