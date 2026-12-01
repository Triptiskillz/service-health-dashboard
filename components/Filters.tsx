'use client';

export interface FilterValues {
  service: string;
  from: string;
  to: string;
}

interface Props {
  services: string[];
  range: { from: string | null; to: string | null };
  values: FilterValues;
  onChange: (next: FilterValues) => void;
  onReset: () => void;
}

export function Filters({ services, range, values, onChange, onReset }: Props) {
  return (
    <form className="filters" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
      <label className="field">
        <span>Service</span>
        <select value={values.service} onChange={(e) => onChange({ ...values, service: e.target.value })}>
          <option value="">All services</option>
          {services.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>From</span>
        <input
          type="date"
          value={values.from}
          min={range.from ?? undefined}
          max={values.to || range.to || undefined}
          onChange={(e) => onChange({ ...values, from: e.target.value })}
        />
      </label>
      <label className="field">
        <span>To</span>
        <input
          type="date"
          value={values.to}
          min={values.from || range.from || undefined}
          max={range.to ?? undefined}
          onChange={(e) => onChange({ ...values, to: e.target.value })}
        />
      </label>
      <button type="button" className="btn ghost" onClick={onReset}>
        Reset
      </button>
    </form>
  );
}
