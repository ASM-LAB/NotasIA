import { useState } from "react";
import {
  deleteItemCategory,
  ItemsDataError,
  type ItemCategory,
} from "../../lib/items";
import CategoryForm from "./CategoryForm";
import ConfirmActionDialog from "./ConfirmActionDialog";

type CategoryManagerProps = {
  categories: ItemCategory[];
  itemCounts: Record<string, number>;
  countsLoading: boolean;
  countsAvailable: boolean;
  isVisible: boolean;
  onCategoryRenamed: (category: ItemCategory) => void;
  onCategoryDeleted: (categoryId: string) => void;
};

function CategoryManager({
  categories,
  itemCounts,
  countsLoading,
  countsAvailable,
  isVisible,
  onCategoryRenamed,
  onCategoryDeleted,
}: CategoryManagerProps) {
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const deletingCategory =
    categories.find((category) => category.id === deletingCategoryId) ?? null;
  const deletingCategoryCount = deletingCategory
    ? (itemCounts[deletingCategory.id] ?? 0)
    : 0;

  async function confirmDelete() {
    if (
      !deletingCategory ||
      countsLoading ||
      deletingCategoryCount > 0 ||
      isDeleting
    ) {
      return;
    }

    setDeleteError("");
    setIsDeleting(true);
    try {
      await deleteItemCategory(deletingCategory.id);
      onCategoryDeleted(deletingCategory.id);
      setDeletingCategoryId(null);
    } catch (error) {
      setDeleteError(
        error instanceof ItemsDataError
          ? error.message
          : "No se pudo eliminar la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <section
      aria-labelledby="category-manager-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
      hidden={!isVisible}
      id="category-manager-panel"
    >
      <div>
        <h2
          className="text-xl font-semibold tracking-tight text-slate-950"
          id="category-manager-heading"
        >
          Gestionar clasificaciones
        </h2>
        <p className="mt-1 text-sm leading-5 text-slate-600">
          Solo se pueden eliminar clasificaciones sin elementos.
        </p>
      </div>

      <ul className="grid min-w-0 gap-3">
        {categories.map((category) => {
          const count = itemCounts[category.id] ?? 0;
          const isEditing = editingCategoryId === category.id;

          return (
            <li
              className="min-w-0 rounded-xl border border-slate-200 p-4"
              key={category.id}
            >
              {isEditing ? (
                <CategoryForm
                  category={category}
                  onCancel={() => setEditingCategoryId(null)}
                  onSaved={(renamedCategory) => {
                    onCategoryRenamed(renamedCategory);
                    setEditingCategoryId(null);
                  }}
                />
              ) : (
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900">
                      {category.name}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {countsLoading
                        ? "Consultando elementos…"
                        : !countsAvailable
                          ? "No se pudo verificar el contenido."
                        : count === 0
                          ? "Sin elementos"
                          : `${count} ${count === 1 ? "elemento" : "elementos"}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      aria-label={`Renombrar ${category.name}`}
                      className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                      onClick={() => setEditingCategoryId(category.id)}
                      type="button"
                    >
                      Renombrar
                    </button>
                    <button
                      aria-describedby={
                        count > 0 ? `category-delete-hint-${category.id}` : undefined
                      }
                      aria-label={`Eliminar ${category.name}`}
                      className="min-h-11 rounded-xl border border-rose-300 px-3 text-sm font-semibold text-rose-900 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800 disabled:cursor-not-allowed disabled:opacity-55"
                      disabled={
                        countsLoading ||
                        !countsAvailable ||
                        count > 0 ||
                        isDeleting
                      }
                      onClick={() => {
                        setDeleteError("");
                        setDeletingCategoryId(category.id);
                      }}
                      type="button"
                    >
                      Eliminar
                    </button>
                  </div>
                  {count > 0 ? (
                    <span
                      className="sr-only"
                      id={`category-delete-hint-${category.id}`}
                    >
                      No se puede eliminar porque tiene elementos asociados.
                    </span>
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmActionDialog
        busy={isDeleting}
        confirmLabel="Eliminar clasificación"
        description={
          deletingCategory
            ? `Se eliminará la clasificación «${deletingCategory.name}». Esta acción no se puede deshacer.`
            : ""
        }
        errorMessage={deleteError}
        onCancel={() => setDeletingCategoryId(null)}
        onConfirm={confirmDelete}
        open={deletingCategory !== null}
        title="¿Eliminar clasificación?"
      />
    </section>
  );
}

export default CategoryManager;
