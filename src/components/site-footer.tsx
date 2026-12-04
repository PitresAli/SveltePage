import { site } from "@/content/site";
import { CopyEmail } from "./copy-email";
import { StarMark } from "./star-mark";

/** Contact lives at the foot of every page; the header's "contact" link jumps here. */
export function SiteFooter() {
  return (
    <footer id="contact" className="rule mt-24 sm:mt-40">
      <div className="wrap py-16 sm:py-24">
        <h2 className="display text-mute text-[0.8rem]">contact</h2>
        <a
          href={`mailto:${site.email}`}
          className="mt-6 block w-fit text-[clamp(1.5rem,5.2vw,4.5rem)] leading-tight tracking-tight underline decoration-line decoration-1 underline-offset-[0.18em] transition-colors hover:decoration-ink"
        >
          {site.email}
        </a>
        <div className="mt-6">
          <CopyEmail email={site.email} />
        </div>
        <div className="small mt-20 flex items-center justify-between text-mute">
          <span className="flex items-center gap-3">
            <StarMark className="h-4 w-auto" />
            {site.name}
          </span>
          <span>Brno</span>
        </div>
      </div>
    </footer>
  );
}
