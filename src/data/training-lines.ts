import type { TrainLine } from "@/lib/trainer";
import type { Color } from "@/lib/types";

/*
 * The built-in lines for the opening trainer: main lines a club player is likely to
 * meet, each ending where the opening does. Text in {braces} explains the move before
 * it; the last text is the plan for the middlegame. trainer.test.ts checks that every
 * line is legal and ends on your move.
 */

function line(side: Color, opening: string, id: string, name: string, text: string, plan: string): TrainLine {
  const sans: string[] = [];
  const notes: Record<number, string> = {};
  for (const [token] of text.matchAll(/\{[^}]*\}|\S+/g)) {
    if (token.startsWith("{")) notes[sans.length - 1] = token.slice(1, -1);
    else sans.push(token);
  }
  return { id, opening, name, side, sans, notes, plan };
}

export const LINES: TrainLine[] = [
  // ---------- White ----------
  line("w", "Italian Game", "italian-pianissimo", "Quiet Italian (Giuoco Pianissimo)",
    `e4 {Takes the center and opens lines for the bishop and queen.} e5
     Nf3 {Develops and attacks the pawn on e5.} Nc6
     Bc4 {Aims at f7, the weakest square next to Black's king.} Bc5
     c3 {Prepares d4 later, and gives the bishop a way back to c2.} Nf6
     d3 {Protects e4 and keeps the position solid.} d6
     O-O O-O
     Re1 {Supports e4, so the knight on b1 is free to travel.} a6
     Bb3 {Steps away before ...b5 or ...Na5 can chase the bishop.} Ba7
     h3 {Stops ...Bg4, which would pin your knight.}`,
    "Bring the b1 knight around with Nbd2, Nf1 and Ng3, where it looks at f5. When your pieces are ready, push d4 to take over the center."),
  line("w", "Italian Game", "italian-two-knights", "Two Knights, quiet 4.d3",
    `e4 e5
     Nf3 {Attacks e5.} Nc6
     Bc4 {Aims at f7.} Nf6
     d3 {Protects e4 calmly, avoiding the sharp lines after Ng5.} Be7
     O-O O-O
     Re1 {Protects e4 again.} d6
     a4 {Takes space on the queenside and makes ...b5 harder to play.}`,
    "Play c3 and Nbd2, then bring that knight to f1 and g3. Keep d4 in reserve until your pieces support it. There's no rush: you're improving pieces one at a time."),
  line("w", "Italian Game", "italian-ng5", "Two Knights, attack with 4.Ng5",
    `e4 e5
     Nf3 Nc6
     Bc4 Nf6
     Ng5 {Two pieces now attack f7, and Black can't defend it with a piece.} d5
     exd5 {Opens the bishop's path again.} Na5
     Bb5+ {A check, so Black has no time to take the bishop.} c6
     dxc6 bxc6
     Bd3 {Keeps the extra pawn, and the bishop covers e4 for your knight.} Nd5
     Nf3 {Black's queen was attacking the knight on g5. It goes back and attacks e5.} Bd6
     O-O {King safe first. You're a pawn up.}`,
    "You're a pawn ahead, but Black has quick development for it. Finish developing with Re1 and Nc3, move the d3 bishop so the d-pawn can advance, and trade pieces when you can."),
  line("w", "Ruy Lopez", "ruy-closed", "Closed main line",
    `e4 e5
     Nf3 {Attacks e5.} Nc6
     Bb5 {Puts pressure on the knight that defends e5.} a6
     Ba4 {Keeps the pressure while staying out of reach.} Nf6
     O-O {King safe. The e4 pawn can be won back if Black takes it.} Be7
     Re1 {Now e4 really is protected, so Bxc6 followed by Nxe5 is a threat.} b5
     Bb3 {Back to the diagonal that points at f7.} d6
     c3 {Prepares d4 and gives the bishop the c2 square.} O-O
     h3 {Stops ...Bg4 before you play d4.}`,
    "Push d4 to build a full pawn center. Then bring the b1 knight to d2, f1 and g3 to join an attack on the kingside. The bishop is often best on c2, pointing at h7."),
  line("w", "Ruy Lopez", "ruy-berlin-d3", "Against the Berlin, 4.d3",
    `e4 e5
     Nf3 Nc6
     Bb5 {Puts pressure on the knight that defends e5.} Nf6
     d3 {Protects e4 and avoids the early queen trade of the Berlin endgame.} Bc5
     c3 {Prepares d4, which would hit the bishop on c5.} O-O
     O-O d6
     h3 {Stops ...Bg4.}`,
    "It plays like a quiet Italian. Put the knight on d2, the rook on e1, and look for d4 when it's well supported. Keep more pieces on than Black wants: the Berlin player is hoping for trades."),
  line("w", "London System", "london-main", "Main line against ...d5",
    `d4 {Takes the center.} d5
     Bf4 {The London bishop comes out before e3 would shut it in.} Nf6
     e3 {Supports d4 and opens the way for the other bishop.} c5
     c3 {Holds d4 firmly. This triangle of pawns is the London's base.} Nc6
     Nd2 {Watches e4 and leaves f3 free for the other knight.} e6
     Ngf3 Bd6
     Bg3 {If Black takes, hxg3 opens the h-file for your rook.} O-O
     Bd3 {Points at h7, next to Black's king.}`,
    "Plant a knight on e5 and back it up with f4. With the bishop on d3 and the queen heading for f3 or h5, you have a natural attack on the kingside. If Black trades on g3, use the open h-file."),
  line("w", "London System", "london-qb6", "Against an early ...Qb6",
    `d4 d5
     Bf4 c5
     e3 {Protects d4 and frees the light-squared bishop.} Nc6
     c3 {Keeps d4 solid.} Qb6
     Qb3 {Protects b2 and offers a queen trade that suits you.} c4
     Qc2 {Steps back to a useful square, and makes ...Bf5 awkward for Black.}`,
    "Black's pawn on c4 has let go of the center, so prepare e4: Nd2, Ngf3 and Be2 first. You can also chip at c4 with b3."),
  line("w", "London System", "london-kid", "Against the King's Indian setup",
    `d4 Nf6
     Bf4 {The same first moves work here too.} g6
     e3 Bg7
     Nf3 {Develops and watches e5.} O-O
     Be2 {A modest square: on d3 the bishop could be hit by ...e5-e4.} d6
     h3 {Gives the bishop a home on h2 if Black plays ...Nh5.} Nbd7
     O-O`,
    "Black will aim for ...e5. When it comes, tuck the bishop on h2. Your play is on the queenside: c4 or a4, more space there, and rooks on the c and d files."),
  line("w", "Queen's Gambit", "qg-exchange", "Declined, Exchange Variation",
    `d4 d5
     c4 {Offers a pawn to pull Black's d-pawn away from the center.} e6
     Nc3 {More pressure on d5.} Nf6
     cxd5 {Fixes the pawn structure, so your plan becomes clear.} exd5
     Bg5 {Pins the knight that defends d5.} c6
     e3 Be7
     Bd3 {Takes the diagonal before Black's c8 bishop can use f5.} Nbd7
     Qc2 {Lines up with the bishop against h7.} O-O
     Nge2 {Leaves the f-pawn free to move, unlike Nf3.}`,
    "You have two good plans. Castle short and push f3 and e4 to roll through the center. Or play Rb1 and b4-b5 to weaken Black's c6 pawn: this is the minority attack."),
  line("w", "Queen's Gambit", "qg-accepted", "Accepted (...dxc4)",
    `d4 d5
     c4 dxc4
     Nf3 {Stops ...e5 before winning the pawn back.} Nf6
     e3 {Opens the bishop's path to c4.} e6
     Bxc4 {The pawn is back, with a well placed bishop.} c5
     O-O {King safe before the center opens.} a6
     Bb3 {Moves away before ...b5 gains time.}`,
    "You'll often get an isolated pawn on d4. That's fine: it gives you space and the e5 square for a knight. Play Nc3, Qe2 and Rd1, and look for the d5 push to open lines. Avoid trading too many pieces."),
  line("w", "Queen's Gambit", "qg-slav", "Against the Slav (...c6)",
    `d4 d5
     c4 c6
     Nf3 Nf6
     Nc3 {Adds pressure on d5.} dxc4
     a4 {Stops ...b5, so Black can't keep the pawn.} Bf5
     e3 {Now Bxc4 is coming.} e6
     Bxc4 Bb4
     O-O`,
    "Your main idea is e4, gaining space and pushing the f5 bishop back. Prepare it with Qe2, or with Nh4 to trade that bishop."),

  // ---------- Black ----------
  line("b", "Sicilian Defense", "sicilian-najdorf", "Najdorf, against Be3",
    `e4 c5 {Fights for d4 from the side, so the game isn't symmetrical.}
     Nf3 d6 {Controls e5 and prepares ...Nf6.}
     d4 cxd4 {Trades a side pawn for a center pawn.}
     Nxd4 Nf6 {Develops and attacks e4.}
     Nc3 a6 {The Najdorf move: keeps pieces off b5 and prepares ...b5.}
     Be3 e5 {Takes space and pushes the knight away from d4.}
     Nb3 Be6 {Watches d5, the square you need to control.}
     f3 Be7
     Qd2 O-O
     O-O-O Nbd7 {Heads for b6 or c5, and keeps the c-file open.}`,
    "White will push g4 and h4 at your king, so be fast on the other side: ...b5, ...b4 and a rook on c8. If you ever get ...d5 in safely, it usually solves all your problems."),
  line("b", "Sicilian Defense", "sicilian-alapin", "Against the Alapin (2.c3)",
    `e4 c5
     c3 Nf6 {Hits e4 at once. White's c3 means a knight can't defend it from there.}
     e5 Nd5 {White has no Nc3 to chase this knight.}
     d4 cxd4
     Nf3 Nc6 {Develops and adds pressure on d4 and e5.}
     cxd4 d6 {Attacks the e5 pawn, the head of White's center.}
     Bc4 Nb6 {Moves away and gains time on the bishop.}`,
    "Keep pressing White's center: trade on e5, or play ...Bg4 or ...Bf5 and ...e6. If White ends up with a lone pawn on d4, stop it with a piece on d5 and then attack it."),
  line("b", "Sicilian Defense", "sicilian-closed", "Against the Closed Sicilian",
    `e4 c5
     Nc3 Nc6 {Takes control of d4, which White has left alone.}
     g3 g6 {Your bishop will own the long diagonal.}
     Bg2 Bg7
     d3 d6
     f4 e6 {Lets the knight go to e7, where it helps stop f5.}
     Nf3 Nge7 {Keeps the g7 bishop's diagonal open.}
     O-O O-O`,
    "White attacks on the kingside, you attack on the queenside. Play ...Rb8, ...b5 and ...b4 to push the c3 knight away. A knight on d4 is strong for you. Watch for White's f5 push."),
  line("b", "Caro-Kann Defense", "caro-advance", "Advance (3.e5)",
    `e4 c6 {Prepares ...d5 with support from a pawn.}
     d4 d5 {Challenges e4.}
     e5 Bf5 {The bishop gets out before ...e6. This is the Caro's big plus over the French.}
     Nf3 e6 {Solid, and the bishop is already outside.}
     Be2 Nd7
     O-O Ne7 {Goes to g6 or c8 later, and supports f5.}`,
    "Break White's center with ...c5: that's your main plan in every Advance line. The knight from e7 can go to c6 after ...c5, or to g6 to look at e5. Keep a square ready for the bishop, such as h7 after ...h6."),
  line("b", "Caro-Kann Defense", "caro-classical", "Classical (3.Nc3)",
    `e4 c6
     d4 d5
     Nc3 dxe4 {Gives up the center for easy development.}
     Nxe4 Bf5 {Develops with an attack on the knight.}
     Ng3 Bg6
     h4 h6 {Gives the bishop an escape square before h5 traps it.}
     Nf3 Nd7 {Stops Ne5, which would hit the bishop.}
     h5 Bh7
     Bd3 Bxd3
     Qxd3 e6 {Your bishop is traded and your pawns have no weaknesses.}`,
    "Your position is solid with nothing to attack. Finish with ...Ngf6, ...Be7 and castling, then free yourself with ...c5. The h5 pawn is far from home and can become a target in an endgame."),
  line("b", "Caro-Kann Defense", "caro-exchange", "Exchange (3.exd5)",
    `e4 c6
     d4 d5
     exd5 cxd5
     Bd3 Nc6 {Develops and looks at d4.}
     c3 Nf6
     Bf4 Bg4 {Your bishop gets out before ...e6.}
     Qb3 Qd7 {Protects b7 without pulling a piece back.}`,
    "Play ...e6, ...Bd6 to trade bishops, and castle. Then use the half-open c-file and push ...b5-b4 against c3. It's the minority attack, this time for Black."),
  line("b", "French Defense", "french-advance", "Advance (3.e5)",
    `e4 e6 {Prepares ...d5.}
     d4 d5
     e5 c5 {Hits the base of White's pawn chain straight away.}
     c3 Nc6 {More pressure on d4.}
     Nf3 Qb6 {Now d4 and b2 are both under pressure.}
     a3 Nh6 {Heads for f5. If White takes on h6, ...Qxb2 is possible.}
     b4 cxd4 {Trade first, so White can't take on c5.}
     cxd4 Nf5 {A third attacker on d4.}`,
    "Everything is about d4. Keep attacking it, and play ...Bd7 and ...Rc8 to use the c-file. Later, ...f6 breaks up the front of White's chain and gives your pieces room."),
  line("b", "French Defense", "french-classical", "Classical (3.Nc3 Nf6 4.Bg5)",
    `e4 e6
     d4 d5
     Nc3 Nf6 {Attacks e4 a second time.}
     Bg5 Be7 {Breaks the pin.}
     e5 Nfd7 {Moves back, ready to support ...c5.}
     Bxe7 Qxe7 {Recaptures and develops the queen. Your c8 bishop is the piece that still needs a plan.}
     f4 O-O
     Nf3 c5 {The move you play in every French: attack d4.}`,
    "Follow with ...Nc6 and ...cxd4 or ...f6 to break White's center. On the queenside you can push ...a6 and ...b5. Your light-squared bishop is the problem piece, so look for ...b6 and ...Ba6 to trade it."),
  line("b", "French Defense", "french-tarrasch", "Tarrasch (3.Nd2)",
    `e4 e6
     d4 d5
     Nd2 Nf6 {Asks White what to do about e4.}
     e5 Nfd7
     Bd3 c5 {Attacks the base of the chain.}
     c3 Nc6 {Attacks d4 again.}
     Ne2 cxd4
     cxd4 f6 {Now the other end of the chain is under fire too.}`,
    "After exf6 Nxf6 you have open lines and active pieces. The e6 pawn can be weak, but you get ...Bd6, ...O-O and ...e5 ideas. Aim to push ...e5 to free your c8 bishop."),
  line("b", "1.e4 e5", "e5-italian", "Against the Italian",
    `e4 e5 {Takes your share of the center.}
     Nf3 Nc6 {Protects e5.}
     Bc4 Bc5 {An active square, looking at f2.}
     c3 Nf6 {Develops and attacks e4.}
     d3 d6 {Protects e5 and opens the c8 bishop's path.}
     O-O O-O
     Re1 a6 {Makes room for the bishop on a7.}
     Bb3 Ba7 {Safe from d4, and still looking at f2.}`,
    "Mirror White's ideas: bring a knight to g6 through e7, play ...h6 to stop Bg5, and offer to trade bishops with ...Be6. If White is slow, ...d5 takes over the center."),
  line("b", "1.e4 e5", "e5-ruy", "Against the Ruy Lopez",
    `e4 e5
     Nf3 Nc6
     Bb5 a6 {Asks the bishop to decide.}
     Ba4 Nf6 {Attacks e4.}
     O-O Be7 {Prepares to castle.}
     Re1 b5 {White now threatens to win e5, so push the bishop away first.}
     Bb3 d6 {Protects e5.}
     c3 O-O
     h3 Na5 {Chases the strong bishop and clears the way for the c-pawn.}
     Bc2 c5 {Takes space and fights for d4.}`,
    "Play ...Qc7 to hold e5 when White pushes d4. Your play is on the queenside and along the c-file. Bring the a5 knight back to c6 or c4 so it doesn't get stuck on the edge."),
  line("b", "1.e4 e5", "e5-scotch", "Against the Scotch",
    `e4 e5
     Nf3 Nc6
     d4 exd4
     Nxd4 Nf6 {Develops and attacks e4.}
     Nxc6 bxc6 {Take toward the center. It also supports ...d5.}
     e5 Qe7 {Pins the e-pawn to the king, so your knight is safe for now.}
     Qe2 Nd5 {A strong square in the middle.}
     c4 Nb6 {Steps away and looks at c4.}`,
    "White has more space but an awkward queen and king. Attack e5 with ...d6 or ...Qe6, and c4 with ...Ba6. Trade the e5 pawn off and your bishops become very active."),
  line("b", "King's Indian Defense", "kid-classical", "Classical main line",
    `d4 Nf6 {Stops White from playing e4 at once.}
     c4 g6 {Your bishop goes to g7, the heart of this opening.}
     Nc3 Bg7
     e4 d6 {Stops e5. You let White have the center, then attack it.}
     Nf3 O-O
     Be2 e5 {Strikes at the center.}
     O-O Nc6 {Puts pressure on d4 so White has to decide.}
     d5 Ne7 {Goes to the kingside, where you will attack.}`,
    "The center is closed, so you attack on the kingside: move the f6 knight, then push ...f5, ...f4 and ...g5. White does the same on the queenside with c5. It's a race, so don't waste moves."),
  line("b", "King's Indian Defense", "kid-samisch", "Against the Sämisch (5.f3)",
    `d4 Nf6
     c4 g6
     Nc3 Bg7 {The bishop looks down the long diagonal at d4 and beyond.}
     e4 d6
     f3 O-O
     Be3 c5 {Opens the long diagonal. If White takes on c5, your activity is worth the pawn.}
     Nge2 Nc6 {Adds pressure on d4.}`,
    "If White pushes d5, play ...Ne5, ...e6 and open lines for your g7 bishop. Queenside play with ...a6 and ...b5 goes well with it. White often castles long, so open files there."),
  line("b", "King's Indian Defense", "kid-fianchetto", "Against the Fianchetto (g3)",
    `d4 Nf6
     c4 g6
     Nf3 Bg7
     g3 O-O
     Bg2 d6 {Controls e5 and prepares your own ...e5.}
     O-O Nbd7 {Supports ...e5.}
     Nc3 e5 {Strikes at the center.}
     e4 c6 {Covers d5 and gives your queen a way out.}`,
    "A direct attack rarely works against this solid king. Play ...exd4 followed by ...Re8 and ...Nc5 to press on e4, or keep the tension with ...Qb6 or ...a5."),
  line("b", "Queen's Gambit Declined", "qgd-tartakower", "Main line (Tartakower)",
    `d4 d5
     c4 e6 {Keeps a strong pawn on d5.}
     Nc3 Nf6 {Protects d5 again.}
     Bg5 Be7 {Breaks the pin.}
     e3 O-O
     Nf3 h6 {Asks the bishop to decide, and takes the pawn off h7, where White likes to attack.}
     Bh4 b6 {Solves the problem of the c8 bishop: it goes to b7.}`,
    "Put the bishop on b7 and the knight on d7, then free yourself with ...c5. You may get hanging pawns on c5 and d5: they give you space, so keep pieces on and stay active."),
  line("b", "Queen's Gambit Declined", "qgd-exchange", "Against the Exchange",
    `d4 d5
     c4 e6
     Nc3 Nf6
     cxd5 exd5 {Opens the c8 bishop's diagonal.}
     Bg5 c6 {Supports d5.}
     e3 Be7
     Bd3 Nbd7
     Qc2 O-O
     Nf3 Re8 {Takes the half-open e-file and clears f8.}
     O-O Nf8 {Protects h7. The knight can go on to e6 or g6.}`,
    "White will push b4-b5 on the queenside. Your play is on the kingside: a knight on e4, the rook on the e-file, and pieces toward White's king. Trading the dark-squared bishops with ...Ne4 or ...Nh5 helps you."),
  line("b", "Against the London", "vs-london", "Solid setup with ...c5",
    `d4 d5
     Bf4 Nf6
     e3 c5 {Attacks d4 at once, before White is set up.}
     c3 Nc6 {More pressure on d4.}
     Nd2 e6
     Ngf3 Bd6 {Offers to trade White's best bishop.}
     Bg3 O-O`,
    "Watch the e5 square: don't let a White knight settle there for free. Play ...b6 and ...Bb7, or ...Qe7 to prepare ...e5, which frees your whole position."),
];
