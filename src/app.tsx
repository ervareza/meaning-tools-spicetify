/**
 * Meaning Tools — Spicetify Extension
 * Injects song meanings from Genius directly into the Now Playing View sidebar.
 */

import {
  loadSettings,
  showSettingsDialog,
  getNotFoundMessage,
  getErrorMessage,
  SUPPORTED_LANGUAGES,
} from "./settings";
import { searchSong, getSongDescription } from "./services/genius";
import { translateText } from "./services/translate";
import { getCached, setCache, CachedMeaning } from "./services/cache";

// ─── Constants ───────────────────────────────────────────────────────────────

const SECTION_ID = "meaning-tools-section";
const ABOUT_ARTIST_SELECTOR = ".main-nowPlayingView-aboutArtist";
const NPV_WRAPPER_SELECTOR = ".main-nowPlayingView-mainWrapper";

// ─── State ───────────────────────────────────────────────────────────────────

let currentUri = "";
let latestHtml = "";
let observer: MutationObserver | null = null;

// ─── Core Logic ──────────────────────────────────────────────────────────────

async function fetchMeaning(title: string, artist: string, uri: string): Promise<void> {
  const settings = loadSettings();
  const lang = settings.targetLanguage;

  // Show loading
  updateSection(renderLoading(title, artist));

  // Check cache
  const cached = getCached(uri, lang);
  if (cached) {
    updateSection(renderMeaning(cached, lang));
    return;
  }

  // Validate token
  if (!settings.geniusToken) {
    updateSection(renderError(getErrorMessage("no_token", lang), title, artist));
    return;
  }

  try {
    // Step 1: Search
    const result = await searchSong(title, artist);
    if (!result) {
      const data: CachedMeaning = {
        description: getNotFoundMessage(lang),
        geniusUrl: "", thumbnail: "",
        fullTitle: `${title} — ${artist}`,
        lang, timestamp: Date.now(), notFound: true,
      };
      setCache(uri, lang, data);
      updateSection(renderMeaning(data, lang));
      return;
    }

    // Step 2: Get description
    const songData = await getSongDescription(result.id);
    if (!songData.hasDescription) {
      const data: CachedMeaning = {
        description: getNotFoundMessage(lang),
        geniusUrl: result.url, thumbnail: result.thumbnail,
        fullTitle: result.fullTitle,
        lang, timestamp: Date.now(), notFound: true,
      };
      setCache(uri, lang, data);
      updateSection(renderMeaning(data, lang));
      return;
    }

    // Step 3: Translate if needed
    let finalDescription = songData.description;
    let translationNote = "";
    if (lang !== "en") {
      try {
        const { translated, limitReached } = await translateText(songData.description, lang);
        finalDescription = translated;
        if (limitReached) translationNote = getErrorMessage("translation_limit", lang);
      } catch {
        translationNote = getErrorMessage("translation_limit", lang);
      }
    }

    const data: CachedMeaning = {
      description: finalDescription,
      geniusUrl: songData.geniusUrl || result.url,
      thumbnail: songData.thumbnailUrl || result.thumbnail,
      fullTitle: result.fullTitle,
      lang, timestamp: Date.now(), notFound: false,
    };
    setCache(uri, lang, data);
    updateSection(renderMeaning(data, lang, translationNote));
  } catch (err: any) {
    const isNetwork = err?.message?.includes("fetch") || err?.message?.includes("network");
    const msg = isNetwork
      ? getErrorMessage("network_error", lang)
      : `Error: ${err?.message || "Unknown error"}`;
    updateSection(renderError(msg, title, artist));
  }
}

// ─── DOM Injection ───────────────────────────────────────────────────────────

/**
 * Inject or update the meaning section in Now Playing View.
 */
function updateSection(html: string): void {
  latestHtml = html;
  injectIntoNPV();
}

/**
 * Find the Now Playing View and inject/update our section.
 * Inserts right after the cover art/track info widget (first section position).
 */
function injectIntoNPV(): void {
  if (!latestHtml) return;

  // Find existing section or create new one
  let section = document.getElementById(SECTION_ID);

  if (section) {
    // Update existing
    section.innerHTML = latestHtml;
    return;
  }

  // Find the Now Playing View wrapper
  const wrapper = document.querySelector(NPV_WRAPPER_SELECTOR);
  if (!wrapper) return;

  // Create section
  section = document.createElement("div");
  section.id = SECTION_ID;
  section.className = "main-nowPlayingView-section";
  section.innerHTML = latestHtml;

  // Try to insert right after the now-playing widget (cover art + track info)
  const widget = wrapper.querySelector(".main-nowPlayingView-nowPlayingWidget");
  if (widget?.nextElementSibling) {
    widget.parentNode?.insertBefore(section, widget.nextElementSibling);
    return;
  }

  // Fallback: insert before the first existing section
  const firstSection = wrapper.querySelector(".main-nowPlayingView-section");
  if (firstSection) {
    firstSection.parentNode?.insertBefore(section, firstSection);
    return;
  }

  // Last fallback: prepend to wrapper
  wrapper.prepend(section);
}

// ─── Render Functions ────────────────────────────────────────────────────────

