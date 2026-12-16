import type { ReactNode } from "react";

/** Infinite horizontal loop. Pass the items once; they are duplicated for a seamless loop. */
export default function Marquee({ children }: { children: ReactNode }) {
  return (
    <div className="group overflow-hidden">
      <div className="animate-marquee flex w-max gap-6 group-hover:[animation-play-state:paused]">
        <div className="flex gap-6">{children}</div>
        <div className="flex gap-6" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
