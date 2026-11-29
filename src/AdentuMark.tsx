/** Adentu emblem: a mold (outer frame) holding a portrait (the oval). Uses currentColor so it follows the ink around it. */
export function AdentuMark({ compact, className, title }: { compact?: boolean; className?: string; title?: string }) {
  const labelled = Boolean(title);
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden={labelled ? undefined : true} role={labelled ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <g stroke="currentColor" fill="none" strokeLinecap="butt" strokeLinejoin="miter">
        <path strokeWidth={compact ? 2.4 : 2.2} d="M2 2H30V30H2Z" />
        <ellipse strokeWidth={compact ? 3.2 : 3} cx="16" cy="14" rx="6.2" ry="7.6" />
        <path strokeWidth={compact ? 2.4 : 2.2} d="M6.5 30C7.8 25.2 11.4 22.6 16 22.6C20.6 22.6 24.2 25.2 25.5 30" />
      </g>
    </svg>
  );
}
