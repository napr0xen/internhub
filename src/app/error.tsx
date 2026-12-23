"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap max-w-2xl py-12">
      <h1>Something went wrong</h1>
      <p className="muted mt-2">Try again. If the problem continues, reload the page.</p>
      <button className="btn mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
