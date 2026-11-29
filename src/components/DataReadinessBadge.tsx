export function DataReadinessBadge({ focusable = true }: { focusable?: boolean }) {
  return <span className="data-readiness" tabIndex={focusable ? 0 : undefined} role="img" aria-label="نیازمند داده واقعی">
    <span className="data-readiness-dot" aria-hidden="true" />
    <span className="data-readiness-tooltip" aria-hidden="true">نیازمند داده واقعی</span>
  </span>;
}
