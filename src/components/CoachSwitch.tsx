interface Props {
  id: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** A switch with a line about what it does. */
export function SwitchRow({ id, on, onChange, label, about }: Props & { label: string; about: string }) {
  return (
    <label className="switch settings-row coach-switch" htmlFor={id}>
      <span>
        <span className="settings-label">{label}</span>
        <span className="muted coach-about">{about}</span>
      </span>
      <input id={id} type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Turns the coach of a practice game on and off. */
export const CoachSwitch = (props: Props) => (
  <SwitchRow {...props} label="Coach" about="Tells you what to aim for and when a move matters, and stops you before a big mistake" />
);
