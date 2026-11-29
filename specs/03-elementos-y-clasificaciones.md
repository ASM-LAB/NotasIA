# SPEC 03 — Elementos y clasificaciones

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-11-29
> **Objetivo:** Gestionar elementos personales y sus clasificaciones con persistencia segura y sincronización entre dispositivos.

## Alcance

**Incluido:**

- Crear, consultar, editar y eliminar elementos personales.
- Crear, consultar, renombrar y eliminar clasificaciones propias.
- Mostrar todos los elementos en una vista y permitir filtrarlos por clasificación.
- Filtrar por fecha inicial, final o ambas, con límites inclusivos.
- Ordenar por fecha de alta ascendente o descendente, usando la fecha y hora real de creación para desempatar.
- Paginar los resultados de 50 en 50.
- Sincronizar los cambios de elementos y clasificaciones entre sesiones activas de la misma cuenta mediante Supabase Realtime.
- Aislar los datos de cada cuenta con permisos de base de datos y Row Level Security (RLS).
- Mantener formularios abiertos y sus borradores cuando lleguen cambios remotos.
- Mostrar estados vacíos, errores recuperables, confirmaciones y acciones accesibles para teclado.
- Ampliar las pruebas automatizadas y documentar la configuración y verificación con Supabase local.

**Fuera de alcance (para futuras specs):**

- Notas, tareas, búsqueda global y otras funciones que no sean la consulta de elementos incluida aquí.
- Filtros u ordenación por valoración.
- Traslado masivo de elementos entre clasificaciones.
- Papelera, recuperación de registros eliminados o historial de cambios.
- Edición sin conexión o sincronización posterior.
- Resolución automática de conflictos entre ediciones concurrentes.
- Funciones de inteligencia artificial.
- Cambios en las funciones de navegación, autenticación o diseño general ya definidas en SPEC 01 y SPEC 02.

## Modelo de datos

Se usa el schema "notas"

La base de datos usa las tablas `notas.item_categories` y `notas.items`. Ambas pertenecen a un usuario autenticado y no contienen datos compartidos entre cuentas.

```ts
type ItemCategory = {
  id: string; // UUID
  user_id: string; // UUID de auth.users
  name: string; // Obligatorio, máximo 100 caracteres
  created_at: string; // timestamptz
  updated_at: string; // timestamptz
};

type Item = {
  id: string; // UUID
  user_id: string; // UUID de auth.users
  category_id: string; // UUID de item_categories
  title: string; // Obligatorio, máximo 200 caracteres
  details: string | null; // Opcional, máximo 5000 caracteres
  entry_date: string; // date, sin hora
  rating: number | null; // Entero de 1 a 5
  created_at: string; // timestamptz; desempate del orden por entry_date
  updated_at: string; // timestamptz
};
```

Convenciones y restricciones:

- Cada elemento pertenece exactamente a una clasificación.
- El usuario propietario de un elemento debe ser también propietario de su clasificación. La base de datos debe impedir referencias entre cuentas.
- Los nombres de clasificación no se pueden repetir para el mismo usuario, sin distinguir mayúsculas/minúsculas. Se eliminan los espacios exteriores antes de validar y guardar; los espacios interiores se conservan.
- Los títulos de elementos pueden repetirse, incluso dentro de una misma clasificación.
- El título no puede estar vacío ni contener únicamente espacios.
- `entry_date` almacena solo día. Al crear un elemento, la interfaz propone la fecha local actual.
- `rating` solo admite `NULL` o un entero entre 1 y 5.
- Las longitudes máximas y restricciones se validan tanto en la interfaz como en PostgreSQL.
- La eliminación de una clasificación no elimina elementos automáticamente. No se puede borrar mientras tenga elementos asociados.
- La consulta inicial no filtra por clasificación ni por fecha, ordena por fecha descendente y abre la primera página.
- La selección de filtros, el orden y la página no se guardan entre visitas a Elementos. Al abandonar y volver a la sección, se restaura la consulta inicial.
- Todas las tablas expuestas por la Data API tienen permisos explícitos y RLS habilitado. Las políticas limitan lectura, inserción, edición y eliminación a filas cuyo `user_id` coincida con `auth.uid()`.
- Las claves foráneas, índices, unicidad, grants y políticas forman parte de migraciones versionadas del proyecto.

## Plan de implementación

