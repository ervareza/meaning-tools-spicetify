/**
 * Settings Manager for Meaning Tools
 * Manages user preferences stored in Spicetify.LocalStorage
 */

const STORAGE_PREFIX = "meaning-tools:settings";

export interface Settings {
  geniusToken: string;
  targetLanguage: string;
  corsProxyUrl: string;
  autoFetch: boolean;
}

const DEFAULTS: Settings = {
  geniusToken: "",
  targetLanguage: "en",
  corsProxyUrl: "https://corsproxy.io",
  autoFetch: true,
};

export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: "English",
  id: "Bahasa Indonesia",
  ja: "日本語",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ru: "Русский",
  zh: "中文",
  ar: "العربية",
  hi: "हिन्दी",
  tr: "Türkçe",
  th: "ไทย",
  vi: "Tiếng Việt",
};

/** Localized "not found" messages per language */
export const NOT_FOUND_MESSAGES: Record<string, string> = {
  en: "Sorry, the meaning of this song is not yet available on Genius 😔",
  id: "Maaf, makna lagu ini belum tersedia di Genius 😔",
  ja: "申し訳ありません。この曲の意味はまだGeniusにありません 😔",
  ko: "죄송합니다. 이 곡의 의미는 아직 Genius에 없습니다 😔",
  es: "Lo sentimos, el significado de esta canción aún no está disponible en Genius 😔",
  fr: "Désolé, la signification de cette chanson n'est pas encore disponible sur Genius 😔",
  de: "Entschuldigung, die Bedeutung dieses Songs ist noch nicht auf Genius verfügbar 😔",
  pt: "Desculpe, o significado desta música ainda não está disponível no Genius 😔",
  ru: "Извините, значение этой песни ещё не доступно на Genius 😔",
  zh: "抱歉，这首歌的含义在Genius上还没有 😔",
  ar: "عذراً، معنى هذه الأغنية غير متوفر بعد على Genius 😔",
  hi: "क्षमा करें, इस गाने का अर्थ अभी Genius पर उपलब्ध नहीं है 😔",
  tr: "Üzgünüz, bu şarkının anlamı henüz Genius'ta mevcut değil 😔",
  th: "ขออภัย ความหมายของเพลงนี้ยังไม่มีใน Genius 😔",
  vi: "Xin lỗi, ý nghĩa bài hát này chưa có trên Genius 😔",
};

/** Error messages per language */
export const ERROR_MESSAGES: Record<string, Record<string, string>> = {
  no_token: {
    en: "Please set your Genius API token in the settings ⚙️",
    id: "Silakan atur token API Genius di pengaturan ⚙️",
    ja: "設定でGenius APIトークンを設定してください ⚙️",
    ko: "설정에서 Genius API 토큰을 설정해주세요 ⚙️",
  },
  network_error: {
    en: "Network error. Please check your connection 🌐",
    id: "Kesalahan jaringan. Periksa koneksi Anda 🌐",
    ja: "ネットワークエラー。接続を確認してください 🌐",
    ko: "네트워크 오류. 연결을 확인해주세요 🌐",
  },
  translation_limit: {
    en: "Translation limit reached. Showing original text.",
    id: "Batas terjemahan tercapai. Menampilkan teks asli.",
    ja: "翻訳制限に達しました。原文を表示します。",
    ko: "번역 한도에 도달했습니다. 원본 텍스트를 표시합니다.",
  },
};

export function getErrorMessage(key: string, lang: string): string {
  const messages = ERROR_MESSAGES[key];
  if (!messages) return key;
  return messages[lang] || messages["en"] || key;
}

export function getNotFoundMessage(lang: string): string {
  return NOT_FOUND_MESSAGES[lang] || NOT_FOUND_MESSAGES["en"];
}

export function loadSettings(): Settings {
  try {
    const raw = Spicetify.LocalStorage.get(STORAGE_PREFIX);
    if (raw) {
      const parsed = JSON.parse(raw);
      const settings = { ...DEFAULTS, ...parsed };

      // Auto-migrate broken proxy URLs
      if (settings.corsProxyUrl.includes("cors-proxy-lyart.vercel.app")) {
        settings.corsProxyUrl = DEFAULTS.corsProxyUrl;
        saveSettings(settings);
      }

      return settings;
    }
  } catch {
    // Corrupted data, reset to defaults
  }
  return { ...DEFAULTS };
}

