# Afterplay: chess game review

Paste a PGN, or pull a recent game from chess.com or Lichess, and get a move-by-move review:
a grade for every move (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder),
each player's accuracy, an evaluation bar and graph, and the engine's better move drawn as an arrow.
When a move wasn't the engine's choice, the coach card lists the engine's best line; select any move in it
to play the line out on the board.

**Try your own moves.** On any move of the review, drag a piece (or click a piece, then a square; or Tab
to the board and use the arrow keys and Enter) to play something else. A separate engine evaluates each
position live, deepening to depth 20, and your move gets a grade against the review's evaluation:
Best, Excellent, Good, Inaccuracy, Mistake or Blunder (Brilliant, Great and Miss are only given to game
moves). The engine's reply line is shown, and any move in it can be played. ← and → step through your
moves, Esc goes back to the game. Playing the move that was actually played just steps the game forward.

**Retry the mistakes.** From the Summary, pick a player to go back to each of their Mistakes, Blunders
and Misses and find a better move (or use **Retry this move** on one of them). A move passes if it would
have been graded Best, Excellent or Good; the engine's first two choices are judged at once from the review,
anything else by the live engine. A hint marks the piece that makes the best move, and the answer can be
shown with the engine's line. At the end you see what you found on the first try and can retry the rest.

Stockfish 19 (lite, single-threaded WebAssembly) runs in the visitor's browser, so the server does no engine work.
Several engines run side by side, one per spare CPU core (up to 6 on desktops, 3 on phones, 2 on devices with
4 GB of memory or less). They share one queue of blocks of four positions, and an engine clears its memory before
each block, so the grades don't depend on how many engines ran. Two devices agree as long as neither hits the per-position
time cap (Standard 4 s); a much slower device can stop searching earlier and grade a few moves differently.

**Your middlegame** (`src/lib/middlegame.ts`). The Summary shows where your opening ended, the plan you had there, what you
played instead and where it went wrong. The plan is the one **What's my plan?** gives, from a live look by the engine. You can
see it on the board, or play on from that position against a bot. A game that was decided in the opening doesn't get one.

**Short review** (`src/lib/short-review.ts`). A button at the start of a finished review shows up to four moments of your
side instead of the whole game: where it turned, your most costly mistake, a chance you missed and something you did well. A
kind that isn't in the game is left out, so there can be fewer.

The review opens as soon as the engines start. Moves can be read, retried and tried differently once they have a grade;
a grade never changes afterwards. The summary, accuracy and share link come when the whole game is done.

## Shared links

After a review, **Copy link** copies the page address. The game itself is in the part after `#`:
`https://chessafterplay.vercel.app/#m<code>`. Each move is stored as its place in the list of legal moves
(about 5 bits), plus both names, ratings, the result and the depth, so a 40-move game takes about
100 to 150 characters (the Opera Game: 71). A built-in check rejects links that were cut short.
That part never reaches the server, and nothing is stored anywhere. Whoever opens the link runs the same analysis in their own browser
(or, if that browser already reviewed the game, sees it at once).

Apps that show a preview of a link get the picture from `src/app/opengraph-image.tsx`, made once at build time from the
site's own board and pieces. It is the same for every page: what comes after `#` never reaches the server, so a preview
can't show the game itself.

## Run it locally

```bash
npm install      # also copies the engine into public/stockfish (postinstall)
npm run dev      # http://localhost:3000
```

## Analysis board

It lives at `/analysis`. Open it from the start screen, or with **Analysis board** in a review (it opens at
the move shown, including moves you were trying); the browser's Back button returns. Play moves for both sides and Stockfish shows its best one to three lines, searching to
depth 24 or for 30 seconds per position. While it searches, the panel says **Analyzing** with the depth reached
and a progress bar; it says **Done** when the search ends. The engine switch turns it off to save battery.

