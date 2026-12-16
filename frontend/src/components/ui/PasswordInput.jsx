import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FieldError, inputBorderClass } from "./FieldError";

export default function PasswordInput({
  value,
  onChange,
  error,
  placeholder = "••••••••",
  bgClass = "bg-ink",
  className = "",
  ...rest
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-sm border ${inputBorderClass(Boolean(error))} ${bgClass} py-2.5 pl-3.5 pr-10 text-sm text-chalk focus:outline-none ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted transition hover:text-chalk focus-visible:outline-2 focus-visible:outline-tape"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <FieldError message={error} />
    </div>
  );
}
