"use client";

import { useActionState } from "react";

type RecordActionState = {
  error: string | null;
  success: string | null;
};

type RecordActionFormProps = {
  // A Server Action for one record: delete it or change its status.
  action: (
    previousState: RecordActionState,
    formData: FormData
  ) => Promise<RecordActionState>;
  // Hidden values that identify the record.
  fields: Record<string, string>;
  label: string;
  pendingLabel: string;
  // Asked before the action runs; omit it for actions that can be undone.
  confirmMessage?: string;
  className?: string;
  buttonClassName: string;
};

const initialState: RecordActionState = {
  error: null,
  success: null,
};

// A single-button form that asks for confirmation when needed and shows why
// the action failed. On success the page is revalidated, so the change itself
// is the feedback.
export default function RecordActionForm({
  action,
  fields,
  label,
  pendingLabel,
  confirmMessage,
  className,
  buttonClassName,
}: RecordActionFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      <button
        type="submit"
        disabled={isPending}
        className={`${buttonClassName} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {isPending ? pendingLabel : label}
      </button>

      {state.error && (
        <p
          role="alert"
          className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {state.error}
        </p>
      )}
    </form>
  );
}
