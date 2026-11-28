# SPEC 01 — Base y acceso de usuarios

> **Estado:** Aprobado
> **Depende de:** Ninguna
> **Fecha:** 2026-11-27
> **Objetivo:** Crear la base ejecutable de la aplicación y permitir que cada usuario se registre, confirme su correo, inicie sesión y recupere su contraseña.

## Alcance

**Incluido:**

- Inicializar la aplicación con React 19, TypeScript, Vite 8, Tailwind CSS v4 y Lucide React, como establece el README.
- Crear un proyecto Supabase dedicado para desarrollo y configurar Supabase Auth con registro por correo y contraseña.
- Permitir el registro abierto, el inicio y el cierre de sesión en el dispositivo actual.
- Exigir la confirmación del correo antes de conceder acceso a la aplicación.
- Mantener la sesión válida al cerrar y volver a abrir el navegador.
- Permitir solicitar por correo un enlace para recuperar la contraseña y establecer una contraseña nueva.
- Exigir una longitud mínima de 8 caracteres para las contraseñas nuevas.
- Mostrar, tras iniciar sesión, una bienvenida privada con el correo de la cuenta y la acción para cerrar sesión.
- Diseñar los formularios de acceso de forma sencilla, adaptable y accesible.
- Configurar URLs de redirección para desarrollo local y producción. El dominio de producción se añadirá al preparar el despliegue.
- Configurar el envío de correo de Supabase Auth mediante un proveedor SMTP propio.
- Documentar en el README cómo configurar las variables locales, Supabase Auth, SMTP y las URLs permitidas.
- Incorporar Vitest y Playwright para las pruebas automatizadas y documentar la verificación manual de los flujos con Supabase y correo reales.

**Fuera de alcance (para futuras specs):**

- La navegación general y el diseño de las secciones de la aplicación; se definirán en SPEC 02.
- La instalación y configuración completa como PWA.
- Elementos, clasificaciones, notas, tareas, búsqueda, filtros y sincronización de esos contenidos.
- Tablas de dominio, perfiles de usuario y políticas RLS para contenidos de la aplicación.
- Inicio de sesión con proveedores sociales, passkeys, MFA y administración de cuentas.
- Edición de datos sin conexión, sincronización posterior y funciones de inteligencia artificial.
- La elección de un proveedor SMTP concreto y la configuración de un dominio de producción, que se determinarán al preparar esos servicios.

## Modelo de datos

Esta spec no introduce estructuras de datos de dominio. Reutiliza el usuario y la sesión gestionados por Supabase Auth. No crea perfiles, tablas de contenidos ni datos compartidos entre cuentas.

## Plan de implementación