1. Crear `supabase/migrations/<timestamp>_items_and_categories.sql` con las dos tablas, claves foráneas que impidan asociaciones entre propietarios, restricciones, índices, permisos de Data API y políticas RLS. La migración debe poder aplicarse en el entorno local sin modificar datos de producción.
2. Crear `src/lib/items.ts` con las operaciones tipadas de lectura y escritura para elementos y clasificaciones. La consulta paginada debe devolver el total de resultados y aplicar filtros y orden en el servidor.
3. Crear los formularios de clasificación y elemento en `src/components/items/CategoryForm.tsx` y `src/components/items/ItemForm.tsx`. Los formularios deben validar sus límites, mostrar errores comprensibles y preservar el borrador mientras permanezcan abiertos.
4. Crear `src/components/items/ItemsPage.tsx` con el estado vacío inicial, la creación de clasificaciones, la vista de elementos, los filtros, el orden, la paginación y las acciones de edición y eliminación. Crear `src/components/items/CategoryManager.tsx` para listar y renombrar clasificaciones y permitir borrar solo las vacías. Integrar `ItemsPage` en `/` y `/elementos` sin cambiar las rutas ni el comportamiento definidos en SPEC 02.
5. Añadir las suscripciones de Realtime para cambios de ambas tablas. Filtrar los eventos por la cuenta autenticada; configurar y verificar la identidad de réplica necesaria para poder filtrar eliminaciones. No se deben publicar eventos de eliminación de otras cuentas. Al reconectar o recuperar la suscripción, volver a consultar la página y las clasificaciones sin reemplazar borradores abiertos.
6. Gestionar cambios remotos durante la edición. No sobrescribir formularios abiertos. Si se elimina remotamente el elemento editado, informar al guardar y conservar el texto sin recrear el registro. Si se elimina la clasificación seleccionada, conservar el texto y exigir elegir una clasificación disponible. Si la página actual queda fuera del rango tras una actualización, cambiar a la última página que tenga resultados.
7. Añadir pruebas unitarias en `tests/unit/items/`, pruebas de navegador en `tests/e2e/items.spec.ts` y pruebas SQL en `supabase/tests/database/items.test.sql`. Ejecutar las pruebas contra Supabase local y documentar en `README.md` cómo iniciar ese entorno y realizar una comprobación manual con dos cuentas y dos sesiones.

## Criterios de aceptación

- [ ] Una cuenta sin clasificaciones ve un estado vacío con la acción de crear una; no se crea ninguna clasificación de forma automática.
- [ ] Se puede crear y renombrar una clasificación con nombre de hasta 100 caracteres.
- [ ] La base de datos rechaza nombres duplicados para la misma cuenta aunque difieran en mayúsculas/minúsculas, y admite el mismo nombre en cuentas distintas.
- [ ] Un elemento requiere una clasificación, un título no vacío de hasta 200 caracteres y una fecha válida.
- [ ] Los detalles son opcionales y no superan 5000 caracteres.
- [ ] La valoración se puede dejar vacía o establecer como entero del 1 al 5; la interfaz no ofrece filtros ni orden por valoración.
- [ ] La fecha inicial propuesta para un elemento nuevo es el día local actual; la fecha se puede editar sin introducir una hora.
- [ ] Se pueden crear, leer, editar y eliminar elementos, y las eliminaciones muestran confirmación explícita.
- [ ] Se puede eliminar una clasificación vacía con confirmación; una clasificación con elementos no se elimina hasta que estos se cambien o eliminen individualmente.
- [ ] Los errores de validación, conexión y escritura se muestran de forma comprensible y permiten reintentar; un fallo al guardar no descarta el borrador.
- [ ] La vista inicial incluye todos los elementos, ordenados del día más reciente al más antiguo y con creación más reciente primero en caso de empate.
- [ ] Los filtros admiten clasificación y fecha inicial, final o ambas; incluyen los límites seleccionados y permiten restablecer la consulta inicial.
- [ ] Un intervalo con fecha inicial posterior a la fecha final se rechaza con un mensaje y no ejecuta una consulta inválida.
- [ ] La paginación muestra hasta 50 elementos por página, conserva los filtros y el orden al cambiar de página y ofrece el total de resultados.
- [ ] Si una actualización remota deja vacía la página actual, se muestra la última página disponible sin cambiar los filtros ni el orden.
- [ ] La lista muestra título, clasificación y fecha de cada elemento; muestra detalles y valoración cuando existan, además de acciones de editar y eliminar.
- [ ] Al abandonar y volver a Elementos, se muestra la consulta inicial, no los filtros u orden anteriores.
- [ ] Una sesión no puede leer, modificar ni eliminar filas de otra cuenta, incluso mediante consultas directas a la Data API.
- [ ] Una modificación de una cuenta aparece en las otras sesiones activas de esa misma cuenta y no aparece en sesiones de otras cuentas.
- [ ] Los eventos de eliminación se filtran de forma que ninguna cuenta reciba información sobre eliminaciones de otra.
- [ ] Si falla la conexión de datos, la interfaz informa y permite reintentar; no presenta cambios locales como si se hubieran guardado.
- [ ] Si falla solo Realtime, se informa de la sincronización interrumpida mientras la lectura y escritura sigan disponibles; al reconectar se recargan datos.
- [ ] Un cambio remoto no reemplaza los valores de un formulario abierto; al intentar guardar un elemento que ya no existe, se informa del conflicto y se conserva el texto sin recrearlo.
- [ ] Si se elimina remotamente la clasificación seleccionada durante una edición, se conserva el texto y se exige elegir una clasificación disponible antes de guardar.
- [ ] Al cancelar o cerrar un formulario con cambios no guardados, se pide confirmación antes de descartarlos.
- [ ] Los formularios, filtros, acciones, mensajes de error y paginación tienen etiquetas accesibles, se operan con teclado y muestran foco visible.
- [ ] La interfaz no requiere desplazamiento horizontal a 320 CSS px y mantiene el orden de lectura en móvil y escritorio.
- [ ] Las pruebas unitarias cubren validaciones, filtros, orden y paginación; las pruebas de base de datos cubren restricciones, RLS y aislamiento entre dos usuarios.
- [ ] Las pruebas de navegador cubren las operaciones principales, estados vacíos, errores y flujos de edición y eliminación.
- [ ] Una verificación manual con dos cuentas y dos sesiones confirma aislamiento, sincronización, reconexión y comportamiento de borradores abiertos.
- [ ] La aplicación compila para producción y las pruebas existentes de autenticación y navegación siguen pasando.
- [ ] El README documenta las migraciones, el uso de Supabase local y la verificación manual; no se incluyen credenciales secretas o claves `service_role` en el cliente ni en el repositorio.

