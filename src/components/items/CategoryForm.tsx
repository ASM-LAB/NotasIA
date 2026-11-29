import { useId, useState, type FormEvent } from "react";
import {
  createItemCategory,
  ItemsDataError,
  renameItemCategory,
  type ItemCategory,
} from "../../lib/items";
import DiscardChangesDialog from "./DiscardChangesDialog";

type CategoryFormProps = {
  category?: ItemCategory | null;
  onSaved: (category: ItemCategory) => void | Promise<void>;
  onCancel: () => void;
};

function CategoryForm({ category = null, onSaved, onCancel }: CategoryFormProps) {
  const formId = useId();
  const [editingCategory] = useState(category);
  const [initialName] = useState(() => editingCategory?.name ?? "");
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const [nameIsInvalid, setNameIsInvalid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const nameId = `${formId}-name`;
  const helpId = `${formId}-help`;
  const errorId = `${formId}-error`;
  const titleId = `${formId}-title`;
  const hasUnsavedChanges = name !== initialName;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNameIsInvalid(false);

    if (name.trim().length === 0) {
      setError("Escribe un nombre que no esté vacío ni contenga solo espacios.");
      setNameIsInvalid(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const savedCategory = editingCategory
        ? await renameItemCategory(editingCategory.id, name)
        : await createItemCategory(name);
      await onSaved(savedCategory);
    } catch (submitError) {
      setError(
        submitError instanceof ItemsDataError
          ? submitError.message
          : "No se pudo guardar la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
      setNameIsInvalid(
        submitError instanceof ItemsDataError &&
          submitError.code === "CONFLICT",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    if (isSubmitting) {
      return;
    }

    if (hasUnsavedChanges) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  }

  return (
    <section
      aria-labelledby={titleId}
      className="grid min-w-0 gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <h2
        className="text-xl font-semibold tracking-tight text-slate-950"
        id={titleId}
      >
        {editingCategory ? "Renombrar clasificación" : "Nueva clasificación"}
      </h2>

      <form
        aria-busy={isSubmitting}
        aria-labelledby={titleId}
        className="grid min-w-0 gap-5"
        onSubmit={handleSubmit}
      >
        <div className="grid min-w-0 gap-2">
          <label
            className="text-sm font-medium text-slate-800"
            htmlFor={nameId}
          >
            Nombre <span aria-hidden="true">*</span>
          </label>
          <p className="text-sm leading-5 text-slate-600" id={helpId}>
            Obligatorio, hasta 100 caracteres. Se eliminan los espacios
            exteriores.
          </p>
          <input
            aria-describedby={
              error && nameIsInvalid ? `${helpId} ${errorId}` : helpId
            }
            aria-invalid={nameIsInvalid ? true : undefined}
            autoComplete="off"
            className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
            id={nameId}
            maxLength={100}
            name="name"
            onChange={(event) => {
              const nextName = event.currentTarget.value;
              event.currentTarget.setCustomValidity(
                nextName.length > 0 && nextName.trim().length === 0
                  ? "Escribe un nombre que no contenga solo espacios."
                  : "",
              );
              setName(nextName);
              setError("");
              setNameIsInvalid(false);
            }}
            required
            type="text"
            value={name}
          />
        </div>

        <p
          aria-atomic="true"
          aria-live="polite"
          className="min-h-5 text-sm text-rose-800"
          id={errorId}
          role="status"
        >
          {error ? `Error: ${error}` : ""}
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting
              ? "Guardando…"
              : editingCategory
                ? "Guardar cambios"
                : "Crear clasificación"}
          </button>
          <button
            className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
            disabled={isSubmitting}
            onClick={handleCancel}
            type="button"
          >
            Cancelar
          </button>
        </div>
      </form>

      <DiscardChangesDialog
        onDiscard={onCancel}
        onKeepEditing={() => setConfirmDiscard(false)}
        open={confirmDiscard}
      />
    </section>
  );
}

export default CategoryForm;
