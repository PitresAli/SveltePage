import type { Metadata } from "next";
import { Contact } from "@/features/contact/contact";

export const metadata: Metadata = { title: "Contacts" };

export default function ContactPage() {
  return <Contact />;
}
