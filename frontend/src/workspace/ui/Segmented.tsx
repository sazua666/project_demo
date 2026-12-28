// A row of pill buttons where one is chosen: chart metrics and ranges, recipe filters, habit topics.
type Props<T> = { label: string; options: readonly (readonly [value: T, label: string])[]; value: T; onChange: (value: T) => void };

export function Segmented<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{text}</button>
      ))}
    </div>
  );
}
