import type { Classification } from "@/lib/types";

/*
 * Glyphs follow standard chess annotation (!!, !, ?!, ?, ??) so they read
 * without a legend; colour repeats the meaning, never carries it alone.
 */
export const CLASS_META: Record<Classification, { label: string; glyph: string; color: string; ink: string }> = {
  brilliant: { label: "Brilliant", glyph: "!!", color: "var(--c-brilliant)", ink: "#06201f" },
  great: { label: "Great", glyph: "!", color: "var(--c-great)", ink: "#0b1826" },
  best: { label: "Best", glyph: "★", color: "var(--c-best)", ink: "#0f1f05" },
  excellent: { label: "Excellent", glyph: "✓", color: "var(--c-excellent)", ink: "#0f1f05" },
  good: { label: "Good", glyph: "✓", color: "var(--c-good)", ink: "#141a12" },
  book: { label: "Book", glyph: "B", color: "var(--c-book)", ink: "#1f1408" },
  inaccuracy: { label: "Inaccuracy", glyph: "?!", color: "var(--c-inaccuracy)", ink: "#261c00" },
  mistake: { label: "Mistake", glyph: "?", color: "var(--c-mistake)", ink: "#2a1400" },
  miss: { label: "Miss", glyph: "×", color: "var(--c-miss)", ink: "#2b0a0e" },
  blunder: { label: "Blunder", glyph: "??", color: "var(--c-blunder)", ink: "#ffffff" },
};

export const CLASS_ORDER: Classification[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

export function ClassIcon({ cls, size = 20, title }: { cls: Classification; size?: number; title?: boolean }) {
  const m = CLASS_META[cls];
  return (
    <span
      className="class-icon"
      style={{ width: size, height: size, background: m.color, color: m.ink, fontSize: Math.round(size * (m.glyph.length > 1 ? 0.56 : 0.64)) }}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title ? m.label : undefined}
    >
      {m.glyph}
    </span>
  );
}
