"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { qrCode, QR_SIZE } from "@/lib/qr";
import { changeCode, deleteSync, joinSync, leaveSync, startSync, syncNow } from "@/lib/sync";
import { canSync, readCode, showCode } from "@/lib/sync-code";
import { canSaveOnline, readLink, useLink, useSyncStatus, type Link } from "@/lib/sync-link";
import { SyncCopies, when } from "./SyncCopies";
import { Topbar } from "./Topbar";

/** What happens before there is a connection: undefined while asking. */
type Ready = "yes" | "no" | "old-browser" | undefined;

/**
 * Saving your progress online:
 *   /sync          turn it on, or manage it
 *   /sync#<code>   connect this device: the address in the QR code
 */
export function SyncPanel() {
  const link = useLink();
  const { busy, problem } = useSyncStatus();
  const [ready, setReady] = useState<Ready>();
  const [offered, setOffered] = useState<string | null>(null); // a code from the address, to agree to first
  const [fresh, setFresh] = useState(false); // just turned on here: show the code at once

  useEffect(() => {
    const open = async () => {
      const code = readCode(location.hash.slice(1));
      if (location.hash) history.replaceState(null, "", location.pathname); // not in the address bar or the history
      if (code && code !== readLink()?.code) setOffered(code);
      setReady(!canSync() ? "old-browser" : (await canSaveOnline()) ? "yes" : "no");
    };
    void open();
    // Opening a second QR link while this page is there only changes the part after the #.
    const again = () => void open();
    window.addEventListener("hashchange", again);
    return () => window.removeEventListener("hashchange", again);
  }, []);

  const join = async (code: string) => {
    if (await joinSync(code)) setOffered(null);
  };

  return (
    <div className="app">
      <Topbar />
      <main className="main">
        <div className="import sync">
          <h1 className="import-title">{link && !offered ? "Your progress is saved online" : "Save your progress online"}</h1>
          <p className="import-sub">Use the same progress on your phone and computer. No account, email or password.</p>

          {problem && (
            <p className="form-error" role="alert">
              {problem}
            </p>
          )}

          {link === undefined || (ready === undefined && !link) ? null : offered ? (
            <Offer busy={busy} switching={!!link} onJoin={() => void join(offered)} onCancel={() => setOffered(null)} />
          ) : link ? (
            <Connected
              key={link.code}
              link={link}
              busy={busy}
              open={fresh}
              onChange={() => {
                setFresh(true); // the new code is shown at once
                void changeCode();
              }}
            />
          ) : ready === "yes" ? (
            <Start
              busy={busy}
              onStart={() => {
                setFresh(true);
                void startSync();
              }}
              onJoin={(code) => void join(code)}
            />
          ) : (
            <section className="card">
              <p className="sync-text">
                {ready === "old-browser"
                  ? "This browser is too old for it. Update it, or use another one. Your progress stays saved in this browser."
                  : "This isn't available right now. Your progress stays saved in this browser."}
              </p>
            </section>
          )}

          {link !== undefined && <WhatIsSaved />}
        </div>
      </main>
    </div>
  );
}

function Offer({ busy, switching, onJoin, onCancel }: { busy: boolean; switching: boolean; onJoin: () => void; onCancel: () => void }) {
  return (
    <section className="card">
      <h2 className="settings-label">Connect this device?</h2>
      <p className="sync-text">
        You opened a link with a private code. The progress saved with it is added to what is on this device, and both are saved together from now on. Only do this with your own code.
        {switching && " This device leaves the code it uses now."}
      </p>
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onJoin}>
          {busy ? "Connecting…" : "Connect"}
        </button>
        <button type="button" className="btn btn-plain" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function Start({ busy, onStart, onJoin }: { busy: boolean; onStart: () => void; onJoin: (code: string) => void }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const id = useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = readCode(text);
    setWrong(!code);
    if (code) onJoin(code);
  };

  return (
    <>
      <section className="card">
        <h2 className="settings-label">First device</h2>
        <p className="sync-text">You get a private code. Scan it with your phone, or type it on your other device, and they share your progress.</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onStart}>
          {busy ? "Saving…" : "Save my progress online"}
        </button>
      </section>
      <form className="card" onSubmit={submit}>
        <div>
          <label className="settings-label sync-label" htmlFor={id}>
            Already have a code?
          </label>
          <input
            id={id}
            className="input sync-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setWrong(false);
            }}
            placeholder="ABCDE-FGHJK-12345-…"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={wrong}
            aria-describedby={wrong ? `${id}-err` : undefined}
          />
        </div>
        {wrong && (
          <p className="form-error" role="alert" id={`${id}-err`}>
            A code has 25 letters and numbers. Check that you have all of them.
          </p>
        )}
        <button type="submit" className="btn btn-plain" disabled={busy || !text.trim()}>
          Connect this device
        </button>
      </form>
    </>
  );
}

