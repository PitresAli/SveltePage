import type { Metadata } from "next";
import { preload } from "react-dom";
import { Pictures } from "@/features/pictures/pictures";
import { galleryItems } from "@/lib/content";

export const metadata: Metadata = { title: "Gallery" };

export default function PicturesPage() {
  // The first lenses are the page: start fetching their photos with the document.
  for (const photo of galleryItems.slice(0, 2)) {
    preload(photo.src, { as: "image", fetchPriority: "high", crossOrigin: "anonymous" });
  }
  return <Pictures />;
}
