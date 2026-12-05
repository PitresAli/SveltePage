import type { Metadata } from "next";
import { About } from "@/features/about/about";

export const metadata: Metadata = { title: "about" };

export default function AboutPage() {
  return <About />;
}
