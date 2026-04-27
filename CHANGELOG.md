# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [v1.0.0] - 2026-04-28

### Added
- Initial release
- Genius API integration for song meaning/description
- MyMemory translation API with 15 language support
- LRU cache (200 entries) using Spicetify.LocalStorage
- Direct injection into Now Playing View sidebar
- MutationObserver for sidebar re-render resilience
- Settings dialog with token, language, proxy, auto-fetch options
- Topbar button for quick settings access
- Auto-show settings on first launch (no token)
- CORS proxy fallback (corsproxy.io) with direct fetch attempt
- Skeleton loading animation
- "View on Genius" link for full details
- Localized "not found" messages in all 15 languages