- **Paste a FEN** in the box under the moves and press Load. Missing trailing parts are filled in.
- **Set up a position** with the piece editor: choose a piece, select squares, set the side to move and castling.
- **Review these moves** sends the line to a full review, graded like a game.
- **Play it against a bot** starts a practice game from the position on the board, and you play the side to move. It is
  there once the board has moves or another position, unless the game is over in that position.
- The address bar holds the board: `/analysis` alone is the starting position; with moves or a set-up position
  they are packed after the `#` (the same compact format as review links), so **Copy link** shares the board as
  it is. The part after `#` never reaches the server, so nothing is stored anywhere.
- **Readable links** also work: `/analysis?fen=<FEN>`, with spaces written as `_` (or `%20`). Older `/#b…` links
  are moved to `/analysis#…`.

**Opening explorer.** Under the engine lines: the moves played from the position on the board, how many
games reached it and how they ended (White wins, draws, Black wins), from the
[Lichess opening explorer](https://lichess.org/api#tag/Opening-Explorer). Choose **Masters** (over-the-board
games, players 2200+), **Lichess** (rated blitz, rapid and classical, players 1600+) or **Off**. Click a move to
play it; Masters also lists top games, linked to Lichess.

The page asks its own route, `/api/explorer`, which asks `explorer.lichess.org` with a User-Agent naming this
site, trims the answer (`src/lib/explorer.ts`) and lets Vercel's CDN cache it (Masters a week, Lichess a day),
so a popular position costs Lichess one request. The browser waits a moment after each move and cancels stale
lookups, keeping to Lichess's one-request-at-a-time rule.

