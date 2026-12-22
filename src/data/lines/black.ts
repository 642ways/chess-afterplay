import { line } from "./line";

/** Lines where you play Black. Openings are listed in the order they first appear here. */
export const BLACK_LINES = [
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
  line("b", "Sicilian Defense", "sicilian-najdorf-bg5", "Najdorf, against Bg5",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 a6 {The Najdorf move: keeps pieces off b5.}
     Bg5 e6 {Now ...e5 would weaken d5 too much, so this is safer.}
     f4 Be7 {Breaks the pin.}
     Qf3 Qc7 {Holds back e5 and gets off the d-file.}
     O-O-O Nbd7 {Supports f6 and gets ready for ...b5.}`,
    "Play ...b5, ...Bb7 and ...Rc8 and attack the king on c1. White comes with g4 and e5, so keep your king in the center for now and count forcing moves every turn."),
  line("b", "Sicilian Defense", "sicilian-najdorf-be2", "Najdorf, against Be2",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 a6
     Be2 e5 {Takes space and chases the knight.}
     Nb3 Be7 {Calm development.}
     O-O O-O {Both kings are on the same side, so the game is slower.}`,
    "Play ...Be6 to watch d5, then ...Nbd7 and ...Rc8 on the open file. Your dream is the ...d5 push. If White plays Nd5, trade it off and use your better pieces."),
  line("b", "Sicilian Defense", "sicilian-dragon", "Dragon (Yugoslav Attack)",
    `e4 c5
     Nf3 d6
     d4 cxd4
     Nxd4 Nf6
     Nc3 g6 {The Dragon: your bishop will own the long diagonal.}
     Be3 Bg7 {Never ...Ng4 here: Bb5+ causes trouble.}
     f3 O-O
     Qd2 Nc6 {Puts pressure on d4.}
     Bc4 Bd7 {Clears c8 for a rook.}
     O-O-O Rc8 {The c-file is your road to White's king.}`,
    "Play ...Ne5 and ...Nc4 to attack down the c-file, and be ready to give a rook for the knight on c3. White comes with h4-h5, so speed matters more than material."),
  line("b", "Sicilian Defense", "sicilian-accelerated", "Accelerated Dragon",
    `e4 c5
     Nf3 Nc6
     d4 cxd4
     Nxd4 g6 {A Dragon without ...d6, so ...d5 may come in one move.}
     Nc3 Bg7 {Attacks d4 right away.}
     Be3 Nf6 {Develops and attacks e4.}
     Bc4 O-O {King safe, with ...d5 ideas in the air.}`,
    "If White plays slowly, strike with ...d5. Otherwise play ...d6, ...Bd7 and ...Rc8 as in the Dragon. ...Qa5 or ...Na5 puts pressure on the queenside."),
  line("b", "Sicilian Defense", "sicilian-sveshnikov", "Sveshnikov",
    `e4 c5
     Nf3 Nc6
     d4 cxd4
     Nxd4 Nf6
     Nc3 e5 {Bold: you gain space and time, and accept a weak d5 square.}
     Ndb5 d6 {Stops the knight from jumping into d6.}
     Bg5 a6 {Sends the knight to the edge.}
     Na3 b5 {Gains more space and threatens ...b4.}`,
    "White wants d5, you want activity. Trade off White's pieces that control d5, and push ...f5 to open the kingside. Your two bishops are strong when the game opens."),
  line("b", "Sicilian Defense", "sicilian-taimanov", "Taimanov (...e6 and ...Qc7)",
    `e4 c5
     Nf3 e6 {Flexible: it keeps your bishop's diagonal to b4 open.}
     d4 cxd4
     Nxd4 Nc6 {Challenges the knight on d4.}
     Nc3 Qc7 {Controls e5 and the c-file.}
     Be3 a6 {Keeps the knights out of b5.}
     Qd2 Nf6 {Develops and eyes e4.}`,
    "Your bishop can go to b4 to annoy the c3 knight, and ...b5 with ...Bb7 presses on e4. Castle short when White hasn't committed to a pawn storm yet."),
  line("b", "Sicilian Defense", "sicilian-moscow", "Against the Moscow (3.Bb5+)",
    `e4 c5
     Nf3 d6
     Bb5+ Bd7 {The simplest answer: offer a trade.}
     Bxd7+ Qxd7 {Develops, and leaves c6 for the knight.}
     O-O Nc6 {Controls d4.}
     c3 Nf6 {Hits e4 before White gets d4 in.}`,
    "White plans d4, so be ready with ...cxd4 and ...d5. You've traded your light-squared bishop, so put pawns on light squares: ...e6 and ...d5 fit well."),
  line("b", "Sicilian Defense", "sicilian-morra", "Against the Smith-Morra Gambit",
    `e4 c5
     d4 cxd4
     c3 dxc3 {Take the pawn. You can hold it if you develop carefully.}
     Nxc3 Nc6 {Controls d4 and e5.}
     Nf3 d6 {Stops e5.}
     Bc4 e6 {Shuts down the bishop's view of f7.}
     O-O Nf6 {Develops and covers d5.}`,
    "Get safe first: ...Be7, castle, then ...a6 to keep pieces off b5. White will put rooks on c1 and d1, so move your queen off the d-file early. After that you're simply a pawn up."),

  line("b", "Stopping early attacks", "stop-scholars-mate", "Scholar's Mate (2.Qh5)",
    `e4 e5
     Qh5 Nc6 {Protects e5. Don't rush to attack the queen yet.}
     Bc4 g6 {White threatens Qxf7 mate. This stops it and hits the queen.}
     Qf3 Nf6 {Blocks the second attack on f7 and develops.}
     Ne2 Bg7 {You're developing while White's queen keeps moving.}`,
    "Castle, then play ...d6 and look for ...Nd4 or ...Na5 to hit White's queen or bishop. You're ahead in development, so open the center with ...d5 when you can."),
  line("b", "Stopping early attacks", "stop-fried-liver", "Fried Liver tries (4.Ng5)",
    `e4 e5
     Nf3 Nc6
     Bc4 Nf6
     Ng5 d5 {Blocks the bishop, the most reliable way to protect f7.}
     exd5 Na5 {Don't take back on d5: that allows the Fried Liver, Nxf7. This hits the bishop instead.}
     Bb5+ c6 {Gives a pawn to win time.}
     dxc6 bxc6
     Bd3 Nd5 {Opens your queen's attack on g5.}
     Nf3 Bd6 {Protects e5 and develops.}`,
    "You're a pawn down with faster development. Castle, play ...Re8 or ...f5, and push the e-pawn to gain time on White's pieces. Bring the a5 knight back into play too."),
  line("b", "Stopping early attacks", "stop-kings-gambit", "King's Gambit",
    `e4 e5
     f4 exf4 {Take it. You don't need to hold it forever.}
     Nf3 d5 {Gives the pawn back to develop quickly.}
     exd5 Nf6 {Attacks d5 and gets ready to castle.}
     Bc4 Nxd5 {The knight also protects f4.}
     O-O Be7 {Ready to castle.}`,
    "Castle, then play ...Be6 or ...c6 to support the d5 knight. White's king is a little open, so aim your bishops at the kingside. The f4 pawn gets in White's way as long as it stays."),
  line("b", "Stopping early attacks", "stop-danish", "Danish and Göring Gambits",
    `e4 e5
     d4 exd4
     c3 d5 {Refuses the second pawn and strikes the center: no attack for White.}
     exd5 Qxd5 {The queen is safe here, because c3 is no longer free for the knight.}
     cxd4 Nc6 {Attacks d4.}
     Nf3 Bg4 {Pins a defender of d4.}`,
    "White has a lone pawn on d4. Play ...Bb4+ and castle long, then aim everything at d4. If White plays Nc3, pin it with ...Bb4 so your queen can stay."),
  line("b", "Stopping early attacks", "stop-vienna-gambit", "Vienna Gambit",
    `e4 e5
     Nc3 Nf6
     f4 d5 {The right answer: hit the center. Taking on f4 lets e5 chase your knight home.}
     fxe5 Nxe4 {A strong knight in the middle.}
     Nf3 Be7 {Quiet, and ready to castle.}
     Qe2 Nxc3 {Trade before the knight gets chased, and double White's pawns.}
     dxc3 c5 {Takes the d4 square away from White's knight.}`,
    "Develop with ...Nc6 and ...Be6, and see where White's king goes. If it goes long, attack it with ...Qa5 and ...d4. Don't castle short too early if White's pawns are ready to run."),
  line("b", "Stopping early attacks", "stop-evans-gambit", "Evans Gambit",
    `e4 e5
     Nf3 Nc6
     Bc4 Bc5
     b4 Bxb4 {Take it. The bishop then finds a safe square.}
     c3 Ba5 {Keeps the c3 pawn under pressure.}
     d4 d6 {Protects e5 and opens the way for your other bishop.}
     Qb3 Qd7 {The best way to cover f7, even if it looks odd.}`,
    "Give the pawn back if it lets you finish developing. Play ...Bb6, ...Na5 to trade the c4 bishop, and ...Nge7 with castling. Once the attack is over, your extra pawn or better structure counts."),

  line("b", "1.e4 e5", "e5-berlin", "Berlin Defense against the Ruy Lopez",
    `e4 e5
     Nf3 Nc6
     Bb5 Nf6 {Attacks e4 at once.}
     O-O Nxe4 {Takes it. You'll give it back in a good way.}
     d4 Nd6 {Hits the bishop.}
     Bxc6 dxc6 {Opens the diagonal for your c8 bishop.}
     dxe5 Nf5 {A stable square for the knight.}
     Qxd8+ Kxd8 {The queens are off, so your king is safe in the middle.}`,
    "You have two bishops and no weak points. Put the king on e8 or c8, play ...h5 to keep the knight on f5, and develop with ...Be6 or ...Bd7. White has the better pawns, you have the better bishops."),
  line("b", "1.e4 e5", "e5-bishops-opening", "Against the Bishop's Opening",
    `e4 e5
     Bc4 Nf6 {Attacks e4 straight away.}
     d3 c6 {Prepares ...d5 with gain of time on the bishop.}
     Nf3 d5 {Takes over the center.}
     Bb3 Bd6 {Protects e5.}`,
    "Castle, then support the center with ...Re8 and ...Nbd7. If White trades on d5, take back with the c-pawn and enjoy the space. Watch for pins with Bg5."),
  line("b", "1.e4 e5", "e5-four-knights", "Against the Four Knights",
    `e4 e5
     Nf3 Nc6
     Nc3 Nf6 {Develops and keeps the balance.}
     Bb5 Bb4 {Copies White, and puts pressure on the knight that protects e4.}
     O-O O-O
     d3 d6 {Opens your c8 bishop's path.}`,
    "After Bg5, trade on c3 and play ...Qe7, ...Nd8 and ...Ne6 to chase the bishop. Don't copy White forever: when Nd5 comes, it's time to do your own thing."),
  line("b", "Petroff Defense", "petroff", "Main line (5.d4 d5)",
    `e4 e5
     Nf3 Nf6 {Attacks e4 instead of protecting e5.}
     Nxe5 d6 {First chase the knight. Taking on e4 right away loses material.}
     Nf3 Nxe4
     d4 d5 {Supports the knight in the center.}
     Bd3 Nc6 {Looks at d4.}
     O-O Be7 {Ready to castle.}`,
    "It's an even, open position. Castle, play ...Bg4 to pin the knight, and keep your e4 knight supported with ...f5 or ...Nf6. Trades along the e-file make it a safe game."),
  line("b", "Philidor Defense", "philidor", "Hanham setup",
    `e4 d6 {This move order avoids the early trade on e5.}
     d4 Nf6
     Nc3 e5 {Takes a share of the center.}
     Nf3 Nbd7 {Supports e5, so White can't break it easily.}
     Bc4 Be7
     O-O O-O`,
    "You're solid but a little cramped. Play ...c6 and ...Qc7, then ...b5 for space on the queenside. Hold e5 as long as you can, and move the d7 knight to f8 when it helps."),
  line("b", "Caro-Kann Defense", "caro-panov", "Panov Attack (4.c4)",
    `e4 c6
     d4 d5
     exd5 cxd5
     c4 Nf6 {Protects d5.}
     Nc3 e6 {Solid support for d5.}
     Nf3 Be7 {Prepares to castle.}
     cxd5 Nxd5 {Blocks White's lone d-pawn with a knight.}`,
    "White has an isolated pawn on d4. Keep a knight on d5 in front of it, trade minor pieces, and attack the pawn later. Castle first, because White gets active play."),
  line("b", "Caro-Kann Defense", "caro-two-knights", "Two Knights (2.Nc3 and 3.Nf3)",
    `e4 c6
     Nc3 d5
     Nf3 Bg4 {Pins the knight. Here ...Bf5 runs into trouble with a quick Ne5.}
     h3 Bxf3 {Gives up the bishop to keep a solid structure.}
     Qxf3 e6 {All your pawns stand on light squares, so your dark bishop is good.}`,
    "Play ...Nf6, ...Nbd7 and ...Be7, then castle. White has two bishops, so keep the position closed. Taking on e4 and playing ...Bb4 are useful ideas."),
  line("b", "Caro-Kann Defense", "caro-fantasy", "Fantasy (3.f3)",
    `e4 c6
     d4 d5
     f3 e6 {Keeps things solid. White's f3 has weakened the kingside dark squares.}
     Nc3 Bb4 {Pins the knight and presses on e4.}
     Bf4 Ne7 {Leaves the f-pawn free and supports d5.}`,
    "Castle and hit the center with ...c5 or ...b6 and ...Ba6. White's king may stay in the middle for a while, so opening lines helps you."),
  line("b", "French Defense", "french-winawer", "Winawer (3.Nc3 Bb4)",
    `e4 e6
     d4 d5
     Nc3 Bb4 {Pins the knight, so e4 is really threatened.}
     e5 c5 {Hits the base of the pawn chain.}
     a3 Bxc3+ {Gives the bishop to damage White's pawns.}
     bxc3 Ne7 {Goes to f5, and is ready to protect g7.}`,
    "Attack the weak c-pawns with ...Qc7 or ...Qa5 and ...c4. White will attack on the kingside with Qg4, so have ...O-O or ...Qc7 ready. The game gets sharp quickly."),
  line("b", "French Defense", "french-exchange", "Exchange (3.exd5)",
    `e4 e6
     d4 d5
     exd5 exd5 {Your c8 bishop is free, which is the good news of this line.}
     Nf3 Nf6 {Natural development, ready to castle soon.}
     Bd3 Bd6 {Mirrors White and watches h2.}
     O-O O-O`,
    "The position is equal, so play for active pieces: ...Bg4 pins the knight, ...Re8 takes the open file, and ...c6 with ...Nbd7 supports the center. To play for a win, break the mirror early."),
  line("b", "Scandinavian Defense", "scandi-qa5", "Main line (3...Qa5)",
    `e4 d5 {Challenges e4 on move one.}
     exd5 Qxd5
     Nc3 Qa5 {Out of reach, and it pins the knight once d2 opens.}
     d4 Nf6
     Nf3 c6 {Gives the queen a way back and takes d5 and b5 from White.}
     Bc4 Bf5 {The bishop gets out before ...e6.}
     Bd2 e6 {Solid, like a Caro-Kann.}`,
    "Move the queen back to c7 or d8 when the bishop on d2 threatens something. Then ...Nbd7, ...Be7 or ...Bb4, and castle. You have a firm structure and few weaknesses."),
  line("b", "Scandinavian Defense", "scandi-nf6", "Modern (2...Nf6)",
    `e4 d5
     exd5 Nf6 {Wins the pawn back with a knight instead of the queen.}
     d4 Nxd5
     Nf3 g6 {Your bishop will press on White's center.}
     c4 Nb6
     Nc3 Bg7 {Looks straight at d4.}`,
    "Attack White's pawns on c4 and d4: castle, ...Bg4 to take the knight on f3, then ...Nc6 or ...e5. If White pushes too far, the pawns become weak."),
  line("b", "Pirc Defense", "pirc-classical", "Classical (4.Nf3)",
    `e4 d6 {Lets White take the center, and attacks it later.}
     d4 Nf6 {Attacks e4.}
     Nc3 g6
     Nf3 Bg7 {Your best piece, on the long diagonal.}
     Be2 O-O
     O-O c6 {Prepares ...b5 and keeps options open.}`,
    "Pick a break: ...e5 to challenge the center, or ...b5 to gain space. ...Bg4 to trade off the f3 knight makes d4 weaker. Don't stay passive for too long."),
  line("b", "Pirc Defense", "pirc-austrian", "Austrian Attack (4.f4)",
    `e4 d6
     d4 Nf6
     Nc3 g6
     f4 Bg7 {Stay calm. White's big center needs protecting.}
     Nf3 O-O
     Bd3 Na6 {Heads for c7 or b4, and supports ...c5.}
     O-O c5 {Hit the center before White plays e5.}`,
    "Break up White's center with ...cxd4 or by pressing on d4 with ...Bg4. If White plays e5, take it and use the open lines. Put a rook on b8 and play ...b5 for extra play."),
  line("b", "Alekhine's Defense", "alekhine", "Modern (4.Nf3 Bg4)",
    `e4 Nf6 {Invites the pawn forward so you can attack it.}
     e5 Nd5
     d4 d6 {Attacks e5 at once.}
     Nf3 Bg4 {Pins a defender of e5 and d4.}
     Be2 e6 {Solid, now that the bishop is outside.}
     O-O Be7 {Ready to castle.}`,
    "After c4, go back to b6 with the knight, then castle and attack the center with ...Nc6 and ...dxe5. Trading on f3 weakens White's hold on d4."),

  line("b", "Slav Defense", "slav-main", "Main line (4...dxc4)",
    `d4 d5
     c4 c6 {Protects d5 and keeps the c8 bishop free.}
     Nf3 Nf6
     Nc3 dxc4 {Takes now, because the knight on c3 lets you gain time with ...b5.}
     a4 Bf5 {White has stopped ...b5, but your bishop comes out to a great square and guards e4.}
     e3 e6
     Bxc4 Bb4 {Pins the knight and fights for e4.}
     O-O O-O`,
    "Everything is about stopping or slowing e4. Play ...Nbd7 and keep the bishops active. Later, break with ...c5 or ...e5 to free your game. The b4 square is yours for good."),
  line("b", "Slav Defense", "slav-quiet", "Quiet line (4.e3)",
    `d4 d5
     c4 c6
     Nf3 Nf6
     e3 Bf5 {White has shut in the c1 bishop. Yours is already out.}
     Nc3 e6 {Solid.}
     Nh4 Bg6 {Let White take: recapture with the h-pawn and your rook gets a half-open file.}`,
    "If White takes on g6, use the h-file and play ...Nbd7, ...Bd6 or ...Be7. Break with ...c5 or ...e5 when you're developed. You have no weak points."),
  line("b", "Slav Defense", "slav-exchange", "Exchange (3.cxd5)",
    `d4 d5
     c4 c6
     cxd5 cxd5
     Nc3 Nf6 {Protects d5.}
     Bf4 Nc6 {The natural square, now that the c-pawn is gone.}
     e3 Bf5 {Gets the bishop out before ...e6.}`,
    "The position is symmetrical, so be careful about small things. Play ...e6, ...Bd6 to trade bishops, and castle. Fight for the c-file with ...Rc8, and put a knight on c4 or e4 if you can."),
  line("b", "Semi-Slav Defense", "semi-slav-meran", "Meran",
    `d4 d5
     c4 c6
     Nf3 Nf6
     Nc3 e6 {Very solid, with ...dxc4 and ...b5 in mind.}
     e3 Nbd7
     Bd3 dxc4 {Wait until the bishop has moved, so it has to move again.}
     Bxc4 b5 {Gains time on the bishop.}
     Bd3 Bb7 {Aims at e4 and gets ready for ...c5.}`,
    "Your freeing move is ...c5: prepare it with ...a6 or ...b4. Once it's in, your b7 bishop comes alive. White will push e4 and e5, so be ready with ...Nd5 or ...Ng4."),
  line("b", "Queen's Gambit Accepted", "qga", "Classical main line",
    `d4 d5
     c4 dxc4 {Takes the pawn, but the aim is quick development, not keeping it.}
     Nf3 Nf6 {Stops e4.}
     e3 e6
     Bxc4 c5 {Hits the center straight away.}
     O-O a6 {Prepares ...b5 with gain of time.}`,
    "Play ...b5 and ...Bb7, with ...Nbd7 or ...Nc6. If White ends up with a lone d-pawn, put a piece on d5 in front of it and trade down. Castle soon: the center is about to open."),
  line("b", "Nimzo-Indian Defense", "nimzo-e3", "Against 4.e3 (Rubinstein)",
    `d4 Nf6
     c4 e6
     Nc3 Bb4 {Pins the knight, so White can't play e4 easily.}
     e3 O-O
     Bd3 d5 {Takes a share of the center.}
     Nf3 c5 {Attacks d4 too.}
     O-O Nc6 {Adds to the pressure on d4.}`,
    "If White plays a3, take on c3 and then on c4. Then aim at the c-pawns and fight for e4. ...e5 is a good freeing move, and ...b6 with ...Bb7 is a solid alternative."),
  line("b", "Nimzo-Indian Defense", "nimzo-qc2", "Against 4.Qc2 (Classical)",
    `d4 Nf6
     c4 e6
     Nc3 Bb4
     Qc2 O-O {White wants the bishop pair without doubled pawns. You get time.}
     a3 Bxc3+
     Qxc3 b6 {The b7 bishop will control e4.}
     Bg5 Bb7 {Holds the long diagonal.}`,
    "White has two bishops, you have faster development. Control e4, play ...d6 and ...Nbd7, and break with ...c5. Chase the g5 bishop with ...h6 when it suits you."),
  line("b", "Queen's Indian Defense", "qid", "Main line (4.g3 Ba6)",
    `d4 Nf6
     c4 e6
     Nf3 b6 {White avoided the Nimzo, so you fight for e4 from b7 or a6.}
     g3 Ba6 {Attacks c4 and makes White react.}
     b3 Bb4+ {A useful check that pulls the bishop to d2.}
     Bd2 Be7 {On d2 the bishop stands in the way of White's pieces.}`,
    "Play ...c6 and ...d5 to hold the center, then castle and put a rook on c8. ...Nbd7 and ...c5 come later. You're solid, so wait for White to overreach."),
  line("b", "Grünfeld Defense", "grunfeld-rb1", "Exchange, 8.Rb1",
    `d4 Nf6
     c4 g6
     Nc3 d5 {Lets White build a center so you can attack it.}
     cxd5 Nxd5
     e4 Nxc3
     bxc3 Bg7 {Looks straight at d4.}
     Nf3 c5 {More pressure on d4.}
     Rb1 O-O
     Be2 cxd4
     cxd4 Qa5+ {A check that also attacks a2.}`,
    "You can win the a2 pawn, but watch your development. Attack d4 with ...Bg4, ...Nc6 and ...Rd8. In the endgame your extra queenside pawn can become a winner."),
  line("b", "Grünfeld Defense", "grunfeld-bc4", "Exchange, 7.Bc4",
    `d4 Nf6
     c4 g6
     Nc3 d5
     cxd5 Nxd5
     e4 Nxc3
     bxc3 Bg7
     Bc4 c5 {Starts the attack on d4.}
     Ne2 Nc6 {Another attacker.}
     Be3 O-O {King safe. The pressure on d4 isn't going away.}`,
    "Keep pressing d4: ...cxd4, ...Bg4 and ...Na5 to hit the c4 bishop. If White pushes d5, the diagonal opens for your g7 bishop."),
  line("b", "Grünfeld Defense", "grunfeld-russian", "Russian System (5.Qb3)",
    `d4 Nf6
     c4 g6
     Nc3 d5
     Nf3 Bg7 {Lines up against d4 and supports the coming attack on the center.}
     Qb3 dxc4 {Pulls White's queen forward, where you can chase it.}
     Qxc4 O-O
     e4 a6 {Prepares ...b5 with gain of time on the queen.}`,
    "Play ...b5 to push the queen away, then ...Bb7 and ...c5 to attack White's center. You win time each time the queen moves, so use it before White is settled."),
  line("b", "Benoni Defense", "benoni-classical", "Modern Benoni, classical",
    `d4 Nf6
     c4 c5 {Asks White to push.}
     d5 e6 {Opens the e-file and makes the pawns lopsided.}
     Nc3 exd5
     cxd5 d6
     e4 g6 {Your bishop gets the whole diagonal.}
     Nf3 Bg7
     Be2 O-O
     O-O Re8 {Puts pressure on e4.}`,
    "You have three pawns against two on the queenside: play ...a6 and ...b5 to push them. Keep pressure on e4 and stop White's e5. Piece activity matters more than anything here."),
  line("b", "Benko Gambit", "benko", "Accepted (Kxf1 line)",
    `d4 Nf6
     c4 c5
     d5 b5 {Gives a pawn for open files on the queenside.}
     cxb5 a6
     bxa6 g6 {No rush to take back: first the long diagonal.}
     Nc3 Bxa6
     e4 Bxf1 {White's king loses the right to castle.}
     Kxf1 d6
     Nf3 Bg7 {The bishop and both rooks will press on the queenside.}`,
    "Castle, then put rooks on a8 and b8 and press on a2 and b2. ...Nbd7 with ...Qa5 or ...Qb6 adds to it. You don't need to hurry: the pressure lasts into the endgame."),
  line("b", "Dutch Defense", "dutch-leningrad", "Leningrad",
    `d4 f5 {Fights for e4 from the side.}
     g3 Nf6
     Bg2 g6 {Your own bishop goes to the long diagonal.}
     Nf3 Bg7
     O-O O-O
     c4 d6 {Stops e5 and prepares your own ...e5.}
     Nc3 Qe8 {Supports ...e5, and the queen can go to the kingside later.}`,
    "Your main break is ...e5. If White plays d5 to stop it, use ...Na6 and ...c6 or ...a5. Your king is slightly open, so don't push pawns in front of it without a reason."),
  line("b", "Dutch Defense", "dutch-stonewall", "Stonewall",
    `d4 f5
     g3 Nf6
     Bg2 e6
     Nf3 d5 {Builds a wall that controls e4.}
     O-O Bd6 {Your good bishop, aimed at the kingside.}
     c4 c6 {Completes the wall.}
     b3 Qe7 {Stops Ba3, which would trade your good bishop.}`,
    "Put a knight on e4 and attack on the kingside. Your c8 bishop is the problem piece: bring it out through b6 and b7, or d7 and e8 to h5. Don't let White own e5."),
  line("b", "Against the Catalan", "vs-catalan", "Open Catalan (...dxc4)",
    `d4 Nf6
     c4 e6
     g3 d5
     Bg2 Be7
     Nf3 O-O
     O-O dxc4 {Takes a pawn White needs time to win back.}
     Qc2 a6 {Threatens to keep it with ...b5.}
     Qxc4 b5 {Gains time on the queen.}
     Qc2 Bb7 {Neutralizes White's strong g2 bishop.}`,
    "Your goal is ...c5: once you play it, you're equal. Prepare it with ...Nbd7 and ...Rc8. Keep your b7 bishop opposite White's on the long diagonal."),
  line("b", "Against the Trompowsky", "vs-trompowsky", "Solid 2...e6",
    `d4 Nf6
     Bg5 e6 {Opens the diagonal for your bishop and doesn't mind e4.}
     e4 h6 {Asks the bishop right away.}
     Bxf6 Qxf6 {You have two bishops and no weaknesses.}
     Nf3 d6 {Stops e5 and keeps things solid.}`,
    "White has space, you have the bishop pair. Play ...Nd7, ...g6 and ...Bg7, or ...Be7, and castle. Bring the queen back when it gets chased, and open the position slowly with ...c5 or ...e5."),

  line("b", "Against the English", "vs-english", "Reversed Sicilian (1...e5)",
    `c4 e5 {Takes the center that White left.}
     Nc3 Nf6
     Nf3 Nc6 {Protects e5.}
     g3 d5 {An open Sicilian with colors reversed.}
     cxd5 Nxd5
     Bg2 Nb6 {Gets out of the bishop's way and holds c4.}
     O-O Be7 {Quick castling comes first.}`,
    "You have more space in the center. Castle, play ...Be6 and ...f6 to hold e5, then ...Qd7. White plays on the c-file, so watch c7 and use ...a5 to stop b4."),
  line("b", "Against the Réti", "vs-reti", "Against Nf3 and g3",
    `Nf3 d5 {Takes the center.}
     g3 Nf6
     Bg2 c6 {Blunts the g2 bishop.}
     O-O Bg4 {Your bishop gets out before ...e6.}
     d3 Nbd7
     Nbd2 e5 {You get a full center for free.}`,
    "Develop with ...Bd6 or ...Bc5 and castle. When White plays e4, trade or keep the tension, and use your space. Trading on f3 is fine if h3 comes."),
  line("b", "Against Bird's Opening", "vs-bird", "Fianchetto setup",
    `f4 d5 {Controls e4.}
     Nf3 g6 {Your bishop takes the diagonal that f4 weakened.}
     e3 Bg7
     Be2 Nf6
     O-O O-O {King safe and no targets.}`,
    "Play ...c5 and ...Nc6 for a strong center, and look for ...d4 or ...e5. White wants a knight on e5 and an attack on your king, so keep e5 under control with your pieces."),
  line("b", "Against Larsen's Opening", "vs-larsen", "Against 1.b3",
    `b3 e5 {Blocks the bishop's diagonal and takes the center.}
     Bb2 Nc6 {Protects e5.}
     e3 d5 {Take all the space you're offered.}
     Bb5 Bd6 {Protects e5 again.}
     f4 Qh4+ {Makes White weaken the kingside.}
     g3 Qe7 {Back to protect e5, with something gained.}
     Nf3 f6 {Holds e5 for good.}`,
    "You have the center, White has pressure on e5. Play ...Bg4 or ...Bd7 and castle long if it's safe. The weak squares around White's king give you something to attack."),
];
