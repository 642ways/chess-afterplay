/*
 * What to do after each line where you play White: the opponent's likely replies and your moves,
 * from where the line ends. Written like the lines: text in {braces} explains the move before it.
 * Keys are line ids. line-plan.test.ts checks that every line has a plan and that it can be played.
 */
export const WHITE_PLANS: Record<string, string> = {
  // ---------- Italian Game ----------
  "italian-pianissimo": `h6 Nbd2 {The knight starts its trip to g3. It passes through f1, which the rook left free.} Re8
    Nf1 {Clears the way for the c1 bishop too.} Be6
    Ng3 {From here the knight protects e4 and can jump to f5.} Bxb3
    Qxb3 {Takes back and attacks the b7 pawn.} Rb8
    Be3 {Offers to trade Black's last bishop, the one looking at f2.} Bxe3
    Rxe3 {The rook takes back and keeps e4 protected.} Ne7
    d4 {The push you prepared. The c3 pawn and the f3 knight support it, and it attacks e5.}`,
  "italian-two-knights": `h6 c3 {Prepares d4 for later and gives the queen a way out.} Re8
    Nbd2 {The knight heads for g3 by way of f1.} Bf8
    Nf1 {One more step. The c1 bishop can see again.} Be6
    Bxe6 {A fair trade. Black's bishop came there to challenge yours.} Rxe6
    Ng3 {Your knight looks at f5 and protects e4. The next job is d4.}`,
  "italian-ng5": `Nf4 Re1 {Attacks e5 and leaves f1 free. Let Black take the bishop: it costs them a strong knight.} Nxd3
    cxd3 {The pawn on d3 now guards e4 and c4, and you're still a pawn up.} O-O
    Nc3 {Develops and looks at d5 and e4.} c5
    b3 {Keeps the a5 knight out of c4 and makes room for the bishop.} Nc6
    Ba3 {Attacks the c5 pawn. Your pieces are out, and the extra pawn is still there.}`,

  // ---------- Ruy Lopez ----------
  "ruy-closed": `Na5 Bc2 {Keeps the bishop. From c2 it protects e4 and points at the king.} c5
    d4 {The pawn center you were preparing since c3.} Qc7
    Nbd2 {Develops and protects e4 once more.} Bd7
    Nf1 {On the way to g3, and the c1 bishop is free again.} Rfe8
    Ng3 {The knight eyes f5. Next come Be3 or Bg5 and pressure on the king.}`,
  "ruy-berlin-d3": `Ne7 d4 {Takes the center and pushes the bishop back at the same time.} Bb6
    Bd3 {The b5 bishop had nothing left to attack. On d3 it protects e4.} Ng6
    Re1 {Protects e4 again and leaves f1 for the knight.} h6
    Nbd2 {Develops toward the kingside.} Re8
    Nf1 {Next is Ng3, looking at f5, just like in the quiet Italian.}`,
  "ruy-open": `Be7 Nbd2 {Asks the strong knight on e4 what it wants to do.} O-O
    Bc2 {A second attacker on e4.} f5
    Nb3 {Leaves the queen facing d5 and helps control d4 and c5.} Qd7
    Nfd4 {A knight in the middle that attacks c6, e6 and f5.} Nxd4
    Nxd4 {The other knight takes over the same square.} c5
    Nxe6 {Takes the bishop that held Black's light squares together.} Qxe6
    f3 {Now the e4 knight has to move. You keep the two bishops and a strong pawn on e5.}`,
  "ruy-exchange": `c5 Nb3 {Steps away and attacks c5. A queen trade is what you want.} Qxd1
    Rxd1 {Without queens your healthy kingside pawns matter more.} Bg4
    f3 {Pushes the bishop back and protects e4.} Be6
    Nc3 {Develops and looks at d5.} Bd6
    Be3 {Attacks c5 and makes Black spend a move protecting it.} b6
    a4 {Next is a5, to open lines against the queenside pawns.}`,

  // ---------- Queen's pawn: London ----------
  "london-main": `b6 Ne5 {The knight takes its best square before Black can stop it.} Bb7
    f4 {Backs up the knight. If Black takes it, a pawn lands on e5.} Ne7
    Qf3 {The queen joins the kingside and keeps an eye on d5.} Nf5
    Bf2 {Saves the bishop from a trade and protects e3.} Be7
    g4 {Chases the knight and gains space. Castle long next and keep pushing.}`,
  "london-qb6": `Nf6 Nd2 {Prepares e4 and attacks c4.} g6
    e4 {Black's pawn on c4 no longer fights for the center, so take it.} Nxe4
    Nxe4 {Takes back. If the d5 pawn takes too, c4 loses its guard.} dxe4
    Bxc4 {Wins the pawn back. Your bishop now looks at f7.} Bg7
    Ne2 {Protects d4 and gets ready to castle.} O-O
    Be3 {Steps away before ...e5 can hit it, and holds d4. Castle next. Your queen already looks at e4.}`,
  "london-kid": `Re8 c4 {Takes space on the queenside, where you're stronger.} e5
    Bh2 {The bishop was attacked. On h2 it still looks at e5.} exd4
    exd4 {Keeps a pawn in the center and opens the e-file for your rook.} Nf8
    Nc3 {Develops and controls d5.} Ne6
    Re1 {Takes the open file. Next, Qd2 connects the rooks. After that, d5 gains space.}`,

  // ---------- Queen's Gambit ----------
  "qg-exchange": `Re8 O-O {King safe first. Your knight on e2 is ready to support the center.} Nf8
    f3 {The key move: it prepares e4.} Be6
    Rad1 {Puts a rook behind the center before it opens.} Rc8
    e4 {Now everything supports it.} dxe4
    fxe4 {You have two center pawns side by side, and the f1 rook looks down an open file at f6.}`,
  "qg-accepted": `Nc6 Nc3 {Develops and gets ready to push d5.} cxd4
    exd4 {A lone pawn, but it gives you space and open lines.} Be7
    Re1 {The rook faces e6 on the open file.} O-O
    a3 {Keeps the c6 knight out of b4, so nothing stops d5 for long.} b5
    d5 {The break you were waiting for. It attacks c6 and e6.} exd5
    Nxd5 {Your pieces are in the open center and Black's are still waking up.}`,
  "qg-slav": `Nbd7 Qe2 {Supports the push to e4.} O-O
    e4 {Takes the whole center and hits the bishop.} Bg6
    Bd3 {Protects e4 so Black can't win it.} Bh5
    e5 {Gains space, chases the knight and opens your bishop's view of h7.} Nd5
    Nxd5 {Trades the piece that blocked your center.} cxd5
    Qe3 {Steps out of the pin. Ng5 comes next, with an attack on h7.}`,

  // ---------- More open games ----------
  "italian-evans": `Qd7 dxe5 {Opens the center while Black's king is still there.} Bb6
    Nbd2 {Develops and protects c4 and e4.} Na5
    Qc2 {The queen steps away from the knight's attack.} Nxc4
    Nxc4 {Takes back with a knight that attacks b6 and d6.} Ne7
    O-O {Your rooks are ready for the open files.} O-O
    exd6 {You have the pawn back.} cxd6
    Rd1 {Aims at the weak pawn on d6. Ba3 can attack it again.}`,
  "scotch-mieses": `f6 Bb2 {Supports e5 and gets ready to castle long.} O-O-O
    g3 {Makes room for the other bishop.} fxe5
    Bg2 {Attacks the knight on d5 instead of rushing to take e5.} h5
    Nd2 {Develops and protects c4.} h4
    O-O-O {Everything is out. Now win back e5 with Rhe1 and use your better pawns.}`,
  "scotch-classical": `Ne5 Be2 {Keeps the bishop. The knight on e5 can be chased later with f4.} Qg6
    O-O {Castles and offers e4. Taking it would leave Black's queen in danger.} d6
    f3 {Now e4 is firmly protected.} O-O
    Nd2 {Develops and supports e4 again.} d5
    Kh1 {Now a bishop trade on e3 won't come with check, so your d4 knight can move and f4 is possible.}`,
  "vienna-gambit": `c5 Bf4 {Protects e5 and clears the way to castle long.} Nc6
    O-O-O {The rook attacks d5 right away.} Be6
    h4 {Gains space on the kingside. Ng5 is now an idea.} Qa5
    a3 {Keeps this pawn safe from Black's queen and covers b4.} O-O-O
    g3 {Protects f4 and h4 and opens the way for the last bishop.} h6
    Bh3 {Offers to trade the bishop that protects d5.}`,
  "vienna-accepted": `dxe5 Qe2 {Attacks e5 again. Black's king is on the same file, so that pawn can't move.} Be7
    Qxe5 {Wins the pawn back with the queen in the middle.} Nf6
    Bxf4 {Takes the other pawn too. c7 is now under attack.} c6
    O-O-O {Your king leaves the center, and the rook backs up the push to d5.} O-O
    d5 {Opens the file while Black's queenside is still asleep.} cxd5
    Nxd5 {Attacks e7 and f6.} Nxd5
    Rxd5 {The rook hits the queen. All your active pieces are far ahead of Black's.}`,
  "vienna-quiet": `d6 O-O {King first. The center is closed, so there's no rush.} Be6
    b3 {Protects c4 so the queen isn't tied to it.} Be7
    f4 {Your main plan: space on the kingside.} O-O
    f5 {Hits the bishop and gains more space.} Bd7
    Qd3 {Protects c4 and e4. Next come Ng3 and Nd5, or g4 to roll forward.}`,
  "four-knights": `Bxc3 bxc3 {Your pawn on c3 now supports d4.} Qe7
    Re1 {Protects e4 so the center can move.} Nd8
    d4 {The doubled pawns give you a strong center.} Ne6
    Bc1 {The bishop was attacked. It waits here and will come back out later.} c5
    d5 {Gains space and chases the knight.} Nc7
    Bd3 {The b5 bishop was in danger. On d3 it protects e4, and c4 can follow.}`,
  "kings-gambit-kieseritzky": `Nh5 O-O {Your king leaves the center and the rook looks at f4.} Qxh4
    Qe1 {Black's queen was your main worry, so trade it.} Qxe1
    Rxe1 {The rook backs up the strong knight on e5.} O-O
    Nc3 {Develops and protects d5. You're one pawn down, so play for active pieces and win back f4.}`,
  "kings-gambit-modern": `Be7 Bxd5 {Trades the knight and makes Black's queen come out.} Qxd5
    Nc3 {Attacks the queen, so you develop for free.} Qd8
    d4 {Takes the center and opens your bishop's view of f4.} O-O
    Bxf4 {The pawn is back, and c7 is under attack.} Bf5
    Qe2 {Connects your pieces. Put a rook on e1 or d1 and a knight on e5.}`,

  // ---------- Against the Sicilian ----------
  "w-sic-alapin-nf6": `dxe5 Nxe5 {A knight in the middle that attacks c6 and f7.} Bd7
    Nxd7 {Takes the bishop, so Black's light squares are weaker.} Qxd7
    Nc3 {Develops and protects the b5 bishop.} e6
    O-O {Your king is safe and both rooks can join.} Be7
    Qg4 {Attacks g7 and pins Black down.} O-O
    Bxc6 {Trades first, so Black can't take on d4 with the knight.} bxc6
    Bh6 {Threatens mate on g7, so Black has to answer it right away.}`,
  "w-sic-alapin-d5": `cxd4 cxd4 {You get a lone d-pawn, open lines and free pieces.} Be7
    Nc3 {Develops with an attack on the queen.} Qd6
    a3 {Keeps Black's pieces out of b4.} O-O
    Be3 {Protects d4 and leaves the squares behind it free for your rooks.} b6
    Qd3 {Looks at h7 and clears d1.} Bb7
    Rad1 {A rook behind the d-pawn. Next, look for the push to d5.}`,
  "w-sic-najdorf": `Nbd7 g4 {Starts the pawn race on the kingside.} b5
    g5 {Hits the f6 knight and gains a move.} b4
    Ne2 {Goes back toward the king, where it also protects.} Ne8
    f4 {Another pawn joins and attacks e5.} a5
    f5 {Attacks the bishop. If Black hits your knight with ...a4, take on e6 first.}`,
  "w-sic-dragon": `Bd7 O-O-O {Your king goes long, so the kingside pawns are free to run.} Ne5
    Bb3 {Keeps the bishop safe from the knight on e5.} Rc8
    h4 {The start of the attack: this pawn opens the file for your rook.} Nc4
    Bxc4 {Trades Black's best attacking piece.} Rxc4
    h5 {Gives a pawn to open the h-file.} Nxh5
    g4 {Chases the knight. Bh6 and a rook on the open file come next.}`,
  "w-sic-rossolimo": `Nf6 Nc3 {Simple development that protects e4.} O-O
    Be3 {Attacks c5 and gets ready for Qd2.} b6
    Qd2 {Lines up with the bishop to go to h6.} e5
    Bh6 {Offers to trade the bishop that guards Black's king.} Qd6
    O-O {Your king is safe. From here a3 and b4 or Nh2 and f4 are both good plans.}`,

  // ---------- Against the French ----------
  "w-french-advance": `Bd7 g4 {Pushes away the knight that was attacking d4.} Nfe7
    Nc3 {Develops now that d4 has calmed down.} Na5
    Nd2 {Covers c4, the square Black's knight wants.} Rc8
    Rc1 {Meets the rook on the c-file and protects c3.} Ng6
    h4 {More space on the kingside, and h5 will chase the knight again.}`,
  "w-french-advance-bd7": `Rc8 Na3 {A knight on the edge, but only for a moment: it's going to c2.} cxd4
    cxd4 {Takes back and keeps the pawn chain.} Nf5
    Nc2 {Now d4 has a solid protector.} Be7
    Bd3 {Asks the f5 knight to leave.} O-O
    Bf4 {Supports e5, the front of your chain.} f6
    Bxf5 {Takes the knight before your center gets hit again.} exf5
    Qd2 {Connects the rooks. Rfe1 is next, and later Ne3 can attack the weak d5 pawn.}`,

  // ---------- Against the Caro-Kann ----------
  "w-caro-advance": `Rc8 c3 {Supports d4 before Black's ...c5.} c5
    dxc5 {Takes and lets Black win it back: you get the d4 square.} Nxc5
    Nd4 {A great square for the knight. It attacks the bishop.} Bg6
    b4 {Chases the c5 knight and gains space.} Nd7
    f4 {Holds e5. Next, the d2 knight goes to b3 to back up the one on d4.}`,
  "w-caro-advance-c5": `Bxc5 Bxc5 {Trades Black's good bishop. The one on c8 stays shut in.} Qxc5
    Nc3 {Develops and protects the bishop on b5.} Ne7
    O-O {King safe, and the rooks are ready.} O-O
    Re1 {Protects e5, the pawn that cramps Black.} a6
    Bd3 {Points at h7. Watch for Bxh7+ and Ng5+ when Black is careless.}`,

  // ---------- Against the Scandinavian ----------
  "w-scandi-qa5": `c6 Qe2 {Prepares to castle long and adds pressure on e6.} Bb4
    O-O-O {The rook goes straight to the center.} Nbd7
    a3 {Asks the bishop to decide.} Bxc3
    Bxc3 {Takes back with an attack on the queen. You have both bishops.} Qc7
    Ne5 {A strong square in the center, looking at c6 and f7. Kingside pawns can follow.}`,
  "w-scandi-qd6": `Bf5 Bg2 {The bishop takes the long diagonal.} e6
    O-O {King safe, and a rook ready for e1.} c6
    Bf4 {Hits the queen, so Black loses time.} Qd8
    Ne5 {The knight jumps in and opens the g2 bishop's view.} Nbd7
    Qe2 {Protects the knight and connects the rooks. Rfe1 and Rad1 are next.}`,
  "w-scandi-nf6": `O-O Be3 {Protects d4, the pawn Black is aiming at.} Nc6
    Qd2 {Clears the way to castle long. Bh6 comes after that.} e5
    d5 {Pushes past and hits the knight.} Ne7
    g4 {Stops the knight from coming to f5 and starts your attack.} f5
    O-O-O {Your king is safe on the other side, and the rook backs up d5.}`,

  // ---------- Against other replies to 1.e4 ----------
  "w-pirc-classical": `Nbd7 h3 {Keeps ...Ng4 away so your bishop can stand on f4 or e3.} e5
    dxe5 {Opens the d-file, where d6 can become weak.} Nxe5
    Bf4 {Develops and puts pressure on e5 and d6.} Qc7
    Qd2 {Aims at d6 and prepares Bh6.} Be6
    Rad1 {Queen and rook both face d6. That pawn is your target now.}`,
  "w-alekhine": `Bh5 Nc3 {Develops and supports a push to d5.} O-O
    Be3 {Protects d4, the base of your center.} d5
    c5 {Gains space and chases the knight.} Bxf3
    Bxf3 {Takes back. You have the two bishops.} Nc4
    Bf4 {Keeps the bishop away from the knight and protects e5. Next is b3, to chase it once more.}`,
  "w-petroff": `c6 h4 {Kings on opposite sides, so the pawn runs.} d5
    Bd3 {Points at h7.} Re8
    h5 {Prepares to open the file or cramp the king.} Nf6
    h6 {Forces a weakness around the king.} g6
    Bg5 {Attacks the knight. The dark squares around Black's king are yours.}`,
  "w-philidor": `Nc6 O-O-O {Your king goes long and the rook faces d6.} Nxd4
    Qxd4 {The queen stands well here. Chasing it with ...c5 would leave d6 weak.} Be6
    f3 {Protects e4 and supports g4.} a6
    g4 {The pawn storm begins.} b5
    h4 {Next is g5, hitting the knight and opening lines at the king.}`,

  // ---------- Queen's Gambit, Catalan and others ----------
  "qg-albin": `O-O-O Nbd2 {Heads for b3, where it attacks d4.} Nge7
    b4 {Black castled long, so attack there.} Ng6
    Qa4 {Attacks a7 and the knight on c6.} Kb8
    b5 {Pushes the knight away from the center.} Ncxe5
    Nb3 {Attacks d4. Na5 and Ba3 can bring more pieces at the king.}`,
  "catalan-open": `Bb7 Bg5 {Gets ready to take the knight that helps ...c5.} Nbd7
    Bxf6 {Removes a piece that controls the center.} Nxf6
    Nbd2 {On the way to b3.} Rc8
    Nb3 {Now c5 is under your control.} Be4
    Qc3 {Keeps the queen on the file, looking at c7.} Nd5
    Qd2 {Steps back safely. Rfc1 follows, and c7 stays a weak pawn.}`,
  "catalan-closed": `b6 e4 {The break your setup was built for.} dxc4
    Nxc4 {Takes back and heads for e5 or d6.} Bb7
    Bf4 {Controls e5 and d6.} Rc8
    Rad1 {A rook behind the d-pawn, before the center opens.} c5
    d5 {Pushes through. If Black takes, the lines open for your better placed pieces.}`,
  "trompowsky": `Nc6 Nd2 {Supports e4 and leaves f3 for the other knight.} e6
    Ngf3 {All natural moves: e5 is under control.} Bd6
    Bxd6 {A simple trade that leaves Black with the worse bishop.} Qxd6
    O-O {Get the king safe before opening the center.} O-O
    e4 {Now open it. If Black takes, your knight and bishop get active squares.}`,
  "jobava": `Nc6 h3 {Stops ...Bg4 and gives the f4 bishop a home on h2.} Bf5
    Bd3 {Offers a trade of the active bishop.} Bxd3
    Qxd3 {The queen gets a good square and looks at h7.} e6
    O-O {Your king is safe.} Be7
    Ne5 {The knight takes the best square on the board. Follow with Rfe1 and Rad1.}`,
  "colle": `Qc7 Qe2 {Supports e4 and e5.} h6
    Bc2 {Protects e4 and keeps the bishop pointed at h7.} b6
    e5 {Gains space and chases away the king's best defender.} Nd7
    Re1 {Protects e5. Next, Nf1 and Bf4, or Qd3 to line up against h7.}`,

  // ---------- Against the Indian defenses ----------
  "w-kid-bayonet": `Nh5 Re1 {The bishop on e2 gets protection, and the rook will be useful when the e-file opens.} f5
    Ng5 {Heads for the hole on e6.} Nf6
    Bf3 {Holds e4, the pawn Black attacks.} c6
    Be3 {Develops and covers c5 and d4.} h6
    Ne6 {In it goes. Black has to take it.} Bxe6
    dxe6 {The pawn on e6 is hard to live with, and d6 behind it is weak.}`,
  "w-grunfeld": `cxd4 cxd4 {You have the big center.} Qa5+
    Bd2 {Blocks the check and attacks the queen.} Qxa2
    O-O {The pawn was a gift: Black's queen is far from the action.} Bg4
    Bg5 {Attacks e7 and makes Black react.} h6
    Be3 {Goes back to hold d4. The h6 pawn is now a target.} Nc6
    d5 {Your center rolls forward and hits the knight.}`,
  "w-nimzo": `Nc6 a3 {Asks the bishop to take or leave.} Bxc3
    bxc3 {More pawns in the center, and you have the two bishops.} b6
    cxd5 {Fixes the center so you can prepare e4.} exd5
    Ne5 {The knight takes a strong square and attacks c6.} Qc7
    Nxc6 {Trades a piece that watched e5.} Qxc6
    f3 {Prepares e4. Qe1 can help push it through.}`,
  "w-qid": `c6 Bc3 {Leaves d2 for the knight and looks down the long diagonal.} d5
    Ne5 {Opens the g2 bishop and puts pressure on d5 and c6.} Nfd7
    Nxd7 {A trade that keeps your small space advantage.} Nxd7
    Nd2 {Supports both c4 and e4.} O-O
    O-O {King safe before the center opens.} Rc8
    e4 {Your break. The center opens when all your pieces are ready for it.}`,
  "w-benoni": `a6 a4 {Slows down ...b5.} Nbd7
    O-O {King safe, rook ready for e1.} Re8
    Bf4 {Attacks d6, Black's weak pawn.} c4
    Bc2 {Keeps the bishop and protects e4.} Qc7
    Re1 {Supports e4, and the push to e5 is now possible.} b6
    Qd2 {Protects the bishop and prepares Bh6. Your next big move is e5.}`,
  "w-benko": `O-O Kg2 {Your king is as safe as if you had castled.} Nbd7
    h3 {Keeps the knight out of g4.} Qa5
    Re1 {Protects e4.} Rfb8
    Re2 {The rook helps protect b2, where Black is pushing.} Ne8
    Qc2 {Protects c3 and b2 again. Next is Bd2 and Rb1, and your extra pawn stays.}`,
  "w-budapest": `Ngxe5 Nxe5 {Trades one of the attackers.} Nxe5
    Be2 {Develops and gets ready to castle.} O-O
    O-O {King safe. Now the b4 bishop has a problem.} d6
    a3 {Makes the bishop decide. You get the two bishops.} Bxd2
    Qxd2 {Takes back with the queen on a good square.} b6
    b4 {Takes space and prepares c5.} Bb7
    c5 {Opens lines for your bishops and attacks b6 and d6.}`,
  "w-dutch-leningrad": `Qe8 d5 {Stops ...e5 for now and makes e6 weak.} Na6
    Nd4 {Looks at e6 and f5, and clears the way for e4.} Bd7
    e4 {Opens the center while Black's king has a missing pawn.} fxe4
    Nxe4 {Takes back and lands on a strong square.} Nxe4
    Bxe4 {The bishop looks at g6. Re1 comes next, facing e7.}`,
  "w-dutch-stonewall": `O-O Ba3 {Offers to trade Black's good bishop. That is the main idea here.} Bxa3
    Nxa3 {The hole on e5 has lost its best guard.} Qe7
    Qc1 {Protects the a3 knight and keeps the queen close to a3 and f4.} Nbd7
    Nc2 {The knight isn't staying on the edge.} b6
    Nce1 {It's going to d3.} Bb7
    Nd3 {Two knights now look at e5, the hole Black can't cover with a pawn.}`,

  // ---------- Flank openings ----------
  "kia": `b5 e5 {Takes space and chases the knight that protects the king.} Nd7
    Nf1 {Heads for the kingside. The c1 bishop is free too.} a5
    h4 {Gains space, and g5 becomes yours.} b4
    Bf4 {Protects e5, the pawn everything rests on.} Ba6
    N1h2 {Goes to g4 next, close to the king. Qd2 and h5 follow.}`,
  "english-reversed": `O-O a3 {Prepares b4.} Be6
    b4 {Gains space, and b5 can chase the knight.} f6
    Ne4 {Heads for c5.} Qd7
    Nc5 {Attacks the queen, the bishop and b7 all at once.} Bxc5
    bxc5 {Opens the b-file for your rook and pushes the b6 knight away.}`,
  "english-symmetrical": `cxd4 Nxd4 {You have more space in the center.} Nxd4
    Qxd4 {Takes back. The queen is active, but it won't stay here.} d6
    Qd3 {Steps off the g7 bishop's diagonal.} a6
    Bd2 {Protects the c3 knight.} Rb8
    Rac1 {A rook on the same file as your c4 pawn.} b5
    b3 {Keeps c4 protected. Now Nd5 is your next good move.}`,
  "reti": `c5 cxd5 {Gives Black a pawn on d5 that you can attack.} exd5
    d4 {Fixes that pawn and hits c5.} Nc6
    Nc3 {Develops with an attack on d5.} Ne4
    Bb2 {Protects the knight on c3 and finishes development. Take on c5 later and d5 stands alone.}`,

  // ---------- Italian and Ruy Lopez, sharper lines ----------
  "italian-center": `O-O Rfe1 {Takes the open file and faces e7.} c6
    a4 {Gains space and thinks about a5.} a5
    Ne4 {A strong square in the center, looking at c5 and d6.} Nb6
    Bd3 {Keeps the bishop and points it at h7. Your queen now looks at f7.} Nbd5
    Ne5 {Both knights stand in the center. Next, look for an attack on the king.}`,
  "italian-fried-liver": `Qf6 Qd1 {You don't want a queen trade: the attack is worth more.} Ke7
    Re1 {Lines up with the king through the e5 pawn.} Qg6
    Nxd5+ {Takes with check and removes a defender.} Nxd5
    Rxe5+ {Another check, and the rook comes in.} Kd8
    Bxd5 {Takes the other knight. If Black takes back, a check on g5 comes and then d5 falls.} cxd5
    Bg5+ {Check, and d5 falls next. You gave up a piece for this, so keep the king running.}`,
  "italian-traxler": `Qe8 d3 {Protects e4 and opens the c1 bishop.} d6
    Be3 {Offers to trade Black's best attacker.} Bg4
    Nf3 {Blocks the attack on your queen.} Nd4
    Nbd2 {Protects f3 again, so the pin is harmless.} Nxf3+
    Nxf3 {You're still a pawn up, and Black's king is stuck in the center.}`,
  "ruy-anti-marshall": `Re8 Nbd2 {Develops and protects e4.} Bf8
    c3 {Prepares d4.} h6
    Ba2 {Keeps the bishop looking at f7, safe from a knight on a5.} Nb8
    d4 {The moment you were waiting for: Black's knight has gone back.} Nbd7
    Bb1 {Protects e4 from behind. Next, play b4 for space, or Bc2 to let the a1 rook out.}`,
  "ruy-steinitz": `O-O Bxc6 {Leaves Black with doubled pawns.} bxc6
    Bf4 {Develops and looks at d6.} Rb8
    b3 {Moves the pawn the b8 rook was attacking. On b3 two pawns protect it.} Re8
    Qd3 {Protects e4 and connects the rooks.} g6
    Rad1 {Both rooks stand in the center. Now e5 is a real threat.}`,
  "ruy-schliemann": `d6 Qc4 {Black can't castle short while your queen looks at g8.} Qe7
    Nc3 {Heads for d5.} Bd7
    Nd5 {Attacks the queen and c7.} Nxd5
    exd5 {Takes back and hits the c6 knight.} Nd4
    Bxd7+ {Trades with check. When Black takes back, trade on d4 too and the attack is over.}`,
  "ruy-classical": `h6 Bh4 {Keeps the pin on the knight.} d6
    a4 {Threatens Bxc6 and then a5, which traps the bishop.} a5
    Re1 {Protects e4.} exd4
    Bxc6 {Trades first, to leave Black with weak pawns.} bxc6
    Nxd4 {The knight attacks c6 at once. Nd2 and Nc4 bring the other one in.}`,

  // ---------- More gambits and side lines after 1.e4 e5 ----------
  "scotch-gambit": `Bc5 f3 {Asks the knight to leave e4.} Ng5
    f4 {Chases it again and supports e5.} Ne4
    Be3 {Protects d4 and faces Black's best bishop.} Bb6
    Nd2 {Offers to trade the strong knight.} Nxd2
    Qxd2 {Takes back and connects the rooks.} c5
    Nf3 {Steps back. Your bishop now attacks c5.} d4
    Bf2 {Keeps an eye on d4. Next, c3 or b4 can break up Black's pawns.}`,
  "danish": `Re8 Ngf3 {Develops. Your center pawn is worth a lot.} Nc6
    O-O {King safe and rooks ready.} Kg8
    Rfe1 {Protects e4 so it can move forward.} a6
    Rac1 {Both rooks have good files. Push e5 when it hits the knight.}`,
  "ponziani": `d6 Nf3 {Offers a trade of the knight on e5.} Nxf3+
    gxf3 {Doubled pawns, but you get the open g-file.} Bf5
    Be3 {Develops and looks at a7.} Be7
    O-O-O {Protects d5 and frees the rook on h1.} O-O
    Rg1 {Uses the open file at once. g7 is under pressure.}`,
  "bishops-opening": `O-O exd5 {Makes Black decide how to hold the center.} cxd5
    Bg5 {Pins the knight that protects d5.} Be6
    Bxf6 {Removes that defender.} Qxf6
    Bxd5 {Wins the pawn.} Bxd5
    Nxd5 {The knight attacks the queen. You're a pawn up: castle next.}`,

  // ---------- Sicilian, second set ----------
  "w-sic-morra": `e5 Be3 {Develops and stops ...Qb6.} O-O
    Rac1 {Every piece has a job now. That's what the pawn bought you.} Be6
    Bxe6 {Trades and leaves Black with a stiff pawn structure.} fxe6
    b4 {Gains space. b5 will chase the knight that protects e5.}`,
  "w-sic-closed": `Rb8 g4 {Prepares f5.} f5
    gxf5 {Opens the g-file and takes away a defender of d5.} exf5
    Qd2 {Protects the bishop and connects the rooks.} b5
    Rae1 {A rook facing the center. When it opens, your pieces are ready.}`,
  "w-sic-grand-prix": `Nf6 d4 {Opens the center while you're ahead in development.} Nxd5
    Nxd5 {Trades Black's only active piece.} Qxd5
    Be3 {Protects d4 and develops.} cxd4
    Nxd4 {The knight stands well in the center.} O-O
    c3 {Holds d4 firmly. Qf3 or Qb3 comes next to challenge the queen.}`,
  "w-sic-sveshnikov": `a6 Nc3 {The knight goes back but still guards d5.} f5
    a3 {Prepares b4.} Nd7
    b4 {Your extra queenside pawns start moving.} a5
    Rb1 {Protects b4 so the pawns stay together.} axb4
    axb4 {Now c5 is the plan.} Nf6
    f3 {Takes e4 away from Black. Next comes c5, to make a passed pawn.}`,
  "w-sic-taimanov": `O-O g4 {Black castled into your pawns, so go.} b5
    g5 {Chases the best defender of the king.} Ne8
    Nxc6 {Trades and uncovers your queen's view of d7.} Qxc6
    h4 {Next is h5, and then g6 opens lines. Kb1 is a useful safety move.}`,
  "w-sic-accelerated": `Bd7 Qd2 {Connects your pieces and prepares f3.} Nxd4
    Bxd4 {Takes back and meets the g7 bishop on its own diagonal.} Bc6
    f3 {Protects e4 so your other pieces are free.} a5
    b3 {Protects c4. Black's ...b5 is hard to play now.} Nd7
    Be3 {Avoids the trade: with more space, you want pieces on.} Nc5
    Rab1 {Prepares a3 and b4, to push the c5 knight away.}`,
  "w-sic-kan": `g6 Nc3 {Finishes the bind: e4, c4 and the knight hold d5.} Bg7
    Be3 {Supports the d4 knight.} O-O
    Rac1 {Protects c3 and backs up c4.} Nbd7
    b4 {Takes c5 away from Black's knight.} b6
    Rfd1 {Every piece is in place. Next is f3, and later a push to c5.}`,
  "w-sic-scheveningen": `a6 g4 {The race is on.} Nxd4
    Bxd4 {The bishop takes a strong square in the middle.} b5
    g5 {Hits the f6 knight.} Nd7
    h4 {Backs up g5 and gets ready for h5 and g6.} Bb7
    Kb1 {One quiet move for safety. Next, Rg1 puts a rook behind the g-pawn.}`,
  "w-sic-classical": `Nxd4 Qxd4 {The queen lands in the center and looks at d6.} Qa5
    Bc4 {Develops toward e6 and f7.} Bd7
    e5 {Opens the d-file and hits the knight.} dxe5
    fxe5 {Keeps the attack on f6.} Bc6
    Bd2 {Steps back and lines up with Black's queen through the c3 knight.} Nd7
    Nd5 {Uncovers the bishop's attack on the queen and hits e7 at the same time.}`,
  "w-sic-moscow": `Nf6 f3 {Protects e4 and keeps ...Ng4 away.} Bg7
    Be3 {Supports the knight on d4.} O-O
    O-O {King safe. You have more space, so there's no hurry.} Rac8
    b3 {Protects c4, the pawn Black aims at.} a6
    a4 {Holds back ...b5, the push Black wants. Next are Qd2 and Nd5.}`,

  // ---------- French, second set ----------
  "w-french-tarrasch": `Bd6 Nf3 {Controls e5, the square Black wants to use.} O-O
    Bf4 {Offers to trade Black's good bishop.} Bxf4
    Nxf4 {The knight attacks e6 and d5.} Ne4
    g3 {Protects f4 so Black gets no quick attack on the f-file. Rc1 and Qe2 come next.}`,
  "w-french-winawer": `Nbc6 f4 {Protects e5, your most important pawn.} Bd7
    Qd3 {The queen comes home and protects c3.} dxc3
    h4 {You have a passed pawn on this file. Use it.} O-O-O
    h5 {It keeps running. You can win back the c3 pawn later with your queen.}`,
  "w-french-classical": `O-O O-O-O {Kings on opposite sides, so attack.} a6
    h4 {Opens the way for the rook to h3.} Nxd4
    Bxd4 {The bishop blocks the center and protects e5.} b5
    Rh3 {The rook can swing to g3 or stay to protect c3.} b4
    Na4 {Hits the c5 bishop. After the trade, your pieces stay well placed for the attack.}`,
  "w-french-exchange": `Bg4 Nbd2 {Protects the pinned knight.} Nbd7
    c3 {Holds d4 and gives the queen c2.} c6
    Qc2 {Steps out of the pin and looks at h7.} Qc7
    Rfe1 {Takes the only open file first. Next, h3 chases the bishop, and then Nh4 aims at f5.}`,
  "w-french-rubinstein": `O-O Bg5 {Pins the knight that protects the king.} Qa5+
    c3 {Blocks the check and keeps the bishop safe.} Be7
    O-O {King safe. You still have more active pieces.} h6
    Bh4 {Keeps the pressure on f6.} Rd8
    Rfe1 {Supports Ne5. The d3 bishop points at h7, next to Black's king.}`,

  // ---------- Caro-Kann, second set ----------
  "w-caro-classical": `Ngf6 Bd2 {Prepares to castle long.} e6
    O-O-O {Your king is safe and the d1 rook supports the center.} Be7
    Kb1 {A quiet move that protects a2.} O-O
    Ne4 {Offers a trade. Black's king will have fewer defenders.} Nxe4
    Qxe4 {Takes back in the center.} Nf6
    Qe2 {Steps away. Now Ne5 and g4 with g5 open lines against the castled king.}`,
  "w-caro-exchange": `Qd7 Nd2 {Develops and protects your queen.} e6
    Ngf3 {Heads for e5.} Bxf3
    Nxf3 {Another knight takes the same post. You have the two bishops.} Bd6
    Bxd6 {A fair trade that weakens e5 for Black.} Qxd6
    O-O {Castle before the rooks go to work.} O-O
    Rfe1 {Controls e5. Put the knight there and bring the a1 rook over too.}`,
  "w-caro-panov": `Nc6 O-O {King safe before anything else.} O-O
    Re1 {The rook stands on the half-open file.} Nf6
    a3 {Keeps ...Nb4 away from your bishop.} b6
    Bc2 {Makes room for the queen to line up.} Bb7
    Qd3 {Queen and bishop aim at h7. If Black isn't careful, d5 opens everything.}`,
  "w-caro-two-knights": `dxe4 Nxe4 {Takes back and lets Black grab d4.} Qxd4
    Be3 {Hits the queen. That pawn costs Black a lot of time.} Qd8
    O-O-O {The rook stands behind your d3 bishop, so a bishop move can uncover an attack on the queen.} Nbd7
    Kb1 {Safe king, and a2 is protected.} Be7
    g4 {Start pushing on the kingside: g5 will chase a defender.}`,
  "w-caro-fantasy": `Nbd7 e5 {Chases the knight and gains space in the center.} Nd5
    Bg5 {Develops with an attack on the queen.} Be7
    Bxe7 {Trades Black's best bishop, which leaves d6 weak.} Qxe7
    Qxd4 {You have the pawn back and a strong queen. Nc3 comes next.}`,

  // ---------- Other defenses to 1.e4 ----------
  "w-pirc-be3": `b5 Bh6 {Offers to trade the bishop that guards the king.} Qa5
    Bxg7 {Takes it. Now the dark squares are weak.} Kxg7
    Kb1 {Protects a2, so your knight on c3 can move freely.} Nbd7
    h4 {Next is h5, to open the file.} b4
    Nce2 {Steps out of the way and attacks b4 with your queen. h5 is coming.}`,
  "w-modern": `Bb7 a4 {Attacks the b5 pawn before Black is ready.} b4
    Ne2 {Goes to the kingside, where it's useful.} Ngf6
    Ng3 {Protects e4 and gets closer to the king.} O-O
    c3 {Opens the queenside, where Black's pawns are loose.} bxc3
    bxc3 {You have a full center. Qd2 with Bh6 is a good way to go on.}`,
  "w-nimzowitsch": `Nf6 Qa4+ {Gets out of the attack with a check.} Bd7
    Qb3 {Steps away from the bishop and attacks b7.} Qc8
    Nf3 {Develops toward g5 and d4.} e6
    Ng5 {Adds pressure on e6 and f7.} Be7
    dxe6 {Opens the position against the king in the center.} Bxe6
    Nxe6 {Wins the bishop for the knight.} Qxe6+
    Be3 {Blocks with a developing move. If queens come off on b3, your a1 rook gets an open file.}`,
  "w-owens": `Be7 O-O {King safe first.} cxd4
    cxd4 {Two strong pawns in the center.} O-O
    e5 {Chases the knight and opens your bishop's line to h7.} Nd5
    Qe4 {Threatens mate on h7 and attacks the knight on d5.} g6
    Bh6 {Attacks the rook. The dark squares around the king belong to you.}`,
  "w-latvian": `exf3 Qxf3 {Takes back and develops the queen.} Nc6
    Bd3 {Hits Black's queen.} Qg4
    Qe3+ {Check, and it avoids the trade.} Be7
    O-O {Your rook gets the open f-file.} Nf6
    d5 {Chases the knight. Black's king is still in the center, so keep opening lines.}`,
  "w-elephant": `Re8 Bd2 {Gets ready to castle long.} Bb4
    O-O-O {Your king is safe, and you're still ahead.} Bxc3
    Bxc3 {Takes back with a strong bishop on the long diagonal.} Nxe4
    Qe3 {Attacks the knight from a protected square.} Nd7
    Bb5 {Develops the last piece and attacks d7. You're a pawn up with better pieces.}`,
  "w-damiano": `Qg5 Qxc7 {Don't trade queens yet. Take another pawn first.} Nd7
    h4 {Attacks the queen.} Qxg2
    h5+ {A pawn check that drives the king further out.} Kh6
    Qf4+ {Check. Black has to block with the queen, because ...g5 loses to hxg6 and a quick mate.} Qg5
    d4 {Your bishop now joins behind the queen. After the trade you take back with check and win easily.}`,
  "w-englund": `Bxd2+ Qxd2 {Now Nxc7+ is a threat.} Kd8
    e4 {Protects the knight on d5 and opens the f1 bishop.} Nge7
    Bc4 {Develops and supports d5 again.} Nxd5
    Bxd5 {Takes back and attacks f7. Black's king can't castle any more, so castle and open lines.}`,

  // ---------- 1.d4, second set ----------
  "qg-orthodox": `Nd5 Bxe7 {The trade Black wants. It's fine for you too.} Qxe7
    O-O {King safe before the center opens.} Nxc3
    Rxc3 {The rook takes back and can move sideways later.} e5
    dxe5 {Opens the d-file for your queen.} Nxe5
    Nxe5 {Trades the last active knight.} Qxe5
    f4 {Hits the queen and gets your pawns moving. e4 or f5 can follow.}`,
  "qg-tarrasch": `cxd4 Nxd4 {Your knight sits right in front of the lone pawn.} h6
    Be3 {Protects the knight on d4.} Re8
    Rc1 {Takes the half-open file.} Bf8
    Nxc6 {Changes the target: now c6 is weak as well.} bxc6
    Na4 {Heads for c5. A knight or bishop there keeps Black's pawns stuck.}`,
  "qg-chigorin": `Bb4 Qc2 {Protects c3 and e4.} O-O
    Rd1 {A rook behind the d-pawn makes d5 stronger.} Qe7
    Be2 {Breaks the pin on the f3 knight.} Rfd8
    O-O {The whole army is out and your center still stands. Now a3 and d5 are the ideas.}`,
  "qg-semi-slav": `b4 Ne4 {Goes forward, not back.} Be7
    Nxf6+ {Trades the knight that stops e4.} Nxf6
    e4 {The push you wanted.} O-O
    e5 {Chases the last kingside defender and opens the d3 bishop's line to h7.} Nd7
    Qc2 {Looks at h7 and c6 together, so Black has two things to worry about.}`,
  "london-bf5": `Qb6 c5 {Gains space and hits the queen.} Qxb3
    axb3 {The a-file is now open for your rook.} a6
    Nf3 {Develops and controls e5.} Nbd7
    b4 {Supports c5 and prepares b5.} Be7
    h3 {Gives the f4 bishop a square on h2. Later, b5 opens the queenside.}`,
  "london-qid": `d6 Nbd2 {Supports e4.} c5
    c3 {Holds d4 so e4 can follow.} Nbd7
    Qe2 {One more piece behind e4.} Re8
    e4 {Now you have two pawns side by side, and e5 is a threat. Keep h2 ready for the bishop.}`,
  "torre": `b6 Ne5 {The knight jumps in while Black is busy on the queenside.} Bb7
    Qf3 {Brings the queen toward the king.} Nbd7
    Qh3 {Attacks h7 together with the d3 bishop.} g6
    Bh6 {Hits the rook and takes the dark squares.} Re8
    f4 {Locks the knight in on e5. Castle short and push f5 or g4.}`,
  "stonewall-attack": `Qc7 Nd2 {Develops and can support e5 from f3.} b6
    Rf3 {The rook is on its way to h3.} Bb7
    Rh3 {Attacks h7 along with the d3 bishop.} g6
    Ndf3 {Protects e5 again. Qe1 and Qh4 bring the queen into the attack.}`,
  "blackmar-diemer": `c6 Qh4 {The queen heads straight for the king.} Bf5
    Bh6 {Offers to trade the bishop that defends the king.} Nbd7
    Rae1 {The last piece joins and faces e7.} e6
    Bb3 {Avoids ...b5 and protects c2. Next is h3, to push g4 at the f5 bishop.}`,
  "w-kid-samisch": `Nd7 Bd3 {Covers f5 and e4.} Ndf6
    exf5 {Opens the e-file and leaves Black's king with fewer pawns.} gxf5
    Nge2 {Finishes development and watches f4 and g3.} Kh8
    Kb1 {A quiet safety move.} a6
    Rhg1 {Prepares g4, to open the g-file at Black's king.}`,
  "w-kid-four-pawns": `Bg4 O-O {King safe. A big center needs a safe king.} Nbd7
    Re1 {Will protect e4 as soon as the e2 bishop moves.} Re8
    h3 {Makes the bishop trade itself for the knight.} Bxf3
    Bxf3 {Your bishop protects e4 now.} Qa5
    Be3 {All pieces help the center. The push e5 is your goal, but prepare it first.}`,
  "w-nimzo-qc2": `h6 Bh4 {Keeps the pin.} d5
    e3 {Supports d4 and opens the f1 bishop.} Nbd7
    cxd5 {Opens the c-file for your queen.} exd5
    Bd3 {A good diagonal toward the king.} Re8
    Ne2 {Leaves f3 to the pawn and protects d4.} c5
    O-O {You've caught up in development and still have both bishops.}`,
  "w-bogo": `e5 d5 {Gains space and sends the knight back.} Nb8
    e4 {A broad center, and the d2 knight protects e4.} O-O
    b4 {Takes space where you're stronger.} a5
    a3 {Keeps the pawns together.} Na6
    Rb1 {Protects b4. Ne1, Nd3 and then c5 is the way forward.}`,

  // ---------- Rare first moves ----------
  "bird": `Nc6 Nbd2 {Supports e4 and backs up the f3 knight.} b6
    Qh4 {The queen goes where the attack is.} Ba6
    c3 {Takes d4 away from Black's pieces.} e6
    Rf2 {Protects the e2 bishop, which nothing was guarding. Ne5 comes next.} Re8
    Ne5 {Hits c6, f7 and g6. Ndf3 brings the other knight over.}`,
  "larsen": `f6 Nc3 {Develops with an attack on d5.} Be6
    fxe5 {Opens the position while Black's king is in the center.} fxe5
    e4 {Hits d5 again.} d4
    Nd5 {A great square. It attacks the queen and c7. Castle next and use the f-file.}`,
  "english-botvinnik": `Be6 Nd5 {The knight takes the square this setup is all about.} Qd7
    Be3 {Covers d4, your one weak square.} f5
    Qd2 {Connects the rooks.} Rf7
    Rae1 {Puts a rook behind the e-pawn.} Raf8
    f4 {Your break. It hits e5 with everything ready behind it.}`,
};
