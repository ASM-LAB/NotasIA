# Notas Inteligentes — PWA personal

**Notas Inteligentes** es una aplicación web progresiva para guardar y consultar elementos de interés, notas libres y tareas personales. Está pensada para utilizarse en móvil, tableta y ordenador, con los datos sincronizados entre dispositivos cuando hay conexión a Internet.

## Alcance funcional

### Primera versión

La primera versión se centra en la organización personal. Incluye tres secciones:

- **Elementos**: permite crear clasificaciones propias —por ejemplo, Series, Películas, Libros, Restaurantes o Tiendas— y añadir elementos a una clasificación. Cada elemento tiene un título, un campo opcional de detalles, una fecha de alta automática que se puede editar y una valoración opcional de 1 a 5 (1 = baja, 5 = alta). La valoración es independiente de la clasificación y está disponible para cualquier elemento.
- **Notas**: permite guardar notas libres con un título, contenido de texto y fecha de alta editable.
- **Tareas**: permite crear listas con nombre propio —por ejemplo, «Viaje verano» o «Mayo»— y añadir tareas cortas. Las tareas se pueden marcar como completadas; las completadas se conservan y se distinguen de las pendientes. En esta versión no hay fechas límite individuales para las tareas.

#### Consulta y mantenimiento

- Los elementos se pueden consultar por clasificación y por fecha, del más reciente al más antiguo de forma predeterminada. Se puede filtrar por intervalo de fechas y cambiar el orden ascendente o descendente.
- La valoración de cada elemento se puede consultar junto con sus demás datos. En esta versión no se puede filtrar ni ordenar por valoración.
- Las notas también se pueden ordenar y filtrar por fecha.
- La búsqueda básica busca texto en los títulos y detalles de elementos, notas y tareas. Los resultados se agrupan por tipo de contenido.
- Se pueden editar y eliminar elementos, notas y tareas, así como renombrar clasificaciones y listas. Para eliminar una clasificación o lista con contenido, primero hay que reasignar o eliminar ese contenido.

#### Privacidad, sincronización y conectividad

- La aplicación es de uso personal: cada cuenta tiene sus propios datos y no se comparten con otros usuarios.
- Los cambios se sincronizan en tiempo real entre los dispositivos con la sesión iniciada.
- Se necesita conexión a Internet para consultar y guardar datos. El acceso y la edición de datos sin conexión, con sincronización posterior, quedan fuera de esta versión.
- La aplicación se puede instalar como PWA en dispositivos compatibles.

### Segunda versión y posibles ampliaciones

Las funciones de inteligencia artificial quedan fuera de la primera versión. Como objetivo para una segunda release se explorará la búsqueda asistida por IA de direcciones de restaurantes o tiendas a partir de su nombre. La fuente de esos datos y el modo de verificar las direcciones se definirán más adelante.

## Arquitectura y tecnologías

La aplicación utiliza una arquitectura de cliente y servidor basada en componentes:

- **Frontend**:
  - **React 19** para la interfaz de usuario.
  - **TypeScript** para el tipado estático.
  - **Vite 8** para el desarrollo y la compilación de producción.
  - **Tailwind CSS v4** para los estilos responsivos.
  - **Lucide React** para los iconos.
- **Backend y persistencia**:
  - **Supabase**, basado en **PostgreSQL**, para almacenar los datos.
  - **Supabase Auth** para el registro y el inicio de sesión.
  - **Supabase Realtime** para propagar cambios de la base de datos (`INSERT`, `UPDATE`, `DELETE`) a las sesiones activas.
  - **Row Level Security (RLS)** para aislar los datos de cada usuario.

## Desarrollo local

### Navegación de secciones y alojamiento

- `/` y `/elementos` abren **Elementos**.
- `/notas` abre **Notas**.
- `/tareas` abre **Tareas**.
- La navegación se muestra en la parte inferior en pantallas de menos de 768 CSS px y en una barra lateral desde 768 CSS px.
- Las rutas de las secciones se pueden abrir directamente y recargar. Si se accede a una ruta privada sin sesión, la aplicación solicita iniciar sesión y después muestra la sección solicitada.
- En producción, el alojamiento debe servir `index.html` para las rutas de la aplicación (`/elementos`, `/notas` y `/tareas`). Sin esta regla de fallback, recargar una ruta o abrirla directamente puede devolver un error del servidor. El proveedor de alojamiento se definirá al preparar el despliegue.

### Preparar Supabase

