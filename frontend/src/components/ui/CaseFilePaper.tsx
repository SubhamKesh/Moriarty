import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Props = ComponentProps<"div"> & { tape?: boolean; rotate?: number };

export default function CaseFilePaper({
  className,
  tape,
  rotate = 0,
  style,
  children,
  ...props
}: Props) {
  return (
    <div
      className={cn("relative bg-paper p-5 text-ink shadow-paper", className)}
      style={{ transform: `rotate(${rotate}deg)`, ...style }}
      {...props}
    >
      {tape && (
        <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-2deg] bg-tape/80" />
      )}
      {children}
    </div>
  );
}
