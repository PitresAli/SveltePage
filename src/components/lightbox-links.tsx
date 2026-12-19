"use client";

import { useEffect, useMemo, useState } from "react";
import {
  domainLabel,
  faviconUrl,
  fetchYouTubeMeta,
  formatTimestamp,
  parseYouTubeUrl,
  safeExternalUrl,
  type LightboxLink,
  type YouTubeMeta,
} from "@/lib/lightbox-media";

export function LightboxLinks({ links }: { links: readonly LightboxLink[] }) {
  const [ytMeta, setYtMeta] = useState<Record<string, YouTubeMeta>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const normalized = useMemo(() => {
    return links
      .map((entry, idx) => {
        const url = safeExternalUrl(entry?.url);
        if (!url) return null;
        const yt = parseYouTubeUrl(url);
        const domain = domainLabel(url);
        const meta = yt ? ytMeta[yt.videoId] : undefined;
        const explicitThumb = typeof entry?.thumbnail === "string" ? entry.thumbnail.trim() : "";
        const explicitTitle = typeof entry?.title === "string" ? entry.title.trim() : "";
        const explicitSubtitle = typeof entry?.subtitle === "string" ? entry.subtitle.trim() : "";
        const imgSrc = explicitThumb || yt?.thumbnailUrl || faviconUrl(url) || "";
        const isFavicon = !explicitThumb && !yt;
        const title = explicitTitle || meta?.title || domain;
        let subtitle = explicitSubtitle;
        if (!subtitle) {
          if (yt) {
            const base = meta?.author || "youtube";
            subtitle = yt.start !== null && yt.start > 0 ? `${base} @${formatTimestamp(yt.start)}` : base;
          } else {
            subtitle = domain;
          }
        }
        return {
          key: `${url}:${idx}`,
          url,
          videoId: yt?.videoId ?? null,
          imgSrc,
          isFavicon,
          title,
          subtitle,
          needsMeta: Boolean(yt && (!explicitTitle || !explicitSubtitle)),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [links, ytMeta]);

  useEffect(() => {
    let cancelled = false;
    for (const item of normalized) {
      if (item.needsMeta && item.videoId && !(item.videoId in ytMeta)) {
        const videoId = item.videoId;
        void fetchYouTubeMeta(videoId).then((meta) => {
          if (!cancelled && meta) {
            setYtMeta((prev) => (videoId in prev ? prev : { ...prev, [videoId]: meta }));
          }
        });
      }
    }
    return () => {
      cancelled = true;
    };
  }, [normalized, ytMeta]);

  if (normalized.length === 0) return null;

  return (
    <div className="lightbox__links" aria-label="Related links">
      {normalized.map((item) => (
        <a
          key={item.key}
          className="lightbox__link-row"
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="lightbox__link-avatar" data-favicon={item.isFavicon || undefined}>
            {item.imgSrc && !failedImages[item.key] ? (
              // eslint-disable-next-line @next/next/no-img-element -- external YouTube thumbnails and site favicons
              <img
                src={item.imgSrc}
                alt=""
                loading="lazy"
                onError={() =>
                  setFailedImages((prev) => (prev[item.key] ? prev : { ...prev, [item.key]: true }))
                }
              />
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
              </svg>
            )}
          </span>
          <span className="lightbox__link-meta">
            <span className="lightbox__link-title">{item.title}</span>
            {item.subtitle && <span className="lightbox__link-sub">{item.subtitle}</span>}
          </span>
          <span className="lightbox__link-arrow" aria-hidden="true">
            ↗
          </span>
        </a>
      ))}
    </div>
  );
}