1. Crea un proyecto Supabase separado para desarrollo; no uses credenciales de producción en el entorno local.
2. En el panel del proyecto, abre **Connect** y copia la URL del proyecto y su clave **Publishable** (`sb_publishable_...`). También puedes encontrar la clave en **Settings → API Keys**.
3. No uses la clave **Secret** (`sb_secret_...`) ni la clave heredada `service_role` en esta aplicación: las variables `VITE_*` se incluyen en el código enviado al navegador.

El cliente del navegador solo lee `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Las tablas de elementos se crean mediante migraciones versionadas en `supabase/migrations/`, dentro del schema `notas`, con permisos explícitos y RLS. En un proyecto alojado, añade `notas` a **Project Settings → API → Exposed schemas**. El stack local de la CLI ya lo incluye en `supabase/config.toml`.

Para que el registro requiera confirmación de correo, activa **Confirm email** en Authentication → Sign In / Providers → Email. En desarrollo local o self-hosted, la confirmación puede estar desactivada por defecto; configura `auth.email.enable_confirmations = true`. Añade `http://localhost:5173/**` a las URLs de redirección permitidas y, si usas esa dirección, también `http://127.0.0.1:5173/**`. La app redirige al origen local al confirmar el correo.

### Instalar y ejecutar

Necesitas Node.js **20.19+** o **22.12+**.

```powershell
npm install
Copy-Item .env.example .env.local
```

Edita `.env.local` y sustituye los valores de ejemplo:

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
```

Arranca el servidor local:

```powershell
npm run dev
```

Abre la URL que muestra Vite (normalmente `http://localhost:5173`). Si faltan las variables o la URL no es válida, la aplicación muestra instrucciones de configuración. Después de cambiar `.env.local`, reinicia el servidor.

Para validar una compilación de producción y previsualizarla localmente:

```powershell
npm run build
npm run preview
```

`.env.local` está excluido de Git; conserva las credenciales locales fuera del repositorio.

### Supabase local

Necesitas Docker y Supabase CLI. Desde la raíz del repositorio:

```powershell
supabase start
supabase status
```

La primera vez, Supabase aplica las migraciones de `supabase/migrations/`. Copia `API_URL` y `PUBLISHABLE_KEY` del estado local a `.env.local`; **no** copies `SECRET_KEY` ni `SERVICE_ROLE_KEY` al cliente. La configuración local expone el schema `notas` para la Data API.

Para aplicar migraciones pendientes mientras la base local está iniciada:

```powershell
supabase migration up
```

Las pruebas SQL de `supabase/tests/database/` se ejecutan contra la base local con pgTAP:

```powershell
supabase test db
```

`supabase test db` apunta a la base local por defecto. No añadas `--remote` para estas pruebas. Para apagar el stack al terminar:

```powershell
supabase stop
```

`supabase stop` conserva el volumen local. `supabase db reset` elimina los datos de la base local y vuelve a aplicar las migraciones; úsalo solo si quieres reconstruir ese entorno desde cero.

### Despliegue en GitHub Pages

El workflow `.github/workflows/deploy-pages.yml` compila y publica la aplicación al subir cambios a `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source** como **GitHub Actions**.

En **Settings → Secrets and variables → Actions → Variables**, crea estas variables del repositorio:

- `VITE_SUPABASE_URL`: URL del proyecto Supabase de producción.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: clave publicable del proyecto (no la clave Secret ni `service_role`).

La compilación usa la ruta base `/NotasIA/` en Actions. El workflow publica también un `404.html` de respaldo para que las rutas de la aplicación sigan cargando si se abren directamente o se recargan. Una vez publicada, configura `https://asm-lab.github.io/NotasIA/` como **Site URL** en Auth y añade `https://asm-lab.github.io/NotasIA/` y `https://asm-lab.github.io/NotasIA/**` a las URL de redirección permitidas.

## Pruebas y verificación

Las pruebas unitarias usan Vitest y jsdom. Las pruebas Playwright interceptan Auth y la Data API, no envían correos ni crean cuentas reales y verifican las operaciones de Elementos, filtros, paginación y errores. Las pruebas SQL usan pgTAP contra Supabase local y cubren restricciones, permisos, RLS, aislamiento y Broadcast de eliminaciones.

```powershell
npm run test:unit
npx playwright install chromium
npm run test:e2e
```

`npm test` ejecuta la validación de tipos, las pruebas unitarias y las pruebas de navegador.

### Verificación manual con dos cuentas y sesiones

