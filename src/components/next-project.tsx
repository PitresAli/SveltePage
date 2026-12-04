import Link from "next/link";

/** Closes a case study by handing over to the other one. */
export function NextProject({ href, title }: { href: `/projects/${string}`; title: string }) {
  return (
    <section className="wrap mt-24 sm:mt-40">
      <Link href={href} className="rule group flex items-baseline justify-between gap-6 pt-6">
        <span className="small text-mute">Next project</span>
        <span className="display text-[clamp(1.75rem,6vw,5rem)] decoration-1 underline-offset-[0.2em] group-hover:underline">
          {title}
        </span>
      </Link>
    </section>
  );
}
