/**
 * Cache Manager using Spicetify.LocalStorage
 * Stores fetched song meanings keyed by Spotify URI + language.
 * Implements LRU eviction when cache exceeds MAX_ENTRIES.
 */

const CACHE_PREFIX = "meaning-tools:cache:";
const INDEX_KEY = "meaning-tools:cache-index";
const MAX_ENTRIES = 200;

export interface CachedMeaning {
  description: string;
  geniusUrl: string;
  thumbnail: string;
  fullTitle: string;
  lang: string;
  timestamp: number;
  notFound: boolean;
}

function getCacheKey(uri: string, lang: string): string {
  return `${CACHE_PREFIX}${uri}:${lang}`;
}

/** Get the ordered index of cache keys (oldest first) */
function getIndex(): string[] {
  try {
    const raw = Spicetify.LocalStorage.get(INDEX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveIndex(index: string[]): void {
  Spicetify.LocalStorage.set(INDEX_KEY, JSON.stringify(index));
}

/**
 * Get cached meaning for a song URI + language combo.
 * Returns null if not cached.
 */
export function getCached(uri: string, lang: string): CachedMeaning | null {
  const key = getCacheKey(uri, lang);
  try {
    const raw = Spicetify.LocalStorage.get(key);
    if (raw) {
      return JSON.parse(raw) as CachedMeaning;
    }
  } catch {
    // Corrupted entry
    Spicetify.LocalStorage.remove(key);
  }
  return null;
}

/**
 * Store a meaning result in the cache.
 * Evicts oldest entries if cache exceeds MAX_ENTRIES.
 */
export function setCache(uri: string, lang: string, data: CachedMeaning): void {
  const key = getCacheKey(uri, lang);
  const index = getIndex();

  // Remove existing entry from index (will re-add at end = most recent)
  const existing = index.indexOf(key);
  if (existing !== -1) {
    index.splice(existing, 1);
  }

  // Evict oldest if over limit
  while (index.length >= MAX_ENTRIES) {
    const oldest = index.shift();
    if (oldest) {
      Spicetify.LocalStorage.remove(oldest);
    }
  }

  // Store data
  data.timestamp = Date.now();
  Spicetify.LocalStorage.set(key, JSON.stringify(data));

  // Update index
  index.push(key);
  saveIndex(index);
}

/**
 * Clear all cached meanings
 */
export function clearCache(): void {
  const index = getIndex();
  for (const key of index) {
    Spicetify.LocalStorage.remove(key);
  }
  saveIndex([]);
}
