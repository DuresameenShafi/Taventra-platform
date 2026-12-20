import './FormField.css';

// as: 'input' (default) | 'textarea' | 'select'. For select, pass <option>s as children.
export default function FormField({ label, name, error, hint, as = 'input', children, ...rest }) {
  const Tag = as;
  const describedBy = [error && `${name}-err`, hint && `${name}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'field--error' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <Tag id={name} name={name} aria-invalid={!!error} aria-describedby={describedBy} {...rest}>{children}</Tag>
      {hint && !error && <span id={`${name}-hint`} className="field__hint">{hint}</span>}
      {error && <span id={`${name}-err`} className="field__error" role="alert">{error}</span>}
    </div>
  );
}