1. Inicia Supabase local y configura `.env.local` con su `API_URL` y `PUBLISHABLE_KEY`. Asegúrate de que el schema `notas` esté expuesto en la Data API.
2. Registra dos cuentas de prueba. Para comprobar sincronización entre sesiones de la misma cuenta y aislamiento entre cuentas, abre tres perfiles de navegador: dos sesiones de la cuenta A y una de la cuenta B. Si la confirmación por correo está activada, abre el mensaje local en la URL de Mailpit que muestra `supabase status`.
3. En la primera sesión de A, crea una clasificación y un elemento. Comprueba que aparece en la segunda sesión de A y no aparece en la sesión de B. Repite la comprobación al renombrar y eliminar elementos.
4. Abre un elemento para editarlo en la primera sesión de A. En la segunda, edítalo o elimínalo y comprueba que el borrador no se sobrescribe. Si se eliminó, intenta guardar y verifica que se informa del conflicto, se conserva el texto y no se crea otro elemento.
5. Para probar una clasificación seleccionada que desaparece, mueve primero su elemento a otra clasificación desde la segunda sesión, elimina la clasificación original y comprueba que la primera sesión conserva el borrador y exige elegir una clasificación disponible.
6. Con las sesiones de A abiertas, desconecta temporalmente la red del navegador y vuelve a conectarla. No edites mientras no haya conexión; comprueba que la interfaz no interrumpe con un aviso de Realtime y que, al reconectar, se recargan los datos y se conservan los formularios abiertos.
7. Elimina un elemento de A y verifica que solo las sesiones de A reciben el cambio. Comprueba también que las eliminaciones de la cuenta B no se notifican a A.

### Verificación manual de Auth y correo real

1. En **Authentication → Providers → Email**, comprueba que la confirmación de correo está activada. Añade los orígenes locales (`http://localhost:5173/**` y, si lo usas, `http://127.0.0.1:5173/**`) a las URLs de redirección permitidas.
2. Configura tu proveedor SMTP de pruebas en **Authentication → Emails → SMTP Settings**. Guarda las credenciales fuera del repositorio y usa buzones de prueba que controles.
3. Ejecuta `npm run dev`, registra una cuenta de prueba y abre el enlace de confirmación recibido. Comprueba que tras acceder se muestra la sección Elementos con el correo correcto y la navegación privada; prueba también reenviar la confirmación.
4. Cierra sesión, solicita un restablecimiento, abre el enlace y cambia la contraseña. Verifica que puedes iniciar sesión con la nueva y que el enlace no vuelve a funcionar después de usarlo.
5. Prueba un enlace vencido o inválido y confirma que se ofrece una acción para solicitar otro. Usa tanto una dirección registrada como una no registrada para comprobar que la solicitud de recuperación no revela si existe una cuenta.

Al preparar producción, añade el origen del dominio definitivo a las URLs permitidas y configúralo como **Site URL**. El dominio se documentará cuando se defina para el despliegue.

## Acceso y privacidad

1. **Registro**: crea una cuenta con correo electrónico y contraseña. La verificación del correo depende de la configuración de Supabase.
2. **Inicio de sesión**: accede desde cualquier dispositivo compatible. Tus datos se sincronizan con las demás sesiones de tu cuenta cuando hay conexión.

Cada usuario solo puede acceder a su propio espacio. El correo electrónico se utiliza como identificador de la cuenta.

## Instalar como PWA

La versión publicada se sirve por HTTPS y genera un manifiesto web, iconos
adaptados a instalación y un service worker que actualiza automáticamente los
archivos estáticos de la aplicación. No guarda en caché los datos de Supabase:
para iniciar sesión, consultar o guardar información se necesita Internet.

### iPhone y iPad

1. Abre la aplicación en Safari.
2. Pulsa **Compartir**.
3. Selecciona **Añadir a pantalla de inicio** y confirma.

### Android

1. Abre la aplicación en Chrome u otro navegador compatible.
2. Abre el menú del navegador y selecciona **Instalar aplicación** o **Añadir a la pantalla de inicio**.
3. Confirma la instalación.

### Ordenador

En Chrome o Edge, utiliza el icono de instalación de la barra de direcciones o
la opción **Instalar Notas Inteligentes** del menú del navegador. En otros
navegadores, la aplicación sigue disponible como sitio web y puede que no se
ofrezca instalación.

Para regenerar los iconos PNG incluidos en el manifiesto y el icono de iOS:

```powershell
npm run generate:pwa-icons
```

La instalación crea una aplicación web; no genera un instalador nativo ni
publica la aplicación en App Store o Google Play.
