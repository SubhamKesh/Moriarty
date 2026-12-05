import type { ComponentProps } from "react";
import { buttonClasses, type Variant } from "./buttonStyles";

type Props = ComponentProps<"a"> & { variant?: Variant };

export default function Button({ variant = "primary", className, ...props }: Props) {
  return <a className={buttonClasses(variant, className)} {...props} />;
}
