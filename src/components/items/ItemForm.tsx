import { useId, useState, type FormEvent } from "react";
import {
  createItem,
  ItemsDataError,
  updateItem,
  type Item,
  type ItemCategory,
  type ItemInput,
} from "../../lib/items";
import DiscardChangesDialog from "./DiscardChangesDialog";

type ItemFormProps = {
  categories: ItemCategory[];
  item?: Item | null;
  onSaved: (item: Item) => void | Promise<void>;
  onCancel: () => void;
};

type ItemFormValues = {
  categoryId: string;
  title: string;
  details: string;
  entryDate: string;
  rating: string;
};

function getLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitialValues(item?: Item | null): ItemFormValues {
  return {
    categoryId: item?.category_id ?? "",
    title: item?.title ?? "",
    details: item?.details ?? "",
    entryDate: item?.entry_date ?? getLocalDate(),
    rating: item?.rating === null || item?.rating === undefined
      ? ""
      : String(item.rating),
  };
}

function ItemForm({ categories, item = null, onSaved, onCancel }: ItemFormProps) {
  const formId = useId();
  const [editingItem] = useState(item);
  const [initialValues] = useState(() => getInitialValues(editingItem));
  const [categoryId, setCategoryId] = useState(initialValues.categoryId);
  const [title, setTitle] = useState(initialValues.title);
  const [details, setDetails] = useState(initialValues.details);
  const [entryDate, setEntryDate] = useState(initialValues.entryDate);
  const [rating, setRating] = useState(initialValues.rating);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const titleId = `${formId}-title`;
  const headingId = `${formId}-heading`;
  const detailsId = `${formId}-details`;
  const detailsHelpId = `${formId}-details-help`;
  const dateId = `${formId}-entry-date`;
  const categoryIdField = `${formId}-category`;
  const categoryUnavailableId = `${formId}-category-unavailable`;
  const ratingId = `${formId}-rating`;
  const availableCategory = categories.some(
    (category) => category.id === categoryId,
  );
  const hasUnsavedChanges =
    categoryId !== initialValues.categoryId ||
    title !== initialValues.title ||
    details !== initialValues.details ||
    entryDate !== initialValues.entryDate ||
    rating !== initialValues.rating;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!availableCategory) {
      setError("Elige una clasificación disponible para guardar el elemento.");
      return;
    }

    const input: ItemInput = {
      category_id: categoryId,
      title,
      details: details === "" ? null : details,
      entry_date: entryDate,
      rating: rating === "" ? null : Number(rating),
    };

    setIsSubmitting(true);
    try {
      const savedItem = editingItem
        ? await updateItem(editingItem.id, input)
        : await createItem(input);
      await onSaved(savedItem);
    } catch (submitError) {
      setError(
        submitError instanceof ItemsDataError
          ? submitError.message
          : "No se pudo guardar el elemento. Revisa la conexión e inténtalo de nuevo.",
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
      aria-labelledby={headingId}
      className="grid min-w-0 gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <h2
        className="text-xl font-semibold tracking-tight text-slate-950"
        id={headingId}
      >
        {editingItem ? "Editar elemento" : "Nuevo elemento"}
      </h2>

      <form
        aria-busy={isSubmitting}
        aria-labelledby={headingId}
        className="grid min-w-0 gap-5"
        onSubmit={handleSubmit}
      >
        <div className="grid min-w-0 gap-2">
          <label
            className="text-sm font-medium text-slate-800"
            htmlFor={categoryIdField}
          >
            Clasificación <span aria-hidden="true">*</span>
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
            aria-describedby={
              categoryId && !availableCategory
                ? categoryUnavailableId
                : undefined
            }
            aria-invalid={
              categoryId && !availableCategory ? true : undefined
            }
            id={categoryIdField}
            name="category_id"
            onChange={(event) => {
              setCategoryId(event.currentTarget.value);
              setError("");
            }}
            required
            value={availableCategory ? categoryId : ""}
          >
            <option value="">Selecciona una clasificación</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {categoryId && !availableCategory ? (
            <p
              aria-live="polite"
              className="text-sm font-medium text-rose-800"
              id={categoryUnavailableId}
              role="status"
            >
              La clasificación seleccionada ya no está disponible. Elige otra
              clasificación; el resto del borrador se conserva.
            </p>
          ) : null}
          {categories.length === 0 ? (
            <p className="text-sm leading-5 text-slate-600">
              Crea una clasificación antes de añadir un elemento.
            </p>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-2">
          <label
            className="text-sm font-medium text-slate-800"
            htmlFor={titleId}
          >
            Título <span aria-hidden="true">*</span>
          </label>
          <p className="text-sm leading-5 text-slate-600" id={`${titleId}-help`}>
            Obligatorio, hasta 200 caracteres.
          </p>
          <input
            aria-describedby={`${titleId}-help`}
            className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
            id={titleId}
            maxLength={200}
            name="title"
            onChange={(event) => {
              const nextTitle = event.currentTarget.value;
              event.currentTarget.setCustomValidity(
                nextTitle.length > 0 && nextTitle.trim().length === 0
                  ? "Escribe un título que no contenga solo espacios."
                  : "",
              );
              setTitle(nextTitle);
              setError("");
            }}
            required
            type="text"
            value={title}
          />
        </div>

        <div className="grid min-w-0 gap-2">
          <label
            className="text-sm font-medium text-slate-800"
            htmlFor={detailsId}
          >
            Detalles <span className="font-normal text-slate-600">(opcional)</span>
          </label>
          <p className="text-sm leading-5 text-slate-600" id={detailsHelpId}>
            Hasta 5000 caracteres.
          </p>
          <textarea
            aria-describedby={detailsHelpId}
            className="min-h-28 w-full min-w-0 resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
            id={detailsId}
            maxLength={5000}
            name="details"
            onChange={(event) => {
              setDetails(event.currentTarget.value);
              setError("");
            }}
            value={details}
          />
        </div>

        <div className="grid min-w-0 gap-2 sm:grid-cols-2 sm:gap-4">
          <div className="grid min-w-0 gap-2">
            <label
              className="text-sm font-medium text-slate-800"
              htmlFor={dateId}
            >
              Fecha de alta <span aria-hidden="true">*</span>
            </label>
            <input
              className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
              id={dateId}
              name="entry_date"
              onChange={(event) => {
                setEntryDate(event.currentTarget.value);
                setError("");
              }}
              required
              type="date"
              value={entryDate}
            />
          </div>

          <div className="grid min-w-0 gap-2">
            <label
              className="text-sm font-medium text-slate-800"
              htmlFor={ratingId}
            >
              Valoración <span className="font-normal text-slate-600">(opcional)</span>
            </label>
            <select
              className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
              id={ratingId}
              name="rating"
              onChange={(event) => {
                setRating(event.currentTarget.value);
                setError("");
              }}
              value={rating}
            >
              <option value="">Sin valoración</option>
              <option value="1">1 — Baja</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5 — Alta</option>
            </select>
          </div>
        </div>

        <p
          aria-atomic="true"
          aria-live="polite"
          className="min-h-5 text-sm text-rose-800"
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
              : editingItem
                ? "Guardar cambios"
                : "Crear elemento"}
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

export default ItemForm;
