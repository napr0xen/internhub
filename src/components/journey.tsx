"use client";

import { useState, type KeyboardEvent } from "react";

const STOPS = [
  ["Submitted", "Your profile, email and resume go to the company you applied to."],
  ["Under review", "The company marks your application as being read, and you get a notification."],
  ["Shortlisted", "You are on the shorter list. The change is added to your application history."],
  ["Interview", "The time and place of your interview appear on your application."],
  ["Accepted", "The offer is recorded. An application can also end as rejected, or you can withdraw it."],
] as const;

/** Home page: walk the route an application takes. Companies may skip stations. */
export function Journey() {
  const [at, setAt] = useState(0);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (at + step + STOPS.length) % STOPS.length;
    setAt(next);
    (e.currentTarget.children[next + 1] as HTMLElement).focus();
  };
  return (
    <div className="rounded-xl bg-brand-dark p-5 text-white sm:p-8">
      <h2>Follow an application, stop by stop</h2>
      <p className="mt-1 text-sm text-white/75">Pick a station to see what you will see there.</p>
      <div className="journey relative mt-6 flex flex-col md:flex-row" onKeyDown={onKey}>
        <span aria-hidden className="journey-track">
          <span style={{ "--p": at / (STOPS.length - 1) } as React.CSSProperties} />
        </span>
        {STOPS.map(([name], i) => (
          <button
            key={name}
            type="button"
            aria-pressed={at === i}
            onClick={() => setAt(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}
            className="group relative flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-left text-sm focus-visible:outline-white md:flex-col md:gap-2 md:text-center"
          >
            <span
              aria-hidden
              className={`station ${i < at ? "border-accent bg-accent" : i === at ? "station-here border-accent bg-white" : "border-white/40 bg-brand-dark"}`}
            />
            <span className={at === i ? "font-semibold" : "text-white/70 group-hover:text-white"}>{name}</span>
          </button>
        ))}
      </div>
      <p key={at} aria-live="polite" className="rise mt-5 min-h-12 border-t border-white/15 pt-4">
        {STOPS[at][1]}
      </p>
    </div>
  );
}
