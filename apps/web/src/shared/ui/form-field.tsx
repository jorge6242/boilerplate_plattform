import type { ReactNode } from "react";

type FormFieldProps = {
  children: ReactNode;
  error?: string;
  id: string;
  label: string;
};

export function FormField({ children, error, id, label }: FormFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
