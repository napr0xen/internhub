"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export function Nav({ links, children }: { links: readonly (readonly [string, string])[]; children: ReactNode }) {
  const path = usePathname();
  // The menu is open only on the page where it was opened, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  return (
    <>
      <button
        type="button"
        className="btn-quiet ml-auto lg:hidden"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpenOn(open ? null : path)}
      >
        Menu
      </button>
      <nav
        id="site-nav"
        aria-label="Main"
        className={`${open ? "flex" : "hidden"} w-full flex-col items-start gap-1 text-sm lg:flex lg:w-auto lg:flex-1 lg:flex-row lg:items-center lg:gap-5`}
      >
        {links.map(([href, text]) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
            className={`py-2 underline-offset-8 hover:text-brand ${path === href ? "text-brand underline decoration-2" : ""}`}
          >
            {text}
          </Link>
        ))}
        <span className="flex flex-col items-start gap-1 lg:ml-auto lg:flex-row lg:items-center lg:gap-5">
          {children}
        </span>
      </nav>
    </>
  );
}
