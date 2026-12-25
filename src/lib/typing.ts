const FIELDS = "input:not([type=checkbox]), textarea, select";

/** Whether a key press belongs to a text field or an open dialog, and not to the board. A switch is no text field. */
export const isTyping = (e: KeyboardEvent): boolean => e.target instanceof Element && !!e.target.closest(`${FIELDS}, [role=dialog]`);

/** Leaves the text field you were in, so the board's keys work again and a phone's keyboard closes. */
export function leaveField(): void {
  const at = document.activeElement;
  if (at instanceof HTMLElement && at.matches(FIELDS)) at.blur();
}
