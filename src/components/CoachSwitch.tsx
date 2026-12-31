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

/** Whether the coach asks questions too. Only makes sense with the coach on. */
export const AskSwitch = (props: Props) => (
  <SwitchRow {...props} label="Questions from the coach" about="Now and then asks what you see, and you answer on the board" />
);

/** Turns the coach of a practice game on and off. */
export const CoachSwitch = (props: Props) => (
  <SwitchRow {...props} label="Coach" about="Tells you what to aim for and when a move matters, and stops you before a big mistake" />
);
