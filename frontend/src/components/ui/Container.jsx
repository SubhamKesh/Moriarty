import { cn } from "@/lib/cn";
function Container({ className, ...props }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 md:px-8", className)} {...props} />;
}
export {
  Container as default
};
