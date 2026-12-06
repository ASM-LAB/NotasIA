import { expect, test } from "@playwright/test";
import type { Item, ItemCategory } from "../../src/lib/items";
import { ITEMS_TEST_USER_ID, mockItemsApi } from "./helpers/items-api";

function createCategory(): ItemCategory {
  return {
    id: "20000000-0000-4000-8000-000000000001",
    user_id: ITEMS_TEST_USER_ID,
    name: "Lecturas",
    created_at: "2026-11-01T10:00:00.000Z",
    updated_at: "2026-11-01T10:00:00.000Z",
  };
}

function createItem(
  categoryId: string,
  index: number,
  entryDate = "2026-11-20",
): Item {
  const suffix = String(index).padStart(12, "0");
  const timestamp = new Date(Date.UTC(2026, 10, 1, 10, index)).toISOString();
  return {
    id: `10000000-0000-4000-8000-${suffix}`,
    user_id: ITEMS_TEST_USER_ID,
    category_id: categoryId,
    title: `Elemento ${index}`,
    details: `Detalles ${index}`,
    entry_date: entryDate,
    rating: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
}

test("creates and manages categories and items, including confirmed deletes", async ({
  page,
}) => {
  const { database, signIn } = await mockItemsApi(page);
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/elementos");
  await signIn();
  await expect(
    page.getByText(/Sincronización en tiempo real interrumpida/),
  ).toHaveCount(0);
  const addItemButton = page.getByRole("button", {
    name: "Añadir elementos",
  });
  const manageItemsButton = page.getByRole("button", {
    name: "Gestionar elementos",
  });
  const [addItemBounds, manageItemsBounds] = await Promise.all([
    addItemButton.boundingBox(),
    manageItemsButton.boundingBox(),
  ]);
  expect(addItemBounds).not.toBeNull();
  expect(manageItemsBounds).not.toBeNull();
  expect(addItemBounds?.y).toBe(manageItemsBounds?.y);
  expect(addItemBounds!.x + addItemBounds!.width).toBeLessThanOrEqual(
    manageItemsBounds!.x,
  );

  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Empieza creando una clasificación",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Gestionar elementos" }).click();
  await page
    .getByRole("region", { name: "Opciones de gestión de elementos" })
    .getByRole("button", { name: "Crear clasificación" })
    .click();
  await page.getByLabel("Nombre").fill("Lecturas");
  await page
    .getByRole("region", { name: "Nueva clasificación" })
    .getByRole("button", { name: "Crear clasificación" })
    .click();
  await expect(page.getByRole("heading", { name: "Lecturas" })).toBeVisible();

  await page.getByRole("button", { name: "Renombrar Lecturas" }).click();
  await page.getByLabel("Nombre").fill("Libros");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { name: "Libros" })).toBeVisible();

  await page.getByRole("button", { name: "Añadir elementos" }).click();
  await page
    .locator('select[name="category_id"]')
    .selectOption(database.categories[0].id);
  await page.getByLabel("Título").fill("El libro azul");
  await page.getByLabel("Detalles").fill("Un detalle de prueba.");
  await page.getByLabel("Valoración").selectOption("5");
  await page.getByRole("button", { name: "Crear elemento" }).click();
  await expect(
    page.getByRole("button", { name: "El libro azul, mostrar acciones" }),
  ).toBeVisible();
  await expect(page.locator("[data-item-row]").first()).toHaveCSS(
    "padding-left",
    "12px",
  );
  await expect(page.getByText("Valoración: 5 de 5")).toBeVisible();

  await page
    .getByRole("button", { name: "El libro azul, mostrar acciones" })
    .click();
  await page.getByRole("button", { name: "Editar El libro azul" }).click();
  await page.getByLabel("Título").fill("El libro azul revisado");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("button", {
      name: "El libro azul revisado, mostrar acciones",
    }),
  ).toBeVisible();

  await page
    .getByRole("button", {
      name: "El libro azul revisado, mostrar acciones",
    })
    .click();
  await page
    .getByRole("button", { name: "Eliminar El libro azul revisado" })
    .click();
  await page.getByRole("button", { name: "Eliminar elemento" }).click();
  await expect(
    page.getByRole("heading", {
      level: 3,
      name: "Todavía no hay elementos en esta consulta",
    }),
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: "Eliminar Libros" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Eliminar Libros" }).click();
  await page
    .getByRole("button", { name: "Eliminar clasificación" })
    .click();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Empieza creando una clasificación",
    }),
  ).toBeVisible();
  expect(database.items).toHaveLength(0);
  expect(database.categories).toHaveLength(0);

  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
});