The **Masters** database works without a login. The **Lichess** player database answers 401 (needs a login) to
anonymous requests: to turn it on, create a [personal API token](https://lichess.org/account/oauth/token) on
Lichess (no scopes needed), add it in Vercel as the environment variable `LICHESS_TOKEN` (Production), and
redeploy. The route sends it when present. Until then the panel says the Lichess database needs a login.

Positions are checked before the engine sees them (`src/lib/position.ts`): one king each, no pawns on the
first or last rank, at most 16 pieces and 8 pawns a side, and the side that just moved not in check. Stockfish can
crash on impossible positions. Castling rights the pieces no longer allow are dropped, as other sites do.

## Opening trainer

`/train` teaches opening lines. **Learn** shows each move with an arrow and the reason for it; **From memory**
hides them, and the app plays the other side. Two wrong moves in a row show the answer, and a good move that
belongs to another line you can train is pointed out, not counted as a mistake. Every built-in line ends with a
plan for the middlegame (or, after checkmate, why it's mate) and a button that opens the position on the analysis board.

**The plan** goes on where the line stops: four or more moves of yours, each with its reason, and likely replies
in between. You step through it on the board. The plans are in `src/data/line-plans/`, one per line id, in the same
`{braces}` format, and are only loaded when someone opens one. Check a new plan with an engine too.

A run without help brings the line back after 1, 3, 7, 14, 30, then 60 days; a run with a miss keeps it in the
review until it's played cleanly. Practising early doesn't move the date.

There are 239 built-in lines: 112 for White and 127 for Black. When you add one, check its moves with an engine
first: a line should only give something away on purpose, as gambits do.

The lines are in `src/data/lines/` (`white.ts` and `black.ts`: moves with a note in `{braces}` after a move, then
the plan) and the logic is in `src/lib/trainer.ts`. The list groups them by first move and has a search box. You can add your own lines by typing or pasting moves, or with "Train these
moves" on the analysis board. Progress and your own lines are stored in the browser (`localStorage`), and online if you turn that on.

**When they leave your lines** (`src/lib/gaps.ts`): from the games the habits page saved, the trainer lists the moves your opponents
really played (3 games or more) that none of the lines you practice has. If you haven't practiced any for that color, it compares
with all of the trainer's lines. Another order of moves to the same position doesn't count as leaving. Each move opens on the
board with the engine's best answer and what you answered so far, and one button turns the answer into a line of your own.

## Home page and menu

Every page has the same menu (`src/components/Topbar.tsx`): Review, Analysis, Practice, Habits. On phones it
is a bar at the bottom. Practice holds the three trainers and the practice game, with a switch between them (`PracticeTabs.tsx`). With a practice board open on a phone, the menu steps aside so the board, what to do and the buttons fit on one screen; the way back is in the header. The home page has the review form, the practice tools, and **Today**: a bot game you haven't finished, opening lines due for
review, middlegame positions you missed, endgames to try again, and games you played since the last habits check (`src/lib/today.ts`). The
first three come from the results saved in the browser; for the games it asks chess.com or Lichess, at most every ten
minutes. First-time visitors don't see Today. `/train#review`, `/middlegame#missed`, `/endgame#missed` and `/habits#check` start them directly.

The page remembers the last player you looked up (`src/lib/me.ts`) and opens on their games: who they played, with which
color, and whether they won. Reviews then show the board from their side. The last 12 reviews are kept in the browser
(`src/lib/saved-reviews.ts`) and open again without the engine, unless you ask for a deeper look.

In a review, **Next mistake** (or `N`) goes to your next mistake, miss or blunder, or to anyone's when the page doesn't
know which side you played. On a phone the buttons for stepping take the menu's place at the bottom of the screen, and
**Close review** in the header, or going back, returns to the home page.

When the page knows which side you played, the summary has one thing to remember for your next game
(`src/lib/takeaway.ts`): the kind of mistake that cost you the most, with the advice the habits page gives for it, and the
move to look at again.

## Names and arrows on the board

The moves and squares named in the explanations, the plans and the practice texts are underlined. Selecting one shows it
on the board: a move as a blue arrow, a square as a ring. `src/lib/board-notes.ts` finds them in the text and looks each move up in
the positions the text can be about, so "e4" is an arrow in "start with e4" and a square in "the pawn on e4".

You can draw your own arrows and marks on every board: orange arrows and red squares. With a mouse, drag or click with the right button; on
a phone, or with the pencil under the board (`D`), drag for an arrow and tap to mark a square. Drawing the same one again removes it.
**Clear**, or a click on the board, removes all of them. They belong to the position, so they are there again when you step back
to it, and are gone when you leave the page (`src/components/BoardNotes.tsx`).

## The board

The board follows chess.com's: its colors, the yellow last move, dots for legal moves, pieces that
glide to their square, orange arrows that turn a corner for a knight, and the pieces taken with the lead in points next to
the names. The pieces (`src/components/Pieces.tsx`) and the sounds (`src/lib/sound.ts`) are this site's own: chess.com's
are theirs.

## Settings

The button at the end of the header opens the settings: the theme (Auto follows the device, or Light or Dark), four
board colors and move sounds. They are kept in this browser (`src/lib/settings.ts`), and are the
same on all your devices once you save online, unless you turn that off on a device. A small
script in the page's head sets the theme before anything is drawn, so a light page never flashes dark. Both themes are
CSS variables in `globals.css`, and a test checks that text is readable on every background. The sounds are made in the
browser (`src/lib/sound.ts`), so there are no audio files.

There is an icon for the phone's home screen but on purpose no web app manifest: on an iPhone, an installed web app has
its own storage, so the progress saved in Safari would seem to be gone.

**Say the moves** (`src/lib/say.ts`) reads each move out loud with the voice of your device ("knight takes E5") and shows the name of
the square it went to. It is off until you turn it on, and hidden in browsers without a voice.

## Saving online

`/sync` (in the settings menu) keeps your progress the same on every device, without an account. The first device makes a
private code of 25 letters and numbers; the others scan it as a QR code or type it. What is saved: engine checks, opening
progress and own lines, solved positions and endgames, finished bot games and the one you are
playing, the 12 newest reviews, the username, and the theme, board and sound setting.

- **Locked in the browser.** The code makes two things (`src/lib/sync-code.ts`): the id the progress is filed under, and
  the AES-GCM key that locks it. The server gets the id and locked data, never the code or the key.
- **Merged, not replaced.** `src/lib/sync-merge.ts` compares both devices with the copy this device last saw, entry by
  entry, so nothing done on either is lost and a removed line stays removed. The server refuses a save over a version the
  device hasn't seen (`src/app/api/progress/route.ts`), and the device then merges again.
- **Reviews are sent small** (`src/lib/review-pack.ts`): only the moves and what the engine said. The other device works out
  the grades from that, without running the engine again.
- **Earlier copies.** The last save of each day is kept, for the last 7 days with a save, and you can put your training back to
  one of them. What was there before that becomes an earlier copy too, so it can be undone.
- **A new code**, for when somebody saw yours: your progress moves to it, and the old code and its copies are deleted. Your
  other devices then need the new code.
- **By itself.** It saves shortly after a change and looks for news when a page opens (`src/lib/sync-link.ts`).

It needs a small Redis database. In Vercel, open the project, choose Storage, add Upstash for Redis and connect it; that
sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Then redeploy. Without a database the menu doesn't offer it. Copies
that aren't saved to for about 13 months are deleted.

## Middlegame trainer

`/middlegame` shows 119 middlegame positions, some from famous games, each with three or four plans. Pick one from the list or play its move
on the board, read why it works or doesn't, then step through the best plan. Positions are grouped by theme (attack the
king, break in the center, improve your pieces, weak pawns, trades, stop their plan) or come mixed, and the ones you
miss come back. Some opening lines link to a middlegame that grows out of them.

The positions are in `src/data/plans/` and the logic is in `src/lib/plans.ts`. Every plan was scored with Stockfish
before it went in: the wrong ones are at least a third of a pawn worse. Results stay in the browser.

## Endgame trainer

`/endgame` has 40 endgames to play out against the engine: basic checkmates, king and pawn (winning, and saving the
draw), rook endings, and a few with a queen, bishop or knight. After each of your moves the engine checks whether the win or the draw is
still there. If it isn't, the game stops and you can take the move back. An endgame is done when you finish it without a
slip or a hint; the others come back under Today.

The positions are in `src/data/endings.ts` and the rules in `src/lib/endings.ts`. Winning and drawn endings are told
apart by the engine's score. Checked against an exact table on 1,200 random king-and-pawn endings, that was right every
time. The other endings were checked by playing them out many times and comparing close scores with a deeper search.

## Practice game

`/play` is a game against a bot. You choose its rating (400 to 2400), how it plays and your color. You can ask for a
hint, take moves back and resign, and open the full review when the game is over. The game is saved in the browser after
every move, so you can leave and go on later.

- **Coach** (`src/lib/coach.ts`): before the bot answers, the engine compares the position before and after your move. When
  the review would call the move a blunder, the game stops and says why, in the review's words, and you can take the move
  back. If you only missed a chance, it says so without showing where. It also points out a **big moment** while you think: a
  piece or more can be won or lost, by your best move or by what the bot threatens. It doesn't say which. A move played there
  within 5 seconds is stopped when it isn't a good one. The coach can be switched off, also during a game.
- **What to aim for** (`src/lib/guide.ts`, part of the coach): when the opening is over, it says once what kind of position you
  have and what to do there. It speaks up again only when that changes for good, such as when the queens come off, the pawns get
  another shape or the endgame begins. It needs no engine.
- **The coach asks** (`src/lib/quiz.ts`): now and then, on your turn, one short question: what can the bot win by taking it, what
  can you win, where can it checkmate you, or which knight or bishop does the least. You tap the answer on the board. Sometimes
  the right answer is "Nothing", so the question itself gives nothing away. It counts captures and squares and needs no engine.
  After the first wrong answer it says why and you try again; the clock waits meanwhile. The end of the game shows how many you
  got right. "Questions from the coach" turns it off.
- **Opens like one opponent** (`src/lib/scout.ts`): after you look somebody up on `/prepare`, the bot can open like them. It is the
  same idea as below, with their games turned around.
- **Opens like your opponents** (`src/lib/opponents.ts`): the bot plays what people played against you, picked as often as they
  played it, from the games the habits page has read. Once fewer than three of your games reached the position, it goes on
  with its own moves at its own rating.
- **How it plays** (`src/lib/bot-style.ts`): balanced, or an attacker, a solid player or one that trades everything. A style
  only chooses between moves that are about as good, so the rating means the same with any of them. It still costs a little
  strength, which the bot gets back as rating points (`COST` in `bots.ts`, set by games against the balanced bot).
- **Your big moments** (`src/lib/moments.ts`): after a game with the coach on, how many there were, how many you got right the
  first time, after a second look or not at all, and how long you thought there and on your other moves. Your record compares
  your last ten games with the ones before.
- **What's in danger?**, **What's my plan?** and **What's the threat?** answer on your turn, as in a review (`X`, `P` and `T`).
  They close when you move.
- **Start from an opening**: any line of the opening trainer, or your own. The line's moves are on the board, you play the
  line's side, and its plan is next to the board. `/play#line=<id>` opens the page with a line chosen.
- **Start from a middlegame**: once you've found the plan in the middlegame trainer, **Play it against a bot** starts a game
  from that position, with the plan next to the board.
- **Start from your own mistake** (`src/lib/spot.ts`): the takeaway in a review has a button to play on from just before your
  most costly mistake. The game up to there works like an opening line, and the browser keeps the last one.
- **Start from any position**: **Play it against a bot** on the analysis board, also for a pasted FEN or a position you set up.
  It works the same way (`boardLine` in `spot.ts`). A game that doesn't begin from the usual start keeps its FEN in `startFen`.
- **Clock** (`src/lib/bot-clock.ts`): none, 5 min, 10 min or 15 | 10. The bot answers at once, so it is given a thinking time
  like a person's: short in the opening, for a recapture or an only move, longer when there is a lot going on, and less as
  its time runs out. Your clock stands still while the coach looks or speaks, and while the page isn't in front.
- **Your record** (`src/lib/bot-record.ts`): the last 200 finished games are kept in the browser, counted by rating, and each
  can be reviewed. After five games at a rating, four wins say to try 100 more, and four losses 100 less.

The bots are in `src/lib/bots.ts`, the rules of the game in `src/lib/bot-game.ts`. From 1500 up, Stockfish plays with its
own strength limit. Below that the limit doesn't go low enough, so the engine takes a short look at every move and one is
picked at random: good moves more often than bad ones, and the lower the rating, the more mistakes. The ratings are
estimates: the levels were set by playing them against each other and against the engine's own limit, not against people.

## Prepare for an opponent

`/prepare` reads the newest 300 or so games of one chess.com or Lichess player: their first moves and answers with how often and
how well, the openings they score badly in (8 games or more, at least 8 points under their usual score with that color), whether
they lose on time, and your own games against them. The engine can check their newest 10 games for the mistakes they make most.
Their games are saved in this browser like yours. The result of that check is not saved: saved checks are about your own play, and
they go to your other devices.

## Your habits

`/habits` loads all of a player's standard games on chess.com or Lichess. The newest 50 show at once; the older ones
follow page by page (`src/lib/history.ts`) and are kept in the browser (IndexedDB, `src/lib/game-store.ts`), so the next
visit only asks for new games and carries on if it was interrupted. Lichess sends about 20 games a second, chess.com is
faster. The report covers all games, the last year or the last 50. What stands out is at the top; the details are behind tabs, and the address
remembers which one (`/habits#clock`). "New" games are the ones played after the last checked game
(`src/lib/new-games.ts`). Results by color and opening, and losses on
time, show straight away. **Check games with the engine** then reviews 20 games at a time, or all of them, in the browser and adds where
you slip (opening, middlegame, endgame), what kind of mistake it is, and the most expensive moves, each with a link to
the position. "What stands out" only says something when enough games support it. The rules are in `src/lib/habits.ts`.
Finished checks are kept in the browser (IndexedDB; the newest also in `localStorage`, for the home page), so a game is
only checked once and a long check can be stopped and continued. The check asks the engine for one line per
position (a review asks for two, to spot Great moves) and starts the next game while the last one finishes.

**Why they were mistakes** counts the reasons the review gives (`src/lib/reasons.ts`): a piece left to be taken, a fork, a
missed capture and so on. When the reasons get better, older checks that lack one can be run again from the Mistakes tab.

**Your middlegame** (`src/lib/mid-habits.ts`, also in the Mistakes tab) counts the plans you had after the opening and whether you
found them, by kind: pawn breaks, open files, weak pawns and so on. They come from the same advice as **What's my plan?**. A
plan that was never played counts as missed when that cost something, or when it stayed the best move for two of your turns. It
also says around which move your first mistake after the opening usually comes.

**Your endgames** (`src/lib/end-habits.ts`, also in the Mistakes tab) shows by kind (rook, pawn, bishops and knights, queen,
several pieces) how often you won when ahead, held when even and saved a lost one. An endgame starts when at most six pieces
are left besides kings and pawns, and one game can go through several. Each kind links to the endgame trainer, and the ones
that got away link to the move that cost the most, and "Play it again" starts a game against a bot from just before that move.

**Your clock** uses the time left after each move, which both sites put in the PGN. It compares your clock with your
opponents' after 10, 20, 30 and 40 moves, and counts mistakes after move 10 by how the move was played: quickly with time
to spare, with some thought, or low on time. The rules are in `src/lib/clock.ts`.

**Your style** (`src/lib/playstyle.ts`) needs no engine. It compares you with your own opponents in the same games: moves
near the enemy king, time spent a pawn down, trades started, castling and the clock. Wins and losses count equally, or every
strong player would look like an attacker. It also shows which kinds of game you score best in, one thing to work on, and
trainer openings that fit. The limits were tuned on well-known players. `src/lib/replay.ts` replays the moves much faster than
chess.js, and a test checks that both reach the same positions.

**Your rating** draws the rating both sites put in every game, for the (up to) three speeds you play most, over the period picked
at the top. It needs no engine. A rating stays what it was until the next game, and the highest one leaves out the first
10 games at a speed. The rules are in `src/lib/ratings.ts`.

**Your progress** charts accuracy and mistakes per game over every checked game, one time control at a time.
From 20 games on it compares the newest games (up to 20) with as many before them, and only says better or worse when
the gap is more than twice its standard error. The rules are in `src/lib/progress.ts`.

## Tests

```bash
npm test            # once
npm run test:watch  # re-run on save
```

Unit tests (Vitest) cover the chess logic: move grades and their thresholds, Brilliant, Great and Miss,
accuracy, the opening book, share links (new and old format, damaged links), Retry judging, the analysis
board's position checks and the engine-output parser. They live next to the code as `src/lib/*.test.ts`.

They run in two places:

- **GitHub Actions** (`.github/workflows/ci.yml`): lint, type-check, tests and build on every push to `main`
  and every pull request.
- **Vercel**: the `vercel-build` script runs the tests before `next build`, so a failing test stops the deploy
  and the live site keeps the last good version.

## Deploy to Vercel

Live at https://chessafterplay.vercel.app (Vercel project `afterplay`).

The Vercel project is connected to this GitHub repository, so:

- every push to `main` deploys to production;
- every push to another branch, and every pull request, gets its own preview URL.

No environment variables are needed. To deploy from your machine without pushing, run `npx vercel --prod`.

To set it up from scratch on another account: import the repository in Vercel (**Add New → Project**)
and keep the detected Next.js settings.

What runs where on Vercel:

| Part | Where |
| --- | --- |
| Board, engine analysis, grading, accuracy | The visitor's browser (static files) |
| `/api/games` (chess.com and Lichess game lists) | A Vercel Function |

The single-threaded engine needs no cross-origin isolation headers. If you switch to the multi-threaded
build, add `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
in `next.config.ts`.

## How moves are graded

- Every position gets a Stockfish search (MultiPV 2) at the chosen depth: Fast 12, Standard 16 or Deep 20.
- Scores become win chances with the Lichess curve. A move's grade comes from how much win chance it gives up:
  under 2 points Excellent, under 5 Good, under 10 Inaccuracy, under 20 Mistake, 20 or more Blunder.
  The engine's own first choice is Best.
- **Brilliant**: Best or Excellent, leaves a piece en prise, and the position stays at least equal
  (in an already-won position, only when the sacrifice forces mate).
- **Great**: the engine's second choice is at least 15 points worse, and the move is not a plain recapture.
- **Miss**: right after the opponent's Mistake or Blunder, a move that hands the advantage back.
- **Book**: positions from the [Lichess opening list](https://github.com/lichess-org/chess-openings)
  (CC0, about 3,900 lines and 3,200 names), matched by position, so transpositions count.
  The list is built into `src/data/openings.json` by `node scripts/build-openings.mjs`
  and loaded only when a review needs it. Run the script again to pick up new lines.
- The reason for a mistake comes from the engine's own lines, never from the look of the position. It is given only when
  the opponent's best reply (or the better move) wins material or mates within five moves, the better move would have
  avoided that, and it is big enough for the change in evaluation. A pawn that explains only some of a bigger loss is
  named as "only part of the damage".
- When that finds nothing, `src/lib/positional.ts` looks for a piece chased away, an unsafe king (also one that can't
  castle anymore or loses the pawn next to it), the center, a passed pawn, an even trade for the side that is ahead, or
  a knight or bishop still at home, by the same rule: the engine's next moves have to show it. Otherwise the review
  shows the best reply.
- **What's my plan?** (under the board, or `P`) names one or two ideas for the side to move, with the reason in plain words
  (`src/lib/advice.ts`). Only moves the engine finds as good as the best, or nearly, are suggested, and every reason is
  checked on the board: "no pawn can chase it away" is only said when it is true. Winning something, a check or a threat
  comes before any plan. A move without a reason we can check isn't explained. In a middlegame it ends with the
  bigger picture: `src/lib/structures.ts` knows 26 common structures, such as an isolated d-pawn, a pawn chain or a closed
  center, and says what the side to move usually wants there and what to watch out for. A structure is only named when the
  pawns match exactly, and pushes and strong squares are only mentioned when the board allows them.
- **What's in danger?** (under the board in reviews, on the analysis board and in bot games, or `X`) marks the pieces that can
  be taken for a gain, yours in red and theirs in green (`src/lib/danger.ts`). It counts the captures on each square, smallest
  piece first, and needs no engine, so it doesn't see forks or other tricks.
- **Why not?** (`src/lib/why-not.ts`) is next to a move you tried yourself, in a review or on the analysis board (or `W`). It
  says what goes wrong with it, with the other side's best answer as a red arrow, and names the stronger move. When nothing
  is wrong with your move, it says that.
- **What's the threat?** (under the board in reviews and on the analysis board, or `T`) lets the engine look at the
  position as if the side to move had passed; what the other side wins then is the threat (`src/lib/threat.ts`). It
  answers for one position at a time and is off while retrying a move.
- Accuracy uses the published [Lichess formula](https://lichess.org/page/accuracy). Given the
  same evaluations it matches Lichess to the rounding (two real games in `src/lib/classify.test.ts`). The engine here
  searches less deep, so expect numbers close to, but not the same as, other sites.

## Project layout

```
src/lib/engine.ts      UCI wrapper around the Stockfish Web Worker
src/lib/analyze.ts     analyzes every position of one or more games, sharing the work between engines
src/lib/classify.ts    move grades, accuracy and coach text
src/lib/openings.ts    opening book lookups (data in src/data/openings.json)
src/lib/share.ts       share links: the game in the URL fragment
src/lib/share-codec.ts the compact move-number format behind them
scripts/               engine copy (postinstall) and opening book build
src/app/api/games      chess.com and Lichess import (server)
src/components         board, eval bar, graph, move list, panels
```

## License note

Stockfish.js is GPLv3. The engine's license ships in `public/stockfish/COPYING.txt` and the footer links to its
source. If you distribute this app, keep both.