export function saveSettings(settings: Settings): void {
  Spicetify.LocalStorage.set(STORAGE_PREFIX, JSON.stringify(settings));
}

export function showSettingsDialog(onSave?: () => void): void {
  const current = loadSettings();

  const langOptions = Object.entries(SUPPORTED_LANGUAGES)
    .map(([code, name]) => {
      const selected = code === current.targetLanguage ? "selected" : "";
      return `<option value="${code}" ${selected}>${name}</option>`;
    })
    .join("");

  const content = document.createElement("div");
  content.innerHTML = `
    <style>
      .mt-settings { display: flex; flex-direction: column; gap: 16px; padding: 8px 0; }
      .mt-settings label { display: flex; flex-direction: column; gap: 6px; color: var(--spice-text); font-size: 14px; font-weight: 500; }
      .mt-settings input, .mt-settings select {
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid var(--spice-button-disabled);
        background: var(--spice-card);
        color: var(--spice-text);
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;
      }
      .mt-settings input:focus, .mt-settings select:focus { border-color: var(--spice-button); }
      .mt-settings .mt-desc { font-size: 12px; color: var(--spice-subtext); margin-top: 2px; }
      .mt-settings .mt-toggle-row { flex-direction: row; align-items: center; justify-content: space-between; }
      .mt-settings .mt-toggle {
        position: relative; width: 40px; height: 22px; cursor: pointer;
      }
      .mt-settings .mt-toggle input { opacity: 0; width: 0; height: 0; }
      .mt-settings .mt-toggle .mt-slider {
        position: absolute; top: 0; left: 0; right: 0; bottom: 0;
        background: var(--spice-button-disabled); border-radius: 11px; transition: 0.3s;
      }
      .mt-settings .mt-toggle .mt-slider::before {
        content: ""; position: absolute; height: 16px; width: 16px;
        left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.3s;
      }
      .mt-settings .mt-toggle input:checked + .mt-slider { background: var(--spice-button); }
      .mt-settings .mt-toggle input:checked + .mt-slider::before { transform: translateX(18px); }
      .mt-save-btn {
        padding: 12px; border-radius: 20px; border: none;
        background: var(--spice-button); color: var(--spice-text);
        font-size: 14px; font-weight: 700; cursor: pointer;
        transition: transform 0.15s, opacity 0.15s;
        margin-top: 8px;
      }
      .mt-save-btn:hover { transform: scale(1.02); opacity: 0.9; }
    </style>
    <div class="mt-settings">
      <label>
        Genius API Token
        <input type="password" id="mt-genius-token" value="${current.geniusToken}" placeholder="Paste your token here" />
        <span class="mt-desc">Get your free token at <a href="https://genius.com/api-clients" style="color: var(--spice-button)" target="_blank">genius.com/api-clients</a></span>
      </label>
      <label>
        Language
        <select id="mt-language">${langOptions}</select>
      </label>
      <label>
        CORS Proxy URL
        <input type="text" id="mt-proxy-url" value="${current.corsProxyUrl}" />
        <span class="mt-desc">Default: https://corsproxy.io</span>
      </label>
      <label class="mt-toggle-row">
        Auto-fetch on song change
        <div class="mt-toggle">
          <input type="checkbox" id="mt-auto-fetch" ${current.autoFetch ? "checked" : ""} />
          <span class="mt-slider"></span>
        </div>
      </label>
      <button class="mt-save-btn" id="mt-save-settings">Save Settings</button>
    </div>
  `;

  Spicetify.PopupModal.display({
    title: "Meaning Tools — Settings",
    content,
    isLarge: false,
  });

  // Attach save handler after render
  setTimeout(() => {
    const saveBtn = document.getElementById("mt-save-settings");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const token = (document.getElementById("mt-genius-token") as HTMLInputElement)?.value?.trim() || "";
        const lang = (document.getElementById("mt-language") as HTMLSelectElement)?.value || "en";
        const proxy = (document.getElementById("mt-proxy-url") as HTMLInputElement)?.value?.trim() || DEFAULTS.corsProxyUrl;
        const auto = (document.getElementById("mt-auto-fetch") as HTMLInputElement)?.checked ?? true;

        saveSettings({
          geniusToken: token,
          targetLanguage: lang,
          corsProxyUrl: proxy,
          autoFetch: auto,
        });

        Spicetify.PopupModal.hide();
        Spicetify.showNotification("✅ Settings saved!");
        onSave?.();
      });
    }
  }, 100);
}
