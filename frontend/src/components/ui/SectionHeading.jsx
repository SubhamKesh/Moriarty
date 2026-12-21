function SectionHeading({ eyebrow, title, subtitle, as = "h2" }) {
  const HeadingTag = as === "h1" ? "h1" : "h2";
  return (
    <div className="mb-12 text-center">
      {eyebrow && <p className="font-display text-sm text-evidence">{eyebrow}</p>}
      <HeadingTag className="mt-2 font-display text-3xl md:text-5xl">{title}</HeadingTag>
      {subtitle && <p className="mx-auto mt-4 max-w-2xl text-muted">{subtitle}</p>}
    </div>
  );
}

export { SectionHeading as default };
