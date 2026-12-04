import Link from "next/link";
import { Page } from "@/components/page";

export default function NotFound() {
  return (
    <Page>
      <section className="wrap py-32 sm:py-48">
        <h1 className="display text-[clamp(1.75rem,5vw,4rem)]">nothing here</h1>
        <p className="mt-6 text-mute">
          This address doesn&apos;t lead anywhere.{" "}
          <Link href="/" className="text-ink underline underline-offset-4">
            Go to the home page
          </Link>
        </p>
      </section>
    </Page>
  );
}
