import { cn } from "@/lib/cn";
function CaseFilePaper({
  className,
  tape,
  rotate = 0,
  style,
  children,
  ...props
}) {
  return <div
    className={cn("relative bg-paper p-5 text-ink shadow-paper", className)}
    style={{ transform: `rotate(${rotate}deg)`, ...style }}
    {...props}
  >
      {tape && <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-2deg] bg-tape/80" />}
      {children}
    </div>;
}
export {
  CaseFilePaper as default
};
