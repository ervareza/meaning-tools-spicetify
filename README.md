# 🎵 Meaning Tools — Spicetify Extension

> Automatically displays song meanings from **Genius** directly in Spotify's Now Playing sidebar.

![Spicetify](https://img.shields.io/badge/Spicetify-v2.43+-green?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-Extension-3178c6?style=flat-square)

## ✨ Features

- **🔍 Auto-fetch** — Song meaning appears automatically when a new track plays
- **📖 Genius Integration** — Fetches official song descriptions via Genius API
- **🌐 15 Languages** — Translate meanings to your preferred language (powered by MyMemory)
- **⚡ Smart Caching** — LRU cache (200 songs) for instant replay
- **🎨 Native UI** — Injected directly into the Now Playing View sidebar, looks like a native Spotify section
- **🔒 Privacy** — Your API token is stored locally, never sent anywhere except Genius

## 📸 Preview

The extension adds a "Song Meaning" section in the right sidebar, right below the cover art:

```
┌──────────────────────────┐
│ 🎵 Now Playing           │
│ ┌──────────────────────┐ │
│ │    Cover Art          │ │
│ └──────────────────────┘ │
│ Song Title               │
│ Artist Name              │
│                          │
│ ── Song Meaning ──────── │  ← This is added by the extension
│ Bahasa Indonesia         │
│ The song is about ...    │
│ [View on Genius ↗]       │
│                          │
│ ── About the artist ──── │
│ ── Credits ───────────── │
│ ── Next in queue ─────── │
└──────────────────────────┘
```

## 🚀 Installation

### Prerequisites

1. **Spotify Desktop** with [Spicetify](https://spicetify.app/) installed
2. **Genius API Token** (free) — [Get one here](https://genius.com/api-clients)

### Install from Source

```bash
# Clone the repo
git clone https://github.com/ervareza/meaning-tools-spicetify.git
cd meaning-tools-spicetify

# Install dependencies
npm install

# Build the extension
npm run build

# Register with Spicetify
spicetify config extensions meaning-tools.js
spicetify apply
```

### Install Pre-built

1. Download `meaning-tools.js` from [Releases](https://github.com/ervareza/meaning-tools-spicetify/releases)
2. Copy to your Spicetify extensions folder:
   ```
   # Windows
   %APPDATA%\spicetify\Extensions\

   # macOS/Linux
   ~/.config/spicetify/Extensions/
   ```
3. Register and apply:
   ```bash
   spicetify config extensions meaning-tools.js
   spicetify apply
   ```

## ⚙️ Setup

1. **Restart Spotify** after installation
2. A **Settings popup** will appear automatically (first time only)
3. Paste your **Genius API Token** and click Save
4. Play any song — the meaning appears in the sidebar! 🎶

### Accessing Settings Later

Click the **❓ button** in the Spotify topbar to re-open the settings dialog.

## 🌐 Supported Languages

| Code | Language |
|------|----------|
| `en` | English (default) |
| `id` | Bahasa Indonesia |
| `ja` | 日本語 |
| `ko` | 한국어 |
| `es` | Español |
| `fr` | Français |
| `de` | Deutsch |
| `pt` | Português |
| `ru` | Русский |
| `zh` | 中文 |
| `ar` | العربية |
| `hi` | हिन्दी |
| `tr` | Türkçe |
| `th` | ไทย |
| `vi` | Tiếng Việt |

## 🏗️ Architecture

```
src/
├── app.tsx              # Main entry — DOM injection, song change listener
├── settings.ts          # Settings manager + popup dialog + i18n
├── services/
│   ├── genius.ts        # Genius API search + description fetch
│   ├── translate.ts     # MyMemory translation with chunking
│   └── cache.ts         # LRU cache (200 entries, LocalStorage)
└── types/
    └── spicetify.d.ts   # Type declarations for Spicetify global
```

### How It Works

1. **Song Change** → `Spicetify.Player.addEventListener("songchange", ...)`
2. **Cache Check** → Hit? Show instantly. Miss? Continue.
3. **Genius Search** → `api.genius.com/search?q={title}+{artist}`
4. **Fetch Description** → `api.genius.com/songs/{id}?text_format=plain`
5. **Translate** (if needed) → `api.mymemory.translated.net/get`
6. **Inject into DOM** → Inserted as native section in Now Playing View
7. **MutationObserver** → Re-injects if Spotify re-renders the sidebar

### CORS Handling

Since Spotify's Electron client enforces CORS, the extension:
- Tries **direct fetch** first (works in some builds)
- Falls back to **corsproxy.io** if CORS blocks
- Uses **query param auth** (`?access_token=xxx`) instead of `Authorization` header to avoid preflight

## 🛠️ Development

```bash
# Watch mode (auto-rebuild on changes)
npm run watch

# Manual build
npm run build

# Apply changes to Spotify
spicetify apply
```

## 📝 License

MIT © [ervareza](https://github.com/ervareza)

## 🙏 Credits

- [Genius API](https://docs.genius.com/) — Song metadata and descriptions
- [MyMemory](https://mymemory.translated.net/) — Free translation API
- [Spicetify](https://spicetify.app/) — Spotify customization framework
- [corsproxy.io](https://corsproxy.io/) — CORS proxy service
