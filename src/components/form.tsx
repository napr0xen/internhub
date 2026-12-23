"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { FormAction, FormState } from "@/lib/action";

const State = createContext<FormState>({});
const MAX_UPLOAD = 4 * 1024 * 1024;

/** A form bound to a server action: keeps input on errors, blocks double submit, announces the result. */
export function ActionForm({
  action,
  children,
  submit,
  submitClass = "btn",
  confirm,
  className = "space-y-4",
  resetOnSuccess,
  closed,
}: {
  action: FormAction;
  children?: ReactNode;
  submit: string;
  submitClass?: string;
  confirm?: string;
  className?: string;
  resetOnSuccess?: boolean;
  /** Shown instead of the controls once no further action exists; the result message stays visible. */
  closed?: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const [tooBig, setTooBig] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <State.Provider value={state}>
      <form
        ref={ref}
        action={dispatch}
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || (confirm && !window.confirm(confirm))) return;
          const data = new FormData(event.currentTarget);
          // The server rejects larger request bodies before the action runs, which would lose everything typed.
          const oversized = [...data.values()].some((v) => v instanceof File && v.size > MAX_UPLOAD);
          setTooBig(oversized);
          if (oversized) return;
          startTransition(() => dispatch(data));
        }}
      >
        {closed ?? children}
        {tooBig && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            The file must be 4 MB or smaller.
          </p>
        )}
        {state.error && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.error}
            {/* Forms without inputs, such as Publish, have nowhere else to show what is wrong. */}
            {!children && state.fields && ` ${Object.values(state.fields).join(" ")}`}
          </p>
        )}
        {state.ok && (
          <p role="status" className="rounded-md bg-brand-soft px-3 py-2 text-sm text-brand-dark">
            {state.ok}
          </p>
        )}
        {!closed && (
          <button type="submit" className={submitClass} disabled={pending}>
            {pending ? "Working…" : submit}
          </button>
        )}
      </form>
    </State.Provider>
  );
}

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number | null;
  required?: boolean;
  hint?: string;
  rows?: number;
  options?: readonly (string | readonly [string, string])[];
  placeholder?: string;
  autoComplete?: string;
  accept?: string;
  min?: number | string;
  max?: number | string;
};

export function Field({ label, name, hint, rows, options, defaultValue, type = "text", ...rest }: FieldProps) {
  const id = useId();
  const error = useContext(State).fields?.[name];
  const shared = {
    id,
    name,
    className: "input",
    required: rest.required,
    "aria-invalid": !!error,
    "aria-describedby": error || hint ? `${id}-help` : undefined,
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
        {!rest.required && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {options ? (
        <select {...shared} defaultValue={defaultValue ?? ""}>
          {options.map((o) => {
            const [value, text] = typeof o === "string" ? [o, o] : o;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
      ) : rows ? (
        <textarea {...shared} rows={rows} defaultValue={defaultValue ?? ""} placeholder={rest.placeholder} />
      ) : (
        <input {...shared} {...rest} type={type} defaultValue={type === "file" ? undefined : (defaultValue ?? "")} />
      )}
      {(error || hint) && (
        <p id={`${id}-help`} className={`mt-1 text-xs ${error ? "text-red-700" : "text-muted"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
