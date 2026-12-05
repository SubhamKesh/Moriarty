import { cn } from "@/lib/cn";

export type Variant = "primary" | "ghost";

/** Use on <Link> or <a>: className={buttonClasses("primary")} */
export const buttonClasses = (variant: Variant = "primary", extra?: string) =>
  cn(
    "inline-flex items-center justify-center rounded-sm px-6 py-3 font-display text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-evidence-glow",
    variant === "primary" &&
      "bg-evidence text-chalk shadow-[0_0_20px_rgb(193_18_31/0.4)] hover:bg-evidence-glow",
    variant === "ghost" && "border border-chalk/30 hover:border-chalk",
    extra,
  );
