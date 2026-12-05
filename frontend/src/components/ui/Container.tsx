import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export default function Container({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-5 md:px-8", className)} {...props} />
  );
}
