import Image from "next/image";
import Link from "next/link";
import eclipseStill from "@/assets/home/eclipse.webp";
import { CopyEmail } from "@/components/copy-email";
import { Journey } from "@/components/journey";
import { ReturnToOrbit } from "@/components/return-to-orbit";
import { about } from "@/content/about";
import { argo } from "@/content/argo";
import { noid } from "@/content/noid";
import { studies } from "@/content/projects";
import { site } from "@/content/site";

/**
 * The home page is one descent: orbit, sky, studio, abyss. Each `data-layer`
 * section is a layer; its height is how long that layer lasts, and its text
 * scrolls over the 3D scene drawn by <Journey>.
 */
export default function Home() {
  const [lead, ...essay] = about.paragraphs;
  const processHighlights = noid.chapters.filter((chapter) => ["sketch", "refine", "sculpt", "mechanism"].includes(chapter.id));

  return (
    <Journey>
      {/* Without scripts the scene never starts, so show its stand-ins. */}
      <noscript>
        <style>{".journey .still { display: block !important; }"}</style>
      </noscript>
      <main>
        <section id="orbit" data-layer data-theme="site" className="layer h-[190svh]">
          <div className="wrap sticky top-0 flex h-svh flex-col justify-end pb-20">
            <Image src={eclipseStill} alt="" sizes="(min-width: 768px) 640px, 90vw" className="still mx-auto mb-auto mt-20 h-auto w-[min(100%,40rem)]" />
            <div className="grid-12 drift items-end gap-y-5">
              <h1 className="display col-span-12 text-[clamp(2.1rem,8.6vw,7.25rem)] lg:col-span-8">{site.name}</h1>
              <div className="col-span-12 max-w-[26rem] lg:col-span-4 lg:pb-2">
                <p>{site.role}.</p>
                <p className="mt-2 text-mute">{about.opening}</p>
                <p className="small mt-6 text-mute">Scroll to descend</p>
              </div>
            </div>
          </div>
        </section>

        <section id="about" data-layer data-theme="sky" className="layer">
          <div className="wrap">
            <h2 className="sr-only">About</h2>
            <p className="drift mx-auto grid min-h-[110svh] max-w-[46rem] place-items-center text-center text-[clamp(1.35rem,2.6vw,2.2rem)] leading-[1.2] tracking-tight">
              {lead}
            </p>
            {essay.map((paragraph) => (
              <p
                key={paragraph}
                className="drift mx-auto grid min-h-[80svh] max-w-[40rem] place-items-center text-center text-[clamp(1.15rem,1.9vw,1.5rem)] leading-normal"
              >
                {paragraph}
              </p>
            ))}
            <div className="h-[40svh]" />
          </div>
        </section>

        <section id="work" data-layer data-theme="noid" className="layer">
          <div className="wrap">
            <div className="flex min-h-[120svh] flex-col justify-center">
              <div className="drift max-w-[30rem]">
                <h2 className="display text-[clamp(3rem,11vw,9rem)]">{noid.title}</h2>
                <p className="mt-5 text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug tracking-tight">{noid.description}</p>
                <dl className="rule mt-8 grid grid-cols-3 gap-x-5 pt-4 max-sm:hidden">
                  {noid.facts.map((fact) => (
                    <div key={fact.label}>
                      <dt className="small text-mute">{fact.label}</dt>
                      <dd className="small num mt-1">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="flex min-h-[90svh] items-end justify-end pb-[12svh] md:pr-28">
              <p className="card drift max-w-[26rem]">{noid.intro}</p>
            </div>

            {processHighlights.map((chapter, index) => (
              <div key={chapter.id} className={`flex min-h-[90svh] items-end pb-[12svh] ${index % 2 ? "justify-end md:pr-28" : ""}`}>
                <div className="card drift max-w-[26rem]">
                  <h3 className="display text-[1.15rem]">{chapter.title}</h3>
                  <p className="mt-4 text-mute">{chapter.body}</p>
                </div>
              </div>
            ))}

            <div className="flex min-h-[110svh] flex-col justify-center gap-10 pb-[30svh]">
              <div className="card drift max-w-[30rem]">
                <p className="text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug tracking-tight">{noid.closing}</p>
                <Link href="/projects/noid" className="display mt-8 inline-block text-[1rem] underline decoration-1 underline-offset-[0.3em]">
                  open the noid file
                </Link>
              </div>
              <ul className="card drift max-w-[30rem] space-y-5">
                {studies.map((project) => (
                  <li key={project.slug}>
                    <p className="flex items-baseline justify-between gap-4">
                      <span className="display text-[0.95rem]">{project.title}</span>
                      <span className="small num text-mute">
                        {project.year}, {project.status}
                      </span>
                    </p>
                    <p className="small mt-2 text-mute">{project.description}</p>
                  </li>
                ))}
                <li>
                  <Link href="/gallery" className="small underline underline-offset-4">
                    Notes from the bench
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section id="argo" data-layer data-theme="argo" className="layer">
          <div className="wrap">
            <div className="flex min-h-[120svh] flex-col justify-center">
              <div className="drift max-w-[30rem]">
                <h2>
                  <span
                    role="img"
                    aria-label={argo.title}
                    className="block aspect-[996/319] w-[clamp(11rem,26vw,22rem)] bg-ink [mask:url(/logos/argo.svg)_center/contain_no-repeat]"
                  />
                </h2>
                <p className="mt-8 text-[clamp(1.25rem,2.2vw,1.75rem)] leading-snug tracking-tight">{argo.lead}</p>
                <button
                  type="button"
                  data-journey-interact
                  className="small mt-6 rounded-full border border-line px-4 py-2 text-mute transition-colors hover:border-ink hover:text-ink"
                >
                  Ping the hull, or click anywhere
                </button>
              </div>
            </div>

            <div className="flex min-h-[80svh] items-center">
              <div className="card drift max-w-[28rem] space-y-4">
                {argo.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                <p className="text-accent">{argo.statement}</p>
              </div>
            </div>

            <ol>
              {argo.challenges.map((challenge, index) => (
                <li key={challenge.id} className="flex min-h-[62svh] items-center">
                  <div className="card drift max-w-[26rem]">
                    <p className="small flex justify-between gap-4 text-accent">
                      <span className="num">
                        {index + 1} / {argo.challenges.length}
                      </span>
                      <span>{challenge.area}</span>
                    </p>
                    <h3 className="mt-3 text-[1.35rem] leading-tight tracking-tight">{challenge.title}</h3>
                    <p className="mt-3 text-mute">{challenge.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex min-h-[70svh] items-center">
              <Link href="/projects/argo" className="card drift display block max-w-[26rem] text-[1rem] underline decoration-1 underline-offset-[0.3em]">
                inspect the hull
              </Link>
            </div>

            <div className="flex min-h-[150svh] flex-col items-center justify-end pb-[14svh] text-center">
              <div id="contact" className="drift scroll-mt-[calc(50svh-9rem)]">
                <h2 className="display text-[0.8rem] text-mute">contact</h2>
                <a
                  href={`mailto:${site.email}`}
                  className="mt-5 block text-[clamp(1.5rem,5.2vw,4.5rem)] leading-tight tracking-tight underline decoration-line decoration-1 underline-offset-[0.18em] hover:decoration-ink"
                >
                  {site.email}
                </a>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <CopyEmail email={site.email} />
                  <ReturnToOrbit />
                </div>
                <p className="small mt-10 text-mute">Earth at night: Solar System Scope, CC BY 4.0</p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Journey>
  );
}
