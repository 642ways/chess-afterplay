"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BOARDS, THEMES } from "@/lib/settings";
import { canSpeak, say, wakeVoice } from "@/lib/say";
import { playSound, wakeSound } from "@/lib/sound";
import { offersSaving, setSameLook, useAutoSync, useLink, useSameLook } from "@/lib/sync-link";
import { saveSettings, useSettings } from "@/lib/use-settings";

/** The button at the end of the header, with the theme, the board colors, the sounds and saving online. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const { theme, board, sound, say: talks } = useSettings();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const link = useLink();
  const same = useSameLook();
  const [ready, setReady] = useState(false); // to save online
  useAutoSync(); // here because every page has this menu

  useEffect(() => {
    void offersSaving().then(setReady); // before the menu opens, or the row would pop in late
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    // Before the page's own keys: Escape closes this first.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // The first tap on the page allows sound, so the engine's answers can be heard too.
  useEffect(() => {
    if (!sound && !talks) return;
    const wake = () => {
      if (sound) wakeSound();
      if (talks) wakeVoice();
    };
    const taps = ["click", "touchend", "keydown"] as const;
    taps.forEach((t) => window.addEventListener(t, wake, { passive: true }));
    return () => taps.forEach((t) => window.removeEventListener(t, wake));
  }, [sound, talks]);

  return (
    <div className="settings" ref={box}>
      <button
        ref={button}
        type="button"
        className="settings-btn"
        aria-label="Settings"
        title="Settings"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
          <circle cx="16" cy="7" r="2.6" />
          <circle cx="8" cy="17" r="2.6" />
        </svg>
      </button>

      {open && (
        <section id={id} className="settings-panel" aria-label="Settings">
          <h2 className="settings-label" id={`${id}t`}>
            Theme
          </h2>
          <div className="segmented" role="group" aria-labelledby={`${id}t`}>
            {THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} className="segmented-item" onClick={() => saveSettings({ theme: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="fineprint">Auto follows your phone or computer.</p>

          <h2 className="settings-label" id={`${id}b`}>
            Board
          </h2>
          <div className="settings-boards" role="group" aria-labelledby={`${id}b`}>
            {BOARDS.map((b) => (
              <button key={b.id} type="button" aria-pressed={board === b.id} className="settings-board" onClick={() => saveSettings({ board: b.id })}>
                <span
                  className="settings-sample"
                  style={{ background: `conic-gradient(${b.dark} 0 25%, ${b.light} 0 50%, ${b.dark} 0 75%, ${b.light} 0)` }}
                  aria-hidden="true"
                />
                {b.label}
              </button>
            ))}
          </div>

          <label className="switch settings-row" htmlFor={`${id}s`}>
            <span className="settings-label">Move sounds</span>
            <input
              id={`${id}s`}
              type="checkbox"
              role="switch"
              checked={sound}
              onChange={(e) => {
                saveSettings({ sound: e.target.checked });
                if (e.target.checked) playSound("move");
              }}
            />
          </label>

          {canSpeak() && (
            <label className="switch settings-row" htmlFor={`${id}v`}>
              <span>
                <span className="settings-label">Say the moves</span>
                <span className="muted coach-about">Reads each move out loud and shows the name of its square</span>
              </span>
              <input
                id={`${id}v`}
                type="checkbox"
                role="switch"
                checked={!!talks}
                onChange={(e) => {
                  saveSettings({ say: e.target.checked || undefined });
                  if (e.target.checked) say("knight F3");
                }}
              />
            </label>
          )}

          {link && (
            <label className="switch settings-row" htmlFor={`${id}d`}>
              <span className="settings-label">Same look on all devices</span>
              <input id={`${id}d`} type="checkbox" role="switch" checked={same} onChange={(e) => setSameLook(e.target.checked)} />
            </label>
          )}

          {(link || ready) && (
            <div className="settings-row">
              <span className="settings-label">Your progress</span>
              <a href="/sync" className="btn btn-plain btn-small">
                {link ? "Saved online" : "Save it online"}
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
