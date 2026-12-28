/*
 * What to do after each line where you play Black: the opponent's likely replies and your moves,
 * from where the line ends. Written like the lines: text in {braces} explains the move before it.
 * Keys are line ids. line-plan.test.ts checks that every line has a plan and that it can be played.
 */
export const BLACK_PLANS: Record<string, string> = {
  // ---------- Sicilian ----------
  "sicilian-najdorf": `g4 b5 {White attacks on one side, so you go on the other.} g5
    b4 {Hits the c3 knight first. Your own knight can wait a move.} Ne2
    Ne8 {Now the knight steps back. It protects d6 and g7.} f4
    a5 {Backs up b4 and gets ready to run.} f5
    a4 {Attacks the b3 knight. If White takes your bishop, you take the knight.}`,
  "sicilian-alapin": `Bb5 dxe5 {Trades, and your queen can see d4.} Nxe5
    Bd7 {Breaks the pin and offers a trade.} Nxd7
    Qxd7 {Takes back and protects c6.} Nc3
    e6 {Stops d5 and opens a way out for your bishop.} O-O
    Be7 {Ready to castle.} Qg4
    O-O {Protects g7. If Bh6 comes, ...Bf6 holds. White's lone d4 pawn is your target.}`,
  "sicilian-closed": `Be3 Nd4 {Your knight takes the best square in the center.} Qd2
    Rb8 {Puts the rook behind the pawn you want to push.} Nd1
    b5 {Your queenside attack starts.} c3
    Nxf3+ {Trade with check instead of going back.} Bxf3
    b4 {Attacks c3 and opens lines for your rook and the g7 bishop.}`,

  // ---------- Caro-Kann ----------
  "caro-advance": `Nbd2 c5 {The main break. It attacks the base of White's chain.} dxc5
    Nc6 {Attacks e5. The pawn on c5 can wait.} Nb3
    Be4 {Attacks the knight that protects e5.} Nfd4
    Nxd4 {Trade first. If the b3 knight takes back, the c5 pawn has no guard.} Nxd4
    Bxc5 {You have the pawn back and a strong bishop on e4. Castle next.}`,
  "caro-classical": `Bd2 Ngf6 {Develops and attacks the h5 pawn.} O-O-O
    Be7 {Prepares to castle.} Kb1
    O-O {Your king is safe behind solid pawns.} Ne4
    Nxe4 {You have less space, so trades help you.} Qxe4
    Nf6 {Hits the queen and h5 at the same time.} Qe2
    Qd5 {The queen takes the center and looks at a2 and h5. Next is ...c5.}`,
  "caro-exchange": `Nd2 e6 {Solid. Your light bishop is already outside the pawns.} Ngf3
    Bxf3 {Takes the knight that wants to land on e5.} Nxf3
    Bd6 {Offers to trade White's good bishop.} Bxd6
    Qxd6 {Your queen now controls e5.} O-O
    O-O {Both sides are safe. Now the plan starts.} Rfe1
    Rab8 {Prepares ...b5.} Qc2
    b5 {Next is ...b4, to break up White's queenside pawns.}`,

  // ---------- French ----------
  "french-advance": `Bb2 Bd7 {Clears c8 for the rook.} Be2
    Be7 {Develops and looks at b4.} O-O
    Rc8 {Takes the open file.} Qd2
    O-O {King safe before you open the center.} Rd1
    f6 {Attacks the front of the chain and opens the f-file for your rook.}`,
  "french-classical": `Qd2 Nc6 {More pressure on d4.} dxc5
    Nxc5 {The knight comes to a good square and frees the c8 bishop.} O-O-O
    a6 {White's king is on this side, so start pushing.} Kb1
    b5 {Gains space and prepares ...b4.} Ne2
    Bd7 {Connects the rooks. ...b4 and a rook on c8 come next.}`,
  "french-tarrasch": `exf6 Nxf6 {Your pieces come out fast.} O-O
    Bd6 {Controls e5 and f4.} Nf3
    O-O {The rook lands on the open f-file.} Bf4
    Bxf4 {Trades and pulls the knight in front of your rook.} Nxf4
    Ne4 {A strong square, and now the rook attacks f4.} g3
    g5 {Chases the knight. Bold, but the open file is yours.}`,

  // ---------- 1.e4 e5 ----------
  "e5-italian": `Nbd2 h6 {Keeps White's pieces out of g5.} Nf1
    Re8 {Protects e5 and supports the center.} Ng3
    Be6 {Offers to trade White's best bishop.} Bc2
    d5 {White's bishop left the diagonal, so take the center.} exd5
    Nxd5 {Your knight stands in the middle and looks at f4.}`,
  "e5-ruy": `d4 Qc7 {Protects e5 and c5.} Nbd2
    cxd4 {Opens the c-file for your queen.} cxd4
    Nc6 {Brings the knight back from the edge and hits d4.} Nb3
    a5 {Threatens ...a4 to push the knight away.} Be3
    a4 {Gains space and a move.} Nbd2
    Bd7 {Develops. A rook on c8 and pressure on the open file come next.}`,
  "e5-scotch": `Nc3 Qe6 {Lets your bishop out and attacks e5 and c4.} Qe4
    Bb4 {Develops and attacks the c3 knight.} Bd2
    Ba6 {The other bishop joins against c4.} b3
    Bxc3 {Trades the knight that fights for d5.} Bxc3
    d5 {Hits the queen and c4. Your pieces are all in play.}`,

  // ---------- King's Indian ----------
  "kid-classical": `Ne1 Nd7 {Gets out of the way of the f-pawn.} Nd3
    f5 {The attack begins.} Bd2
    Nf6 {Comes back and attacks e4.} f3
    f4 {Closes the center side and points your pawns at the king.} c5
    g5 {The next pawn follows.} Rc1
    Ng6 {Brings a piece closer. ...h5 and ...g4 open the game at White's king.}`,
  "kid-samisch": `d5 Ne5 {A strong square, attacking c4.} Ng3
    e6 {Opens the e-file while White's king is in the center.} Be2
    exd5 {Trade before White can settle.} cxd5
    a6 {Prepares ...b5.} a4
    h5 {Threatens ...h4 to chase the g3 knight.} O-O
    Nh7 {Opens the g7 bishop's line. Now ...h4 or ...f5 can follow.}`,
  "kid-fianchetto": `h3 Re8 {Your rook looks through e5 at e4.} Re1
    exd4 {Opens the e-file and gives your knight c5.} Nxd4
    Nc5 {Attacks e4 a second time.} Qc2
    a5 {Stops b4, so your knight can stay.} Be3
    a4 {Gains more space and makes b3 harder for White. ...Nfd7 and ...Qa5 are next.}`,

  // ---------- Queen's Gambit Declined and London ----------
  "qgd-tartakower": `Be2 Bb7 {The bishop gets its diagonal.} Bxf6
    Bxf6 {You have the two bishops, and this one looks at d4.} cxd5
    exd5 {Keeps a pawn in the center.} O-O
    Nd7 {Supports the push you want.} b4
    c5 {Your break, right on time.} bxc5
    bxc5 {Two pawns side by side and an open b-file. Keep pressing on d4.}`,
  "qgd-exchange": `Rab1 a5 {Makes White spend time on b4.} a3
    Ne4 {Takes the strong square and offers trades.} Bxe7
    Qxe7 {The queen supports the knight.} b4
    axb4 {Opens the a-file for your rook.} axb4
    Ng6 {Joins the kingside. ...Bg4 or ...Nh4 brings more pieces at the king.}`,
  "vs-london": `Bd3 b6 {Prepares a home for the c8 bishop.} Ne5
    Bb7 {Protects the c6 knight, which White's knight on e5 attacks.} f4
    Ne7 {Heads for f5 to challenge White's bishop.} Qf3
    Nf5 {Attacks the g3 bishop and stops White's attack.} Bf2
    Be7 {Clears d6 for the f5 knight. From there it covers e4.}`,

  // ---------- More Sicilians ----------
  "sicilian-najdorf-bg5": `g4 b5 {Starts your attack at once.} Bxf6
    Nxf6 {Takes back and attacks e4 and g4.} g5
    Nd7 {Goes back and lets the e7 bishop see g5.} f5
    Bxg5+ {Takes the pawn with check.} Kb1
    Ne5 {Hits the queen. This knight protects f7 and holds your position together.}`,
  "sicilian-najdorf-be2": `Be3 Be6 {Watches d5, the square both sides want.} Qd2
    Nbd7 {Leaves the c-file open for your rook.} a4
    Rc8 {Takes that file.} a5
    Qc7 {Attacks a5 and doubles on the file.} Rfd1
    Rfe8 {Everything is in place. Wait for the right moment to play ...d5.}`,
  "sicilian-dragon": `Bb3 Ne5 {Heads for c4 and opens your rook's file.} h4
    h5 {Slows down White's attack.} Kb1
    Nc4 {Attacks the queen and the bishop.} Bxc4
    Rxc4 {Your rook is active and looks at d4 and c3.} g4
    hxg4 {Take it. White wants open lines, but you get pawns.} h5
    Nxh5 {Takes again and opens your bishop's view of d4.}`,
  "sicilian-accelerated": `Bb3 d6 {Frees the c8 bishop.} f3
    Bd7 {Develops and clears c8.} Qd2
    Nxd4 {A trade gives you more room.} Bxd4
    b5 {Gains space and prepares ...b4.} h4
    a5 {Threatens ...a4 against the b3 bishop. You're the faster one here.}`,
  "sicilian-sveshnikov": `Nd5 Be7 {Breaks the pin.} Bxf6
    Bxf6 {You have the two bishops.} c3
    O-O {King safe. The d5 knight looks good but can't do much alone.} Nc2
    Bg5 {A better diagonal for the bishop.} a4
    bxa4 {Opens the b-file.} Rxa4
    a5 {Keeps the pawn from being a target.} Bc4
    Rb8 {Attacks b2. ...Kh8 and ...f5 come next.}`,
  "sicilian-taimanov": `O-O-O Bb4 {Pressure on the c3 knight.} f3
    Ne5 {Looks at c4 and opens your queen's line to c3.} Nb3
    b5 {Gains space and prepares ...Bb7.} Qe1
    Be7 {The bishop has done its job. It goes back to guard the king.} f4
    Ng6 {Attacks f4 together with your queen.}`,
  "sicilian-moscow": `Re1 e6 {Prepares ...d5.} d4
    cxd4 {Trade so White doesn't get a big center.} cxd4
    d5 {Your own share of the center.} e5
    Ne4 {A strong square for the knight.} Nbd2
    Nxd2 {A trade is fine: you have less space.} Bxd2
    Be7 {Castle next. Then use the c-file with your rooks.}`,
  "sicilian-morra": `Qe2 Be7 {Get the king safe first.} Rd1
    e5 {Stops White's e5 for good.} h3
    O-O {The hardest part is done.} Be3
    Be6 {Offers to trade White's attacking bishop.} Rac1
    Rc8 {Meets the rook. You're still a pawn up, so every trade helps.}`,

  // ---------- Stopping early attacks ----------
  "stop-scholars-mate": `d3 d6 {Protects e5 and opens the c8 bishop.} O-O
    O-O {Your king is safe. White's queen came out for nothing.} Nbc3
    Na5 {Hunts the bishop.} Bb3
    Nxb3 {You have the two bishops now.} axb3
    c6 {Prepares ...d5.} h3
    d5 {Takes the center. You're the one with the better game.}`,
  "stop-fried-liver": `O-O O-O {King safe, and your pieces are ready to go.} Re1
    Re8 {Backs up the e-pawn.} Nc3
    f5 {Gets the pawns moving.} Nxd5
    cxd5 {Now you have a strong center.} Bf1
    e4 {Hits the knight and opens your bishop's line to h2.}`,
  "stop-kings-gambit": `Bxd5 Qxd5 {Takes back with an active queen.} Nc3
    Qd8 {Steps away. It lost a move, but you have the two bishops.} d4
    O-O {King safe before the center opens.} Bxf4
    Bf5 {Develops and attacks c2.} Qe2
    Bd6 {Offers to trade White's active bishop. White's king has fewer pawns around it.}`,
  "stop-danish": `Be2 Bb4+ {Develops with check.} Nc3
    Bxf3 {Removes the knight that protects d4.} Bxf3
    Qc4 {Attacks d4 and keeps White from castling.} Bxc6+
    bxc6 {Takes back. The open b-file is useful later.} Qe2+
    Qxe2+ {Without queens White has no attack.} Kxe2
    O-O-O {Castles with an attack on d4.} Be3
    Ne7 {Goes to f5 or d5, to press on d4 again.}`,
  "stop-vienna-gambit": `Bf4 Nc6 {Develops and attacks e5.} O-O-O
    Be6 {Protects d5 and looks toward White's king.} h4
    Qa5 {Attacks a2, right next to White's king.} Kb1
    d4 {Opens your bishop's line to a2.} c4
    b5 {Rips open the files at White's king. Taking this pawn helps you.}`,
  "stop-evans-gambit": `dxe5 Bb6 {Keeps the bishop safe and looking at f2.} Nbd2
    Na5 {Hits the queen and the c4 bishop.} Qc2
    Nxc4 {White's main attacker is gone.} Nxc4
    d5 {Opens the center and attacks the knight.} exd5
    Qxd5 {Attacks the knight again.} Nxb6
    axb6 {Opens the a-file for your rook.} O-O
    Ne7 {Castle next. You have the better pawns and nothing to fear.}`,

  // ---------- 1.e4 e5, more ----------
  "e5-berlin": `Nc3 Ke8 {Out of the d-file. The king is safe here without queens.} h3
    h5 {Stops g4, so your f5 knight can stay.} Bf4
    Be7 {Simple development.} Rad1
    Be6 {Develops and attacks a2.} Ng5
    Rh6 {Protects e6 and brings the rook into play.}`,
  "e5-bishops-opening": `O-O dxe4 {Trade first, so White can't put pressure on d5.} dxe4
    O-O {Gets the king off the open center.} Re1
    Na6 {Heads for c5.} c3
    Nc5 {Attacks the b3 bishop and e4.} Bc2
    Qe7 {Protects e5. ...Rd8 and ...Bg4 bring in the rest.}`,
  "e5-four-knights": `Bg5 Bxc3 {Trade before White plays Nd5.} bxc3
    Qe7 {Protects e5 and clears d8.} Re1
    Nd8 {The knight goes to e6 to chase the bishop.} d4
    Ne6 {Hits the bishop and d4.} Bc1
    Rd8 {Backs up d6. If the center opens, the rook looks down the d-file at White's queen.}`,
  "petroff": `c4 Nb4 {Attacks the d3 bishop.} Be2
    O-O {King safe before the center opens.} Nc3
    Bf5 {Supports your e4 knight.} a3
    Nxc3 {Trade, so both of your knights don't hang.} bxc3
    Nc6 {Comes back and attacks d4.} Re1
    Re8 {The open file is shared. ...Bf6 or ...dxc4 are good next ideas.}`,
  "philidor": `Re1 c6 {Covers d5 and gives the queen c7.} a4
    Qc7 {Protects e5 and stays off the d-file.} h3
    b6 {Makes room for the bishop.} Be3
    Bb7 {Now all your minor pieces are out.} Qd2
    a6 {Prepares ...b5 to gain some space.}`,

  // ---------- Caro-Kann and French, more ----------
  "caro-panov": `Bd3 O-O {King safe first.} O-O
    Nc6 {Develops with an attack on d4.} Re1
    Bf6 {One more attacker on d4.} Be4
    Nce7 {Supports the knight on d5, the square in front of the lone pawn.} Ne5
    Bd7 {On its way to c6. Trade pieces, and d4 gets weaker.}`,
  "caro-two-knights": `d4 Nf6 {Develops and attacks e4.} Bd3
    dxe4 {Trades in the center.} Nxe4
    Nbd7 {Ready to take back on f6.} c3
    Nxe4 {Another trade that frees your game.} Qxe4
    Nf6 {Develops and hits the queen.} Qe2
    Be7 {Simple and solid.} O-O
    O-O {No weak points. Next, ...c5 challenges d4.}`,
  "caro-fantasy": `Qd3 b6 {Prepares to trade your problem bishop.} Ne2
    Ba6 {Attacks the queen.} Qe3
    O-O {Your king is safe, White's isn't yet.} O-O-O
    c5 {Attacks the center and opens lines at White's king.} exd5
    exd5 {Keeps your center.} a3
    Bxc3 {Trade, so you don't lose time.} Nxc3
    Bxf1 {Takes the bishop too. ...Nbc6 comes next and attacks d4 again.}`,
  "french-winawer": `Qg4 Qc7 {Lets White take pawns while you open the center.} Qxg7
    Rg8 {Gains time on the queen.} Qxh7
    cxd4 {Now your queen looks at c3.} Ne2
    Nbc6 {Develops with an attack on e5.} f4
    Bd7 {Prepares to castle long.} Qd3
    dxc3 {You have a pawn deep in White's camp. Castle long and play on the open g-file.}`,
  "french-exchange": `Bg5 Bg4 {You pin the knight too.} Nbd2
    Nbd7 {Protects your f6 knight.} c3
    c6 {Holds d5 and gives the queen c7.} Qc2
    Qc7 {Steps out of the pin and connects the rooks.} Rfe1
    Rfe8 {Fights for the only open file. ...Bh5 and ...Bg6 can trade White's good bishop.}`,

  // ---------- Scandinavian, Pirc, Alekhine ----------
  "scandi-qa5": `O-O Nbd7 {Supports f6 and e5.} Qe2
    Bb4 {Develops with pressure on c3.} a3
    Bxc3 {Trades the knight that could jump to d5.} Bxc3
    Qc7 {The queen goes home safely.} Ne5
    Nd5 {A great square. It attacks the c3 bishop.} Nxd7
    Qxd7 {Takes back. Castle next, and your d5 knight is hard to move.}`,
  "scandi-nf6": `Be2 O-O {Castle before you attack the center.} O-O
    Bg4 {Goes after the knight that protects d4.} Be3
    Nc6 {Attacks d4 a second time.} d5
    Bxf3 {Take before you move the knight.} Bxf3
    Ne5 {Attacks c4 and the f3 bishop. White can't keep both without trading a bishop for a knight.}`,
  "pirc-classical": `a4 Nbd7 {Supports ...e5.} h3
    e5 {Your share of the center.} dxe5
    dxe5 {Now d5 is covered by your c-pawn.} Be3
    Qe7 {Protects e5 and clears d8 for a rook.} Qd3
    Nh5 {Heads for f4, close to White's king.}`,
  "pirc-austrian": `d5 Rb8 {Prepares ...b5.} Kh1
    Nc7 {Supports ...b5 and hits d5.} a4
    a6 {Gets ready for the push.} a5
    b5 {Push anyway. If White takes in passing, the b-file opens for you.} axb6
    Rxb6 {The rook looks down the b-file at the b2 pawn. That's your side of the board.}`,
  "alekhine": `c4 Nb6 {The knight steps away and attacks c4.} Nc3
    O-O {Castle first, then hit the center.} Be3
    Nc6 {Attacks d4 and e5.} exd6
    cxd6 {Keeps a pawn in the center.} d5
    exd5 {Trade before you move the knight.} Nxd5
    Nxd5 {Another trade gives you room.} Qxd5
    Bf6 {Your bishop looks at b2. ...Be6 can hit the queen next.}`,

  // ---------- Slav and Queen's Gambit Accepted ----------
  "slav-main": `Qe2 Nbd7 {Develops and supports e5 and c5.} e4
    Bg6 {Attacks e4 from here.} Bd3
    Bh5 {Pins the f3 knight.} e5
    Nd5 {A strong square in the center.} Nxd5
    cxd5 {Your pawns are solid and the c-file is open.} Qe3
    Re8 {Clears f8 for the knight, where it protects h7.}`,
  "slav-quiet": `Nxg6 hxg6 {Opens the h-file for your rook.} Bd3
    Nbd7 {Supports ...e5 and ...c5.} O-O
    Bd6 {Points at h2.} h3
    O-O {Brings the king to safety now that h3 is played.} Qc2
    dxc4 {Wait until the bishop has moved once, then take.} Bxc4
    b5 {Hits the bishop and gains space. Next, aim for ...c5.}`,
  "slav-exchange": `Nf3 e6 {Your bishop is already outside, so this is fine.} Bd3
    Bxd3 {A fair trade.} Qxd3
    Bd6 {Offers another one.} Bxd6
    Qxd6 {Your queen controls e5.} O-O
    O-O {Everything is equal. Now fight for the c-file.} Rfc1
    Rfc8 {Meets the rook. ...Na5 to c4 is a good plan.}`,
  "semi-slav-meran": `O-O a6 {Protects b5, so the c-pawn can move.} e4
    c5 {The freeing move. Your b7 bishop wakes up.} d5
    c4 {Gains space and hits the bishop.} Bc2
    Qc7 {Off the d-file and looking at h2.} dxe6
    fxe6 {Takes back and covers d5 and f5.} Nd4
    Nc5 {Protects e6 and attacks e4.}`,
  "qga": `Qe2 b5 {Gains a move on the bishop.} Bb3
    Bb7 {Your best bishop takes the long diagonal.} Rd1
    Nbd7 {Blocks the d-file and protects c5.} Nc3
    Qc7 {Steps off the rook's file.} e4
    cxd4 {Opens the c-file at the right time.} Nxd4
    Bc5 {Attacks the knight. Castle next.}`,

  // ---------- Nimzo-Indian and Queen's Indian ----------
  "nimzo-e3": `a3 Bxc3 {Trade and leave White with doubled pawns.} bxc3
    dxc4 {White's bishop has to spend another move.} Bxc4
    Qc7 {Supports ...e5.} Bd3
    e5 {Your freeing move.} Qc2
    Re8 {Threatens ...e4 to hit the bishop and the knight.}`,
  "nimzo-qc2": `e3 h6 {Asks the bishop to decide.} Bh4
    d6 {Controls e5.} f3
    Nbd7 {Supports f6 and c5.} Bd3
    c5 {Attacks the center.} Ne2
    Rc8 {The rook faces White's queen.} O-O
    cxd4 {Opens the file. White's c4 pawn is your target now.}`,
  "qid": `Bg2 c6 {Prepares ...d5.} Bc3
    d5 {Takes your share of the center.} Ne5
    Nfd7 {Challenges the strong knight.} Nxd7
    Nxd7 {Another piece comes out with the trade.} Nd2
    O-O {Castle before the center opens.} O-O
    Rc8 {Supports the c-pawn.} e4
    c5 {Hits back at once. The center opens and your pieces are ready.}`,

  // ---------- Grünfeld, Benoni, Benko ----------
  "grunfeld-rb1": `Bd2 Qxa2 {Takes the pawn. It's yours if you develop well.} O-O
    Bg4 {Attacks a protector of d4.} Bg5
    h6 {Makes the bishop choose.} Be3
    Nc6 {Develops and attacks d4.} d5
    Na5 {Protects b7 and heads for c4. Your a-pawn can become a queen later.}`,
  "grunfeld-bc4": `O-O Bg4 {Provokes f3.} f3
    Na5 {Hits the c4 bishop.} Bd3
    cxd4 {Opens the c-file.} cxd4
    Be6 {Looks at c4 and a2.} d5
    Bxa1 {Take the rook. White gets an attack for it.} Qxa1
    f6 {Blocks the queen's diagonal. Defend calmly and your extra material counts.}`,
  "grunfeld-russian": `Be2 b5 {Hits the queen.} Qb3
    c5 {Attacks d4 while the queen moves around.} dxc5
    Bb7 {Attacks e4. The c5 pawn can wait.} O-O
    Nxe4 {Wins the pawn and opens your g7 bishop.} Nxe4
    Bxe4 {Takes back. Both your bishops look at White's queenside.}`,
  "benoni-classical": `Nd2 a6 {Prepares ...b5.} a4
    Nbd7 {Covers e5 and supports your pawns.} h3
    Rb8 {The rook backs up ...b5.} a5
    b5 {Push anyway: taking on the way opens the file for you.} axb6
    Rxb6 {Your rook attacks b2. ...Bb7 and ...a5 are good next moves.}`,
  "benko": `g3 O-O {Castle first. The pressure won't run away.} Kg2
    Nbd7 {Leaves the back row clear for your rooks.} Re1
    Qb6 {Looks at b2 and leaves the a-file to your rook.} h3
    Rfb8 {Both rooks have open files now. That's what the pawn bought.} Re2
    Ne8 {Opens the g7 bishop's line to c3. The knight can go to c7 and b5.}`,

  // ---------- Dutch ----------
  "dutch-leningrad": `d5 Na6 {Develops and looks at c5.} Rb1
    Bd7 {Connects your pieces and supports ...c6.} b4
    c6 {Attacks d5 and opens lines for your pieces.} dxc6
    bxc6 {Now your pawns cover d5.} a3
    Nc7 {Heads for e6, where it looks at c5 and d4. ...Rb8 is useful too.}`,
  "dutch-stonewall": `Ne5 O-O {King safe, rook behind the f-pawn.} Nd2
    b6 {Gives your problem bishop a way out.} Bb2
    Bb7 {Now it helps when you push ...c5.} Ndf3
    Ne4 {Your knight takes its best square.} Nd3
    Nd7 {Covers e5 and c5. ...c5 or ...Rf6 to h6 come next.}`,

  // ---------- Against other first moves ----------
  "vs-catalan": `Bg5 Nbd7 {Protects f6 and supports ...c5.} Bxf6
    Nxf6 {The two bishops are yours.} Nbd2
    Rc8 {Backs up the c-pawn.} Nb3
    c5 {The move you were working for.} dxc5
    Bd5 {A strong bishop in the center. Win c5 back next.}`,
  "vs-trompowsky": `Nc3 g6 {Makes a home for the bishop.} Qd2
    Qe7 {Goes back before it gets chased.} O-O-O
    a6 {White's king went long, so get ready on that side.} h4
    Bg7 {Looks at d4. The two bishops like the long game.} Kb1
    b5 {Gains space at White's king. ...Nd7 and ...Bb7 come next.}`,
  "vs-english": `a3 O-O {Castle first. Your center can wait a move.} b4
    Be6 {Develops and watches c4 and d5.} Rb1
    f6 {Holds e5 firmly.} d3
    a5 {Stops White's pawns from rolling.} b5
    Nd4 {Your knight jumps into the center. Trading it helps you too.}`,
  "vs-reti": `h3 Bh5 {Keeps the bishop, which still looks at the f3 knight.} e4
    dxe4 {Opens the d-file.} dxe4
    Bc5 {An active square, looking at f2.} Qe1
    O-O {Gets the king safe and frees the rook for e8.} Nc4
    Re8 {Protects e5. ...b5 and ...Bg6 are good next moves.}`,
  "vs-bird": `d3 c5 {Takes space in the center.} Qe1
    Nc6 {Fights for e5.} Nbd2
    Qc7 {Supports the push to e5.} Qh4
    e5 {Take the center before White attacks.} fxe5
    Nxe5 {Your pieces are more active. ...Re8 and ...Bf5 come next.}`,
  "vs-larsen": `Nc3 Be6 {Protects d5.} fxe5
    fxe5 {Keeps your strong pawn in the center.} e4
    d4 {Hits the knight and shuts out the b2 bishop.} Nd5
    Qd7 {Steps away and protects your bishops.} O-O
    O-O-O {Your king goes long. Next, ...Nf6 fights the d5 knight.}`,
  "sicilian-rossolimo": `Be3 Nd7 {Protects c5 and opens the g7 bishop.} Qd2
    e5 {Takes d4 away from White's pieces.} Bh6
    Qe7 {Develops and covers the dark squares.} Bxg7
    Kxg7 {Your king is fine here.} O-O
    Rd8 {Looks down the d-file.} a3
    Nf8 {On the way to e6, where it eyes d4 and f4.}`,
  "sicilian-grand-prix": `O-O O-O {Castle now. White's attack isn't ready yet.} d3
    a6 {Prepares ...b5.} Qe1
    b5 {Gains time on the bishop.} Bb3
    Bb7 {Takes the long diagonal.} Qh4
    Nd4 {Opens the b7 bishop and attacks f3 and b3. White's attack slows down.}`,
  "sicilian-wing": `axb4 Bxb4 {Develops with your pawn plus.} c3
    Be7 {Steps back in time.} Na3
    Nf6 {Develops and protects the queen.} Nb5
    Qd8 {Goes home and covers c7.} Nxe5
    O-O {White got the pawn back, but the king is still in the center. ...Nc6 and ...Re8 next.}`,
  "sicilian-kan": `c4 Be7 {Get ready to castle.} Nc3
    O-O {Your king sits behind a solid wall.} Be3
    b6 {Makes room for the bishop.} Rac1
    Bb7 {Attacks e4, White's most important pawn.} f3
    Nbd7 {Everything is developed. Put rooks on c8 and e8 and wait for ...d5 or ...b5.}`,
  "sicilian-classical": `f3 Be7 {Breaks the pin.} h4
    Rc8 {Lines up with White's king on the c-file.} Kb1
    Nxd4 {Trades and opens the file for the rook.} Qxd4
    b5 {Your attack starts.} Qd2
    b4 {Chases the knight that protects e4. ...Qa5 comes next.}`,
  "sicilian-scheveningen": `Kh1 Qc7 {The queen's usual square.} Qe1
    Nxd4 {A trade that makes ...b5 possible.} Bxd4
    b5 {Gains space and prepares ...Bb7.} a3
    Bb7 {The bishop aims at e4.} Qg3
    Bc6 {Protects b5. ...Qb7 next puts two pieces on e4.}`,
  "sicilian-najdorf-bc4": `f4 Bb7 {Develops with an attack on e4.} f5
    e5 {Closes the b3 bishop's hopes on e6 and chases the knight.} Nde2
    Nbd7 {Protects e5 and f6.} Ng3
    h5 {Threatens ...h4. The rook helps from h8.} Qf3
    h4 {Chases the knight. ...Rc8 and pressure on e4 follow.}`,

  // ---------- Caro-Kann and French, side lines ----------
  "caro-tartakower": `Bd2 h4 {Takes g3 away from White's pieces.} h3
    Nd7 {The knight is heading for f8.} O-O-O
    Nf8 {Protects h7 and opens the c8 bishop.} Kb1
    Be6 {Develops and looks at a2.} c4
    Qd7 {Connects the rooks. White's king is long, so ...b5 is your attack.}`,
  "caro-advance-h4": `Nf3 Bg4 {Pins the knight that protects d4 and h4.} Be2
    Nf5 {Attacks d4. Your queen now sees h4.} cxd5
    cxd5 {Keeps a strong pawn in the center.} O-O
    Nc6 {One more attacker on d4.} Be3
    Bxf3 {Removes the knight that held h4.} Bxf3
    Qxh4 {Wins the pawn that was pushed too far.}`,
  "french-rubinstein": `Qe2 b6 {Protects c5 and opens a way for the bishop.} Bf4
    Bb7 {Your problem bishop is now your best one.} Rad1
    Qe7 {Connects the rooks.} Ne5
    Rad8 {Challenges the open file.} Rfe1
    Nd5 {Attacks the f4 bishop from a strong square.}`,
  "french-steinitz": `O-O-O a6 {Prepares ...b5.} h4
    Nxd4 {Trades and leaves fewer attackers.} Bxd4
    b5 {Your pawns run at the king.} Rh3
    b4 {Hits the c3 knight.} Na4
    Bxd4 {Trades off another piece.} Qxd4
    Qa5 {Attacks the a4 knight and protects b4.}`,
  "french-kia": `Re1 b5 {Starts at once: this is a race.} e5
    Nd7 {Goes back and attacks e5.} Nf1
    a5 {The next pawn comes.} h4
    b4 {Gains space.} Bf4
    Ba6 {Your problem bishop finds a diagonal.} N1h2
    a4 {Next is ...a3, to open lines on White's queenside.}`,

  // ---------- 1.e4 e5, side lines ----------
  "e5-two-knights": `h3 Nc6 {Comes back from the edge.} d4
    exd4 {Trades to open the center.} cxd4
    d5 {Strikes before White is ready.} e5
    Ne4 {A strong square, protected by d5.} Nc3
    Bf5 {Supports the knight. You have full equality and active pieces.}`,
  "e5-marshall": `Be3 Bg4 {Attacks the queen.} Qd3
    Rae8 {Your last piece joins and looks at e3.} Nd2
    Re6 {Ready to swing over to h6.} a4
    Qh5 {Makes room for ...Bh3 and the rook.} axb5
    axb5 {Keep the attack going. All your pieces point at White's king.}`,
  "e5-ruy-exchange": `Nc3 Bd6 {Develops and looks at h2.} Be3
    b6 {Protects c5.} a4
    O-O-O {The king helps your pawns and the rook gets the d-file.} a5
    Kb7 {Protects a6 and b6.} e5
    Be7 {Steps back and uncovers your rook. Trade rooks, but keep both bishops.}`,
  "e5-ruy-open": `Nbd2 Nc5 {Attacks the b3 bishop.} Bc2
    Bg4 {Pins the knight that protects e5.} h3
    Bh5 {Keeps the pin.} Re1
    Ne6 {A solid square that controls d4.} Nf1
    O-O {King safe. ...Bg6 can trade White's good bishop next.}`,
  "e5-scotch-gambit": `O-O Bc5 {An active bishop, facing White's king.} f3
    Ng5 {Still close to White's king.} f4
    Ne4 {Back to the best square.} Be3
    Bb6 {Protected, so ...c5 becomes possible.} Nd2
    Nxd2 {A fair trade.} Qxd2
    c5 {Chases the d4 knight. Your two bishops get to work.}`,
  "e5-ponziani": `Qxe5+ Nxe5 {Without queens the game is calm.} Nd2
    d6 {Protects the knight and opens the c8 bishop.} Nf3
    Nxf3+ {Leaves White with doubled pawns.} gxf3
    Be7 {Simple development.} Be3
    O-O {You have no weak pawns. ...Bf5 and ...Bf6 are good squares next.}`,
  "e5-center-game": `Bc4 d6 {Opens the c8 bishop.} f3
    Ne5 {Hits the c4 bishop.} Bb3
    a5 {Protects b4 and threatens ...a4.} a4
    c6 {Prepares ...b5 and covers d5.} Nge2
    b5 {Opens lines at White's king. Your attack is faster.}`,
  "e5-vienna-g3": `Nf3 O-O {Castle before White opens the center.} O-O
    Nd7 {Protects e5.} Re1
    c6 {Shuts out the g2 bishop.} d4
    exd4 {Trade, so White can't push further.} cxd4
    Nf6 {Controls d5 and e4. ...Be6 or ...Bf5 comes next.}`,

  // ---------- Scandinavian, Pirc, Modern, King's Indian ----------
  "scandi-qd6": `h3 Bxf3 {Trade: your pawns fit well without this bishop.} Bxf3
    O-O {Castles behind a solid pawn wall.} Bf4
    Qd8 {Steps back from the bishop.} Qd3
    Nbd7 {Covers e5 and c5.} Rfe1
    Re8 {Solid everywhere. ...Nb6 to d5 is a good plan.}`,
  "pirc-be3": `O-O Bg7 {Develops and prepares to castle.} h3
    O-O {White castled short, so it's safe for you too.} a4
    b4 {Hits the knight.} Ne2
    exd4 {Opens the e-file and the g7 bishop's diagonal.} Nexd4
    Bb7 {Next is ...c5, which chases the knight and opens this bishop to e4.}`,
  "modern": `O-O-O Bb7 {Puts the bishop on its best diagonal, facing e4.} h4
    h5 {Stops the pawn before it reaches h5.} Nh3
    c5 {Opens the c-file at White's king.} dxc5
    Nxc5 {Your knight attacks e4. ...Rc8 and ...Nf6 bring in the rest.}`,
  "kid-four-pawns": `e5 dxe5 {Take before the center rolls over you.} fxe5
    Ng4 {Attacks e5 together with your g7 bishop.} Bg5
    Qb6 {Steps away and attacks b2.} O-O
    Nxe5 {Wins a pawn. White's center is falling apart.} Qd2
    Bf5 {Develops. ...Nbd7 next, and White has to prove something for the pawn.}`,

  // ---------- 1.d4, more defenses ----------
  "qgd-bf4": `Qc2 Nc6 {Develops and looks at b4 and d4.} a3
    Qa5 {Attacks c3 and makes castling long risky.} Rd1
    Be7 {Goes back before b4 comes.} Be2
    dxc4 {Now the bishop has to move twice.} Bxc4
    Nh5 {Goes after the f4 bishop. You'll have the two bishops.}`,
  "qgd-ragozin": `Rc1 dxc4 {Wins a move, because the bishop takes back.} Bxc4
    c5 {Attacks d4 and gives the b4 bishop support.} O-O
    cxd4 {Opens lines for your bishops.} exd4
    Nc6 {Attacks the lone pawn on d4.} Ne4
    Qd8 {Steps back, still looking at d4. If a3 hits your bishop, move it first. Then play ...b6 and ...Bb7.}`,
  "qgd-cambridge": `Qc2 O-O {Castle, then open the center.} Be2
    e5 {Opens the center while White's king is there.} O-O
    exd4 {Attacks the c3 knight.} Nb3
    Qb6 {Steps away and protects d4 and b4.} exd4
    dxc4 {Attacks the b3 knight.} Bxc4
    a5 {Protects b4 and prepares ...a4. White's lone d4 pawn is a target.}`,
  "tarrasch": `Bg5 cxd4 {Fixes the center.} Nxd4
    h6 {Asks the bishop to move.} Be3
    Re8 {The rook goes to the half-open file.} Rc1
    Bf8 {Clears the file, so the rook looks at e3.} Nxc6
    bxc6 {Now d5 has a protector.} Na4
    Bd7 {Protects c6. ...Ng4 or ...Qa5 brings you active play.}`,
  "slav-chebanenko": `Be2 e6 {Supports d5.} h3
    Bxf3 {Trade: your pawns stand on the light squares anyway.} Bxf3
    Nbd7 {Develops and supports f6.} O-O
    Bd6 {Controls e5.} Bb2
    O-O {King safe. Next, ...Re8 gets ready for ...e5.}`,
  "semi-slav-moscow": `O-O Bg7 {The bishop gets the long diagonal.} Rc1
    O-O {Castles before you open the game.} Re1
    Qe7 {Clears the diagonal, so the bishop sees d4.} Qe2
    b6 {Makes room for the last bishop.} Ne4
    Bb7 {Now ...c5 opens the game for both bishops.}`,
  "qga-e4": `Ne2 Bg4 {Provokes f3.} f3
    Be6 {Now g1 to c5 is a bit weak and this bishop watches d5.} Nbc3
    Qd7 {Prepares to castle long.} O-O
    O-O-O {Your rook lines up with d4. ...g5 or ...f6 can open the game.}`,
  "nimzo-samisch": `dxc5 Qa5 {Attacks c5 and c3 at once.} e4
    Ne7 {Steps back safely. It can go to c6 or g6.} Be3
    O-O {Castle. The c5 pawn won't run away.} Qb3
    Qc7 {Attacks c5 again and stays out of trouble.} Bb5
    e5 {Takes space and limits the e3 bishop. ...Be6 comes next.}`,
  "bogo": `O-O O-O {Castle first, then take your share of the center.} e4
    e5 {Takes your share of the center.} d5
    Nb8 {Goes back to start again from a better square.} Ne1
    a5 {Slows down b4.} Nd3
    Na6 {Covers c5. ...Bg4 and ...c6 come next.}`,
  "grunfeld-g3": `Nc3 Nc6 {Develops with an attack on d4.} e3
    e5 {Your main break.} d5
    Na5 {Goes to the side but looks at c4.} e4
    c6 {Breaks up White's center at once.} Bg5
    f6 {Chases the bishop and protects e5.} Be3
    cxd5 {Opens the c-file. ...Be6 and a knight on c4 come next.}`,
  "budapest": `Nxe5 Nxe5 {You have the pawn back.} Be2
    O-O {Castles and frees the rook for e8.} O-O
    d6 {Protects the knight.} a3
    Bxd2 {Trade: the bishop has no better square.} Qxd2
    b6 {Gives the other bishop a diagonal.} b4
    Bb7 {Looks at g2. ...Rfe8 and ...Re6 can bring a rook at the king.}`,
  "albin": `O-O Ngxe5 {Takes the pawn back.} Nxe5
    Nxe5 {Your knight is strong here and attacks c4.} Nd2
    Be7 {Prepares to castle.} b3
    O-O {Your development is finished on this side.} Bb2
    c5 {Protects the d4 pawn, which cramps White.}`,
  "benoni-h3": `Bxb5 Nxe4 {A trick: the knight can be taken, but you get the bishop.} Nxe4
    Qa5+ {Check, and it attacks the b5 bishop.} Nfd2
    Qxb5 {You have the piece back.} Nxd6
    Qa6 {Attacks the knight and keeps White from castling for now.} N2c4
    Nd7 {Develops toward e5.} O-O
    Ne5 {Challenges c4 and opens the c8 bishop. Your active pieces make up for the pawn.}`,
  "vs-london-kid": `Qb3 Nc6 {Develops. Let White trade queens.} O-O
    Be6 {Develops and lines up with the queen on b3.} Qxb6
    axb6 {Opens the a-file for your rook.} a3
    h6 {Covers g5 and gives the king air.} Nbd2
    Nd5 {Attacks the f4 bishop and opens your own on g7.}`,
  "vs-jobava": `Be2 Bf5 {Gets this bishop out before ...e6.} O-O
    e6 {Protects d5 and opens the other bishop.} h3
    Bd6 {Offers to trade White's best piece.} Bxd6
    Qxd6 {Your queen controls e5.} Re1
    O-O {King safe. ...Rac8 and ...b5 use the open file next.}`,
  "vs-colle": `Qe2 Bd6 {Points at h2 together with your queen.} Re1
    Ng4 {Attacks h2 and f2, and clears the way for ...Nge5.} h3
    Nge5 {Trades the knight that protects White's king.} Nxe5
    Nxe5 {Attacks the d3 bishop.} exd5
    exd5 {Opens the c8 bishop, which now looks at h3.}`,
  "vs-stonewall": `h3 Bh5 {Keeps the pin.} Nbd2
    cxd4 {Opens the c-file.} cxd4
    O-O {Castle now, because the c-file is opening.} Qe1
    Nb4 {Attacks the d3 bishop.} Bb1
    Rc8 {Takes the open file. ...Nc2 or ...Bg6 is next, and White's queenside is stuck.}`,
  "vs-torre": `O-O d6 {Protects c5 and controls e5.} Qe2
    Nbd7 {Develops behind the pawns.} e4
    cxd4 {Opens the c-file for your rook.} cxd4
    Rc8 {Takes that file.} Rac1
    h6 {Makes the bishop choose.} Bh4
    Nh5 {Offers to trade bishops, which gives you more room.}`,
  "vs-veresov": `O-O b6 {Prepares ...Bb7.} Re1
    Bb7 {Watches e4, where White wants to break through.} e4
    dxe4 {Take, and your bishop's line opens.} Nxe4
    Nxe4 {Trade the attackers.} Bxe4
    Bxe4 {And another one.} Rxe4
    Nf6 {Develops and hits the rook.} Bxf6
    Bxf6 {Your bishop attacks d4. Next, ...c5 opens the game for it.}`,
  "vs-blackmar": `Bg5 Be7 {Breaks the pin.} Qe2
    O-O {King safe with a pawn in the bank.} Rad1
    Nbd7 {Protects f6 and covers e5.} Kh1
    Nd5 {Offers trades. With an extra pawn, that's what you want.}`,
  "vs-english-symmetrical": `Qd3 a6 {Prepares ...b5.} Bd2
    Rb8 {Backs up the b-pawn.} Rac1
    b5 {Attacks c4, White's main pawn.} b3
    bxc4 {Opens the b-file for your rook.} bxc4
    Bf5 {Develops and hits the queen. ...Qd7 and ...Rfc8 press on c4.}`,
  "vs-sokolsky": `c4 c5 {Protects the b4 bishop and holds the center.} cxd5
    Nxd5 {Your knight stands in the middle.} Bb2
    Nc6 {Develops toward d4 and e5.} Be2
    Bf5 {Another active piece, looking at b1.} O-O
    Re8 {All your pieces are out. White's are still on the back rows.}`,
  "vs-grob": `Nc3 O-O {King safe. White's king won't be.} cxd5
    cxd5 {Keeps your center.} Nf3
    Nbc6 {Develops and protects e5.} Bg5
    h6 {Asks the bishop to decide.} Bh4
    Be6 {Protects d5 and attacks g4. ...f5 opens the kingside when you're ready.}`,

  // ---------- Stafford Gambit ----------
  "stafford-main": `b4 Kb8 {Steps away from the open side before White's pawns arrive. ...a5 at once only opens lines at your king.} a4
    a6 {If a5 comes, your bishop has a7.} b5
    cxb5 {Take, so White has to open the game with the a-pawn.} axb5
    a5 {Keeps the a-file closed. The b6 bishop protects the pawn.}`,
  "stafford-queen-declined": `Nc3 Qg5 {Away from the knight. The queen attacks g3 and e3.} Qf2
    Be6 {Develops and gets ready to castle long.} d4
    O-O-O {King safe, and the rook looks at d4.} Ne4
    Qe7 {The knight attacked your queen. From e7 she guards c5. Now trade pieces.}`,
  "stafford-knight-taken": `Re1 Qxh2 {Takes a pawn. The rook will chase you, but d6 is free.} Rh1
    Qd6 {Back to the center, with your rook behind her.} Rh5
    Qb4 {Leaves White's rooks alone and attacks b2.} Rah1
    Qxb2+ {One more pawn, with check. ...h6 keeps the rooks out next.}`,
  "stafford-bishop-declined": `Be2 hxg5 {Wins the bishop.} Rd1
    Rfd8 {Takes the open file from White's rook.} Na3
    Qxb2 {A pawn, and the queen attacks the a3 knight.} Rdb1
    Qxc3 {One more pawn. White has nothing left to attack with.}`,
  "stafford-knight-fork": `Rd2 c5 {Attacks the d4 pawn.} dxc5
    Rad8 {Takes the open file. The c5 pawn can wait.} Bd3
    Rd7 {Makes room to double your rooks.} Bc2
    Rxd2 {Trade rooks first. If the king takes back, ...Rd8+ comes with check.}`,
  "stafford-natural-trap": `Qd2 Rad8 {Opposite the queen, with only the d3 pawn in between.} b3
    a5 {Next is ...a4, to break up White's pawns.} Rd1
    Rd7 {Makes room for the other rook on the d-file.} Rf1
    h6 {Covers g5 and gives your king some air. Then double rooks against d3.}`,
  "stafford-best-defense": `hxg4 f6 {Attacks the e5 pawn and opens the f-file.} Re1
    fxe5 {You have one pawn back.} Ne4
    Be7 {The knight attacked your bishop. From e7 it covers g5.} f3
    Rad8 {Takes the open file. Bring the h7 knight back with ...Nf6 next.}`,
  "stafford-queen-trade": `Kf2 g6 {Protects f5 once more.} Nf3
    c5 {Takes space and covers d4.} b3
    b6 {Protects c5.} Rag1
    h5 {Holds back g4. Your bishops wait for the game to open.}`,
  "stafford-rook-trap": `Be2 h4 {Attacks g3 and opens the way for your rook.} Rg1
    g6 {Makes room for ...Bh6, to trade White's good bishop.} Rf1
    hxg3 {Opens the h-file.} hxg3
    Rh3 {The rook comes in and attacks g3. ...Be7 and ...O-O-O are next.}`,
  "stafford-qe2": `Qxh4 gxh4 {Your pawns look worse, but the g-file is open.} Be3
    Rg8 {Attacks the g2 pawn.} Rg1
    b5 {Chases the c4 bishop and takes space.} Be2
    O-O-O {King safe, and the rook looks at d4. ...c5 hits the center next.}`,
  "stafford-f3": `bxc3 c5 {Attacks the d4 pawn.} dxc5
    Bxc5 {Your bishop looks at g1 again.} Qxd8
    Rxd8 {Takes the open file.} a4
    Be6 {Develops and attacks the c4 knight.}`,
};
