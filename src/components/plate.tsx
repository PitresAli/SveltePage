import Image from "next/image";
import type { Plate as PlateContent } from "@/content/noid";
import { ZoomButton } from "./lightbox";

const SPAN = {
  full: "col-span-6",
  half: "col-span-6 sm:col-span-3",
  third: "col-span-3 sm:col-span-2",
} as const;

const SIZES = {
  full: "(min-width: 1408px) 856px, (min-width: 1024px) 62vw, 100vw",
  half: "(min-width: 1408px) 416px, (min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw",
  third: "(min-width: 1408px) 270px, (min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw",
} as const;

/**
 * One image in a chapter's six-column plate grid. Click to open it in the page's lightbox.
 * `SIZES` mirrors `SPAN`: the page stops growing at 1408px (88rem), so widths are capped there.
 */
export function Plate({ plate }: { plate: PlateContent }) {
  const span = plate.span ?? "half";
  return (
    <figure className={SPAN[span]}>
      <ZoomButton image={plate} className="block w-full bg-raised">
        <Image src={plate.image} alt={plate.alt} sizes={SIZES[span]} className="h-auto w-full" />
      </ZoomButton>
      {plate.caption && <figcaption className="small mt-3 text-mute">{plate.caption}</figcaption>}
    </figure>
  );
}
