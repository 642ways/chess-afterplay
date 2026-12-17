"use client";

import { defaultPieces } from "react-chessboard";
import { allowedCastling, EMPTY_PLACEMENT, readPlacement, START_FEN, type Castling, type Setup } from "@/lib/position";

/** The piece editor's state: the position being built and the piece that clicks put down. */
export interface SetupState {
  setup: Setup;
  tool: string; // "wK", "bP" ... or "x" to clear squares
  error?: string;
}

const PIECES = ["K", "Q", "R", "B", "N", "P"];
const NAMES: Record<string, string> = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" };
const RIGHTS: { key: keyof Castling; label: string }[] = [
  { key: "K", label: "White O-O" },
  { key: "Q", label: "White O-O-O" },
  { key: "k", label: "Black O-O" },
  { key: "q", label: "Black O-O-O" },
];

/** What a click on a square does with the chosen tool. Pure, so the board stays a plain view. */
export function applyTool(state: SetupState, square: string): SetupState {
  const placement = { ...state.setup.placement };
  const { tool } = state;
  if (tool === "x" || placement[square] === tool) {
    delete placement[square]; // the same piece again takes it off
  } else {
    if (tool[1] === "P" && (square[1] === "1" || square[1] === "8")) {
      return { ...state, error: "Pawns can't stand on the first or last rank." };
    }
    if (tool[1] === "K") {
      // One king a side: placing it moves it.
      for (const sq of Object.keys(placement)) if (placement[sq] === tool) delete placement[sq];
    }
    placement[square] = tool;
  }
  return { ...state, setup: { ...state.setup, placement }, error: undefined };
}

interface Props {
  state: SetupState;
  /** Updates build on the latest state, so quick clicks never undo each other. */
  onChange: (update: (s: SetupState) => SetupState) => void;
  onDone: () => void;
  onCancel: () => void;
}

export function PositionSetup({ state, onChange, onDone, onCancel }: Props) {
  const { setup, tool } = state;
  const allowed = allowedCastling(setup.placement);
  const set = (patch: Partial<Setup>) => onChange((s) => ({ ...s, setup: { ...s.setup, ...patch }, error: undefined }));
  const fill = (placementFen: string) =>
    set({ placement: readPlacement(placementFen), castling: { K: true, Q: true, k: true, q: true } });

  return (
    <>
      <div className="panel-scroll setup">
        <p className="coach-text">Choose a piece, then select squares on the board to put it there. Selecting the same piece again removes it.</p>

        <div className="palette" role="group" aria-label="Piece to place">
          {(["w", "b"] as const).map((color) => (
            <div className="palette-row" key={color}>
              {PIECES.map((p) => {
                const id = color + p;
                const Piece = defaultPieces[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className="palette-btn"
                    aria-pressed={tool === id}
                    aria-label={`${color === "w" ? "White" : "Black"} ${NAMES[p]}`}
                    title={`${color === "w" ? "White" : "Black"} ${NAMES[p]}`}
                    onClick={() => onChange((s) => ({ ...s, tool: id }))}
                  >
                    <Piece />
                  </button>
                );
              })}
            </div>
          ))}
          <button type="button" className="btn btn-plain btn-small palette-erase" aria-pressed={tool === "x"} onClick={() => onChange((s) => ({ ...s, tool: "x" }))}>
            Clear squares
          </button>
        </div>

        <div className="retry-actions">
          <button type="button" className="btn btn-plain btn-small" onClick={() => fill(START_FEN.split(" ")[0])}>
            Starting position
          </button>
          <button type="button" className="btn btn-plain btn-small" onClick={() => fill(EMPTY_PLACEMENT)}>
            Empty board
          </button>
        </div>

        <fieldset className="setup-group">
          <legend className="field-label">Side to move</legend>
          <div className="segmented segmented-small" role="radiogroup" aria-label="Side to move">
            {(["w", "b"] as const).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={setup.turn === c} className="segmented-item" onClick={() => set({ turn: c })}>
                {c === "w" ? "White" : "Black"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="setup-group">
          <legend className="field-label">Castling still allowed</legend>
          <div className="checks">
            {RIGHTS.map((r) => (
              <label key={r.key} className={`check ${allowed[r.key] ? "" : "check-off"}`}>
                <input
                  type="checkbox"
                  checked={setup.castling[r.key] && allowed[r.key]}
                  disabled={!allowed[r.key]}
                  onChange={(e) => {
                    const on = e.target.checked;
                    onChange((s) => ({ ...s, setup: { ...s.setup, castling: { ...s.setup.castling, [r.key]: on } }, error: undefined }));
                  }}
                />
                {r.label}
              </label>
            ))}
          </div>
          <p className="fineprint">Only possible while the king and that rook are on their first squares.</p>
        </fieldset>
      </div>

      {/* Outside the scrolling part, so the main action is always in view. */}
      <div className="setup-actions">
        {state.error && (
          <p className="form-error" role="alert">
            {state.error}
          </p>
        )}

        <div className="retry-actions">
          <button type="button" className="btn btn-primary" onClick={onDone}>
            Analyze this position
          </button>
          <button type="button" className="btn btn-plain" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}
