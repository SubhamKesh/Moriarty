export function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-xs text-evidence-glow">
      {message}
    </p>
  );
}

export function inputBorderClass(hasError) {
  return hasError
    ? "border-evidence-glow focus:border-evidence-glow"
    : "border-chalk/20 focus:border-tape";
}
