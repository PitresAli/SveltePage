"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchYouTubeMeta,
  formatTimestamp,
  loadYouTubeIframeApi,
  parseTimestamp,
  parseYouTubeUrl,
  safeExternalUrl,
  type LightboxMusic as LightboxMusicData,
  type YouTubeMeta,
  type YTPlayerInstance,
} from "@/lib/lightbox-media";

const RING_RADIUS = 22.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function LightboxMusic({ music }: { music: LightboxMusicData | null | undefined }) {
  const [ytMeta, setYtMeta] = useState<Record<string, YouTubeMeta>>({});
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [endedAtClip, setEndedAtClip] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const playerHostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const playerVideoIdRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeKeyRef = useRef("");

  const normalized = useMemo(() => {
    if (!music || typeof music !== "object") return null;
    const url = safeExternalUrl(music.url);
    const explicitTitle = typeof music.title === "string" ? music.title.trim() : "";
    if (!explicitTitle && !url) return null;

    const yt = url ? parseYouTubeUrl(url) : null;
    const meta = yt ? ytMeta[yt.videoId] : undefined;
    const startSeconds = parseTimestamp(music.start) ?? yt?.start ?? 0;
    const rawEnd = parseTimestamp(music.end) ?? yt?.end ?? null;
    const endSeconds = rawEnd !== null && rawEnd > startSeconds ? rawEnd : null;
    const explicitCover = typeof music.cover === "string" ? music.cover.trim() : "";
    const explicitArtist = typeof music.artist === "string" ? music.artist.trim() : "";

    return {
      title: explicitTitle || meta?.title || "listening",
      artist: explicitArtist || meta?.author || "",
      needsMeta: Boolean(yt && !explicitTitle),
      url,
      videoId: yt?.videoId ?? null,
      canPlayInline: Boolean(yt?.videoId),
      coverSrc: explicitCover || yt?.thumbnailUrl || "",
      startSeconds,
      endSeconds,
      sourceKey: `${yt?.videoId ?? ""}|${startSeconds}|${endSeconds ?? ""}|${url}`,
    };
  }, [music, ytMeta]);

  const sourceKey = normalized?.sourceKey ?? "";

  const clearPoll = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const destroyPlayer = useCallback(() => {
    clearPoll();
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch {
        // ignore YouTube API teardown errors
      }
      playerRef.current = null;
      playerVideoIdRef.current = null;
    }
    setPlaying(false);
    setLoading(false);
    setEndedAtClip(false);
    setLoadError(false);
    setCurrentTime(0);
    setDuration(0);
  }, [clearPoll]);

  const startPolling = useCallback(
    (endSeconds: number | null) => {
      clearPoll();
      pollTimerRef.current = setInterval(() => {
        const player = playerRef.current;
        if (!player) return;
        try {
          const t = Number(player.getCurrentTime?.() ?? 0);
          const d = Number(player.getDuration?.() ?? 0);
          if (Number.isFinite(t)) setCurrentTime(t);
          if (Number.isFinite(d) && d > 0) setDuration(d);
          if (endSeconds !== null && t >= endSeconds) {
            player.pauseVideo?.();
            setCurrentTime(endSeconds);
            setPlaying(false);
            setEndedAtClip(true);
            clearPoll();
          }
        } catch {
          // player not ready
        }
      }, 250);
    },
    [clearPoll],
  );

  // Tear down player on source change and unmount.
  useEffect(() => {
    activeKeyRef.current = sourceKey;
    return () => {
      destroyPlayer();
    };
  }, [sourceKey, destroyPlayer]);

  // Fetch YouTube title/artist fallback if omitted.
  useEffect(() => {
    let cancelled = false;
    if (normalized?.needsMeta && normalized.videoId && !(normalized.videoId in ytMeta)) {
      const videoId = normalized.videoId;
      void fetchYouTubeMeta(videoId).then((meta) => {
        if (!cancelled && meta) {
          setYtMeta((prev) => (videoId in prev ? prev : { ...prev, [videoId]: meta }));
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [normalized?.needsMeta, normalized?.videoId, ytMeta]);

  if (!normalized) return null;

  const { title, artist, url, videoId, canPlayInline, coverSrc, startSeconds, endSeconds } = normalized;
  const showCover = Boolean(coverSrc) && failedCover !== coverSrc;

  let progress = 0;
  if (canPlayInline) {
    const end = endSeconds ?? (duration > startSeconds ? duration : 0);
    if (end > startSeconds) {
      const elapsed = Math.max(0, Math.min(end - startSeconds, currentTime - startSeconds));
      progress = elapsed / (end - startSeconds);
    }
  }

  let timeLabel = "";
  if (canPlayInline) {
    if (playing || currentTime > startSeconds + 0.5) {
      const total = endSeconds ?? (duration > 0 ? duration : null);
      timeLabel = total !== null ? `${formatTimestamp(currentTime)} / ${formatTimestamp(total)}` : formatTimestamp(currentTime);
    } else if (endSeconds !== null) {
      timeLabel = `${formatTimestamp(startSeconds)} – ${formatTimestamp(endSeconds)}`;
    } else if (startSeconds > 0) {
      timeLabel = `from ${formatTimestamp(startSeconds)}`;
    }
  }

  async function togglePlay() {
    if (!canPlayInline || !videoId) return;

    if (playerRef.current && playerVideoIdRef.current === videoId) {
      try {
        if (playing) {
          playerRef.current.pauseVideo();
          setPlaying(false);
          clearPoll();
        } else {
          if (endedAtClip) {
            playerRef.current.seekTo(startSeconds, true);
            setCurrentTime(startSeconds);
            setEndedAtClip(false);
          }
          playerRef.current.playVideo();
          setPlaying(true);
          startPolling(endSeconds);
        }
        return;
      } catch {
        destroyPlayer();
      }
    }

    const host = playerHostRef.current;
    if (!host) return;
    setLoading(true);
    setLoadError(false);
    setEndedAtClip(false);

    const requestKey = sourceKey;
    try {
      const YT = await loadYouTubeIframeApi();
      if (!playerHostRef.current || activeKeyRef.current !== requestKey) {
        setLoading(false);
        return;
      }

      playerHostRef.current.innerHTML = "";
      const mountEl = document.createElement("div");
      playerHostRef.current.appendChild(mountEl);

      const playerVars: Record<string, string | number> = {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        start: startSeconds,
      };
      if (endSeconds !== null) playerVars.end = endSeconds;

      playerVideoIdRef.current = videoId;
      playerRef.current = new YT.Player(mountEl, {
        width: "1",
        height: "1",
        videoId,
        playerVars,
        events: {
          onReady: (event) => {
            setLoading(false);
            setCurrentTime(startSeconds);
            try {
              const d = Number(event.target.getDuration?.() ?? 0);
              if (Number.isFinite(d) && d > 0) setDuration(d);
              event.target.playVideo();
            } catch {
              // ignore
            }
          },
          onStateChange: (event) => {
            if (event.data === 1) {
              setLoading(false);
              setPlaying(true);
              setEndedAtClip(false);
              startPolling(endSeconds);
            } else if (event.data === 2) {
              setLoading(false);
              setPlaying(false);
              clearPoll();
            } else if (event.data === 0) {
              setLoading(false);
              setPlaying(false);
              setEndedAtClip(true);
              setCurrentTime(endSeconds ?? duration);
              clearPoll();
            } else if (event.data === 3) {
              setLoading(true);
            }
          },
          onError: () => {
            setLoading(false);
            setPlaying(false);
            setLoadError(true);
            clearPoll();
          },
        },
      });
    } catch {
      setLoading(false);
      setPlaying(false);
      setLoadError(true);
    }
  }

  const art = (
    <span className="lightbox__disc-art">
      {showCover ? (
        // eslint-disable-next-line @next/next/no-img-element -- external album cover or YouTube thumbnail
        <img src={coverSrc} alt="" loading="lazy" onError={() => setFailedCover(coverSrc)} />
      ) : (
        <svg className="lightbox__note-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18V6l11-2v12" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </svg>
      )}
    </span>
  );

  const ring = (
    <svg className="lightbox__disc-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle className="lightbox__ring-track" cx="24" cy="24" r={RING_RADIUS} />
      {progress > 0 && (
        <circle
          className="lightbox__ring-progress"
          cx="24"
          cy="24"
          r={RING_RADIUS}
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
        />
      )}
    </svg>
  );

  return (
    <div className="lightbox__music" aria-label="Music">
      {canPlayInline ? (
        <>
          <button
            type="button"
            className="lightbox__disc"
            data-playing={playing || undefined}
            aria-label={playing ? `Pause ${title}` : `Play ${title}`}
            aria-pressed={playing}
            onClick={() => void togglePlay()}
          >
            {art}
            <span className="lightbox__disc-overlay" aria-hidden="true">
              {loading ? (
                <span className="lightbox__disc-spinner" />
              ) : playing ? (
                <svg viewBox="0 0 24 24">
                  <rect x="7" y="5" width="3.5" height="14" rx="1" />
                  <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              )}
            </span>
            {ring}
          </button>
          <div className="lightbox__yt-host" ref={playerHostRef} aria-hidden="true" />
        </>
      ) : url ? (
        <a
          className="lightbox__disc"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${title}`}
        >
          {art}
          {ring}
        </a>
      ) : (
        <div className="lightbox__disc" data-static="true" aria-hidden="true">
          {art}
          {ring}
        </div>
      )}

      <div className="lightbox__music-meta">
        <span className="lightbox__music-title">{title}</span>
        {(artist || timeLabel || loadError) && (
          <span className="lightbox__music-sub">
            {loadError ? "unavailable inline" : [artist, timeLabel].filter(Boolean).join(" · ")}
          </span>
        )}
      </div>

      {url && (
        <a
          className="lightbox__music-ext"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${title} in a new tab`}
        >
          ↗
        </a>
      )}
    </div>
  );
}
