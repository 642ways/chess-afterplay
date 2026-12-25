"use client";

import type { MouseEvent } from "react";
import { SettingsMenu } from "./SettingsMenu";

export type Page = "review" | "analysis" | "practice" | "habits";

const PAGES: { id: Page; href: string; label: string; icon: string }[] = [
  { id: "review", href: "/", label: "Review", icon: "M5 12.5l4.5 4.5L19 7" },
  { id: "analysis", href: "/analysis", label: "Analysis", icon: "M4 4h16v16H4zM12 4v16M4 12h16" },
  { id: "practice", href: "/train", label: "Practice", icon: "M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" },
  { id: "habits", href: "/habits", label: "Habits", icon: "M5 20v-7M12 20V4M19 20v-11" },
];

/**
 * The header and the menu, the same on every page. On phones the menu is a bar at the bottom.
 * onClose: leaves a review or a practice board. The menu isn't there on phones then, so this is the way out.
 * onCurrent: choosing the page you're on goes back to its start without loading it again.
 */
export function Topbar({
  current,
  onCurrent,
  onHome,
  onClose,
  closeLabel = "Close review",
}: {
  current?: Page;
  onCurrent?: () => void;
  onHome?: () => void;
  onClose?: () => void;
  closeLabel?: string;
}) {
  // Links stay links: opening one in a new tab still works.
  const instead = (go?: () => void) =>
    go &&
    ((e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go();
    });

  // Plain links on purpose: "/" and /analysis read their state from the address on load,
  // and a client-side Link would bring back the hidden page as it was left.
  return (
    <header className="topbar">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
      <a href="/" className="wordmark" aria-label="Afterplay, home" onClick={instead(onHome)}>
        Afterplay
      </a>
      <nav className="menu" aria-label="Main">
        {PAGES.map((p) => (
          <a
            key={p.id}
            href={p.href}
            className="menu-item"
            aria-current={p.id === current ? "page" : undefined}
            onClick={p.id === current ? instead(onCurrent) : p.id === "review" ? instead(onHome) : undefined}
          >
            <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d={p.icon} />
            </svg>
            {p.label}
          </a>
        ))}
      </nav>
      {onClose && (
        <button type="button" className="btn btn-quiet topbar-close" onClick={onClose}>
          {closeLabel}
        </button>
      )}
      <SettingsMenu />
    </header>
  );
}
