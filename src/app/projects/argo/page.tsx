import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import hullPoster from "@/assets/argo/hull.webp";
import { HullViewer } from "@/components/hull-viewer";
import { NextProject } from "@/components/next-project";
import { Page } from "@/components/page";
import { SectionTitle } from "@/components/section-title";
import { argo } from "@/content/argo";
import { gallery } from "@/content/gallery";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: argo.title,
  description: `${argo.description}. ${argo.lead}`,
};

export default function ArgoPage() {
  const benchNotes = gallery.filter((entry) => entry.project === "argo");

  return (
    <Page theme="argo">
      <section className="bg-[radial-gradient(120%_85%_at_50%_0%,#0e2c4d_0%,#06162a_48%,var(--surface)_100%)]">
        <div className="wrap pt-10 sm:pt-14">
          <h1>
            <span
              role="img"
              aria-label={argo.title}
              className="block aspect-[996/319] w-[clamp(9rem,22vw,18rem)] bg-ink [mask:url(/logos/argo.svg)_center/contain_no-repeat]"
            />
          </h1>
        </div>
        <HullViewer
          model={argo.hull.model}
          poster={hullPoster}
          label={`ARGO hull ${argo.hull.version}, a rounded shell with thruster openings`}
          className="h-[clamp(20rem,min(70svh,95vw),46rem)]"
        />
        <div className="wrap grid-12 gap-y-4 pb-12 pt-6">
          <p className="col-span-12 max-w-[40rem] text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug tracking-tight md:col-span-8">
            {argo.lead}
          </p>
          <p className="num small col-span-12 text-mute md:col-span-4 md:text-right">
            hull {argo.hull.version}
            <br />
            {argo.hull.size}
          </p>
        </div>
      </section>

      <section className="wrap grid-12 mt-16 gap-y-8 sm:mt-24">
        <div className="col-span-12 max-w-[40rem] space-y-5 md:col-span-7">
          {argo.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <p className="col-span-12 text-accent md:col-span-4 md:col-start-9">{argo.statement}</p>
      </section>

      <section className="wrap mt-24 sm:mt-40" aria-labelledby="challenges">
        <SectionTitle id="challenges">challenges</SectionTitle>
        <ol className="mt-2 grid gap-x-6 md:grid-cols-2">
          {argo.challenges.map((challenge, index) => (
            <li key={challenge.id} className="flex gap-5 border-b border-line py-7">
              <span className="num small w-5 shrink-0 pt-1 text-mute">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-[1.25rem] leading-tight tracking-tight">{challenge.title}</h3>
                  <span className="small shrink-0 text-accent">{challenge.area}</span>
                </div>
                <p className="mt-2 max-w-[32rem] text-mute">{challenge.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap mt-24 sm:mt-40" aria-labelledby="design">
        <SectionTitle id="design">design</SectionTitle>
        <ol className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {argo.designs.map((design) => (
            <li key={design.id} className="border-l border-line pl-5">
              <time dateTime={design.date} className="num small text-accent">
                {formatDate(design.date)}
              </time>
              <h3 className="mt-3 text-[1.25rem] leading-tight tracking-tight">{design.title}</h3>
              <p className="mt-3 text-mute">{design.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {benchNotes.length > 0 && (
        <section className="wrap mt-24 sm:mt-40" aria-labelledby="bench">
          <SectionTitle id="bench">on the bench</SectionTitle>
          {benchNotes.map((entry) => (
            <Link key={entry.slug} href={`/gallery#${entry.slug}`} className="grid-12 group mt-8 items-end gap-y-6">
              <div className="relative col-span-12 aspect-[3/2] overflow-hidden md:col-span-7">
                <Image
                  src={entry.image}
                  alt={entry.alt}
                  fill
                  sizes="(min-width: 1408px) 750px, (min-width: 768px) 58vw, 100vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="col-span-12 md:col-span-4 md:col-start-9">
                <time dateTime={entry.date} className="num small text-accent">
                  {formatDate(entry.date)}
                </time>
                <h3 className="mt-3 text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight tracking-tight">{entry.title}</h3>
                <p className="mt-2 text-mute">{entry.subtitle}</p>
              </div>
            </Link>
          ))}
        </section>
      )}

      <NextProject href="/projects/noid" title="NOID" />
    </Page>
  );
}
