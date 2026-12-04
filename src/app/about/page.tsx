import type { Metadata } from "next";
import Image from "next/image";
import { Page } from "@/components/page";
import { about } from "@/content/about";

export const metadata: Metadata = {
  title: "About",
  description: about.opening,
};

export default function AboutPage() {
  const [lead, ...rest] = about.paragraphs;

  return (
    <Page>
      <div className="relative h-[clamp(14rem,42svh,30rem)] overflow-hidden">
        <Image
          src={about.sky}
          alt="A wide sky of thick white cloud opening onto deep blue, rendered by Ali."
          fill
          preload
          sizes="100vw"
          className="object-cover object-[50%_22%]"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-b from-transparent to-surface" />
      </div>

      <article className="wrap grid-12 gap-y-10 pt-4">
        <h1 className="display col-span-12 text-[clamp(2.1rem,8.6vw,7.25rem)]">about</h1>
        <p className="col-span-12 text-[clamp(1.35rem,2.5vw,2.1rem)] leading-snug tracking-tight lg:col-span-10">{lead}</p>
        <div className="col-span-12 max-w-[40rem] space-y-6 text-[1.125rem] leading-[1.7] lg:col-span-7 lg:col-start-6">
          {rest.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </article>
    </Page>
  );
}
