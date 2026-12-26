import type { Classification } from "@/lib/types";

export const CLASS_META: Record<Classification, { label: string; color: string; text: string; ink: string }> = {
  brilliant: { label: "Brilliant", color: "var(--c-brilliant)", text: "var(--t-brilliant)", ink: "#06201f" },
  great: { label: "Great", color: "var(--c-great)", text: "var(--t-great)", ink: "#0b1826" },
  best: { label: "Best", color: "var(--c-best)", text: "var(--t-best)", ink: "#0f1f05" },
  excellent: { label: "Excellent", color: "var(--c-excellent)", text: "var(--t-excellent)", ink: "#0f1f05" },
  good: { label: "Good", color: "var(--c-good)", text: "var(--t-good)", ink: "#141a12" },
  book: { label: "Book", color: "var(--c-book)", text: "var(--t-book)", ink: "#1f1408" },
  inaccuracy: { label: "Inaccuracy", color: "var(--c-inaccuracy)", text: "var(--t-inaccuracy)", ink: "#261c00" },
  mistake: { label: "Mistake", color: "var(--c-mistake)", text: "var(--t-mistake)", ink: "#2a1400" },
  miss: { label: "Miss", color: "var(--c-miss)", text: "var(--t-miss)", ink: "#2b0a0e" },
  blunder: { label: "Blunder", color: "var(--c-blunder)", text: "var(--t-blunder)", ink: "#ffffff" },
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

/*
 * The symbols follow standard chess annotation (!!, !, ?!, ?, ??) so they read without
 * a legend; colour repeats the meaning, never carries it alone. They are drawn, not
 * typed: a character sits a little off centre, differently in every font.
 * Each shape is centred on 10,10 of a 20 by 20 circle.
 */
const Exclamation = ({ x = 10 }: { x?: number }) => (
  <>
    <path d={`M${x} 5.4V11.1`} strokeWidth={2.4} />
    <circle cx={x} cy={14.45} r={1.35} fill="currentColor" stroke="none" />
  </>
);

const Question = ({ x = 10 }: { x?: number }) => (
  <>
    <path d={`M${x - 2.75} 7.85a2.75 2.75 0 1 1 4.7 1.94Q${x} 11 ${x} 12`} strokeWidth={2.2} />
    <circle cx={x} cy={14.7} r={1.3} fill="currentColor" stroke="none" />
  </>
);

/** Shrinks towards the middle, for two symbols side by side. */
const small = (k: number) => `translate(10 10) scale(${k}) translate(-10 -10)`;
const check = <path d="M5.8 10.4 8.7 13.1 14.2 6.9" />;

export const SYMBOL: Record<Classification, React.ReactNode> = {
  brilliant: (
    <>
      <Exclamation x={7.9} />
      <Exclamation x={12.1} />
    </>
  ),
  great: <Exclamation />,
  best: (
    <path
      d="M10 4 11.53 8.2 15.99 8.35 12.47 11.1 13.7 15.4 10 12.9 6.3 15.4 7.53 11.1 4.01 8.35 8.47 8.2Z"
      fill="currentColor"
      strokeWidth={0.8}
    />
  ),
  excellent: check,
  good: check,
  book: <path d="M6.95 5.2H10.05a2.3 2.3 0 0 1 0 4.6H6.95M10.05 9.8H10.55a2.5 2.5 0 0 1 0 5H6.95V5.2" strokeWidth={1.9} />,
  inaccuracy: (
    <g transform={small(0.86)}>
      <Question x={7.9} />
      <Exclamation x={14.45} />
    </g>
  ),
  mistake: <Question />,
  miss: <path d="M6.8 6.8 13.2 13.2M13.2 6.8 6.8 13.2" />,
  blunder: (
    <g transform={small(0.8)}>
      <Question x={5.75} />
      <Question x={14.25} />
    </g>
  ),
};

export function ClassIcon({ cls, size = 20, title }: { cls: Classification; size?: number; title?: boolean }) {
  const m = CLASS_META[cls];
  return (
    <svg
      className="class-icon"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      style={{ background: m.color, color: m.ink }}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title ? m.label : undefined}
    >
      {SYMBOL[cls]}
    </svg>
  );
}
