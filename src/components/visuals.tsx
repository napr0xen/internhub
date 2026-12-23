/** Hand-drawn SVG elements shared across pages. All are server-renderable. */

export function Ring({ share, size = 44, hot, label }: { share: number; size?: number; hot?: boolean; label: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={`shrink-0 ${hot ? "text-accent" : "text-brand"}`}
    >
      <circle cx="22" cy="22" r="19" fill="none" strokeWidth="4" className="stroke-line" />
      <circle
        cx="22"
        cy="22"
        r="19"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray={`${Math.round(Math.max(0.03, Math.min(1, share)) * 100)} 100`}
        transform="rotate(-90 22 22)"
        className="ring-arc"
      />
    </svg>
  );
}

/** Countdown to a deadline: the arc is the share of 60 days still left. */
export function DeadlineRing({ deadline, size = 40 }: { deadline: string; size?: number }) {
  const days = Math.max(
    0,
    Math.round((Date.parse(deadline) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5),
  );
  const text = `${days} ${days === 1 ? "day" : "days"} left`;
  return (
    <span className="relative grid shrink-0 place-items-center" title={text}>
      <Ring share={days / 60} size={size} hot={days <= 14} label={text} />
      <span aria-hidden className="absolute text-xs font-semibold tabular-nums">
        {days > 99 ? "99+" : `${days}d`}
      </span>
    </span>
  );
}

/** A company without a logo gets its own drawn mark: the same name always draws the same lines. */
export function CompanyMark({ name, size }: { name: string; size: number }) {
  const hash = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [a, b, c] = [8 + (hash % 28), 8 + ((hash >> 5) % 28), 8 + ((hash >> 10) % 28)];
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden className="shrink-0 rounded-md">
      <rect width="44" height="44" className="fill-brand-soft" />
      <path
        d={`M-4 ${a} C 14 ${a}, 18 ${b}, 48 ${b}`}
        fill="none"
        strokeWidth="3"
        className="mark-line stroke-brand/30"
      />
      <circle cx={c} cy={c < 22 ? 37 : 7} r="3" className="fill-accent/70" />
      <text x="22" y="28.5" textAnchor="middle" className="fill-brand-dark text-lg font-semibold">
        {name.charAt(0).toUpperCase()}
      </text>
    </svg>
  );
}

/** Empty states: a route that has not reached its first station yet. */
export function EmptyRoute() {
  return (
    <svg viewBox="0 0 160 48" width="160" height="48" aria-hidden className="mx-auto mb-3">
      <path
        d="M10 36 C 40 36, 44 12, 80 12 S 120 36, 150 24"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 9"
        className="stroke-brand/50"
      />
      <circle cx="10" cy="36" r="6" className="fill-brand" />
      <circle cx="150" cy="24" r="6" strokeWidth="3" className="fill-white stroke-accent" />
    </svg>
  );
}

/** The signature route line, drawn once under the last line of the headline. */
export function RouteUnderline() {
  return (
    <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden className="absolute -bottom-3 left-0 h-4 w-full">
      <path
        d="M4 13 C 70 4, 130 18, 190 11 S 270 5, 292 9"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        pathLength="1"
        className="draw stroke-brand"
      />
      <circle cx="292" cy="9" r="5" className="arrive fill-accent" />
    </svg>
  );
}
