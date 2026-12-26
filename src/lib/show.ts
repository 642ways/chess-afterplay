/** On a phone the list of moves is below the board: after choosing one there, bring the board back into view. */
export function showBoard() {
  const board = document.querySelector(".board-wrap")?.getBoundingClientRect();
  if (board && board.top < -board.height / 4) window.scrollTo(0, 0);
}

/** For the title of a screen that takes another one's place: a keyboard or screen reader goes on from there. Used as a ref, so once. */
export const focusTitle = (el: HTMLElement | null) => el?.focus({ preventScroll: true });
