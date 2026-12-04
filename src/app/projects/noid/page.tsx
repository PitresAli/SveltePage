import type { Metadata } from "next";
import Image from "next/image";
import { Film } from "@/components/film";
import { Lightbox } from "@/components/lightbox";
import { LoopClip } from "@/components/loop-clip";
import { NextProject } from "@/components/next-project";
import { Page } from "@/components/page";
import { Plate } from "@/components/plate";
import { SectionTitle } from "@/components/section-title";
import { noid } from "@/content/noid";

export const metadata: Metadata = {
  title: noid.title,
  description: `${noid.description}. ${noid.intro}`,
};

export default function NoidPage() {
  const plates = noid.chapters.flatMap((chapter) => chapter.plates);

  return (
    <Page theme="noid">
      <Lightbox images={plates}>
        <section className="wrap grid-12 gap-y-10 pt-10 sm:pt-16">
          <div className="col-span-12 flex flex-col lg:col-span-7">
            <span
              role="img"
              aria-label="NOID logo"
              className="block aspect-[989/441] w-24 bg-ink [mask:url(/logos/noid.svg)_center/contain_no-repeat] sm:w-32"
            />
            <h1 className="display mt-10 text-[clamp(3.5rem,15vw,13rem)]">{noid.title}</h1>
            <p className="mt-6 text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug tracking-tight">{noid.description}</p>
            <p className="mt-8 max-w-[36rem] text-mute lg:mt-12">{noid.intro}</p>
            <dl className="rule mt-10 grid gap-x-6 gap-y-4 pt-5 sm:grid-cols-3 lg:mt-auto">
              {noid.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="small text-mute">{fact.label}</dt>
                  <dd className="num mt-1">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="col-span-12 bg-raised lg:col-span-4 lg:col-start-9">
            <Image
              src={noid.hero.image}
              alt={noid.hero.alt}
              preload
              sizes="(min-width: 1408px) 420px, (min-width: 1024px) 32vw, 100vw"
              className="mx-auto h-auto max-h-[86svh] w-auto"
            />
          </div>
        </section>

        <section className="wrap mt-16 sm:mt-24" aria-label="Film">
          <Film {...noid.film} />
        </section>

        <ol className="wrap mt-24 space-y-24 sm:mt-40 sm:space-y-32">
          {noid.chapters.map((chapter, index) => (
            <li key={chapter.id} className="rule grid-12 gap-y-8 pt-6">
              <div className="col-span-12 lg:col-span-4">
                <div className="lg:sticky lg:top-24 lg:pr-6">
                  <p className="num small text-mute">
                    {index + 1} / {noid.chapters.length}
                  </p>
                  <h2 className="display mt-3 text-[clamp(1.4rem,2.4vw,2rem)]">{chapter.title}</h2>
                  <p className="mt-5 max-w-[34rem] text-mute">{chapter.body}</p>
                </div>
              </div>
              <div className="col-span-12 grid grid-cols-6 items-start gap-x-4 gap-y-8 sm:gap-x-6 lg:col-span-8">
                {chapter.plates.map((plate) => (
                  <Plate key={plate.image.src} plate={plate} />
                ))}
                {chapter.clips?.map((clip) => (
                  <figure key={clip.src} className="col-span-6 sm:col-span-3">
                    <LoopClip {...clip} />
                    <figcaption className="small mt-3 text-mute">{clip.label}</figcaption>
                  </figure>
                ))}
              </div>
            </li>
          ))}
        </ol>

        <section className="wrap mt-24 sm:mt-40">
          <SectionTitle>result</SectionTitle>
          <p className="mt-8 max-w-[52rem] text-[clamp(1.35rem,2.5vw,2.1rem)] leading-snug tracking-tight">{noid.closing}</p>
        </section>

        <NextProject href="/projects/argo" title="ARGO" />
      </Lightbox>
    </Page>
  );
}
