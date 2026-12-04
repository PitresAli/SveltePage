import type { Metadata } from "next";
import Image from "next/image";
import { Lightbox, ZoomButton } from "@/components/lightbox";
import { Page } from "@/components/page";
import { gallery } from "@/content/gallery";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos from the bench, with the notes written beside them.",
};

export default function GalleryPage() {
  return (
    <Page>
      <Lightbox images={gallery}>
        <div className="wrap pt-10 sm:pt-16">
          <h1 className="display text-[clamp(2.1rem,8.6vw,7.25rem)]">gallery</h1>
          <div className="mt-12 space-y-24 sm:mt-20 sm:space-y-32">
            {gallery.map((entry) => (
              <article key={entry.slug} id={entry.slug} className="rule grid-12 gap-y-8 pt-6">
                <ZoomButton image={entry} className="col-span-12 block lg:col-span-7">
                  <Image
                    src={entry.image}
                    alt={entry.alt}
                    preload={entry === gallery[0]}
                    sizes="(min-width: 1408px) 750px, (min-width: 1024px) 58vw, 100vw"
                    className="h-auto w-full"
                  />
                </ZoomButton>
                <div className="col-span-12 lg:col-span-5 lg:pl-4">
                  <time dateTime={entry.date} className="num small text-mute">
                    {formatDate(entry.date)}
                  </time>
                  <h2 className="mt-3 text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight tracking-tight">{entry.title}</h2>
                  <p className="mt-2 text-mute">{entry.subtitle}</p>
                  <p className="mt-6 max-w-[34rem] leading-[1.7]">{entry.note}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Lightbox>
    </Page>
  );
}
