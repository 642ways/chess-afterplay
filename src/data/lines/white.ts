import { line } from "./line";

/** Lines where you play White. Openings are listed in the order they first appear here. */
export const WHITE_LINES = [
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
  line("w", "Italian Game", "italian-evans", "Evans Gambit",
    `e4 e5
     Nf3 Nc6
     Bc4 Bc5
     b4 {Gives up a pawn to win time for the center.} Bxb4
     c3 {Hits the bishop and prepares d4.} Ba5
     d4 {This is what the pawn was for: a big center and open lines.} d6
     Qb3 {Queen and bishop both aim at f7.}`,
    "Play fast: castle, then use Ba3, Re1 and dxe5 to keep Black's king in the middle. You're a pawn down, so quick threats matter more than winning it back."),
  line("w", "Ruy Lopez", "ruy-open", "Open Variation (5...Nxe4)",
    `e4 e5
     Nf3 Nc6
     Bb5 a6
     Ba4 Nf6
     O-O Nxe4
     d4 {Opens the center before taking the pawn back.} b5
     Bb3 d5
     dxe5 {The pawn is back, and your e5 pawn cramps Black.} Be6
     c3 {Gives the bishop c2, so it can challenge the knight on e4.}`,
    "Push the strong knight off e4 with Nbd2 and Bc2. Then your e5 pawn gives you kingside chances, while d4 is a good square for your knight."),
  line("w", "Ruy Lopez", "ruy-exchange", "Exchange (4.Bxc6)",
    `e4 e5
     Nf3 Nc6
     Bb5 a6
     Bxc6 {Doubles Black's pawns.} dxc6
     O-O {Now Nxe5 is a real threat. Before castling, ...Qd4 would win the pawn back.} f6
     d4 {Opens the center, where Black's extra pawn is missing.} exd4
     Nxd4`,
    "Your pawns are healthier, so trades help you: most endgames are in your favor. Black has two bishops, so keep the position under control and look for f4 to use your extra kingside pawn."),
  line("w", "Scotch Game", "scotch-mieses", "Main line (4...Nf6)",
    `e4 e5
     Nf3 Nc6
     d4 {Opens the center at once.} exd4
     Nxd4 Nf6
     Nxc6 {Clears the way for e5.} bxc6
     e5 {Chases the knight.} Qe7
     Qe2 {Unpins the pawn and protects it.} Nd5
     c4 {Asks the knight to move again.} Ba6
     b3 {Protects c4, so the pin on it doesn't matter.}`,
    "You have more space. Untangle with Bb2, Nd2 and long castling, or g3 and Bg2. Watch the e5 pawn: it cramps Black, but it needs support from Bb2 or f4."),
  line("w", "Scotch Game", "scotch-classical", "Classical (4...Bc5)",
    `e4 e5
     Nf3 Nc6
     d4 exd4
     Nxd4 {Your knight takes the center.} Bc5
     Be3 {Protects the knight and lines up against the bishop on c5.} Qf6
     c3 {Protects d4 a third time.} Nge7
     Bc4 {Develops and looks at f7.}`,
    "Castle, then play Nd2 or f4 to gain space. If Black goes ...Ne5, move the bishop to e2 and prepare f4 to push the knight away."),
  line("w", "Vienna Game", "vienna-gambit", "Vienna Gambit (3.f4 d5)",
    `e4 e5
     Nc3 {Protects e4 and keeps the f-pawn free, unlike Nf3.} Nf6
     f4 {Attacks e5. This is the point of the Vienna.} d5
     fxe5 Nxe4
     Nf3 {Covers h4, so there's no nasty queen check.} Be7
     Qe2 {Asks the knight on e4 to make up its mind, and prepares to castle long.} Nxc3
     dxc3 {Opens the d-file and the way out for your c1 bishop.}`,
    "Play Bf4 and castle long, then push h4 and g4 against Black's king. Your e5 pawn takes f6 away from Black's pieces, and the knight on f3 can jump to d4 or g5."),
  line("w", "Vienna Game", "vienna-accepted", "Vienna Gambit accepted (3...exf4)",
    `e4 e5
     Nc3 Nf6
     f4 exf4
     e5 {The knight has no good square and has to go home.} Ng8
     Nf3 {Stops ...Qh4+.} d6
     d4 {A big center while Black has nothing developed.}`,
    "You're far ahead in development. Take back f4 with the bishop, play Bc4 and castle, then open the e-file or f-file against the king. Don't trade queens too early."),
  line("w", "Vienna Game", "vienna-quiet", "Quiet Vienna (3.Bc4)",
    `e4 e5
     Nc3 Nf6
     Bc4 {Watches d5 and f7.} Nc6
     d3 {Protects e4 and opens the c1 bishop's path.} Na5
     Nge2 {Lets Black have the bishop in return for a strong center.} Nxc4
     dxc4 {Now you hold the d5 square firmly.}`,
    "Your grip on d5 is worth the bishop. Castle, put a knight on d5 when it helps, and prepare f4. Keep the position closed, because Black has the two bishops."),
  line("w", "Four Knights Game", "four-knights", "Main line (4.Bb5)",
    `e4 e5
     Nf3 Nc6
     Nc3 {Simple development that protects e4.} Nf6
     Bb5 {Pressure on the knight that guards e5.} Bb4
     O-O {King safe.} O-O
     d3 {Protects e4 and opens the c1 bishop's path.} d6
     Bg5 {A pin that's hard to shake off.}`,
    "Try to get Nd5, adding to the pin on f6. If Black takes on c3, recapture with the b-pawn: you get a stronger center and can play d4 later."),
  line("w", "King's Gambit", "kings-gambit-kieseritzky", "Accepted, main line (3...g5)",
    `e4 e5
     f4 {Offers a pawn to open the f-file and pull Black away from the center.} exf4
     Nf3 {Stops ...Qh4+ and develops.} g5
     h4 {Breaks up Black's pawns before they settle.} g4
     Ne5 {Attacks g4 and f7.} Nf6
     Bc4 {Adds to the pressure on f7.} d5
     exd5 Bd6
     d4 {Holds the knight and opens the way for Bxf4.}`,
    "Win back the f4 pawn with your bishop, castle, and attack along the f-file. Your own king is open too, so count every check before you grab material."),
  line("w", "King's Gambit", "kings-gambit-modern", "Accepted, 3...d5",
    `e4 e5
     f4 exf4
     Nf3 {Stops ...Qh4+.} d5
     exd5 Nf6
     Bc4 {Develops and holds d5 for a moment.} Nxd5
     O-O {King safe, and the rook looks down the f-file at f4.}`,
    "Take on d5 or play d4, then win back the f4 pawn. With fast development and the half-open f-file, aim your pieces at f7."),

  line("w", "Against the Sicilian", "w-sic-alapin-nf6", "Alapin (2.c3), Black plays ...Nf6",
    `e4 c5
     c3 {Prepares d4, so you can recapture with a pawn.} Nf6
     e5 {Gains space and time on the knight.} Nd5
     d4 cxd4
     Nf3 {Develops first. The pawn on d4 isn't running away.} Nc6
     cxd4 d6
     Bc4 {Hits the knight on d5.} Nb6
     Bb5 {Pins the knight that attacks your center.}`,
    "Trade on d6 or let Black take on e5, then develop quickly with Nc3 and castling. With a lone d-pawn, keep pieces on and use the open lines."),
  line("w", "Against the Sicilian", "w-sic-alapin-d5", "Alapin (2.c3), Black plays ...d5",
    `e4 c5
     c3 d5
     exd5 {Draws the queen out early.} Qxd5
     d4 {Takes the center, with the c-pawn ready to recapture.} Nf6
     Nf3 e6
     Be2 {Prepares to castle quickly.} Nc6
     O-O`,
    "Gain time on the queen with c4, or with Be3, dxc5 and Nc3. If Black trades on d4 you'll have an isolated pawn: play Nc3, attack on the kingside, and look for the d5 push."),
  line("w", "Against the Sicilian", "w-sic-najdorf", "Open Sicilian, Najdorf (6.Be3)",
    `e4 c5
     Nf3 d6
     d4 {Opens the game.} cxd4
     Nxd4 Nf6
     Nc3 {Protects e4.} a6
     Be3 {The English Attack: queen to d2, castle long, then push pawns.} e5
     Nb3 Be6
     f3 {Protects e4 and supports g4.} Be7
     Qd2 O-O
     O-O-O {Kings on opposite sides: now it's a race.}`,
    "Push g4, h4 and g5 at Black's king and open lines there. Keep an eye on d5: a knight landing on it is often winning, and Black's ...d5 break is what you want to stop."),
  line("w", "Against the Sicilian", "w-sic-dragon", "Open Sicilian, Dragon (Yugoslav Attack)",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 g6
     Be3 {Lines up with the queen on d2.} Bg7
     f3 {Protects e4 and keeps a knight out of g4.} O-O
     Qd2 {Prepares Bh6 to trade the strong bishop.} Nc6
     Bc4 {Stops ...d5 and points at f7.}`,
    "Castle long, then h4-h5 to open the h-file, and Bh6 to trade the g7 bishop. Without that bishop, Black's king is in real danger. Put your bishop on b3 so it isn't hit."),
  line("w", "Against the Sicilian", "w-sic-rossolimo", "Rossolimo (3.Bb5)",
    `e4 c5
     Nf3 Nc6
     Bb5 {Avoids the big theory lines and threatens to double Black's pawns.} g6
     Bxc6 {Gives up the bishop to damage the pawns.} dxc6
     d3 {Keeps the center closed, where knights do well.} Bg7
     h3 {Stops ...Bg4, which would trade a bishop that has few good squares.}`,
    "Play it slowly: Nc3, Be3 and Qd2, with Bh6 to trade bishops. Black's doubled c-pawns can't break your center, so you can prepare play on the kingside or a3 and b4."),
  line("w", "Against the French", "w-french-advance", "Advance (3.e5), Black plays ...Qb6",
    `e4 e6
     d4 d5
     e5 {Takes space and shuts in Black's c8 bishop.} c5
     c3 {Holds d4, the base of your chain.} Nc6
     Nf3 Qb6
     a3 {Prepares b4 to relieve the pressure on d4.} Nh6
     b4 cxd4
     cxd4 Nf5
     Bb2 {Protects d4 for good.}`,
    "Your space is on the kingside. Finish developing with Nc3, Bd3 or Be2 and castle. Keep d4 protected: everything rests on it. A later g4 can chase the knight from f5."),
  line("w", "Against the French", "w-french-advance-bd7", "Advance (3.e5), Black plays ...Bd7",
    `e4 e6
     d4 d5
     e5 c5
     c3 {Protects d4.} Nc6
     Nf3 {Protects d4 again.} Bd7
     Be2 {Modest, but it keeps d4 covered by the queen. On d3 the bishop blocks it.} Nge7
     O-O`,
    "Black wants a knight on f5. Meet it with Na3 and Nc2, which protects d4, or with Bd3 and a trade. Then use your extra space on the kingside."),
  line("w", "Against the Caro-Kann", "w-caro-advance", "Advance (3.e5 Bf5)",
    `e4 c6
     d4 d5
     e5 {Takes space.} Bf5
     Nf3 {Simple development: you don't need to chase the bishop yet.} e6
     Be2 Nd7
     O-O {King safe before anything opens.} Ne7
     Nbd2 {Heads for b3, where it holds back ...c5.}`,
    "Black's plan is ...c5, so be ready: Nb3 and c3 or c4 keep your center together. Nh4 is a handy way to trade the f5 bishop."),
  line("w", "Against the Caro-Kann", "w-caro-advance-c5", "Advance (3.e5 c5)",
    `e4 c6
     d4 d5
     e5 c5
     dxc5 {Takes the pawn. Black has spent two moves on the c-pawn.} e6
     Be3 {Protects c5 for now, so winning it back takes time.} Nd7
     Bb5 {Pins the knight that wants to take on c5.} Qc7
     Nf3`,
    "You don't have to keep the extra pawn. Castle, and let Black spend time taking it back while you develop. A knight on d4 and pressure on the queenside give you an easy game."),
  line("w", "Against the Scandinavian", "w-scandi-qa5", "Main line (3...Qa5)",
    `e4 d5
     exd5 Qxd5
     Nc3 {Develops with an attack on the queen.} Qa5
     d4 {Takes the center.} Nf6
     Nf3 Bf5
     Bc4 {An active square, looking at f7.} e6
     Bd2 {Sets up a hidden threat: the knight can jump and uncover an attack on the queen.}`,
    "Look for Nd5 or Ne4, which opens the bishop's attack on the queen. Then Qe2 and castling long gives you quick play in the center."),
  line("w", "Against the Scandinavian", "w-scandi-qd6", "Modern line (3...Qd6)",
    `e4 d5
     exd5 Qxd5
     Nc3 {Gains time on the queen.} Qd6
     d4 Nf6
     Nf3 {Watches e5.} a6
     g3 {Prepares Bf4, hitting the queen with the bishop protected.}`,
    "Play Bg2 or Bf4 and castle. You're ahead in development, so Ne5 and quick rook moves to the center are strong before Black finishes setting up."),
  line("w", "Against the Scandinavian", "w-scandi-nf6", "Black plays 2...Nf6",
    `e4 d5
     exd5 Nf6
     d4 {Doesn't cling to the d5 pawn: develops and takes the center.} Nxd5
     Nf3 g6
     c4 {Pushes the knight away and gains space.} Nb6
     Nc3 Bg7
     h3 {Stops ...Bg4, which would attack your center through the knight.}`,
    "You have a broad center. Support it with Be3, Qd2 and Rd1, and don't push it too early. If Black plays ...e5 or ...c5, be ready with d5."),
  line("w", "Against the Pirc", "w-pirc-classical", "Classical (4.Nf3)",
    `e4 d6
     d4 {Take the whole center: Black lets you.} Nf6
     Nc3 {Protects e4.} g6
     Nf3 Bg7
     Be2 {Quiet and solid.} O-O
     O-O c6
     a4 {Stops ...b5, Black's main source of play.}`,
    "You have more space, so avoid hurried trades. Play Re1, h3 and Bf4 or Be3, and meet ...e5 calmly. The e5 push for you is strong when it's well prepared."),
  line("w", "Against Alekhine's Defense", "w-alekhine", "Modern (4.Nf3)",
    `e4 Nf6
     e5 {Chases the knight and gains space.} Nd5
     d4 d6
     Nf3 {Supports e5 without overreaching.} Bg4
     Be2 {Breaks the pin.} e6
     O-O Be7
     c4 {Gains more time on the knight.} Nb6
     h3 {Asks the bishop to decide.}`,
    "Keep your center together with Nc3 and Be3. Taking on d6 at the right moment leaves you with more space. A d5 push can open the game when Black is behind."),
  line("w", "Against the Petroff", "w-petroff", "Nimzowitsch Attack (5.Nc3)",
    `e4 e5
     Nf3 Nf6
     Nxe5 {Takes the pawn. Black gets it back in a moment.} d6
     Nf3 Nxe4
     Nc3 {Offers a trade that speeds up your development.} Nxc3
     dxc3 {Opens lines for both bishops and the queen.} Be7
     Be3 O-O
     Qd2 {Prepares to castle long.} Nd7
     O-O-O`,
    "Your king is on the queenside and Black's is on the kingside, so push h4 and h5 and attack. Your pieces come out faster than Black's."),
  line("w", "Against Philidor's Defense", "w-philidor", "Exchange line (3...exd4)",
    `e4 e5
     Nf3 d6
     d4 {Opens the center while Black's bishop is shut in.} exd4
     Nxd4 Nf6
     Nc3 {Protects e4.} Be7
     Bf4 {Prepares queen to d2 and castling long.} O-O
     Qd2`,
    "Castle long, then push f3, g4 and h4 at Black's king. You have more space and an easy plan. Watch for Black's ...d5, which frees the position."),

  line("w", "Queen's Gambit", "qg-albin", "Against the Albin (2...e5)",
    `d4 d5
     c4 e5
     dxe5 {Takes the pawn. Black gets a strong-looking pawn on d4 in return.} d4
     Nf3 {Develops and attacks d4. Avoid the natural e3, which walks into a trap.} Nc6
     g3 {The bishop will be excellent on the long diagonal.} Bg4
     Bg2 Qd7
     O-O`,
    "Attack Black's d4 pawn with Nbd2 and Nb3, and start b4 and Qa4 against the king if Black castles long. Your bishop on g2 helps on the queenside. You're a pawn up."),
  line("w", "Catalan Opening", "catalan-open", "Open Catalan (...dxc4)",
    `d4 Nf6
     c4 e6
     g3 {The bishop on g2 is the whole idea: it presses all the way to b7.} d5
     Bg2 Be7
     Nf3 O-O
     O-O dxc4
     Qc2 {Goes after the pawn calmly.} a6
     Qxc4 b5
     Qc2 {Stays on the c-file, holding back ...c5.}`,
    "Stop Black from freeing the position with ...c5. Use the c-file and the long diagonal, put a rook on c1 or d1, and Bg5 or Bd2 to make Black's development awkward."),
  line("w", "Catalan Opening", "catalan-closed", "Closed Catalan (...c6)",
    `d4 Nf6
     c4 e6
     g3 d5
     Bg2 {Puts lasting pressure on d5.} Be7
     Nf3 O-O
     O-O c6
     Qc2 {Protects c4 and supports e4.} Nbd7
     Nbd2 {Prepares e4, and can recapture on c4.}`,
    "Your main break is e4, opening the long diagonal for the bishop. Prepare it with b3, Bb2 and Rd1. If Black never breaks with ...c5 or ...b5, you squeeze with space."),
  line("w", "Trompowsky Attack", "trompowsky", "Main line (2...Ne4)",
    `d4 Nf6
     Bg5 {Asks a question on move two, before Black is ready.} Ne4
     Bf4 {Keeps the bishop. The knight on e4 can be chased later.} d5
     e3 c5
     Bd3 {Challenges the knight.} Nf6
     c3`,
    "You have a good London setup, and Black has spent extra moves on the knight. Play Nd2, Ngf3 and h3, then a knight to e5 or a break with e4."),
  line("w", "Jobava London", "jobava", "Main line (3...c5)",
    `d4 d5
     Nc3 {Different from the normal London: the knight eyes b5.} Nf6
     Bf4 {Together with Nb5, this attacks c7.} c5
     e3 cxd4
     exd4 {Opens the e-file for your rook later.} a6
     Nf3`,
    "Put a knight on e5, the bishop on d3, and castle short. You get easy kingside play. Black's ...Bg4 can be annoying, so h3 is often useful."),
  line("w", "Colle System", "colle", "Main line (dxc5 and e4)",
    `d4 d5
     Nf3 Nf6
     e3 {Looks quiet, but e4 is coming.} e6
     Bd3 {Points at h7 and supports e4.} c5
     c3 {Keeps the center solid.} Nc6
     Nbd2 {Supports e4 again.} Bd6
     O-O O-O
     dxc5 {Clears the way for e4 without leaving a weak pawn on d4.} Bxc5
     e4`,
    "The e4 push wakes up your pieces. If Black trades, you get open lines at the king; if not, e5 gains space and chases the knight. Qe2 supports everything."),
  line("w", "Against the King's Indian", "w-kid-bayonet", "Classical, Bayonet Attack (9.b4)",
    `d4 Nf6
     c4 g6
     Nc3 Bg7
     e4 {Take the full center.} d6
     Nf3 O-O
     Be2 e5
     O-O {Keep the tension. Taking on e5 only helps Black.} Nc6
     d5 {Closes the center and gains space.} Ne7
     b4 {Starts your queenside attack at once: c5 is next.}`,
    "It's a race. Push c5 and open the c-file, while Black attacks with ...f5. Your rook belongs on the e-file or c-file, and a knight on e6 can wreck Black's attack."),
  line("w", "Against the Grünfeld", "w-grunfeld", "Exchange, 8.Rb1",
    `d4 Nf6
     c4 g6
     Nc3 d5
     cxd5 Nxd5
     e4 {Takes the whole center, which Black will now attack.} Nxc3
     bxc3 {Supports d4.} Bg7
     Nf3 c5
     Rb1 {Leaves the long diagonal and attacks b7.} O-O
     Be2 {Simple development, and ready to castle.}`,
    "Your strong center is your weapon: hold d4, then push d5 when it's supported. The a-pawn can be given up for time, because Black's queen ends up far away after taking it."),
  line("w", "Against the Nimzo-Indian", "w-nimzo", "Rubinstein (4.e3)",
    `d4 Nf6
     c4 e6
     Nc3 Bb4
     e3 {Solid: develop first, and break the pin later.} O-O
     Bd3 {The most active square.} d5
     Nf3 c5
     O-O {King safe before the center opens.}`,
    "Play a3 to ask the bishop, and take back on c3 with the b-pawn. With a strong center and two bishops, prepare e4. If Black takes on c4, your bishop gets a good diagonal."),
  line("w", "Against the Queen's Indian", "w-qid", "Main line (4.g3 Ba6)",
    `d4 Nf6
     c4 e6
     Nf3 {Avoids the Nimzo, so Black goes ...b6 instead.} b6
     g3 {Meets the coming bishop on the same diagonal.} Ba6
     b3 {Protects c4.} Bb4+
     Bd2 Be7
     Bg2`,
    "Castle, then fight for the e4 square with Bc3 and Nbd2. The usual break is e4, taking the center. Black is solid, so improve your pieces before you push."),
  line("w", "Against the Benoni", "w-benoni", "Modern Benoni (h3 and Bd3)",
    `d4 Nf6
     c4 c5
     d5 {Gains space. This pawn cramps Black for the whole game.} e6
     Nc3 exd5
     cxd5 d6
     e4 g6
     Nf3 Bg7
     h3 {Stops ...Bg4, which would trade Black's worst piece.} O-O
     Bd3 {Protects e4 and prepares to castle.}`,
    "Your extra center pawn wants to push: e5 is the break to prepare. Black plays on the queenside with ...b5, so a4 slows that down. Nd2-c4 puts pressure on d6."),
  line("w", "Against the Benko Gambit", "w-benko", "Accepted (Kxf1 line)",
    `d4 Nf6
     c4 c5
     d5 b5
     cxb5 a6
     bxa6 {Takes the second pawn. Black gets open files for it.} g6
     Nc3 Bxa6
     e4 {Takes the center and doesn't fear the bishop trade.} Bxf1
     Kxf1 {You lose castling, but you'll walk the king to g2.} d6
     Nf3 Bg7
     g3 {Makes a safe home for the king on g2.}`,
    "Play Kg2, Re1 and h3 and hold everything together. Black presses on the a and b files, so protect a2 and b2 early. The longer the game goes, the more your extra pawn counts."),
  line("w", "Against the Budapest Gambit", "w-budapest", "Main line (4.Bf4)",
    `d4 Nf6
     c4 e5
     dxe5 {Take it. Black will spend time winning it back.} Ng4
     Bf4 {Protects e5 and develops.} Nc6
     Nf3 Bb4+
     Nbd2 {Keeps the pawns healthy.} Qe7
     e3 {Solid, and it lets the other bishop out.}`,
    "Let Black take back on e5, then play Be2 and castle. A move like a3 wins the bishop pair, and you have more space on the queenside with b4 and c5."),
  line("w", "Against the Dutch", "w-dutch-leningrad", "Leningrad (...g6)",
    `d4 f5
     g3 {The bishop on g2 takes aim at the squares Black's f-pawn left behind.} Nf6
     Bg2 g6
     Nf3 Bg7
     O-O O-O
     c4 {Takes space in the center.} d6
     Nc3 {Watches d5 and e4, the two squares you want.}`,
    "Play d5 to gain space and make e6 a weak square, then bring a knight toward it. The e4 break opens the game while Black's king is a little loose."),
  line("w", "Against the Dutch", "w-dutch-stonewall", "Stonewall (...d5 and ...e6)",
    `d4 f5
     g3 Nf6
     Bg2 {Strong on the long diagonal.} e6
     Nf3 d5
     O-O Bd6
     c4 {Presses on d5.} c6
     b3 {Prepares Ba3 to trade Black's good bishop.}`,
    "Black's pawns leave a hole on e5: put a knight there. Trade the dark-squared bishops with Ba3, because Black's other bishop is bad. The f3 and e4 plan opens the position."),

  line("w", "King's Indian Attack", "kia", "Against a French-style setup",
    `Nf3 {You can use this same setup against almost anything.} d5
     g3 Nf6
     Bg2 e6
     O-O {King safe first, center later.} Be7
     d3 O-O
     Nbd2 {Supports e4.} c5
     e4 {The key move of the whole system.} Nc6
     Re1 {Backs up e5.}`,
    "Push e5 to take space, then bring pieces to the kingside: Nf1, h4 and Bf4, with the queen joining later. Black plays on the queenside, so it's a race you know well."),
  line("w", "English Opening", "english-reversed", "Reversed Sicilian (1...e5)",
    `c4 {Controls d5 from the side.} e5
     Nc3 Nf6
     Nf3 {Attacks e5.} Nc6
     g3 {The bishop will press on the long diagonal.} d5
     cxd5 Nxd5
     Bg2 Nb6
     O-O Be7
     d3`,
    "It's a Sicilian with an extra move for you. Use the half-open c-file, expand with a3 and b4, and put a knight on c5 if you can. Your g2 bishop supports all of it."),
  line("w", "English Opening", "english-symmetrical", "Symmetrical (1...c5)",
    `c4 c5
     Nc3 {Adds a second piece to the fight for d5.} Nc6
     g3 {Both sides prepare the long diagonal.} g6
     Bg2 Bg7
     Nf3 Nf6
     O-O O-O
     d4 {You move first, so you get to open the center first.}`,
    "After the trade on d4 you'll have more space. Put a rook on d1, the queen on d3 or a4, and look at Nd5. If Black copies you, use your extra move to act first."),
  line("w", "Réti Opening", "reti", "Main line (2.c4 e6)",
    `Nf3 {Controls the center without showing your plan.} d5
     c4 {Attacks d5 from the side.} e6
     g3 Nf6
     Bg2 {Joins the pressure on d5.} Be7
     O-O O-O
     b3 {The second bishop will have a long diagonal too.}`,
    "Put the bishop on b2, then e3, Nc3 and Qe2. Take on d5 when it opens the c-file for you. Playing d4 later often leads to a good Queen's Gambit."),
  line("w", "Italian Game", "italian-center", "Center attack (5.d4)",
    `e4 e5
     Nf3 Nc6
     Bc4 {Aims at f7.} Bc5
     c3 {Prepares d4.} Nf6
     d4 {Takes the center and attacks the bishop at the same time.} exd4
     cxd4 Bb4+
     Bd2 {Blocks the check and offers a trade.} Bxd2+
     Nbxd2 {Takes back and protects e4.} d5
     exd5 Nxd5
     Qb3 {Queen and bishop both press on the knight on d5.} Nce7
     O-O`,
    "You have open lines and active pieces, Black has a target on d4. Put rooks on e1 and c1, a knight on e4 or e5, and keep the pieces on. In an endgame the lone d4 pawn becomes a weakness."),
  line("w", "Italian Game", "italian-fried-liver", "Fried Liver Attack (5...Nxd5)",
    `e4 e5
     Nf3 Nc6
     Bc4 Nf6
     Ng5 {Two pieces attack f7.} d5
     exd5 Nxd5
     Nxf7 {Gives the knight to pull the king into the open.} Kxf7
     Qf3+ {Checks the king and attacks d5 a second time.} Ke6
     Nc3 {The knight on d5 is pinned to the king, so attack it again.} Ncb4
     O-O {Your king is safe, theirs isn't.} c6
     d4 {Opens the center while the black king stands in it.}`,
    "You gave a knight for a pawn and an attack, so keep the pieces on and open lines: Re1, dxe5 and Bg5. Every check and every attack on d5 helps. Black does better with 5...Na5, which is another line here."),
  line("w", "Italian Game", "italian-traxler", "Traxler Counterattack (4...Bc5)",
    `e4 e5
     Nf3 Nc6
     Bc4 Nf6
     Ng5 {Attacks f7. Black ignores it here and sets a trap.} Bc5
     Bxf7+ {Safer than Nxf7, which lets Black start an attack with ...Bxf2+.} Ke7
     Bb3 {Steps back with an extra pawn. Black can't castle any more.} Rf8
     O-O {King safe before anything else.}`,
    "You're a pawn up and Black's king is stuck in the center. Play d3, Nc3 and Be3 to trade the bishop on c5, which is Black's best attacker. Bring the g5 knight back to f3 when it's attacked."),
  line("w", "Ruy Lopez", "ruy-anti-marshall", "Black castles early (8.h3)",
    `e4 e5
     Nf3 Nc6
     Bb5 a6
     Ba4 Nf6
     O-O Be7
     Re1 b5
     Bb3 O-O
     h3 {Avoids the Marshall Attack: after c3 Black gives a pawn with ...d5 for a strong attack.} Bb7
     d3 {Protects e4, which the bishop on b7 looks at from behind the knight.} d6
     a3 {Gives your bishop a square on a2, away from ...Na5.}`,
    "A calm game with all the pieces on. Bring the knight round with Nc3 or Nbd2, keep the bishop on a2 pointing at f7, and look for a good moment to play d4."),
  line("w", "Ruy Lopez", "ruy-steinitz", "Steinitz Defense (3...d6)",
    `e4 e5
     Nf3 Nc6
     Bb5 d6
     d4 {Hits e5 while the knight that protects it is pinned.} Bd7
     Nc3 {Protects e4 and develops.} Nf6
     O-O Be7
     Re1 {With e4 safe, you threaten Bxc6 and then dxe5, winning a pawn.} exd4
     Nxd4 {Your knight stands well in the center.}`,
    "You have more space and freer pieces. Take on c6 when it suits you, develop the c1 bishop, and put a rook on d1. Don't rush: Black is short of room, so avoid trades that help."),
  line("w", "Ruy Lopez", "ruy-schliemann", "Schliemann Gambit (3...f5)",
    `e4 e5
     Nf3 Nc6
     Bb5 f5
     d3 {Holds the center calmly instead of grabbing pawns.} fxe4
     dxe4 Nf6
     O-O {King safe first: the open f-file helps Black.} Bc5
     Qd3 {Protects e4 and gets ready for Qc4, which would stop Black from castling.}`,
    "Play Qc4 to keep the king in the center, then Nc3 and Bg5 or Be3. Black's kingside is a little loose without the f-pawn, and you can use the d5 square."),
  line("w", "Ruy Lopez", "ruy-classical", "Classical Defense (3...Bc5)",
    `e4 e5
     Nf3 Nc6
     Bb5 Bc5
     c3 {Prepares d4 with an attack on the bishop.} Nf6
     O-O O-O
     d4 {Takes the center and makes the bishop move.} Bb6
     Bg5 {Pins the knight to the queen.}`,
    "Keep your center together. Re1 protects e4, Nbd2 develops, and a4 can bother the bishop on b6. If Black plays ...h6 and ...g5, the pawns in front of the king get weak."),
  line("w", "Scotch Game", "scotch-gambit", "Scotch Gambit (4.Bc4)",
    `e4 e5
     Nf3 Nc6
     d4 {Opens the center at once.} exd4
     Bc4 {Develops first. Taking back on d4 can wait.} Nf6
     e5 {Attacks the knight.} d5
     Bb5 {Your bishop was attacked, so it moves and pins the knight.} Ne4
     Nxd4 {Wins the pawn back and attacks c6 a second time.} Bd7
     Bxc6 {Leaves Black with doubled pawns.} bxc6
     O-O`,
    "Play f3 to push the knight away from e4, then f4 to support e5. A knight on b3 or the bishop on e3 fights for c5 and d4, the squares Black wants."),
  line("w", "Danish Gambit", "danish", "Accepted (5...d5)",
    `e4 e5
     d4 exd4
     c3 {Offers a pawn for quick development.} dxc3
     Bc4 {And a second one.} cxb2
     Bxb2 {Both bishops now aim at the kingside. That's what two pawns bought you.} d5
     Bxd5 Nf6
     Bxf7+ {When the king takes, nothing protects the queen on d8.} Kxf7
     Qxd8 Bb4+
     Qd2 {Black wins the queen back this way, so give it back on your terms.} Bxd2+
     Nxd2`,
    "Black's best answer leads to an even endgame: you have a strong pawn on e4, Black has more pawns on the queenside. Play Ngf3, O-O and use the open files. If Black keeps both pawns instead of 5...d5, attack f7 with Nf3, O-O and Qb3."),
  line("w", "Ponziani Opening", "ponziani", "Main line (3...Nf6)",
    `e4 e5
     Nf3 Nc6
     c3 {Prepares d4 with a pawn behind it.} Nf6
     d4 {Takes the center.} Nxe4
     d5 {Chases the knight that protects e5.} Ne7
     Nxe5 Ng6
     Qd4 {Attacks the knight on e4 and protects your own.} Qf6
     Qxe4 {Each side wins a knight.} Qxe5
     Qxe5+ Nxe5
     Nd2 {Develops, and can go to f3 or e4.}`,
    "The queens are off and the game is even, with a bit more space for you. Play Nf3 to trade or push the knight on e5, develop the f1 bishop, and castle. The pawn on d5 makes it harder for Black to get out."),
  line("w", "Bishop's Opening", "bishops-opening", "Main line (2...Nf6 3.d3 c6)",
    `e4 e5
     Bc4 {Aims at f7 and keeps Black's Petroff off the board.} Nf6
     d3 {Protects e4.} c6
     Nf3 {Attacks e5.} d5
     Bb3 {Keeps the pressure on d5.} Bd6
     Nc3 {A third attacker on d5: pawn, bishop and knight.}`,
    "Black has a big center, so make it hard to hold. Bg5 pins a defender of d5, and after exd5 the e5 pawn becomes a target for Re1. Castle soon."),
  line("w", "Against the Sicilian", "w-sic-morra", "Smith-Morra Gambit (2.d4)",
    `e4 c5
     d4 cxd4
     c3 {Offers a pawn for open lines.} dxc3
     Nxc3 {You're ahead in development straight away.} Nc6
     Nf3 d6
     Bc4 {Aims at f7 and e6.} e6
     O-O Nf6
     Qe2 {Clears d1 for the rook and supports e5.} Be7
     Rd1 {Faces the queen on d8, so e5 becomes a threat.}`,
    "Put the other rook on c1 and the bishop on f4 or e3. Your trump is the push e5, when the d6 pawn is pinned to the queen. Keep the pieces on: trades make the missing pawn count."),
  line("w", "Against the Sicilian", "w-sic-closed", "Closed Sicilian (2.Nc3 and g3)",
    `e4 c5
     Nc3 {Keeps the center closed for now.} Nc6
     g3 g6
     Bg2 {Protects e4 and looks down the long diagonal.} Bg7
     d3 d6
     f4 {Gains space on the side where you'll attack.} e6
     Nf3 Nge7
     O-O O-O
     Be3 {Supports a later d4 and looks at c5.}`,
    "Your play is on the kingside: Bf2 or Qd2, then g4 and f5. Black pushes the b-pawn on the other side. Keep an eye on the d4 square, where Black wants a knight."),
  line("w", "Against the Sicilian", "w-sic-grand-prix", "Grand Prix Attack (2.Nc3 and f4)",
    `e4 c5
     Nc3 Nc6
     f4 {Grabs space on the kingside early.} g6
     Nf3 Bg7
     Bb5 {Ready to trade for the knight on c6.} Nd4
     O-O {Gets the king safe and lets Black take the bishop.} Nxb5
     Nxb5 d5
     exd5 a6
     Nc3 {Goes back and protects d5.}`,
    "Black gets the d5 pawn back with ...Nf6 and ...Nxd5. Use your lead in development: play d4 to open the center, Re1 on the open file, and a knight to e5."),
  line("w", "Against the Sicilian", "w-sic-sveshnikov", "Open Sicilian, Sveshnikov (7.Nd5)",
    `e4 c5
     Nf3 Nc6
     d4 cxd4
     Nxd4 Nf6
     Nc3 e5
     Ndb5 {Looks at d6, the square Black just weakened.} d6
     Nd5 {The simple way: trade before Black gets ...a6 and ...b5.} Nxd5
     exd5 {Takes back and attacks the knight.} Nb8
     c4 {Holds d5 and prepares to advance.} Be7
     Be2 O-O
     O-O`,
    "You have more pawns on the queenside, Black has more on the kingside. Push b4 and c5 to make a passed pawn. Meet ...f5 with f3 or f4 so Black's pawns don't roll."),
  line("w", "Against the Sicilian", "w-sic-taimanov", "Open Sicilian, Taimanov (6.Be3)",
    `e4 c5
     Nf3 e6
     d4 cxd4
     Nxd4 Nc6
     Nc3 Qc7
     Be3 {Protects the knight on d4.} a6
     Qd2 {Clears the way for long castling.} Nf6
     O-O-O Bb4
     f3 {Protects e4 and gets g4 ready.}`,
    "Push g4 and g5 to chase the knight from f6. If Black takes on c3, taking with the queen or pawn is fine. A knight trade on c6 can open the d-file for your rook."),
  line("w", "Against the Sicilian", "w-sic-accelerated", "Accelerated Dragon (Maróczy Bind)",
    `e4 c5
     Nf3 Nc6
     d4 cxd4
     Nxd4 g6
     c4 {The Maróczy Bind: pawns on c4 and e4 stop ...d5 for a long time.} Bg7
     Be3 {Protects the knight from the bishop on g7.} Nf6
     Nc3 O-O
     Be2 {Watches g4, so ...Ng4 can't bother the e3 bishop.} d6
     O-O`,
    "You have more space, so avoid trades and squeeze. Play Rc1, f3 and Qd2, then Nd5 at the right moment. Black wants ...b5 or ...f5, so keep both under control."),
  line("w", "Against the Sicilian", "w-sic-kan", "Open Sicilian, Kan (5.Bd3)",
    `e4 c5
     Nf3 e6
     d4 cxd4
     Nxd4 a6
     Bd3 {Protects e4 and leaves the b1 knight free to choose.} Nf6
     O-O Qc7
     Qe2 {Supports e4 and prepares e5.} d6
     c4 {Takes more space and controls d5.}`,
    "Finish with Nc3, Be3 and rooks on c1 and d1. You have the center, Black has a solid shell. Look for f4 and e5, or a slow squeeze with b4."),
  line("w", "Against the Sicilian", "w-sic-scheveningen", "Open Sicilian, Scheveningen (6.Be3)",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 e6
     Be3 {Supports the knight on d4.} Be7
     f3 {Protects e4 and prepares g4.} O-O
     Qd2 Nc6
     O-O-O {Kings on opposite sides, so both of you will attack.}`,
    "Go straight for the king with g4, h4 and g5. Every pawn move there gains time when it hits the f6 knight. On your own side keep Kb1 ready, and don't move the pawns in front of your king."),
  line("w", "Against the Sicilian", "w-sic-classical", "Open Sicilian, Classical (Richter-Rauzer)",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 Nc6
     Bg5 {Threatens to double Black's f-pawns.} e6
     Qd2 {Prepares to castle long.} Be7
     O-O-O {The rook lines up against d6.} O-O
     f4 {Takes space and prepares e5.}`,
    "The pawn on d6 is the target: your queen and rook already face it. Trade on c6 or push e5 when it hits a pinned piece. Black attacks with ...a6 and ...b5, so be quick."),
  line("w", "Against the Sicilian", "w-sic-moscow", "Moscow (3.Bb5+)",
    `e4 c5
     Nf3 d6
     Bb5+ {Trades bishops and avoids the sharpest Sicilians.} Bd7
     Bxd7+ Qxd7
     c4 {Your light-squared bishop is gone, so pawns can go on light squares.} Nc6
     Nc3 {More control over d5.} g6
     d4 {Opens the center with more space for you.} cxd4
     Nxd4`,
    "It's like the Maróczy Bind without the light-squared bishops. Castle, then play Be3, f3 and Rc1. A knight on d5 is strong, and Black has trouble finding a pawn break."),
  line("w", "Against the French", "w-french-tarrasch", "Tarrasch (3.Nd2)",
    `e4 e6
     d4 d5
     Nd2 {Protects e4 and avoids the pin with ...Bb4.} Nf6
     e5 {Takes space and pushes the knight back.} Nfd7
     Bd3 c5
     c3 {Holds d4.} Nc6
     Ne2 {Leaves f3 free for the other knight.} cxd4
     cxd4 f6
     exf6 {Black was going to break the chain, so take it apart yourself.} Nxf6
     O-O`,
    "The e6 pawn and the e5 square are your targets. Bring the d2 knight to f3, play Bf4 to trade Black's good bishop, and put a rook on e1."),
  line("w", "Against the French", "w-french-winawer", "Winawer, Poisoned Pawn (7.Qg4)",
    `e4 e6
     d4 d5
     Nc3 Bb4
     e5 {Takes space.} c5
     a3 {Makes the bishop decide.} Bxc3+
     bxc3 Ne7
     Qg4 {Black's dark-squared bishop is gone, so g7 is weak.} Qc7
     Qxg7 Rg8
     Qxh7 cxd4
     Ne2 {Guards c3 and blocks a check on the e-file.}`,
    "You get a passed h-pawn, Black gets quick play in the center. Hold e5 with f4, bring the queen back to d3, and push the h-pawn when you can. Your king usually stays put, so watch the open c-file."),
  line("w", "Against the French", "w-french-classical", "Classical (3...Nf6 4.e5)",
    `e4 e6
     d4 d5
     Nc3 {Protects e4 and develops.} Nf6
     e5 Nfd7
     f4 {Supports e5.} c5
     Nf3 {Supports d4.} Nc6
     Be3 cxd4
     Nxd4 Bc5
     Qd2 {Protects the bishop on e3 and prepares to castle long.}`,
    "Castle long and play h4 and Rh3 to bring the rook over. Your pawns on e5 and f4 give you the kingside. Black wants to trade on d4, so take back with the bishop to keep d4 firm."),
  line("w", "Against the French", "w-french-exchange", "Exchange (3.exd5)",
    `e4 e6
     d4 d5
     exd5 {A simple way to an open game.} exd5
     Nf3 Nf6
     Bd3 {Develops and looks at h7.} Bd6
     O-O O-O
     Bg5 {Pins the knight to the queen.}`,
    "The position is symmetrical, but you're a move ahead. Play Nc3 or c3 and Nbd2, a rook to e1, and use the pin. The e-file is the only open file, so don't let Black take it."),
  line("w", "Against the French", "w-french-rubinstein", "Rubinstein (3...dxe4)",
    `e4 e6
     d4 d5
     Nc3 dxe4
     Nxe4 {You have a pawn in the center, Black doesn't.} Nd7
     Nf3 Ngf6
     Nxf6+ Nxf6
     Bd3 {Points at h7 and gets ready to castle.} c5
     dxc5 {Makes the bishop move twice.} Bxc5
     Qe2 {Keeps both ways of castling open and controls e5.}`,
    "Play Bg5 and castle long for an active game, or castle short for a quiet one. A knight on e5 is strong. Black's bishop on c8 is hard to develop, so keep it that way."),
  line("w", "Against the Caro-Kann", "w-caro-classical", "Classical (3.Nc3 Bf5)",
    `e4 c6
     d4 d5
     Nc3 dxe4
     Nxe4 Bf5
     Ng3 {Attacks the bishop.} Bg6
     h4 {Threatens h5, which would trap the bishop.} h6
     Nf3 {Heads for e5.} Nd7
     h5 {Takes space and fixes Black's kingside pawns.} Bh7
     Bd3 {Trades Black's best-placed piece.} Bxd3
     Qxd3`,
    "Develop with Bd2 or Bf4, castle long, and put a knight on e5. Your pawn on h5 makes g7 and h6 hard to move. If Black castles short, g4 and g5 open lines; c4 keeps Black's pieces off d5."),
  line("w", "Against the Caro-Kann", "w-caro-exchange", "Exchange (4.Bd3)",
    `e4 c6
     d4 d5
     exd5 cxd5
     Bd3 {Takes f5 away from Black's bishop.} Nc6
     c3 {Protects d4.} Nf6
     Bf4 {A good diagonal, before your own pawn on e3 shuts it in.} Bg4
     Qb3 {The bishop left c8, so b7 is weak. Attack it.}`,
    "Put knights on d2 and f3 and aim for e5. A rook on e1 and the bishop on d3 support a kingside attack. Black will push on the queenside with ...b5 and ...b4."),
  line("w", "Against the Caro-Kann", "w-caro-panov", "Panov Attack (4.c4)",
    `e4 c6
     d4 d5
     exd5 cxd5
     c4 {Attacks d5 and plays for active pieces.} Nf6
     Nc3 {More pressure on d5.} e6
     Nf3 Be7
     cxd5 Nxd5
     Bd3 {Points at the kingside, where you'll attack.}`,
    "You have a lone pawn on d4 and free pieces, so attack before the endgame. Castle, play Re1, Ne5 and Qf3 or Qg4. Avoid trading pieces without a reason."),
  line("w", "Against the Caro-Kann", "w-caro-two-knights", "Two Knights (2.Nc3 and Nf3)",
    `e4 c6
     Nc3 d5
     Nf3 {Develops both knights before the d-pawn moves.} Bg4
     h3 {Asks the bishop to decide.} Bxf3
     Qxf3 {You have both bishops now.} e6
     d4 {Takes the center.} Nf6
     Bd3 {Develops fast. The d4 pawn is on offer.}`,
    "If Black takes on e4 and then on d4 with the queen, answer Be3 and castle long: you're far ahead in development. If not, castle and use your two bishops by opening the game."),
  line("w", "Against the Caro-Kann", "w-caro-fantasy", "Fantasy (3.f3)",
    `e4 c6
     d4 d5
     f3 {Holds the center with a pawn.} dxe4
     fxe4 e5
     Nf3 {Taking on e5 would allow a nasty ...Qh4+.} exd4
     Bc4 {Aims at f7. Development matters more than the pawn.} Nf6
     O-O {The f-file is open for your rook.}`,
    "Everything points at f7: the bishop, the rook and soon a knight on g5 or e5. Push e5 when it hits the f6 knight. Win the d4 pawn back later, or leave it if the attack is going well."),
  line("w", "Against the Pirc", "w-pirc-be3", "Be3 and Qd2 attack",
    `e4 d6
     d4 Nf6
     Nc3 g6
     Be3 {First half of a simple plan.} Bg7
     Qd2 {Second half: now Bh6 can trade Black's best defender.} O-O
     O-O-O {Castle away from where you'll attack.} c6
     f3 {Protects e4 and supports g4.}`,
    "Play Bh6 to trade the bishop that guards the king, then h4 and h5 to open the h-file. It's the same plan as the Yugoslav Attack against the Dragon."),
  line("w", "Against the Modern Defense", "w-modern", "Simple development (4.Be3)",
    `e4 g6
     d4 {Black gives you the center, so take it.} Bg7
     Nc3 d6
     Be3 {Supports d4.} a6
     Nf3 b5
     Bd3 {Protects e4 against ...b4 or ...Bb7.} Nd7
     O-O`,
    "You have the center and easy moves. a4 breaks up Black's queenside pawns, and e5 opens the center while Black's king is still there. Qd2 and Bh6 is a good plan once Black castles."),
  line("w", "Against rare defenses", "w-nimzowitsch", "Nimzowitsch Defense (1...Nc6)",
    `e4 Nc6
     d4 d5
     Nc3 {Protects e4.} dxe4
     d5 {Chases the knight before taking the pawn back.} Ne5
     Qd4 {Attacks both the knight and the pawn on e4.} Ng6
     Qxe4 {You have more space, and Black's knight has moved three times.}`,
    "When ...Nf6 attacks your queen, a check on a4 is a good way out. Then play Nf3, Bb5 or Bc4 and castle. The pawn on d5 keeps Black's pieces cramped."),
  line("w", "Against rare defenses", "w-owens", "Owen's Defense (1...b6)",
    `e4 b6
     d4 {Take the whole center.} Bb7
     Bd3 {Protects e4 from the bishop on b7.} e6
     Nf3 c5
     c3 {Holds d4, so the center stays yours.} Nf6
     Qe2 {Protects e4 again and prepares e5.}`,
    "Castle and push e5 when it chases the f6 knight. With Black's kingside short of defenders, your bishop on d3 points at h7. Keep the center closed enough that the b7 bishop has nothing to hit."),
  line("w", "Against rare defenses", "w-latvian", "Latvian Gambit (2...f5)",
    `e4 e5
     Nf3 f5
     Nxe5 {Take it. The f-pawn move weakened Black's king.} Qf6
     d4 {Protects the knight and takes the center.} d6
     Nc4 fxe4
     Nc3 {Attacks e4 and develops.} Qg6
     f3 {Opens lines while only Black's queen is out.}`,
    "If Black takes on f3, take back with the queen and develop fast: Bd3 hits the black queen. Bf4, Qe2 and long castling follow. Black has moved only a queen and some pawns, so open the game."),
  line("w", "Against rare defenses", "w-elephant", "Elephant Gambit (2...d5)",
    `e4 e5
     Nf3 d5
     exd5 {Take the pawn on offer.} e4
     Qe2 {Pins the pawn to the king, so your knight can stay.} Nf6
     d3 {Attacks e4 again.} Be7
     dxe4 O-O
     Nc3 {Holds both center pawns.}`,
    "You're two pawns up. Move the queen off the e-file so your bishop can come out, for example with Bd2 or Bg5 and long castling. Give one pawn back if it helps you finish development."),
  line("w", "Against rare defenses", "w-damiano", "Punishing 2...f6 (Damiano)",
    `e4 e5
     Nf3 f6
     Nxe5 {The f-pawn can't really protect e5.} fxe5
     Qh5+ {Blocking with ...g6 loses the rook to Qxe5+.} Ke7
     Qxe5+ Kf7
     Bc4+ d5
     Bxd5+ Kg6
     Qg3+ {Keeps the king out in the open.}`,
    "You gave a knight for three pawns and a king on the run. Bring d4 and the c1 bishop into the attack and castle. If Black plays 3...Qe7 instead of taking, step back with Nf3 and you simply stand better."),
  line("w", "Against the Englund Gambit", "w-englund", "Main line (1.d4 e5)",
    `d4 e5
     dxe5 {Take it.} Nc6
     Nf3 {Protects e5.} Qe7
     Bf4 {Protects e5 again.} Qb4+
     Bd2 {Blocks the check. Let Black have the b-pawn.} Qxb2
     Nc3 {The trap is Bc3, which loses to ...Bb4. This is the right move.} Bb4
     Rb1 {Chases the queen.} Qa3
     Nd5 {Attacks the bishop on b4 and the pawn on c7.}`,
    "Black's queen and bishop are both in trouble, and you're far ahead in development. If Black takes on d2, take back and look at Nxc7+ and rook attacks on the queen. Then play e3 and castle."),
  line("w", "Queen's Gambit", "qg-orthodox", "Declined, Orthodox (Bg5 and Rc1)",
    `d4 d5
     c4 {Attacks d5 from the side.} e6
     Nc3 Nf6
     Bg5 {Pins a defender of d5.} Be7
     e3 O-O
     Nf3 Nbd7
     Rc1 {Gets on the c-file before it opens.} c6
     Bd3 dxc4
     Bxc4`,
    "Castle, then play for e4. Black will try to free himself with ...Nd5 and a trade of bishops, followed by ...e5 or ...c5. Your rook on c1 and extra space give you a lasting small edge."),
  line("w", "Queen's Gambit", "qg-tarrasch", "Against the Tarrasch (3...c5)",
    `d4 d5
     c4 e6
     Nc3 c5
     cxd5 {Leaves Black with a lone d-pawn soon.} exd5
     Nf3 Nc6
     g3 {The bishop goes to g2, straight at d5.} Nf6
     Bg2 Be7
     O-O O-O
     Bg5 {Attacks a defender of d5.}`,
    "Take on c5 when it leaves d5 alone, then put a knight on d4 in front of the pawn. Trade pieces: the fewer there are, the weaker d5 becomes. Rc1 and Nb3 add pressure."),
  line("w", "Queen's Gambit", "qg-chigorin", "Against the Chigorin (2...Nc6)",
    `d4 d5
     c4 Nc6
     Nc3 {Adds pressure on d5.} dxc4
     Nf3 {Protects d4, which the knight on c6 attacks.} Nf6
     e4 {Takes the full center.} Bg4
     Be3 {Supports d4 against the pin.} e6
     Bxc4`,
    "You have the big center, Black has piece pressure against d4. Hold it with Be2 or Qd3 if needed, castle, and push d5 when it wins time on the c6 knight."),
  line("w", "Queen's Gambit", "qg-semi-slav", "Against the Semi-Slav (Meran)",
    `d4 d5
     c4 {Attacks d5 from the side.} c6
     Nf3 Nf6
     Nc3 e6
     e3 {Protects c4 and keeps things solid.} Nbd7
     Bd3 dxc4
     Bxc4 b5
     Bd3 {Back to the diagonal toward h7, and it supports e4.} Bb7
     O-O`,
    "Your plan is e4, then e5 to push the f6 knight away. Black wants ...c5 to open the b7 bishop. Be first in the center: that's what the whole opening is about."),
  line("w", "London System", "london-bf5", "Against ...Bf5",
    `d4 d5
     Bf4 Bf5
     e3 e6
     c4 {The bishop left c8, so b7 is weak. Change plans and open the queenside.} c6
     Nc3 {More pressure on d5.} Nf6
     Qb3 {Attacks b7.}`,
    "If Black protects b7 with ...Qb6, you can push c5 and gain space. Otherwise develop with Nf3 and Be2 and put a rook on c1. It has become a good Queen's Gambit for you."),
  line("w", "London System", "london-qid", "Against ...e6 and ...b6",
    `d4 Nf6
     Bf4 {The same start against any setup.} e6
     e3 b6
     Nf3 Bb7
     Bd3 {Fights for e4, the square Black's bishop is watching.} Be7
     h3 {Gives the f4 bishop a square on h2.} O-O
     O-O`,
    "Play Nbd2, c3 and Qe2, then push e4 when it's supported. If Black puts a knight on e4, trade it. The bishop on d3 and a knight on e5 give you chances against the king."),
  line("w", "Torre Attack", "torre", "Main line (2...e6 3.Bg5)",
    `d4 Nf6
     Nf3 e6
     Bg5 {Pins the knight to the queen.} c5
     e3 {Supports d4.} d5
     c3 {A solid triangle, as in the London.} Be7
     Nbd2 {Prepares e4.} O-O
     Bd3 {Points at h7.}`,
    "Two plans: a knight on e5 with f4 behind it and an attack, or e4 to open the center. Castle first. It plays like a London with the bishop outside on g5."),
  line("w", "Stonewall Attack", "stonewall-attack", "Main line (against ...e6)",
    `d4 d5
     e3 Nf6
     Bd3 {Watches e4 and points at h7.} c5
     c3 e6
     f4 {The Stonewall: pawns on c3, d4, e3 and f4 hold e5.} Nc6
     Nf3 Bd6
     O-O O-O
     Ne5 {A strong square that no pawn can attack easily.}`,
    "Bring the queen to f3 or h5 and a rook to f3 and h3 for an attack on h7. Your c1 bishop is shut in, so get it out with Bd2 and Be1 later. If Black plays ...Bf5 early, trade it and play a normal game."),
  line("w", "Blackmar-Diemer Gambit", "blackmar-diemer", "Accepted (5...g6)",
    `d4 d5
     e4 {Gives a pawn for open lines.} dxe4
     Nc3 Nf6
     f3 {The point: open the f-file.} exf3
     Nxf3 {You're ahead in development.} g6
     Bc4 {Aims at f7.} Bg7
     O-O {The rook is on the open file already.} O-O
     Qe1 {Heads for h4, next to the king.}`,
    "Play Qh4, Bh6 and Ng5 with everything aimed at the king. The pawn is a real price: with careful play Black is better, so this works best in quick games. Don't trade queens."),
  line("w", "Against the King's Indian", "w-kid-samisch", "Sämisch (5.f3)",
    `d4 Nf6
     c4 g6
     Nc3 Bg7
     e4 {Take the whole center.} d6
     f3 {Makes e4 rock solid and stops ...Ng4.} O-O
     Be3 e5
     d5 {Closes the center and gains space.} Nh5
     Qd2 f5
     O-O-O {Your king goes to the other side from the coming fight.}`,
    "Play Bd3 and Nge2 to cover f5 and e4, with Kb1 for safety. Then open the queenside or push g4 at the right time. Black's ...f4 closes the kingside, which lets you play c5 on the other wing."),
  line("w", "Against the King's Indian", "w-kid-four-pawns", "Four Pawns Attack (5.f4)",
    `d4 Nf6
     c4 g6
     Nc3 Bg7
     e4 d6
     f4 {Four pawns in a row: as much center as you can get.} O-O
     Nf3 c5
     d5 {Gains space instead of opening the g7 bishop's diagonal.} e6
     Be2 exd5
     cxd5 {Keeps the e-pawn at home, ready to push to e5.}`,
    "Castle quickly, then aim for e5, which opens lines toward the king. Black will attack e4 with ...Re8 and play on the queenside. If your center holds, you're better. If it falls, you're not."),
  line("w", "Against the Nimzo-Indian", "w-nimzo-qc2", "Classical (4.Qc2)",
    `d4 Nf6
     c4 e6
     Nc3 Bb4
     Qc2 {If Black takes on c3, your pawns stay healthy.} O-O
     a3 {Makes the bishop decide.} Bxc3+
     Qxc3 {You have both bishops.} b6
     Bg5 {Pins the knight.} Bb7
     f3 {Takes e4 from Black and shuts the b7 bishop's diagonal.}`,
    "You have the two bishops but you're a little behind in development. Play e3, Bd3 and Ne2, castle, then prepare e4. An open game later on suits your bishops."),
  line("w", "Against the Bogo-Indian", "w-bogo", "Main line (4.Bd2 Qe7)",
    `d4 Nf6
     c4 e6
     Nf3 Bb4+
     Bd2 {Blocks the check and offers a trade.} Qe7
     g3 {The bishop will be strong on g2.} Nc6
     Bg2 Bxd2+
     Nbxd2 {Protects c4 and supports e4.} d6
     O-O`,
    "Play e4 to take the center. If Black answers ...e5, push d5 and gain space on the queenside with b4 and c5. Your g2 bishop gets better whenever the center opens."),
  line("w", "Bird's Opening", "bird", "Classical setup (e3 and Be2)",
    `f4 {Controls e5.} d5
     Nf3 {Adds to your grip on e5.} Nf6
     e3 g6
     Be2 Bg7
     O-O O-O
     d3 {Prepares e4.} c5
     Qe1 {Can go to h4 or g3, and supports e4.}`,
    "It's a Dutch Defense with an extra move. Play Qh4 and Nbd2, then push e4 when it's supported. Watch your king: the f-pawn move left the e1-h4 diagonal and e3 a bit soft."),
  line("w", "Larsen's Opening", "larsen", "Main line (1...e5)",
    `b3 {The bishop will aim at the center from b2.} e5
     Bb2 {Attacks e5.} Nc6
     e3 d5
     Bb5 {Pins the knight that protects e5.} Bd6
     f4 {A second attacker on the e5 pawn.} Qh4+
     g3 Qe7
     Nf3 {Now a third, and Bxc6 can remove a defender.}`,
    "All your pieces work against e5. Castle, and take on c6 when it wins the pawn or wrecks Black's pawns. The light squares near your king are a little weak, so keep a knight or bishop close."),
  line("w", "English Opening", "english-botvinnik", "Botvinnik setup (c4 and e4)",
    `c4 e5
     Nc3 {Controls d5.} Nc6
     g3 g6
     Bg2 Bg7
     e4 {Locks up d5: three of your pieces and pawns now control it.} d6
     Nge2 {Keeps the f-pawn free to move.} Nge7
     O-O O-O
     d3`,
    "Easy to play because the setup is always the same. Put a knight on d5, then go f4 on the kingside or Rb1 and b4 on the queenside. The d4 square is your weak spot, so guard it with Be3."),
];
