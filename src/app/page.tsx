import Image from "next/image";
import Link from "next/link";
import { Eclipse } from "@/components/eclipse";
import { Page } from "@/components/page";
import { SectionTitle } from "@/components/section-title";
import { about } from "@/content/about";
import { gallery } from "@/content/gallery";
import { caseStudies, studies } from "@/content/projects";
import { site } from "@/content/site";

export default function Home() {
  const [latestNote] = gallery;

  return (
    <Page>
      <section className="wrap flex min-h-[calc(92svh-3.5rem)] flex-col pb-10 sm:pb-14">
        <div className="grid flex-1 place-items-center py-6">
          <Eclipse className="aspect-[4/3] w-[min(100%,46rem)]" />
        </div>
        <div className="grid-12 items-end gap-y-6">
          <h1 className="display col-span-12 text-[clamp(2.1rem,8.6vw,7.25rem)] lg:col-span-8">{site.name}</h1>
          <div className="col-span-12 max-w-[28rem] lg:col-span-4 lg:pb-2">
            <p>{site.role}.</p>
            <p className="mt-2 text-mute">{about.opening}</p>
          </div>
        </div>
      </section>

      <section className="wrap" aria-labelledby="work">
        <SectionTitle id="work">work</SectionTitle>
        <div className="mt-8 grid gap-x-6 gap-y-14 lg:grid-cols-2">
          {caseStudies.map((project) => (
            <Link key={project.slug} href={project.href} className="group block">
              <div data-theme={project.theme} className="relative aspect-[4/3] overflow-hidden bg-raised">
                <Image
                  src={project.cover}
                  alt={project.coverAlt}
                  fill
                  sizes="(min-width: 1408px) 636px, (min-width: 1024px) 50vw, 100vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-5 flex items-baseline justify-between gap-6">
                <h3 className="display text-[clamp(1.75rem,4.4vw,3.5rem)]">{project.title}</h3>
                <span className="num text-mute">{project.year}</span>
              </div>
              <p className="mt-2 text-mute">{project.description}</p>
            </Link>
          ))}
        </div>

        <ul className="mt-20">
          {studies.map((project) => (
            <li key={project.slug} className="rule grid-12 gap-y-2 py-6">
              <h3 className="display col-span-12 text-[1.05rem] leading-snug md:col-span-4">{project.title}</h3>
              <p className="col-span-12 max-w-[34rem] text-mute md:col-span-5">{project.description}</p>
              <p className="num col-span-6 text-mute md:col-span-1">{project.year}</p>
              <p className="col-span-6 text-right md:col-span-2">{project.status}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap mt-24 sm:mt-40">
        <Link href="/gallery" className="rule grid-12 group items-end gap-y-6 pt-8">
          <div className="relative col-span-12 aspect-[3/2] overflow-hidden md:col-span-7">
            <Image
              src={latestNote.image}
              alt={latestNote.alt}
              fill
              sizes="(min-width: 1408px) 750px, (min-width: 768px) 58vw, 100vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </div>
          <div className="col-span-12 md:col-span-4 md:col-start-9">
            <p className="display text-[0.8rem] text-mute">from the bench</p>
            <h3 className="mt-4 text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight tracking-tight">{latestNote.title}</h3>
            <p className="mt-2 text-mute">{latestNote.subtitle}</p>
          </div>
        </Link>
      </section>

      <section className="wrap mt-24 sm:mt-40">
        <div className="rule grid-12 gap-y-6 pt-8">
          <p className="display col-span-12 text-[0.8rem] text-mute md:col-span-3">about</p>
          <div className="col-span-12 md:col-span-9">
            <p className="max-w-[46rem] text-[clamp(1.35rem,2.5vw,2.1rem)] leading-snug tracking-tight">
              {about.paragraphs.at(-1)}
            </p>
            <Link href="/about" className="mt-8 inline-block underline decoration-line underline-offset-4 hover:decoration-ink">
              Read the essay
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
