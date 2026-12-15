function SectionHeading({ eyebrow, title, subtitle }) {
  return <div className="mb-12 text-center">
      {eyebrow && <p className="font-display text-sm text-evidence">{eyebrow}</p>}
      <h2 className="mt-2 font-display text-3xl md:text-5xl">{title}</h2>
      {subtitle && <p className="mx-auto mt-4 max-w-2xl text-muted">{subtitle}</p>}
    </div>;
}
export {
  SectionHeading as default
};