1. Crear `package.json`, el archivo de bloqueo de dependencias, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx` y `src/styles.css`. La aplicación React se ejecuta en desarrollo y presenta una pantalla base adaptable.
2. Configurar las variables de entorno con `.env.example`, `.gitignore` y `src/lib/supabase.ts`. Documentar en `README.md` la creación/configuración del proyecto Supabase y la ejecución local. Si faltan variables, la aplicación muestra instrucciones de configuración en vez de fallar silenciosamente.
3. Implementar registro, inicio de sesión y la bienvenida privada en `src/components/auth/AuthPage.tsx`, `src/components/auth/SignUpForm.tsx` y `src/components/auth/SignInForm.tsx`. La sesión se conserva entre recargas y el registro informa que hace falta confirmar el correo antes de acceder.
4. Implementar confirmación, reenvío de confirmación cuando corresponda, recuperación y cambio de contraseña en `src/components/auth/PasswordRecoveryForm.tsx` y `src/components/auth/ResetPasswordForm.tsx`. La aplicación muestra errores comprensibles, permite reintentar y no revela si una dirección está registrada al solicitar recuperación.
5. Añadir pruebas unitarias en `tests/unit/auth/` y pruebas de navegador en `tests/e2e/auth.spec.ts`, con configuración en `playwright.config.ts`. Documentar en `README.md` la configuración de SMTP, las URLs locales y de producción y el procedimiento de verificación manual con un proyecto Supabase y buzones de prueba reales.

## Criterios de aceptación

- [ ] La aplicación arranca en desarrollo y compila para producción sin errores.
- [ ] Las pantallas de acceso permiten navegar entre inicio de sesión, registro y recuperación de contraseña.
- [ ] Todos los campos tienen etiquetas visibles asociadas; los formularios se pueden completar con teclado y muestran un foco visible.
- [ ] El diseño de acceso se adapta a móvil y escritorio, mantiene un orden de lectura y no requiere desplazamiento horizontal a un ancho de 320 CSS px.
- [ ] El registro exige una contraseña de al menos 8 caracteres y no permite acceder antes de confirmar el correo.
- [ ] La aplicación muestra instrucciones tras solicitar el registro y permite reenviar la confirmación cuando corresponda.
- [ ] Un enlace de confirmación válido permite completar el registro; un enlace inválido o vencido muestra un mensaje comprensible y una opción de reintento.
- [ ] Una cuenta confirmada puede iniciar sesión y ve únicamente la bienvenida privada con su propio correo.
- [ ] La sesión continúa disponible después de recargar la aplicación y cerrar y volver a abrir el navegador.
- [ ] Cerrar sesión invalida el acceso en el dispositivo actual y devuelve a la pantalla de acceso.
- [ ] La recuperación envía un enlace al correo y no indica si la dirección existe en el sistema.
- [ ] Un enlace de recuperación válido permite definir una contraseña nueva de al menos 8 caracteres; un enlace inválido o vencido muestra un error comprensible y permite solicitar otro.
- [ ] Los errores de autenticación se presentan sin exponer secretos, tokens ni detalles internos, y los estados recuperables ofrecen una acción para reintentar.
- [ ] Las pruebas Vitest y Playwright cubren los estados principales de registro, inicio, cierre, confirmación y recuperación.
- [ ] La verificación manual con Supabase y SMTP reales confirma que los mensajes llegan y que los enlaces funcionan en el origen local configurado.
- [ ] Antes del despliegue, las URLs permitidas de Supabase incluyen el origen de producción y se verifica manualmente el ciclo de confirmación y recuperación en ese origen.
- [ ] La clave `service_role` y cualquier clave secreta no aparecen en el cliente, el repositorio ni las variables públicas; las credenciales locales permanecen ignoradas por Git.

## Decisiones

- **Sí:** Mantener React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React y Supabase, según el README.
- **Sí:** Abrir el registro a cualquier persona y exigir confirmación de correo antes de conceder acceso.
- **Sí:** Mantener la sesión entre aperturas del navegador y cerrar únicamente la sesión del dispositivo actual.
- **Sí:** Permitir recuperar la contraseña por correo y exigir un mínimo de 8 caracteres en contraseñas nuevas.
- **Sí:** Usar un proyecto Supabase dedicado y un proveedor SMTP propio para pruebas con correo real.
- **Sí:** Usar Vitest para pruebas unitarias y Playwright para pruebas en navegador; complementar con verificación manual de los enlaces y el correo reales.
- **Sí:** Mantener los formularios sencillos, responsivos, semánticos y operables con teclado; reservar la definición de la navegación y el sistema visual general para SPEC 02.
- **No:** Incluir credenciales de Supabase o del proveedor SMTP en el repositorio; los valores locales se suministran mediante variables ignoradas por Git.
- **No:** Incluir claves `service_role` o secretas en código o configuración del cliente; la aplicación solo usa la clave publicable de Supabase.
- **No:** Crear tablas de usuario o de contenido en esta spec; el modelo de dominio y sus controles de acceso se definirán con las áreas funcionales.
- **No:** Añadir proveedores sociales, passkeys o MFA; no forman parte del acceso definido en el README.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El correo de confirmación o recuperación no llega o tarda. | Configurar un proveedor SMTP propio y mostrar instrucciones, errores comprensibles y opciones para volver a enviar o solicitar otro enlace. |
| Un enlace expiró o su origen no está permitido en Supabase. | Documentar los orígenes locales y de producción, mostrar un estado recuperable y verificar ambos entornos. |
| Una variable de entorno o una clave privada se expone en el cliente. | Usar solo la clave publicable en la aplicación, ignorar los archivos locales y comprobar el contenido compilado y los commits antes de publicar. |

## Lo que **no** está en esta spec

- Navegación general y diseño visual de las secciones; se definirán en SPEC 02.
- Instalación y configuración completa como PWA.
- Elementos, clasificaciones, notas, tareas, búsqueda, filtros y sincronización de contenidos.
- Tablas de dominio, perfiles, políticas RLS de contenidos y funciones de inteligencia artificial.
- Acceso sin conexión, proveedores sociales, passkeys y MFA.
- La elección del proveedor SMTP y el dominio de producción.
