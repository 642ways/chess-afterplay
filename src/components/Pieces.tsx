import type { ReactNode } from "react";

/*
 * The pieces, drawn for this site in the flat style of chess books, on a 100 by 100 grid.
 */

const LOBE = "M50 67C50 53 46 41 40 34C32 26 18 28 12 39C6 51 14 64 27 71Q38 66 50 67Z";
const MIRROR = "matrix(-1 0 0 1 100 0)";
const DIAMOND = "M50 72.5l5.5 3.7-5.5 3.7-5.5-3.7z";
const TABS = "M28 73.5l6 3-6.5 3zM72 73.5l-6 3 6.5 3z";

interface Shape {
  body: ReactNode; // the parts, back to front, each with its outline
  lines?: { w?: string; b?: string }; // drawn on it in the other color, for a white and a black piece
  spots?: string; // the same, filled
  extra?: ReactNode; // lines only the black piece has, thinner
}

const SHAPES: Record<string, Shape> = {
  P: {
    body: (
      <>
        <path d="M43.5 50C43 62 36 71 28 77Q23 81 23 88H77Q77 81 72 77C64 71 57 62 56.5 50Z" />
        <path d="M42 38L30 50.5H70L58 38Z" />
        <circle cx={50} cy={29.5} r={11} />
      </>
    ),
  },
  R: {
    body: (
      <>
        <path d="M32 39H68L70 71H30Z" />
        <path d="M24 19H36V27H44V19H56V27H64V19H76V34L69 40H31L24 34Z" />
        <path d="M30 71H70L79 78V88H21V78Z" />
      </>
    ),
    lines: { b: "M33 41H67M32 71.5H68" },
  },
  N: {
    body: <path d="M56 11L60.5 21.5C75 26 83 42 83 62Q83 76 86 88H27C28 72 38 66 46 58C47.5 56.6 48.6 55.4 49.5 54.2C43 56.6 36 54 32 57L28 62L22.5 58.5L25.5 54.5L18.5 57L15.5 54.5C14.5 50 14.5 47 16 43.5C17 40 20 38 24 35.5L51 21.5Z" />,
    lines: { w: "M47.5 55C56 53 62 48 63.5 39M60.5 21.5C74 27 81.3 43 81.3 62Q81.3 76 84.3 88", b: "M46 57.5C55 54.5 61 49 62.5 40M63.5 27.5C74.5 36 78 48 78 62Q78 74 80.5 83Q75.8 74 75.8 62C75.8 48 72 36 63.5 27.5Z" },
    spots: "M41 33.5Q45.5 26.5 50.5 31.5ZM22.5 43.5a1.9 1.9 0 1 0 .1 0z",
  },
  B: {
    body: (
      <>
        <path d="M50 72C48 79 40 79 31 79C20 79 14 81 12 88H38C46 88 49 85 50 80C51 85 54 88 62 88H88C86 81 80 79 69 79C60 79 52 79 50 72Z" />
        <path d="M37 60H63L66.5 73Q50 69 33.5 73Z" />
        <path d="M50 20C58 26 74 34 74 48C74 54 70 58.5 65 61.5Q50 57 35 61.5C30 58.5 26 54 26 48C26 34 42 26 50 20Z" />
        <circle cx={50} cy={14.5} r={5.5} />
      </>
    ),
    lines: { w: "M50 35V50.5M43.5 41.5H56.5", b: "M50 35V50.5M43.5 41.5H56.5M37 62.5Q50 58.5 63 62.5M36 69.5Q50 66 64 69.5" },
  },
  Q: {
    body: (
      <>
        <path d="M14 42L30 54L36.5 22L50 51L63.5 22L70 54L86 42C78 54 74 63 73.5 71L76 88H24L26.5 71C26 63 22 54 14 42Z" />
        <circle cx={13} cy={40} r={5} />
        <circle cx={36} cy={20.5} r={5} />
        <circle cx={64} cy={20.5} r={5} />
        <circle cx={87} cy={40} r={5} />
      </>
    ),
    lines: { w: "M27 71Q50 61 73 71", b: "M29 70.5Q50 61.5 71 70.5M28 83.5H72" },
    spots: DIAMOND + TABS,
  },
  K: {
    body: (
      <>
        <path d="M50 11V30M43 17.5H57" />
        <path d="M50 28C45 31 43 35 44 39L50 54L56 39C57 35 55 31 50 28Z" />
        <path d={LOBE} />
        <path d={LOBE} transform={MIRROR} />
        <path d="M26.5 70.5Q50 61 73.5 70.5L76 88H24Z" />
      </>
    ),
    lines: { b: "M29 70.5Q50 61.5 71 70.5M28 83.5H72" },
    spots: DIAMOND + TABS,
    extra: (
      <>
        <path d="M47 65.8C46.6 53 43 42.8 37.8 36.9C31 30 20 31.6 15.2 40.6C10.4 50 16.5 61.5 29 70.5Q38 66 50 66" />
        <path d="M47 65.8C46.6 53 43 42.8 37.8 36.9C31 30 20 31.6 15.2 40.6C10.4 50 16.5 61.5 29 70.5Q38 66 50 66" transform={MIRROR} />
        <path d="M50 33C47 35 47 38 47.5 39.5L50 46L52.5 39.5C53 38 53 35 50 33Z" />
      </>
    ),
  },
};

/** A piece by its name on the board: "wK" is the white king. */
export function Piece({ name }: { name: string }) {
  const color = name[0] as "w" | "b";
  const { body, lines, spots, extra } = SHAPES[name[1]];
  const mark = color === "w" ? "#000" : "#fff";
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g fill={color === "w" ? "#fff" : "#000"} stroke="#000" strokeWidth={3}>
        {body}
      </g>
      <g fill="none" stroke={mark} strokeWidth={2.7}>
        {lines?.[color] && <path d={lines[color]} />}
        {color === "b" && extra}
      </g>
      {spots && <path d={spots} fill={mark} />}
    </svg>
  );
}
