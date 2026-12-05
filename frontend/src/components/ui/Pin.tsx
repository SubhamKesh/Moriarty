import { cn } from "@/lib/cn";

export default function Pin({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block h-4 w-4 rounded-full bg-evidence shadow-[0_2px_4px_rgb(0_0_0/0.6)] ring-2 ring-evidence-glow/40",
        className,
      )}
    />
  );
}
