import type { ReactNode } from "react";

/** The small display-face heading that opens a section, sitting on a hairline. */
export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="display rule pt-5 text-[0.8rem] text-mute">
      {children}
    </h2>
  );
}
