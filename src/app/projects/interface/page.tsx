import type { Metadata, Viewport } from "next";
import { Interface } from "@/features/interface/interface";

export const metadata: Metadata = {
  title: "Interface — Projects",
  description: "A study in better computer interfaces.",
};

// The one light page: the browser's own chrome follows it.
export const viewport: Viewport = { themeColor: "#f5f5f2" };

export default function InterfacePage() {
  return <Interface />;
}
