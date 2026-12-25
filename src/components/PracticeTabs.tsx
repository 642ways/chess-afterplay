const TRAINERS = [
  { href: "/train", label: "Openings" },
  { href: "/middlegame", label: "Middlegame" },
  { href: "/endgame", label: "Endgame" },
  { href: "/play", label: "Play" },
] as const;

/** The switch between the trainers and the practice game, above each one's list. Plain links, like the menu. */
export function PracticeTabs({ current }: { current: (typeof TRAINERS)[number]["href"] }) {
  return (
    <nav className="segmented practice-tabs" aria-label="Practice">
      {TRAINERS.map((t) => (
        <a key={t.href} href={t.href} className="segmented-item" aria-current={t.href === current ? "page" : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}
