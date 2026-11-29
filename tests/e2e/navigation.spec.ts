import { expect, test, type Page, type Route } from "@playwright/test";

const testEmail = "ana@example.test";
const testPassword = "clave-segura-123";

function createUser(email = testEmail) {
  const now = new Date().toISOString();
  return {
    id: "playwright-navigation-user",
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: now,
    confirmed_at: now,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function createSession(email = testEmail) {
  return {
    access_token: "playwright-navigation-access",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "playwright-navigation-refresh",
    user: createUser(email),
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function mockAuthApi(page: Page) {
  let currentUser = createUser();

  await page.route("**/auth/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204 });
      return;
    }

    if (pathname.endsWith("/token") && request.method() === "POST") {
      const body = request.postDataJSON() as { email?: string };
      currentUser = createUser(body.email);
      await fulfillJson(route, createSession(currentUser.email));
      return;
    }

    if (pathname.endsWith("/user") && request.method() === "GET") {
      await fulfillJson(route, currentUser);
      return;
    }

    if (pathname.endsWith("/logout") && request.method() === "POST") {
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    await fulfillJson(route, { message: "Unexpected mocked Auth request" }, 404);
  });
}

async function signIn(page: Page) {
  await page.getByLabel("Correo electrónico").fill(testEmail);
  await page.getByLabel("Contraseña", { exact: true }).fill(testPassword);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

test.beforeEach(async ({ page }) => {
  await mockAuthApi(page);
});

test("preserves a requested section through sign-in, navigation, back, and reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/notas");
  await signIn(page);

  await expect(page).toHaveURL(/\/notas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Notas" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Notas", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(testEmail)).toBeVisible();

  const mobileLayout = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    navigationPosition: getComputedStyle(document.querySelector("nav")!).position,
  }));
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth);
  expect(mobileLayout.navigationPosition).toBe("fixed");

  await page.getByRole("link", { name: "Tareas" }).click();
  await expect(page).toHaveURL(/\/tareas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Tareas" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/notas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Notas" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Notas" })).toBeVisible();

  await page.setViewportSize({ width: 768, height: 900 });
  await expect
    .poll(() =>
      page.locator("nav").evaluate((navigation) => getComputedStyle(navigation).position),
    )
    .toBe("sticky");
});

test("opens Elementos at the root and shows a not-found page for unknown routes", async ({
  page,
}) => {
  await page.goto("/");
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: "Elementos" })).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Inicia sesión" })).toBeVisible();
  await page.goto("/otra");
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: "Página no encontrada" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver a Elementos" })).toHaveAttribute(
    "href",
    "/elementos",
  );
});