function renderLoading(title: string, artist: string): string {
  return `
    <div class="main-nowPlayingView-sectionHeader">
      <h2 class="e-10310-text encore-text-body-medium-bold encore-internal-color-text-base" data-encore-id="text">
        <div class="main-nowPlayingView-sectionHeaderText">Song Meaning</div>
      </h2>
    </div>
    <div class="mt-body">
      <div class="mt-loading">
        <div class="mt-skeleton mt-skeleton-line"></div>
        <div class="mt-skeleton mt-skeleton-line mt-skeleton-short"></div>
        <div class="mt-skeleton mt-skeleton-line"></div>
        <div class="mt-skeleton mt-skeleton-line mt-skeleton-medium"></div>
      </div>
    </div>
  `;
}

function renderMeaning(data: CachedMeaning, lang: string, translationNote?: string): string {
  const langLabel = SUPPORTED_LANGUAGES[lang] || lang;

  const linkHtml = data.geniusUrl
    ? `<a class="mt-genius-link" href="${esc(data.geniusUrl)}" target="_blank">View on Genius ↗</a>`
    : "";

  const noteHtml = translationNote
    ? `<div class="mt-note">${esc(translationNote)}</div>`
    : "";

  const descClass = data.notFound ? "mt-desc-not-found" : "";

  return `
    <div class="main-nowPlayingView-sectionHeader">
      <h2 class="e-10310-text encore-text-body-medium-bold encore-internal-color-text-base" data-encore-id="text">
        <div class="main-nowPlayingView-sectionHeaderText">Song Meaning</div>
      </h2>
    </div>
    <div class="mt-body">
      <div class="mt-lang-badge">${esc(langLabel)}</div>
      <div class="mt-description ${descClass}">
        ${esc(data.description).replace(/\n/g, "<br/>")}
      </div>
      ${noteHtml}
      ${linkHtml}
    </div>
  `;
}

function renderError(message: string, title: string, artist: string): string {
  return `
    <div class="main-nowPlayingView-sectionHeader">
      <h2 class="e-10310-text encore-text-body-medium-bold encore-internal-color-text-base" data-encore-id="text">
        <div class="main-nowPlayingView-sectionHeaderText">Song Meaning</div>
      </h2>
    </div>
    <div class="mt-body">
      <div class="mt-error-msg">⚠️ ${esc(message)}</div>
    </div>
  `;
}

function esc(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ─── Styles ──────────────────────────────────────────────────────────────────

function injectStyles(): void {
  if (document.getElementById("meaning-tools-styles")) return;
  const style = document.createElement("style");
  style.id = "meaning-tools-styles";
  style.textContent = `
    /* Section container — matches Spotify's native section style */
    #${SECTION_ID} {
      animation: mt-fade-in 0.35s ease;
    }

    @keyframes mt-fade-in {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    #${SECTION_ID} .mt-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 0 0 4px;
    }

    /* Language badge */
    #${SECTION_ID} .mt-lang-badge {
      font-size: 11px;
      color: var(--text-subdued, #a7a7a7);
      background: var(--background-tinted-base, rgba(255,255,255,0.07));
      padding: 3px 10px;
      border-radius: 12px;
      width: fit-content;
      letter-spacing: 0.3px;
    }

    /* Description text — no own scroll, uses sidebar's native scrollbar */
    #${SECTION_ID} .mt-description {
      font-size: 13px;
      line-height: 1.6;
      color: var(--text-subdued, #a7a7a7);
    }

    #${SECTION_ID} .mt-desc-not-found {
      text-align: center;
      padding: 16px 0;
      font-style: italic;
      opacity: 0.7;
    }

    /* Genius link */
    #${SECTION_ID} .mt-genius-link {
      color: var(--text-bright-accent, #1ed760);
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      padding: 6px 14px;
      border-radius: 16px;
      border: 1px solid var(--text-bright-accent, #1ed760);
      width: fit-content;
      transition: all 0.2s ease;
      opacity: 0.8;
    }
    #${SECTION_ID} .mt-genius-link:hover {
      background: var(--text-bright-accent, #1ed760);
      color: var(--background-base, #121212);
      opacity: 1;
    }

    /* Error */
    #${SECTION_ID} .mt-error-msg {
      font-size: 13px;
      color: #f59e0b;
      padding: 12px 0;
      text-align: center;
    }

    /* Translation note */
    #${SECTION_ID} .mt-note {
      font-size: 11px;
      color: var(--text-subdued, #a7a7a7);
      background: var(--background-tinted-base, rgba(255,255,255,0.07));
      padding: 6px 10px;
      border-radius: 6px;
      border-left: 3px solid #f59e0b;
    }

    /* Settings button */
    #${SECTION_ID} .mt-settings-btn {
      cursor: pointer;
    }

    /* Skeleton loading */
    #${SECTION_ID} .mt-loading {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    #${SECTION_ID} .mt-skeleton {
      height: 12px;
      width: 100%;
      border-radius: 3px;
      background: linear-gradient(90deg,
        var(--background-tinted-base, rgba(255,255,255,0.07)) 25%,
        var(--background-tinted-highlight, rgba(255,255,255,0.12)) 50%,
        var(--background-tinted-base, rgba(255,255,255,0.07)) 75%
      );
      background-size: 200% 100%;
      animation: mt-shimmer 1.5s infinite;
    }
    #${SECTION_ID} .mt-skeleton-short { width: 60%; }
    #${SECTION_ID} .mt-skeleton-medium { width: 80%; }

    @keyframes mt-shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
  `;
  document.head.appendChild(style);
}

// ─── Settings Button Handler ─────────────────────────────────────────────────

function attachSettingsHandler(): void {
  // Use event delegation on the section
  const section = document.getElementById(SECTION_ID);
  if (!section) return;

  section.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target.id === "mt-open-settings" || target.closest("#mt-open-settings")) {
      showSettingsDialog(() => {
        // Re-fetch with new settings
        currentUri = ""; // force re-fetch
        onSongChange();
      });
    }
  });
}

