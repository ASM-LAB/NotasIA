import { expect, test, type Page, type Route } from "@playwright/test";

const testEmail = "ana@example.test";
const testPassword = "clave-segura-123";

function createUser(email = testEmail, confirmed = true) {
  const now = new Date().toISOString();
  return {
    id: "playwright-user-id",
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: confirmed ? now : null,
    confirmed_at: confirmed ? now : null,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function createSession(email = testEmail) {
  return {
    access_token: "playwright-access-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "playwright-refresh-token",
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
    const url = new URL(request.url());
    const { pathname } = url;

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204 });
      return;
    }

    if (pathname.endsWith("/signup") && request.method() === "POST") {
      const body = request.postDataJSON() as { email?: string };
      currentUser = createUser(body.email, false);
      await fulfillJson(route, { user: currentUser, session: null });
      return;
    }

    if (pathname.endsWith("/resend") && request.method() === "POST") {
      await fulfillJson(route, { message_id: "mock-confirmation-id" }, 400);
      return;
    }

    if (pathname.endsWith("/recover") && request.method() === "POST") {
      await fulfillJson(route, { code: "user_not_found", message: "User not found" }, 400);
      return;
    }

    if (pathname.endsWith("/token") && request.method() === "POST") {
      const body = request.postDataJSON() as { email?: string };
      currentUser = createUser(body.email);
      await fulfillJson(route, createSession(currentUser.email));
      return;
    }

    if (pathname.endsWith("/logout") && request.method() === "POST") {
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    if (pathname.endsWith("/user") && request.method() === "GET") {
      await fulfillJson(route, currentUser);
      return;
    }

    if (pathname.endsWith("/user") && request.method() === "PUT") {
      await fulfillJson(route, currentUser);
      return;
    }

    await fulfillJson(route, { message: "Unexpected mocked Auth request" }, 404);
  });
}

test.beforeEach(async ({ page }) => {
  await mockAuthApi(page);
});

test("registers, asks for email confirmation, and offers a generic resend", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Regístrate" }).click();

  await expect(page.getByLabel("Correo electrónico")).toHaveAttribute("autocomplete", "username");
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveAttribute(
    "autocomplete",
    "new-password",
  );
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveAttribute("minlength", "8");
  await page.getByLabel("Correo electrónico").fill(testEmail);
  await page.getByLabel("Contraseña", { exact: true }).fill(testPassword);
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page.getByText(/Te enviamos un correo de confirmación/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Inicia sesión" })).toHaveCount(0);

  await page.getByRole("button", { name: "Reenviar confirmación" }).click();
  await page.getByLabel("Correo electrónico").fill(testEmail);
  await page.getByRole("button", { name: "Reenviar confirmación" }).click();

  await expect(
    page.getByText(
      "Si hay una confirmación pendiente, enviaremos otro mensaje. Si no llega, espera un minuto e inténtalo de nuevo.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByText("User not found")).toHaveCount(0);
});

test("signs in, keeps the private section after reload, and signs out locally", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  await expect(page.getByLabel("Correo electrónico")).toHaveAttribute("autocomplete", "username");
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveAttribute(
    "autocomplete",
    "current-password",
  );
  await page.getByLabel("Correo electrónico").fill(testEmail);
  await page.getByLabel("Contraseña", { exact: true }).fill(testPassword);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(page.getByText(testEmail)).toBeVisible();
  const appNameBounds = await page
    .getByRole("link", { name: "Notas Inteligentes, ir a Elementos" })
    .boundingBox();
  const accountEmailBounds = await page.getByText(testEmail).boundingBox();
  const signOutBounds = await page
    .getByRole("button", { name: "Cerrar sesión" })
    .boundingBox();
  expect(appNameBounds).not.toBeNull();
  expect(accountEmailBounds).not.toBeNull();
  expect(signOutBounds).not.toBeNull();
  const appNameCenter = appNameBounds!.y + appNameBounds!.height / 2;
  const emailCenter = accountEmailBounds!.y + accountEmailBounds!.height / 2;
  const signOutCenter = signOutBounds!.y + signOutBounds!.height / 2;
  expect(Math.abs(appNameCenter - emailCenter)).toBeLessThanOrEqual(2);
  expect(Math.abs(emailCenter - signOutCenter)).toBeLessThanOrEqual(2);
  await expect(page.getByRole("heading", { level: 1, name: "Elementos" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(testEmail)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Elementos" })).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Inicia sesión" })).toBeVisible();
});

test("a valid signup confirmation link restores the private session", async ({ page }) => {
  await page.goto(
    "/#access_token=playwright-confirmed-access&refresh_token=playwright-confirmed-refresh&expires_in=3600&token_type=bearer&type=signup",
  );

  await expect(page.getByText(testEmail)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Elementos" })).toBeVisible();
});

test("recovery requests do not reveal whether the email exists", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "¿Olvidaste tu contraseña?" }).click();
  await page.getByLabel("Correo electrónico").fill(testEmail);
  await page.getByRole("button", { name: "Enviar instrucciones" }).click();

  await expect(
    page.getByText(/Si hay una cuenta asociada, enviaremos instrucciones/),
  ).toBeVisible();
  await expect(page.getByText("User not found")).toHaveCount(0);
});

test("sets a new password from a recovery session", async ({ page }) => {
  await page.goto(
    "/#access_token=playwright-recovery-access&refresh_token=playwright-recovery-refresh&expires_in=3600&token_type=bearer&type=recovery",
  );
  await page.getByLabel("Nueva contraseña").fill("nueva-clave-456");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();

  await expect(page.getByText(/La contraseña se cambió correctamente/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();
});

test("shows a retry path for an expired email link", async ({ page }) => {
  await page.goto(
    "/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
  );

  await expect(page.getByRole("heading", { name: "El enlace caducó o no funciona" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reenviar confirmación" })).toBeVisible();
  await page.getByRole("button", { name: "Solicitar otro enlace de recuperación" }).click();
  await expect(page.getByRole("heading", { name: "Recupera tu contraseña" })).toBeVisible();
});
