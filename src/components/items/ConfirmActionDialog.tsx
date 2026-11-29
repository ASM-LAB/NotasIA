import { useEffect, useId, useRef } from "react";

type ConfirmActionDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  errorMessage?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel,
  errorMessage = "",
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmActionDialogProps) {
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) {
      return;
    }

    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      aria-describedby={`${dialogId}-description`}
      aria-labelledby={`${dialogId}-title`}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      ref={dialogRef}
    >
      <h1
        className="text-xl font-semibold tracking-tight"
        id={`${dialogId}-title`}
      >
        {title}
      </h1>
      <p
        className="mt-3 text-sm leading-6 text-slate-600"
        id={`${dialogId}-description`}
      >
        {description}
      </p>
      <p
        aria-atomic="true"
        aria-live="polite"
        className="min-h-5 pt-2 text-sm text-rose-800"
        role="status"
      >
        {errorMessage ? `Error: ${errorMessage}` : ""}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button
          autoFocus
          className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
          disabled={busy}
          onClick={onCancel}
          type="button"
        >
          Cancelar
        </button>
        <button
          className="min-h-12 rounded-xl bg-rose-800 px-4 font-semibold text-white hover:bg-rose-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800 disabled:cursor-wait disabled:opacity-70"
          disabled={busy}
          onClick={() => void onConfirm()}
          type="button"
        >
          {busy ? "Eliminando…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export default ConfirmActionDialog;