// ─── Song Change Handler ─────────────────────────────────────────────────────

function onSongChange(): void {
  const settings = loadSettings();
  if (!settings.autoFetch) return;

  const data = Spicetify.Player.data;
  if (!data?.item) return;

  const title = data.item.metadata?.title || "";
  const artist = data.item.metadata?.artist_name || "";
  const uri = data.item.uri || "";

  if (uri === currentUri) return;
  currentUri = uri;

  if (!uri.includes("track")) return;

  console.log(`[MeaningTools] Song changed: ${title} — ${artist}`);
  fetchMeaning(title, artist, uri);
}

// ─── MutationObserver ────────────────────────────────────────────────────────

/**
 * Watch for DOM changes in the right sidebar.
 * When the Now Playing View re-renders, re-inject our section.
 */
function startObserver(): void {
  if (observer) return;

  observer = new MutationObserver(() => {
    // Check if our section got removed (Spotify re-renders NPV)
    if (!document.getElementById(SECTION_ID) && latestHtml) {
      injectIntoNPV();
      attachSettingsHandler();
    }
  });

  // Observe the entire right sidebar for child changes
  const rightSidebar = document.querySelector(".Root__right-sidebar");
  if (rightSidebar) {
    observer.observe(rightSidebar, { childList: true, subtree: true });
    console.log("[MeaningTools] Observer attached to right sidebar");
  } else {
    // Sidebar not open yet, wait and retry
    const bodyObserver = new MutationObserver(() => {
      const sidebar = document.querySelector(".Root__right-sidebar");
      if (sidebar) {
        bodyObserver.disconnect();
        observer!.observe(sidebar, { childList: true, subtree: true });
        console.log("[MeaningTools] Observer attached to right sidebar (delayed)");
        // Inject if we already have content
        if (latestHtml) {
          injectIntoNPV();
          attachSettingsHandler();
        }
      }
    });
    bodyObserver.observe(document.body, { childList: true, subtree: true });
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log("[MeaningTools] Extension loading...");

  // Wait for core Spicetify APIs
  const MAX_WAIT = 30_000;
  const start = Date.now();
  while (!Spicetify?.Player?.addEventListener) {
    if (Date.now() - start > MAX_WAIT) {
      console.error("[MeaningTools] Timeout: Spicetify APIs not available");
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log("[MeaningTools] APIs ready");

  // Inject styles
  injectStyles();

  // Start observing sidebar for re-renders
  startObserver();

  // Topbar button for settings access
  if (Spicetify.Topbar?.Button) {
    try {
      const btn = new Spicetify.Topbar.Button(
        "Song Meaning",
        `<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM0 8a8 8 0 1116 0A8 8 0 010 8z"/><path d="M7.25 12.026v-1.5h1.5v1.5h-1.5zm.884-7.096A1.125 1.125 0 017.06 5.39l-.06.04a1 1 0 01-1.449-.96 3.125 3.125 0 015.21-.745c.405.57.594 1.27.523 1.97a2.04 2.04 0 01-.98 1.59l-.09.06-.2.14a1.3 1.3 0 00-.37.44 1.1 1.1 0 00-.1.39v.5h-1.5v-.5c0-.86.5-1.56 1.06-2.03l.19-.14.08-.06c.18-.12.28-.32.3-.54a1.13 1.13 0 00-.18-.7z"/></svg>`,
        () => {
          showSettingsDialog(() => {
            currentUri = "";
            onSongChange();
          });
        },
        false
      );
      btn.element.title = "Meaning Tools Settings";
      console.log("[MeaningTools] Topbar button added");
    } catch (err) {
      console.error("[MeaningTools] Topbar button failed:", err);
    }
  }

  // Listen for song changes
  Spicetify.Player.addEventListener("songchange", onSongChange);

  // Auto-show settings if no token
  const settings = loadSettings();
  if (!settings.geniusToken) {
    console.log("[MeaningTools] No token, showing settings...");
    setTimeout(() => {
      showSettingsDialog(() => setTimeout(onSongChange, 500));
    }, 2000);
  } else {
    setTimeout(onSongChange, 1500);
  }

  console.log("[MeaningTools] ✅ Extension initialized");
}

export default main;