test("filters and sorts on the server, then paginates at 50 items", async ({
  page,
}) => {
  const category = createCategory();
  const items = Array.from({ length: 51 }, (_, index) => {
    const day = String((index % 30) + 1).padStart(2, "0");
    return createItem(category.id, index + 1, `2026-11-${day}`);
  });
  await mockItemsApi(page, { categories: [category], items });
  await page.goto("/elementos");
  await page.getByLabel("Correo electrónico").fill("items@example.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("clave-segura-123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("51 elementos");
  await expect(page.locator("[data-item-row]")).toHaveCount(50);
  const management = page.getByRole("button", {
    name: "Gestionar elementos",
  });
  await expect(
    page.getByRole("search", { name: "Filtrar y ordenar elementos" }),
  ).toBeHidden();
  await management.click();
  const filters = page.getByRole("search", {
    name: "Filtrar y ordenar elementos",
  });
  await expect(filters).toBeVisible();
  await page.getByLabel("Fecha inicial").fill("2026-11-21");
  await expect(
    page.getByRole("button", { name: "Gestionar elementos" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("51 elementos");
  await expect(page.getByLabel("Fecha inicial")).toHaveValue("2026-11-21");
  await page.getByLabel("Fecha inicial").fill("");

  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.locator("[data-item-row]")).toHaveCount(1);
  await expect(page.getByText("Página 2 de 2")).toBeVisible();

  await page.locator('select[name="category"]').selectOption(category.id);
  await page.getByLabel("Fecha inicial").fill("2026-11-21");
  await page.getByLabel("Fecha final").fill("2026-11-21");
  await page.getByLabel("Orden por fecha").selectOption("asc");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();

  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("2 elementos");
  await expect(page.locator("[data-item-row]")).toHaveCount(2);
  await expect(page.getByText("Página 1 de 1")).toHaveCount(0);
  await expect(filters).toBeVisible();
  await expect(page.getByLabel("Orden por fecha")).toHaveValue("asc");

  await page
    .getByRole("button", { name: "Filtrar por clasificación Lecturas" })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Gestionar elementos" }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(filters).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("51 elementos");
  await page.getByRole("button", { name: "Gestionar elementos" }).click();
  await expect(
    page.getByLabel("Clasificación", { exact: true }),
  ).toHaveValue("");
  await expect(page.getByLabel("Fecha inicial")).toHaveValue("");
  await expect(page.getByLabel("Fecha final")).toHaveValue("");
  await expect(page.getByLabel("Orden por fecha")).toHaveValue("desc");
  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("51 elementos");
});

test("clicking the selected category again restores all items newest first", async ({
  page,
}) => {
  const category = createCategory();
  const otherCategory: ItemCategory = {
    ...category,
    id: "20000000-0000-4000-8000-000000000002",
    name: "Películas",
  };
  await mockItemsApi(page, {
    categories: [category, otherCategory],
    items: [
      createItem(category.id, 1, "2026-11-20"),
      createItem(otherCategory.id, 2, "2026-11-20"),
    ],
  });
  await page.goto("/elementos");
  await page.getByLabel("Correo electrónico").fill("items@example.test");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("clave-segura-123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("2 elementos");
  await page
    .getByRole("button", { name: "Filtrar por clasificación Lecturas" })
    .click();
  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("1 elemento");

  await page
    .getByRole("button", { name: "Filtrar por clasificación Lecturas" })
    .click();
  await expect(
    page.getByRole("region", { name: "Tus elementos" }).getByRole("status"),
  ).toHaveText("2 elementos");
  await expect(
    page.locator("[data-item-row]").first().getByRole("button", {
      name: "Elemento 2, mostrar acciones",
    }),
  ).toBeVisible();
});

test("shows a retryable write error without discarding the item draft", async ({
  page,
}) => {
  const category = createCategory();
  const { database, signIn } = await mockItemsApi(page, {
    categories: [category],
  });
  await page.goto("/elementos");
  await signIn();
  await page.getByRole("button", { name: "Añadir elementos" }).click();
  await page
    .getByRole("region", { name: "Nuevo elemento" })
    .getByLabel("Clasificación")
    .selectOption(category.id);
  await page.getByLabel("Título").fill("Borrador para reintentar");

  database.failNextWrite = true;
  await page.getByRole("button", { name: "Crear elemento" }).click();

  await expect(
    page.getByText(/No se pudo guardar el elemento\. Revisa la conexión/),
  ).toBeVisible();
  await expect(page.getByLabel("Título")).toHaveValue(
    "Borrador para reintentar",
  );

  await page.getByRole("button", { name: "Crear elemento" }).click();
  await expect(
    page.getByRole("button", {
      name: "Borrador para reintentar, mostrar acciones",
    }),
  ).toBeVisible();
});

test("keeps an edit draft if another session deletes its item", async ({
  page,
}) => {
  const category = createCategory();
  const item = createItem(category.id, 1);
  const { database, signIn } = await mockItemsApi(page, {
    categories: [category],
    items: [item],
  });
  await page.goto("/elementos");
  await signIn();
  await page
    .getByRole("button", { name: "Elemento 1, mostrar acciones" })
    .click();
  await page.getByRole("button", { name: "Editar Elemento 1" }).click();
  await page.getByLabel("Título").fill("Texto recuperable");

  // Simulate a delete committed by a different active session.
  database.items = [];
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  await expect(
    page.getByText(/El elemento ya no existe\. Se conservó el borrador/),
  ).toBeVisible();
  await expect(page.getByLabel("Título")).toHaveValue("Texto recuperable");
  expect(database.items).toHaveLength(0);
});
