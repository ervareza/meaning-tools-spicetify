/**
 * Genius API Service
 * Searches for songs and fetches descriptions via the Genius API.
 * All requests go through the CORS proxy.
 */

import { loadSettings } from "../settings";

const GENIUS_API_BASE = "https://api.genius.com";

export interface GeniusSongResult {
  id: number;
  title: string;
  artist: string;
  thumbnailUrl: string;
  geniusUrl: string;
  description: string;
  hasDescription: boolean;
}

/**
 * Build proxied URL using corsproxy.io format
 */
function proxiedUrl(target: string): string {
  const { corsProxyUrl } = loadSettings();
  const base = corsProxyUrl.replace(/\/+$/, "");
  // corsproxy.io format: https://corsproxy.io/?url=<encoded>
  if (base.includes("corsproxy.io")) {
    return `${base}/?url=${encodeURIComponent(target)}`;
  }
  // allorigins format
  if (base.includes("allorigins")) {
    return `${base}/raw?url=${encodeURIComponent(target)}`;
  }
  // Generic proxy format: {proxy}/{url}
  return `${base}/${target}`;
}

/**
 * Make authenticated request to Genius API.
 * Uses access_token query param (not Authorization header)
 * to avoid CORS preflight requests that proxies can't handle.
 */
async function geniusFetch(endpoint: string): Promise<any> {
  const { geniusToken } = loadSettings();

  if (!geniusToken) {
    throw new Error("NO_TOKEN");
  }

  // Append access_token as query param (avoids preflight-triggering headers)
  const separator = endpoint.includes("?") ? "&" : "?";
  const targetUrl = `${GENIUS_API_BASE}${endpoint}${separator}access_token=${geniusToken}`;

  // Try direct fetch first (simple GET, no custom headers)
  try {
    const directResp = await fetch(targetUrl);
    if (directResp.ok) {
      const data = await directResp.json();
      console.log("[MeaningTools] Direct fetch succeeded");
      return data.response;
    }
  } catch {
    console.log("[MeaningTools] Direct fetch blocked, using CORS proxy...");
  }

  // Fallback to CORS proxy (still no custom headers)
  const url = proxiedUrl(targetUrl);
  console.log("[MeaningTools] Proxied URL:", url);

  const resp = await fetch(url);

  if (!resp.ok) {
    throw new Error(`GENIUS_HTTP_${resp.status}`);
  }

  const data = await resp.json();
  return data.response;
}

/**
 * Search for a song on Genius by title and artist.
 * Returns the best-matching song ID, or null.
 */
export async function searchSong(
  title: string,
  artist: string
): Promise<{ id: number; url: string; thumbnail: string; fullTitle: string } | null> {
  // Clean up title: remove common suffixes like "(feat. ...)", "- Remastered", etc.
  const cleanTitle = title
    .replace(/\s*\(feat\..*?\)/gi, "")
    .replace(/\s*\[.*?\]/g, "")
    .replace(/\s*-\s*(Remastered|Remaster|Deluxe|Live|Remix|Radio Edit|Single Version).*$/gi, "")
    .trim();

  const query = encodeURIComponent(`${cleanTitle} ${artist}`);
  const response = await geniusFetch(`/search?q=${query}`);

  if (!response?.hits?.length) {
    return null;
  }

  // Find best match — prioritize exact title matches
  const lowerTitle = cleanTitle.toLowerCase();
  const lowerArtist = artist.toLowerCase();

  for (const hit of response.hits) {
    if (hit.type !== "song") continue;
    const song = hit.result;
    const songTitle = (song.title || "").toLowerCase();
    const songArtist = (song.primary_artist?.name || "").toLowerCase();

    // Good enough match: title substring + artist substring
    if (
      songTitle.includes(lowerTitle) ||
      lowerTitle.includes(songTitle)
    ) {
      if (
        songArtist.includes(lowerArtist) ||
        lowerArtist.includes(songArtist)
      ) {
        return {
          id: song.id,
          url: song.url || "",
          thumbnail: song.song_art_image_thumbnail_url || "",
          fullTitle: song.full_title || `${song.title} by ${song.primary_artist?.name}`,
        };
      }
    }
  }

  // Fallback: return first song result
  const first = response.hits.find((h: any) => h.type === "song");
  if (first) {
    const song = first.result;
    return {
      id: song.id,
      url: song.url || "",
      thumbnail: song.song_art_image_thumbnail_url || "",
      fullTitle: song.full_title || song.title,
    };
  }

  return null;
}

/**
 * Get the "About" description of a song from Genius.
 * Returns the plain text description, or empty string if none.
 */
export async function getSongDescription(songId: number): Promise<GeniusSongResult> {
  const response = await geniusFetch(`/songs/${songId}?text_format=plain`);
  const song = response?.song;

  if (!song) {
    return {
      id: songId,
      title: "",
      artist: "",
      thumbnailUrl: "",
      geniusUrl: "",
      description: "",
      hasDescription: false,
    };
  }

  const desc = song.description?.plain || "";
  // Genius returns "?" as default description for songs without one
  const hasDescription = desc.length > 5 && desc !== "?";

  return {
    id: song.id,
    title: song.title || "",
    artist: song.primary_artist?.name || "",
    thumbnailUrl: song.song_art_image_thumbnail_url || "",
    geniusUrl: song.url || "",
    description: hasDescription ? desc : "",
    hasDescription,
  };
}
