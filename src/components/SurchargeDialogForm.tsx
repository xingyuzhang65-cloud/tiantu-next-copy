import type { FormEvent, ReactNode } from 'react';

type FormProps = {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  busy: boolean;
  error: string;
  submitText: '保存' | '确定';
  children: ReactNode;
};

export function SurchargeDialogForm({ onSubmit, onCancel, busy, error, submitText, children }: FormProps) {
  return <form className="sr-dialog-form" onSubmit={onSubmit}>
    {children}
    {error && <p role="alert" className="rv-error">{error}</p>}
    <div className="rv-dialog-actions">
      <button type="button" className="rv-button" onClick={onCancel}>取消</button>
      <button type="submit" disabled={busy} className="rv-button rv-primary">{submitText}</button>
    </div>
  </form>;
}

export function SurchargeSummary({ fields }: { fields: [string, string][] }) {
  return <dl className="rv-summary sr-summary">
    {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
  </dl>;
}
