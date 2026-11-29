import { useEffect, useId, useRef } from "react";

type DiscardChangesDialogProps = {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
};

function DiscardChangesDialog({
  open,
  onKeepEditing,
  onDiscard,
}: DiscardChangesDialogProps) {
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
        onKeepEditing();
      }}
      ref={dialogRef}
    >
      <h1
        className="text-xl font-semibold tracking-tight"
        id={`${dialogId}-title`}
      >
        ¿Descartar los cambios?
      </h1>
      <p
        className="mt-3 text-sm leading-6 text-slate-600"
        id={`${dialogId}-description`}
      >
        Hay cambios sin guardar. Si sales ahora, se perderá el borrador.
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          autoFocus
          className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onKeepEditing}
          type="button"
        >
          Seguir editando
        </button>
        <button
          className="min-h-12 rounded-xl bg-rose-800 px-4 font-semibold text-white hover:bg-rose-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
          onClick={onDiscard}
          type="button"
        >
          Descartar cambios
        </button>
      </div>
    </dialog>
  );
}

export default DiscardChangesDialog;
