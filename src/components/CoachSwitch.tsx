/** Turns the coach of a practice game on and off. */
export function CoachSwitch({ id, on, onChange }: { id: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch settings-row coach-switch" htmlFor={id}>
      <span>
        <span className="settings-label">Coach</span>
        <span className="muted coach-about">Stops you before a big mistake and says why</span>
      </span>
      <input id={id} type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
