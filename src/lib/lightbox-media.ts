/**
 * Client-safe media, URL, timestamp, and YouTube helpers for the shared Lightbox.
 */

export type LightboxLink = {
  url: string;
  title?: string;
  subtitle?: string;
  thumbnail?: string;
};

export type LightboxMusic = {
  title?: string;
  artist?: string;
  url?: string;
  cover?: string;
  start?: string | number;
  end?: string | number;
};

export type YouTubeInfo = {
  videoId: string;
  start: number | null;
  end: number | null;
  thumbnailUrl: string;
  canonicalUrl: string;
};

export type YouTubeMeta = {
  title: string;
  author: string;
  thumbnailUrl: string;
};

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

export interface YTPlayerOptions {
  width?: string | number;
  height?: string | number;
  videoId: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YTPlayerInstance }) => void;
    onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
    onError?: () => void;
  };
}

export interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayerInstance;
}

type YTWindow = Window & {
  YT?: YTNamespace;
  onYouTubeIframeAPIReady?: () => void;
};

const ytMetaCache = new Map<string, Promise<YouTubeMeta | null>>();
let ytApiPromise: Promise<YTNamespace> | null = null;

/**
 * Parse a timestamp (seconds, "85", "85s", "mm:ss", "hh:mm:ss", or "1h2m3s")
 * into non-negative integer seconds, or null if empty/invalid.
 */
export function parseTimestamp(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
  }
  const raw = String(value).trim().toLowerCase();
  if (!raw) return null;

  if (/^\d+(?:\.\d+)?s?$/.test(raw)) {
    const num = Number.parseFloat(raw.replace(/s$/, ""));
    return Number.isFinite(num) && num >= 0 ? Math.floor(num) : null;
  }

  if (/^\d+(?::\d{1,2}){1,2}$/.test(raw)) {
    const parts = raw.split(":").map((part) => Number.parseInt(part, 10));
    if (parts.some((p) => !Number.isFinite(p) || p < 0)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  const hms = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    const h = hms[1] ? Number.parseInt(hms[1], 10) : 0;
    const m = hms[2] ? Number.parseInt(hms[2], 10) : 0;
    const s = hms[3] ? Number.parseInt(hms[3], 10) : 0;
    return h * 3600 + m * 60 + s;
  }

  return null;
}

/** Format non-negative seconds into `m:ss` or `h:mm:ss`. */
export function formatTimestamp(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
}

/** Validate an external http/https URL, returning its normalized href or `""`. */
export function safeExternalUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.href;
  } catch {
    return "";
  }
}

/** Extract display hostname without leading `www.`. */
export function domainLabel(url: string): string {
  const safe = safeExternalUrl(url);
  if (!safe) return "";
  try {
    return new URL(safe).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

/** Google S2 favicon URL for an external link. */
export function faviconUrl(url: string): string {
  const safe = safeExternalUrl(url);
  if (!safe) return "";
  try {
    const hostname = new URL(safe).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`;
  } catch {
    return "";
  }
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Parse a YouTube URL into `{ videoId, start, end, thumbnailUrl, canonicalUrl }` or null.
 * Supports `youtube.com/watch?v=`, `m.youtube.com`, `music.youtube.com`, `youtu.be/`,
 * `shorts/`, `embed/`, and `live/`.
 */
export function parseYouTubeUrl(url: unknown): YouTubeInfo | null {
  const safe = safeExternalUrl(url);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    let videoId = "";

    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const pathParts = parsed.pathname.split("/").filter(Boolean);
      if (pathParts[0] === "watch") {
        videoId = parsed.searchParams.get("v") ?? "";
      } else if (pathParts[0] === "shorts" || pathParts[0] === "embed" || pathParts[0] === "live") {
        videoId = pathParts[1] ?? "";
      }
    }

    if (!YOUTUBE_ID_RE.test(videoId)) return null;

    const start = parseTimestamp(parsed.searchParams.get("t") ?? parsed.searchParams.get("start"));
    const end = parseTimestamp(parsed.searchParams.get("end"));
    const canonical = new URL("https://www.youtube.com/watch");
    canonical.searchParams.set("v", videoId);
    if (start !== null && start > 0) canonical.searchParams.set("t", `${start}s`);

    return {
      videoId,
      start,
      end,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      canonicalUrl: canonical.href,
    };
  } catch {
    return null;
  }
}

/** Fetch YouTube oEmbed metadata with in-memory caching. */
export function fetchYouTubeMeta(videoId: string): Promise<YouTubeMeta | null> {
  if (!YOUTUBE_ID_RE.test(videoId)) return Promise.resolve(null);
  const cached = ytMetaCache.get(videoId);
  if (cached) return cached;

  const request = (async (): Promise<YouTubeMeta | null> => {
    try {
      const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`,
      )}&format=json`;
      const res = await fetch(endpoint);
      if (!res.ok) return null;
      const data = (await res.json()) as { title?: unknown; author_name?: unknown; thumbnail_url?: unknown };
      return {
        title: typeof data.title === "string" ? data.title : "",
        author: typeof data.author_name === "string" ? data.author_name : "",
        thumbnailUrl:
          typeof data.thumbnail_url === "string"
            ? data.thumbnail_url
            : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
    } catch {
      return null;
    }
  })();

  ytMetaCache.set(videoId, request);
  void request.then((result) => {
    if (!result) ytMetaCache.delete(videoId);
  });
  return request;
}

/** Singleton browser loader for the YouTube IFrame Player API. */
export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("YouTube IFrame API requires a browser environment."));
  }
  const win = window as YTWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previousReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      if (typeof previousReady === "function") {
        try {
          previousReady();
        } catch {
          // ignore errors from unrelated listeners
        }
      }
      if (win.YT?.Player) {
        resolve(win.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube IFrame API loaded without YT.Player."));
      }
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame API script."));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}
