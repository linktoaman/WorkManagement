import { useId } from 'react';

export function Status({ children }) {
  return <p className="status" role="status">{children}</p>;
}

export function Badge({ children }) {
  return <span className="badge">{children}</span>;
}

export function Field({ label, hint, error, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint" id={hintId}>{hint}</p>}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error && <p className="field-error" id={errorId}>{error}</p>}
    </div>
  );
}
