import type { ReactNode } from "react";

export function PilotSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="pilot-section" aria-labelledby="pilot-heading">
      <div className="pilot-section-content">
        <h1 id="pilot-heading">{title}</h1>
        {children}
      </div>
    </section>
  );
}