## Decisiones

- **Sí:** incluir la gestión completa de elementos y clasificaciones, filtros, orden y paginación en una sola spec.
- **Sí:** mostrar todos los elementos en una vista y filtrar por clasificación, en vez de requerir navegar dentro de una clasificación.
- **Sí:** exigir clasificación para cada elemento y permitir cambiarla al editar.
- **Sí:** permitir títulos duplicados; cada elemento sigue siendo independiente.
- **Sí:** tratar los nombres de clasificación como únicos por usuario sin distinguir mayúsculas/minúsculas; recortar espacios exteriores y conservar los interiores.
- **Sí:** guardar la fecha del elemento como día, proponer la fecha local al crearlo y ordenar los empates con `created_at`.
- **Sí:** permitir filtros con cualquiera de los dos límites de fecha y considerar ambos límites inclusivos.
- **Sí:** limitar las páginas a 50 resultados y no persistir filtros, orden ni página al salir de Elementos.
- **Sí:** exigir reasignar o eliminar individualmente el contenido antes de borrar una clasificación.
- **Sí:** confirmar la eliminación de elementos y clasificaciones vacías.
- **Sí:** ante fallos de red, avisar y permitir reintentar sin descartar el texto del formulario ni simular guardados.
- **Sí:** usar el último guardado aceptado como resolución de ediciones simultáneas y conservar el borrador abierto cuando llegue una actualización remota.
- **Sí:** si un elemento se elimina durante su edición, conservar el texto e impedir que guardar lo recree automáticamente.
- **Sí:** al reconectar, recargar los datos y mantener cualquier formulario abierto.
- **Sí:** probar las restricciones e aislamiento en Supabase local y complementar con una verificación manual de dos cuentas y dos sesiones.
- **No:** crear una clasificación predeterminada para cuentas nuevas; se ofrece una acción en el estado vacío.
- **No:** añadir traslado masivo, papelera, filtros por valoración, trabajo sin conexión ni resolución automática de conflictos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una política RLS incompleta permite acceso cruzado entre usuarios. | Activar RLS, restringir cada operación por `auth.uid()`, impedir referencias a clasificaciones de otro propietario y probar las políticas con dos usuarios locales. |
| Los eventos de eliminación en Realtime no se pueden proteger igual que los eventos que contienen una fila visible. | Configurar la identidad de réplica completa en las tablas necesarias, filtrar las suscripciones por propietario y probar que una cuenta no recibe eliminaciones de otra antes de habilitar el flujo. |
| La página actual queda vacía después de una eliminación o de un cambio remoto. | Consultar de nuevo el total y retroceder a la última página disponible, manteniendo filtros y orden. |
| Una conexión interrumpida deja la vista desactualizada o una suscripción inactiva. | Mostrar el estado de Realtime y volver a consultar elementos y clasificaciones cuando se recupere la conexión o la suscripción. |
| Dos dispositivos editan o eliminan el mismo registro. | Aplicar la regla de último guardado aceptado, informar cuando el registro editado ya no exista y conservar el borrador para recuperación manual. |

## Lo que **no** está en esta spec

- Notas, tareas o búsqueda global.
- Filtros u orden por valoración.
- Traslado masivo, papelera o recuperación de elementos eliminados.
- Edición sin conexión, sincronización posterior o resolución automática de conflictos.
- Funciones de inteligencia artificial.
- Cambios en autenticación, navegación general o diseño general definidos en SPEC 01 y SPEC 02.
