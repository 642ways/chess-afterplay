import { Chess } from "chess.js";
import { positionKey } from "./pgn";

/**
 * A small opening book of main lines. Every position along a line counts as
 * "book"; the name belongs to the position at the end of the line.
 * Extend it by adding lines; illegal lines are skipped.
 */
const LINES: [string, string][] = [
  // 1. e4 e5
  ["King's Pawn Opening", "e4"],
  ["King's Pawn Game", "e4 e5"],
  ["King's Knight Opening", "e4 e5 Nf3"],
  ["Italian Game", "e4 e5 Nf3 Nc6 Bc4"],
  ["Italian Game: Giuoco Piano", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3"],
  ["Italian Game: Giuoco Pianissimo", "e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3"],
  ["Italian Game: Main Line", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+"],
  ["Italian Game: Evans Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3"],
  ["Italian Game: Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O"],
  ["Two Knights Defense: Fried Liver Attack", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7"],
  ["Two Knights Defense: Modern Line", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6"],
  ["Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5"],
  ["Ruy Lopez: Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3"],
  ["Ruy Lopez: Berlin Defense", "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8"],
  ["Ruy Lopez: Berlin, Anti-Berlin", "e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Bc5 c3 O-O O-O d6"],
  ["Ruy Lopez: Exchange Variation", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4"],
  ["Ruy Lopez: Marshall Attack", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6"],
  ["Scotch Game", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4"],
  ["Scotch Game: Classical", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7"],
  ["Four Knights Game", "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3"],
  ["Four Knights Game: Scotch Variation", "e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5"],
  ["Petrov's Defense", "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3"],
  ["Philidor Defense", "e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7"],
  ["Vienna Game", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4"],
  ["King's Gambit Accepted", "e4 e5 f4 exf4 Nf3 g5 h4"],
  ["Bishop's Opening", "e4 e5 Bc4 Nf6 d3 c6 Nf3 d5"],
  ["Ponziani Opening", "e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4"],
  // Sicilian
  ["Sicilian Defense", "e4 c5"],
  ["Sicilian Defense: Najdorf Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3"],
  ["Sicilian Defense: Najdorf, English Attack", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e6 f3 b5"],
  ["Sicilian Defense: Najdorf, Opocensky", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O"],
  ["Sicilian Defense: Dragon Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O"],
  ["Sicilian Defense: Classical", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5 e6 Qd2 Be7 O-O-O O-O"],
  ["Sicilian Defense: Scheveningen", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 Be2 Be7 O-O O-O f4 Nc6"],
  ["Sicilian Defense: Sveshnikov", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5"],
  ["Sicilian Defense: Taimanov", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be2 a6 O-O Nf6"],
  ["Sicilian Defense: Kan", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6 O-O Qc7"],
  ["Sicilian Defense: Accelerated Dragon", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O"],
  ["Sicilian Defense: Rossolimo", "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 e5"],
  ["Sicilian Defense: Moscow Variation", "e4 c5 Nf3 d6 Bb5+ Bd7 Bxd7+ Qxd7 O-O Nc6 c3 Nf6"],
  ["Sicilian Defense: Alapin", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6"],
  ["Sicilian Defense: Alapin, 2...d5", "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6"],
  ["Sicilian Defense: Closed", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6"],
  ["Sicilian Defense: Smith-Morra Gambit", "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O"],
  ["Sicilian Defense: Grand Prix Attack", "e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6"],
  // French, Caro-Kann, others vs e4
  ["French Defense", "e4 e6 d4 d5"],
  ["French Defense: Advance Variation", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3"],
  ["French Defense: Winawer", "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7"],
  ["French Defense: Classical", "e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7"],
  ["French Defense: Steinitz", "e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3"],
  ["French Defense: Tarrasch", "e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6"],
  ["French Defense: Exchange Variation", "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3"],
  ["Caro-Kann Defense", "e4 c6 d4 d5"],
  ["Caro-Kann Defense: Classical", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7"],
  ["Caro-Kann Defense: Advance Variation", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5"],
  ["Caro-Kann Defense: Exchange Variation", "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4"],
  ["Caro-Kann Defense: Panov Attack", "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3"],
  ["Caro-Kann Defense: Two Knights", "e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3"],
  ["Scandinavian Defense", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5"],
  ["Scandinavian Defense: Modern", "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6"],
  ["Scandinavian Defense: Gubinsky-Melts", "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6"],
  ["Pirc Defense", "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O"],
  ["Pirc Defense: Austrian Attack", "e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O"],
  ["Modern Defense", "e4 g6 d4 Bg7 Nc3 d6 Be3 a6"],
  ["Alekhine Defense", "e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O"],
  ["Owen Defense", "e4 b6 d4 Bb7 Bd3 e6 Nf3"],
  ["Nimzowitsch Defense", "e4 Nc6 d4 d5 e5 Bf5"],
  // 1. d4
  ["Queen's Pawn Opening", "d4"],
  ["Queen's Pawn Game", "d4 d5"],
  ["Queen's Gambit", "d4 d5 c4"],
  ["Queen's Gambit Declined", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4"],
  ["Queen's Gambit Declined: Exchange Variation", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 Qc2 Be7 e3"],
  ["Queen's Gambit Declined: Ragozin", "d4 d5 c4 e6 Nc3 Nf6 Nf3 Bb4 cxd5 exd5 Bg5"],
  ["Queen's Gambit Accepted", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6"],
  ["Slav Defense", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O"],
  ["Semi-Slav Defense", "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5"],
  ["Semi-Slav Defense: Botvinnik", "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 dxc4 e4 b5 e5 h6 Bh4 g5"],
  ["Tarrasch Defense", "d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O"],
  ["Albin Countergambit", "d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3"],
  ["London System", "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3"],
  ["London System vs King's Indian setup", "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3"],
  ["Colle System", "d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O"],
  ["Jobava London System", "d4 d5 Nc3 Nf6 Bf4 e6 e3 Bd6 Nb5"],
  ["Trompowsky Attack", "d4 Nf6 Bg5 Ne4 Bf4 c5 f3 Qa5+ c3 Nf6"],
  ["Indian Defense", "d4 Nf6"],
  ["King's Indian Defense", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7"],
  ["King's Indian Defense: Samisch", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5"],
  ["King's Indian Defense: Fianchetto", "d4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nc6 Nc3 a6"],
  ["Grunfeld Defense", "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1"],
  ["Grunfeld Defense: Russian System", "d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 dxc4 Qxc4 O-O e4"],
  ["Nimzo-Indian Defense", "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O"],
  ["Nimzo-Indian Defense: Classical", "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6"],
  ["Queen's Indian Defense", "d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7"],
  ["Bogo-Indian Defense", "d4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7 g3 Nc6"],
  ["Catalan Opening", "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6"],
  ["Benoni Defense: Modern", "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7"],
  ["Benko Gambit", "d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 g6 Nc3 Bxa6"],
  ["Dutch Defense", "d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6"],
  ["Dutch Defense: Leningrad", "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6"],
  ["Old Indian Defense", "d4 Nf6 c4 d6 Nc3 e5 Nf3 Nbd7 e4"],
  ["Budapest Gambit", "d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+"],
  // Flank openings
  ["English Opening", "c4"],
  ["English Opening: Reversed Sicilian", "c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6"],
  ["English Opening: Symmetrical", "c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6"],
  ["English Opening: Anglo-Indian", "c4 Nf6 Nc3 e6 Nf3 d5 d4 Be7"],
  ["Reti Opening", "Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O"],
  ["King's Indian Attack", "Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4 d3 Nbd7"],
  ["Zukertort Opening", "Nf3 Nf6 g3 g6 Bg2 Bg7 O-O O-O d3 d6"],
  ["Bird Opening", "f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O"],
  ["Larsen's Opening", "b3 e5 Bb2 Nc6 e3 d5 Bb5"],
  ["Hungarian Opening", "g3 d5 Bg2 Nf6 Nf3 c6 O-O"],
];

interface Book {
  positions: Set<string>;
  names: Map<string, string>;
}

let book: Book | null = null;

function build(): Book {
  const positions = new Set<string>();
  const explicit = new Map<string, string>();
  const passCount = new Map<string, number>();
  const walked: { name: string; keys: string[] }[] = [];

  for (const [name, line] of LINES) {
    const c = new Chess();
    const keys: string[] = [];
    try {
      for (const san of line.split(" ")) {
        c.move(san);
        keys.push(positionKey(c.fen()));
      }
    } catch {
      if (process.env.NODE_ENV !== "production") console.warn(`Opening line skipped: ${name}`);
      continue;
    }
    for (const k of keys) {
      positions.add(k);
      passCount.set(k, (passCount.get(k) ?? 0) + 1);
    }
    const end = keys[keys.length - 1];
    if (!explicit.has(end)) explicit.set(end, name);
    walked.push({ name, keys });
  }

  // Name the in-between positions: a position only one line passes through takes
  // that line's name; a shared one takes the deepest named position before it.
  const names = new Map(explicit);
  for (const { name, keys } of walked) {
    let last: string | undefined;
    for (const k of keys) {
      const own = explicit.get(k);
      if (own) last = own;
      else if (!names.has(k)) {
        const inferred = passCount.get(k) === 1 ? name : last;
        if (inferred) names.set(k, inferred);
      }
    }
  }
  return { positions, names };
}

function getBook(): Book {
  book ??= build();
  return book;
}

export function isBookPosition(fen: string): boolean {
  return getBook().positions.has(positionKey(fen));
}

export function openingName(fen: string): string | undefined {
  return getBook().names.get(positionKey(fen));
}
