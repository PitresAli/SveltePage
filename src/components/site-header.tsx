import Link from "next/link";
import { site } from "@/content/site";
import { StarMark } from "./star-mark";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/80 backdrop-blur-md">
      <div className="wrap flex h-14 items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3" aria-label={`${site.name}, home`}>
          <StarMark className="h-5 w-auto" />
          <span className="display text-[0.8rem] max-sm:hidden">{site.name}</span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex items-center gap-5 sm:gap-8">
            {site.nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="small text-mute transition-colors hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
