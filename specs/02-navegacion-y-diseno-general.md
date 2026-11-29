# SPEC 02 — Navegación y diseño general

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-11-29
> **Objetivo:** Crear la navegación privada y adaptable entre las secciones principales de la aplicación.

## Alcance

**Incluido:**

- Añadir la estructura privada de la aplicación con una cabecera y una navegación entre Elementos, Notas y Tareas.
- Abrir Elementos al acceder a `/`.
- Dar a cada sección una dirección propia: `/elementos`, `/notas` y `/tareas`.
- Conservar la sección al recargar, permitir abrir enlaces directos y usar atrás y adelante del navegador.
- Mostrar en cada sección una pantalla informativa que indique que sus funciones se incorporarán más adelante, sin controles simulados.
- Usar navegación inferior por debajo de 768 CSS px y navegación lateral desde 768 CSS px.
- Mostrar el correo de la cuenta y la acción para cerrar sesión en la cabecera, disponibles desde todas las secciones.
- Mantener el inicio y el cierre de sesión, la confirmación del correo y la recuperación de contraseña definidos en SPEC 01.
- Abrir la sección solicitada después de iniciar sesión cuando se accede a una ruta privada sin sesión.
- Mantener la prioridad de los enlaces de confirmación y recuperación sobre la navegación privada.
- Mostrar una página de dirección no encontrada para rutas desconocidas.
- Documentar en el README las rutas y el requisito de redirección del alojamiento hacia `index.html`.
- Ampliar las pruebas automatizadas y la verificación manual para la navegación.

**Fuera de alcance (para futuras specs):**

- Contenido, formularios, listados, filtros, ordenación y edición de Elementos, clasificaciones, Notas y Tareas.
- Búsqueda global, aunque se reserve su ubicación futura en la cabecera.
- Tablas de dominio, perfiles de usuario, políticas RLS de contenidos y sincronización en tiempo real.
- Avisos específicos de falta de conexión mientras no se cargan datos de dominio.
- Instalación y configuración completa como PWA.
- Tema oscuro, personalización visual y preferencias de apariencia.
- Elección de proveedor de alojamiento y configuración de despliegue.
- Funciones de inteligencia artificial.

## Modelo de datos

Esta spec no introduce estructuras de datos de dominio ni preferencias persistentes. La URL identifica la sección activa y la sesión continúa gestionada por Supabase Auth.

Las secciones se identifican con estos valores:

```ts
type SectionId = "elementos" | "notas" | "tareas";

const sections = [
  { id: "elementos", path: "/elementos", label: "Elementos" },
  { id: "notas", path: "/notas", label: "Notas" },
  { id: "tareas", path: "/tareas", label: "Tareas" },
];
```

Convenciones:

- `/` se resuelve como `elementos`.
- Las rutas desconocidas no se resuelven como una sección.
- La sección solicitada solo se conserva durante el acceso; no se guarda en el navegador.

## Plan de implementación

1. Crear `src/lib/navigation.ts` con la lista de secciones, la resolución de rutas y la conservación de la sección solicitada. Prueba manual: `/notas` y `/` se resuelven correctamente; `/otra` no se resuelve.
2. Crear `src/components/app/SectionPage.tsx` con la pantalla informativa de cada sección, su encabezado y el mensaje de funciones próximas.
3. Crear `src/components/app/AppShell.tsx` con la cabecera, el correo de la cuenta, el cierre de sesión y la navegación inferior/lateral. Prueba manual: la navegación cambia de presentación a 768 CSS px.
4. Integrar `AppShell` en `src/components/auth/AuthPage.tsx`: mostrar la estructura privada cuando hay sesión, conservar la prioridad de los enlaces de autenticación y mantener el error de cierre de sesión con reintento.
5. Adaptar `src/styles.css` al diseño sencillo y claro, con foco visible, tamaños de objetivo adecuados y sin desplazamiento horizontal a 320 CSS px.
6. Añadir pruebas unitarias en `tests/unit/app/navigation.test.ts` y pruebas de navegador en `tests/e2e/navigation.spec.ts`. Comprobar que las pruebas existentes de autenticación siguen pasando.
7. Documentar en `README.md` las rutas de las secciones y el requisito de que el alojamiento sirva `index.html` para las rutas de la aplicación.

## Criterios de aceptación