function Connected({ link, busy, open, onChange }: { link: Link; busy: boolean; open: boolean; onChange: () => void }) {
  const [shown, setShown] = useState(open);
  const [copied, setCopied] = useState(false);
  const [ask, setAsk] = useState<"change" | "delete" | null>(null); // are you sure?
  const [now] = useState(() => Date.now());
  const code = showCode(link.code);

  return (
    <>
      <section className="card">
        <p className="sync-text" role="status">
          {busy ? "Saving…" : `Last saved: ${when(link.at, now).toLowerCase()}. It saves by itself while you use the site.`}
        </p>
        <div className="actions">
          <button type="button" className="btn btn-primary" aria-expanded={shown} onClick={() => setShown(!shown)}>
            {shown ? "Hide the code" : "Connect another device"}
          </button>
          <button type="button" className="btn btn-plain" disabled={busy} onClick={() => void syncNow()}>
            Save now
          </button>
        </div>
        {shown && (
          <div className="sync-code">
            <Qr text={`${location.origin}/sync#${link.code}`} />
            <div className="sync-code-text">
              <p className="sync-text">Scan this with your phone&apos;s camera, or open Settings on the other device, choose Save it online and type:</p>
              <p className="sync-letters">{code}</p>
              <button type="button" className="btn btn-plain btn-small" onClick={() => void navigator.clipboard?.writeText(code).then(() => setCopied(true), () => undefined)}>
                {copied ? "Copied" : "Copy the code"}
              </button>
              <p className="fineprint">Anyone with this code can see and change your progress, so treat it like a password. Nobody can look it up for you, but every connected device can show it.</p>
            </div>
          </div>
        )}
      </section>

      <SyncCopies busy={busy} />

      <section className="card">
        <h2 className="settings-label">Change the code</h2>
        <p className="sync-text">For when somebody else saw it. Your progress moves to a new code, and the old one stops working.</p>
        {ask === "change" && <p className="sync-text">Change it now? Your other devices stop saving until you enter the new code there, and the earlier copies are deleted.</p>}
        <div className="actions">
          {ask === "change" ? (
            <>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={onChange}>
                {busy ? "Changing…" : "Yes, change it"}
              </button>
              <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setAsk(null)}>
                Keep this code
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setAsk("change")}>
              Get a new code
            </button>
          )}
        </div>
      </section>

      <section className="card">
        <h2 className="settings-label">Stop saving online</h2>
        <p className="sync-text">Either way, your progress stays on your devices.</p>
        {ask === "delete" ? (
          <>
            <p className="sync-text">Delete the online copy and the earlier ones? Your other devices are disconnected too, and this code stops working.</p>
            <div className="actions">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void deleteSync()}>
                Yes, delete it
              </button>
              <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setAsk(null)}>
                Keep it
              </button>
            </div>
          </>
        ) : (
          <div className="actions">
            <button type="button" className="btn btn-plain" disabled={busy} onClick={leaveSync}>
              Disconnect this device
            </button>
            <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setAsk("delete")}>
              Delete the online copy
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function Qr({ text }: { text: string }) {
  const path = useMemo(() => qrCode(text)?.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join(""), [text]);
  if (!path) return null; // an address too long for this size: the code can be typed
  return (
    <svg className="sync-qr" viewBox={`0 0 ${QR_SIZE + 8} ${QR_SIZE + 8}`} role="img" aria-label="QR code that connects another device" shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
}

function WhatIsSaved() {
  return (
    <section className="card">
      <h2 className="settings-label">What is saved</h2>
      <ul className="sync-list">
        <li>Your habits: the engine checks of your games</li>
        <li>Opening lines you trained or added, with their review dates</li>
        <li>Middlegame positions and endgames you solved</li>
        <li>Your games against the bots, also the one you&apos;re playing: go on with it on another device</li>
        <li>Your recent game reviews</li>
        <li>Your chess.com or Lichess username</li>
        <li>Your theme, board color and sound setting (you can turn this off in Settings)</li>
      </ul>
      <p className="fineprint">
        Your progress is locked with your code before it leaves the browser, so this site can&apos;t read it. A copy that nothing is saved to
        for a year is deleted.
      </p>
    </section>
  );
}
