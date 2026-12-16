# Chrome Web Store listing — working document

Not published to the site. This is the copy and the justifications to paste into
the Developer Dashboard.

Live URLs to use in the listing (available once GitHub Pages is switched on):

- **Privacy policy:** `https://lauming1111.github.io/ReviewAtlas/privacy.html` *(required)*
- **Homepage:** `https://lauming1111.github.io/ReviewAtlas/`
- **Support:** `https://lauming1111.github.io/ReviewAtlas/support.html`

---

## Item name

```
Review Atlas – AI Review Summarizer
```

## Short description (132 char max)

```
Turn hundreds of Google Maps reviews into pros, cons and themes — on this device with no setup, or with the AI provider you choose.
```

*(131 characters. Matches `manifest.json`'s description.)*

## Category

Productivity

## Language

English

---

## Detailed description

> **Do not list runtime or product names.** Version 1.4.0 was rejected for
> keyword spam (ref. *Yellow Argon*) over a line naming seven local servers.
> Describe the capability ("any local server that speaks the OpenAI API")
> instead. The hosted-provider sentence passed review as written; leave it.
> Screenshot captions fall under the same policy.

```
Busy places have hundreds of reviews you will never scroll through. Review Atlas reads them for you and returns what people actually keep saying.

WHAT YOU GET
• Pros and cons — specific recurring points drawn from the review text, not a star average
• Top themes — the topics that come up most: parking, wait times, service
• Named staff — employees praised by name in multiple reviews
• Overall sentiment and the real review count analyzed

NO SETUP NEEDED
On a capable computer it works straight after install, using the on-device model built into the browser: no server to run, no API key to paste, and the review text never leaves your device. The browser downloads the model once, while your first analysis collects reviews.

BRING YOUR OWN MODEL
Point it at an AI model running on your own computer and the review text never leaves your machine. Ollama works out of the box, and so does any local server that speaks the OpenAI API. Pick your runtime and its usual address is filled in for you; one click tests the connection and loads the model list from the server itself.

Prefer a hosted API? OpenAI, Anthropic Claude, Google Gemini, Groq and xAI Grok are supported too.

CONTROLS
• Review scope — all reviews, the newest N, or the last 1/3/6/12 months
• Analysis depth — Quick, Balanced or Thorough
• Output language — match the reviews, or pin it to one you choose
• Full sampling control for local models: temperature, top-p, top-k, repeat penalty, context window

PRIVACY
The extension has no server of ours, and nothing it reads is sent to us.
• Review text goes only to the AI provider you selected — with a local model, nowhere at all
• API keys are AES-GCM-256 encrypted in local storage and never shown back to you
• No analytics, no telemetry, no tracking, no ads, no account
• The interface makes zero third-party requests — even the fonts are bundled

Full policy: https://lauming1111.github.io/ReviewAtlas/privacy.html
Source code: https://github.com/lauming1111/ReviewAtlas
```

---

## Single purpose statement

```
Review Atlas has one purpose: to summarize the customer reviews shown on a Google
Maps place page into pros, cons, themes and overall sentiment, using an AI model
that the user selects and configures.
```

---

## Permission justifications

Paste each into the matching field. Keep them specific — vague justifications are
the most common cause of rejection.

### `activeTab`

```
Used to read the review content of the Google Maps page the user is currently
viewing, and only after the user clicks "Analyze Reviews" in the extension popup.
The extension does not read any tab until that button is pressed.
```

### `scripting`

```
Used to inject the content script that collects review text from the Google Maps
reviews panel. Injection happens only on Google Maps and Google Search pages, and
only when the user starts an analysis.
```

### `storage`

```
Used to store the user's own settings (chosen AI provider, model, endpoint,
review scope, output language) and a 24-hour local cache of generated summaries
so reopening a place is instant. All of it stays in local extension storage on
the user's device. Nothing is transmitted to the developer.
```

### `declarativeNetRequestWithHostAccess`

```
Used for one purpose: removing the Origin header from the extension's own requests
to the AI server the user runs on their own machine (Ollama, or a self-hosted
OpenAI-compatible server). Ollama rejects requests from browser-extension origins
with HTTP 403, which made local models unusable. The single session rule matches
only requests initiated by this extension and only the user's configured server
address, so web pages keep their Origin header and the server's protection against
websites is unchanged. No other request is modified, blocked or redirected.
```

### Host permissions — all of them, one field

> The dashboard has a **single** host-permission justification field, not one per
> host, and it holds **1,000 characters**. Paste this whole block into it: one line
> per paragraph, exactly as saved there (956 characters). A longer text is cut
> off mid-sentence without warning.

```
The extension contacts only these hosts.

1. https://www.google.com/* and https://maps.google.com/*
Pages whose reviews are summarized. Review text, rating and place name are read only after the user clicks "Analyze Reviews".

2. http://localhost/* and http://127.0.0.1/*
An AI model the user runs on their own machine (Ollama, LM Studio and similar). Review text never leaves the computer.

3. api.openai.com, api.anthropic.com, generativelanguage.googleapis.com, api.groq.com and api.x.ai
Hosted AI providers. Only the one the user selected is contacted, with their own API key.

The built-in on-device provider contacts no host at all.

OPTIONAL: http://*/* and https://*/*
Never requested at install. A user may run a self-hosted OpenAI-compatible server at any address, unknown at packaging time. When the user saves such an endpoint (not localhost), chrome.permissions.request() asks for that single origin only, e.g. https://my-server.example.com/*.
```

### Remote code

```
No remote code is used. All scripts are bundled in the package. Fonts are
self-hosted within the extension rather than loaded from a CDN.
```

---

## Notes for the reviewer

> Paste into **Access → Test instructions → Additional instructions**, which holds
> **500 characters** (495 here); leave Username and Password empty. An
> extension that needs the user's own AI provider is easy to reject as "could not
> test", so spell the path out.

```
No account needed; the extension has no server. It needs one AI backend.
1. Capable desktop Chrome (22 GB free disk; 16 GB RAM or GPU >4 GB VRAM): no setup. Open google.com/maps/place/Tartine+Bakery, click the icon, Analyze Reviews. First run downloads the on-device model once.
2. Otherwise: gear icon > Gemini or Groq (free API key) > paste key > Test connection > Save, then step 1.
Settings > Built-in > Check availability tells which applies. Temporary key on request: minglau0315@gmail.com
```

The block above is at the 500-character limit, so this line is not part of it. Say it in the
review message or the privacy justification instead: the extension sets an uninstall URL
(`chrome.runtime.setUninstallURL`) to an optional survey page on the project site, with the
version number, an install-age range and whether a summary ever worked in the URL (unknown
values are omitted). The extension sends nothing; the page counts that it was opened once per
visit and sends answers only if the user presses Send. No extra permission is needed.

---

## Data usage disclosures (Privacy practices tab)

| Question | Answer |
|---|---|
| Personally identifiable information | Not collected |
| Health information | Not collected |
| Financial and payment information | Not collected |
| Authentication information | **Collected** — the user's own AI provider API key, stored encrypted on the user's device only, transmitted solely to that provider as an auth header |
| Personal communications | Not collected |
| Location | Not collected |
| Web history | Not collected |
| User activity | Not collected |
| Website content | **Collected** — the public review text on the page being summarized, sent only to the AI provider the user selected in order to generate the summary. With the built-in provider it is processed on the user's device by the browser's own model and not transmitted at all |

Certifications (all true for this extension):

- [x] Does not sell or transfer user data to third parties outside of approved use cases
- [x] Does not use or transfer user data for purposes unrelated to the item's single purpose
- [x] Does not use or transfer user data to determine creditworthiness or for lending purposes

---

## Assets checklist

| Asset | Requirement | Status |
|---|---|---|
| Store icon | 128×128 PNG | `icons/icon128.png` |
| Screenshots | 1280×800 or 640×400, at least 1 | 5 in `store-assets/` — **stale**: they show the old name in the popup header and predate the version line |
| Small promo tile | 440×280 | `store-assets/promo-440x280.png` |
| Privacy policy URL | required | pending Pages being enabled |

---

## Ready

- [x] Screenshots and promo tile regenerated from the current popup at v1.5.0 —
      `tools/make-store-assets.py` rebuilds all six in seconds after a UI change
- [x] GitHub Pages live on `main` → `/docs`; the privacy, support and homepage URLs
      above all return 200 over HTTPS
- [x] Developer account created
- [x] Package built and verified: `review-atlas-1.7.1.zip`, 175 KB, 19 files, no
      remote code, fonts bundled, manifest reads `Review Atlas – AI Review Summarizer` / `1.7.1`
- [x] Every permission in the manifest is used by the code, and every host in
      `host_permissions` is one the code actually contacts — unused entries are a
      common rejection
- [x] Nothing logs an API key

## Still to do, in the dashboard

1. **Account**: pay the one-time US$5 fee if the profile has not taken it, set the
   publisher display name, and verify the contact email shown on the listing.
2. **Trader status**: the declaration is required before an item can publish.
   Declaring trader means publishing a contact address and phone number publicly.
3. **Package** → upload `review-atlas-1.7.1.zip` (the zip, not the folder) — to the
   existing item, not a new one, so the extension ID and its history carry over.
4. **Store listing**: detailed description, category Productivity, language English,
   the five screenshots, the promo tile, homepage and support URLs — all above.
5. **Privacy**: privacy policy URL, single purpose, a justification per permission,
   remote code "no", the data-use answers and the three certifications.
6. **Distribution**: free, public or unlisted, all regions.
7. Paste the **reviewer notes** into Access → Test instructions, then submit.
8. After the listing goes live: point the landing page's install CTA and the guide's
   **Add to Chrome** button at the store URL (both are marked with a TODO comment),
   and publish the drafted GitHub release.

## Repackaging

Only needed if the extension changes:

```
npm run build
cd review-atlas-extension && zip -r ../review-atlas-<version>.zip . -x "*.DS_Store"
```

A new upload always starts a fresh review, so do not repackage while a submission
is in the queue.