- [ ] `/` abre Elementos y cada una de las rutas `/elementos`, `/notas` y `/tareas` muestra su sección correspondiente.
- [ ] La sección activa se distingue visualmente y se identifica para tecnologías de asistencia sin depender solo del color.
- [ ] Recargar una ruta de sección conserva esa sección; atrás y adelante del navegador cambian de sección.
- [ ] Al abrir una ruta de sección sin sesión, la aplicación muestra el acceso y, tras iniciar sesión, abre la sección solicitada.
- [ ] Los enlaces de confirmación y recuperación de contraseña mantienen su comportamiento de SPEC 01 antes de mostrar la navegación privada.
- [ ] Una ruta desconocida muestra una página de dirección no encontrada con un enlace de vuelta a Elementos.
- [ ] Cada sección indica que sus funciones se incorporarán más adelante y no presenta controles simulados ni datos ficticios.
- [ ] El correo de la cuenta y la acción de cerrar sesión están disponibles desde las tres secciones; un fallo al cerrar sesión muestra un mensaje y permite reintentar.
- [ ] La navegación es inferior por debajo de 768 CSS px y lateral desde 768 CSS px.
- [ ] La interfaz no requiere desplazamiento horizontal a 320 CSS px y mantiene un orden de lectura coherente.
- [ ] Todos los enlaces de navegación se pueden alcanzar y activar con teclado y muestran un foco visible.
- [ ] Los enlaces de navegación tienen nombres accesibles y el elemento de navegación está identificado como región.
- [ ] El diseño se mantiene sencillo y claro, coherente con las pantallas de acceso de SPEC 01.
- [ ] Las pruebas Vitest y Playwright cubren la resolución de rutas, la navegación entre secciones y el acceso a rutas privadas.
- [ ] La verificación manual en navegador comprueba teclado, tamaños móvil y escritorio y la recarga de cada ruta.
- [ ] La aplicación compila para producción sin errores y las pruebas de autenticación existentes siguen pasando.
- [ ] El README documenta las rutas y el requisito de redirección del alojamiento hacia `index.html`.

## Decisiones

- **Sí:** definir solo la navegación y el diseño general en esta spec; los contenidos de cada sección irán en specs posteriores.
- **Sí:** usar rutas legibles en español (`/elementos`, `/notas`, `/tareas`) con `/` como Elementos.
- **Sí:** conservar la sección solicitada tras identificarse, para que los enlaces compartidos funcionen.
- **Sí:** mostrar pantallas informativas mientras no existan las funciones, en lugar de controles que no guardan datos.
- **Sí:** mantener el correo y el cierre de sesión en la cabecera, accesibles desde todas las secciones.
- **Sí:** usar navegación inferior en móvil y lateral desde 768 CSS px, con una sola estructura de navegación semántica.
- **Sí:** conservar la prioridad de los enlaces de confirmación y recuperación de SPEC 01.
- **Sí:** documentar el requisito de redirección del alojamiento sin elegir proveedor.
- **Sí:** ampliar Vitest y Playwright y complementarlos con verificación manual de teclado y tamaños.
- **No:** mostrar la búsqueda global hasta que funcione; no se reserva un campo inactivo.
- **No:** añadir un aviso específico de falta de conexión mientras no se cargan datos de dominio.
- **No:** introducir tema oscuro, preferencias de apariencia ni personalización visual.
- **No:** crear tablas de dominio, perfiles ni políticas RLS en esta spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El alojamiento no sirve `index.html` para rutas como `/notas` y la recarga devuelve un error. | Documentar el requisito de redirección en el README y verificarlo al preparar el despliegue. |
| Los enlaces de autenticación dejan de funcionar al introducir rutas privadas. | Mantener la prioridad de los enlaces de confirmación y recuperación y cubrirla con pruebas. |
| La navegación inferior tapa contenido o provoca desplazamiento horizontal en pantallas estrechas. | Reservar espacio para la barra, usar propiedades lógicas y verificar a 320 CSS px. |
| Los enlaces compartidos revelan la sección solicitada antes de autenticarse. | Mostrar primero el acceso y abrir la sección solo después de iniciar sesión. |

## Lo que **no** está en esta spec

- Contenido y operaciones de Elementos, clasificaciones, Notas y Tareas.
- Búsqueda global, filtros, ordenación y sincronización.
- Tablas de dominio, perfiles, políticas RLS de contenidos y funciones de inteligencia artificial.
- Avisos de conectividad mientras no haya datos de dominio.
- PWA completa, tema oscuro y personalización visual.
- Elección de proveedor de alojamiento y configuración de despliegue.
