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

Las tablas viven en el schema `notas`, expuesto a la Data API solo para los
roles autorizados. No se crean perfiles ni datos compartidos.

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
- El título no puede estar vacío ni contener únicamente espacios. Se conserva el texto introducido, incluidos sus espacios exteriores.
- Si los detalles o la valoración se dejan vacíos en el formulario, se guardan como `NULL`. Los detalles con contenido se conservan tal cual, incluidos espacios y saltos de línea.
- `entry_date` almacena solo día. Al crear un elemento, la interfaz propone la fecha local actual.
- `rating` solo admite `NULL` o un entero entre 1 y 5.
- Las longitudes máximas y restricciones se validan tanto en la interfaz como en PostgreSQL.
- La eliminación de una clasificación no elimina elementos automáticamente. No se puede borrar mientras tenga elementos asociados.
- Las clasificaciones se muestran por nombre en orden alfabético. El recuento de elementos de cada una se usa para impedir en la interfaz la eliminación de clasificaciones no vacías; la clave foránea impide también esa eliminación si el contenido cambia durante la operación.
- La consulta inicial no filtra por clasificación ni por fecha, ordena por fecha descendente y abre la primera página. Los empates se ordenan por `created_at` en la misma dirección y, si persisten, por `id` ascendente, para que la paginación sea estable.
- Los filtros se editan como borrador y solo se aplican al confirmar «Aplicar filtros». Aplicar o restablecer filtros vuelve a la primera página. Cambiar de página conserva los filtros y el orden aplicados.
- Al entrar en Elementos, las opciones de gestión permanecen plegadas para dar prioridad a la lista. «Gestionar elementos» muestra u oculta los filtros y la gestión de clasificaciones sin alterar el borrador, la consulta aplicada ni los resultados; esta preferencia solo dura mientras se permanece en la sección.
- Un resultado sin coincidencias muestra un estado vacío con acciones para añadir un elemento o restablecer la consulta. El total corresponde a toda la consulta, no solo a la página visible.
- La selección de filtros, el orden y la página no se guardan entre visitas a Elementos. Al abandonar y volver a la sección, se restaura la consulta inicial.
- Todas las tablas expuestas por la Data API tienen permisos explícitos y RLS habilitado. Las políticas limitan lectura, inserción, edición y eliminación a filas cuyo `user_id` coincida con `auth.uid()`.
- Las claves foráneas, índices, unicidad, grants y políticas forman parte de migraciones versionadas del proyecto.

## Reglas de sincronización y concurrencia

- Las inserciones y actualizaciones de elementos y clasificaciones invalidan las consultas visibles en las sesiones activas del mismo usuario. La interfaz vuelve a leer datos desde la base de datos; los mensajes remotos no reemplazan directamente el contenido mostrado.
- Las eliminaciones se notifican por un canal privado de Broadcast asociado al propietario. La política de lectura del canal permite a cada usuario recibir solo su tema. No se emiten eliminaciones mediante eventos `DELETE` sin filtrar de Postgres Changes.
- Si Realtime se interrumpe, la lectura y escritura normal siguen disponibles mientras la conexión de datos lo permita. La interfaz no muestra un aviso que interrumpa al usuario: Supabase reintenta la conexión y, si falla el inicio de la suscripción, la aplicación vuelve a intentarlo en segundo plano con espera incremental. Al reconectar, recarga clasificaciones, recuentos y la consulta actual.
- La sincronización no fusiona cambios ni mantiene versiones de borrador en el servidor. Si dos sesiones guardan cambios en el mismo elemento que sigue existiendo, prevalece el último guardado aceptado por la base de datos.
- Un cambio remoto no sobrescribe un formulario abierto. Si el elemento que se está editando se elimina antes de guardar, la operación informa del conflicto y conserva el borrador, sin recrear el elemento. Si desaparece su clasificación, se conserva el resto del borrador y se exige elegir una clasificación disponible.
- Si una actualización o eliminación reduce el número de páginas y la página seleccionada deja de existir, se muestra la última página disponible sin cambiar los filtros ni el orden.
- No hay cola local de escrituras: un error de conexión no se presenta como guardado ni se reintenta en segundo plano. El usuario puede reintentar manualmente con el borrador conservado en el formulario.

## Contratos de implementación

1. Mantener las tablas `notas.item_categories` y `notas.items` con claves y restricciones que impidan asociaciones entre propietarios, índices de consulta y permisos mínimos de Data API. RLS se aplica a cada operación y las migraciones locales no alteran datos de producción.
2. Centralizar en `src/lib/items.ts` las operaciones tipadas de lectura y escritura. Las consultas paginadas se ejecutan en el servidor, devuelven el total y aplican filtros y orden antes del rango de página.
3. Mantener en `src/components/items/CategoryForm.tsx` y `src/components/items/ItemForm.tsx` la validación, los mensajes comprensibles, el estado de guardado y la conservación de borradores. No se descarta el borrador por errores de validación, conexión o escritura.
4. `src/components/items/ItemsPage.tsx` coordina el estado vacío, la consulta, filtros, orden, paginación y acciones. `src/components/items/CategoryManager.tsx` lista y renombra clasificaciones y solo permite iniciar la eliminación cuando se ha confirmado que están vacías. La integración en `/` y `/elementos` respeta SPEC 02.
5. `src/lib/items-realtime.ts` suscribe cambios de inserción y actualización de ambas tablas filtrados por `user_id`; las eliminaciones usan Broadcast privado por propietario, con control de acceso a los temas. La base de datos no publica `DELETE` a través de Postgres Changes. Al recuperar la conexión se vuelven a consultar los datos sin reemplazar borradores abiertos.
6. Cubrir las reglas con pruebas unitarias en `tests/unit/items/`, de navegador en `tests/e2e/items.spec.ts` y SQL en `supabase/tests/database/items.test.sql`. Ejecutar las pruebas SQL en Supabase local y documentar en `README.md` su uso y la comprobación manual con dos cuentas y dos sesiones.
7. Mantener `production.sql` como bootstrap autónomo del estado final del schema de producción, alineado con el conjunto de migraciones de esta funcionalidad. No incluir claves secretas ni credenciales.

## Criterios de aceptación

- [ ] Una cuenta sin clasificaciones ve un estado vacío con la acción de crear una; no se crea ninguna clasificación de forma automática.
- [ ] Se puede crear y renombrar una clasificación con nombre de hasta 100 caracteres.
- [ ] La base de datos rechaza nombres duplicados para la misma cuenta aunque difieran en mayúsculas/minúsculas, y admite el mismo nombre en cuentas distintas.
- [ ] Un elemento requiere una clasificación, un título no vacío de hasta 200 caracteres y una fecha válida.
- [ ] Los detalles son opcionales y no superan 5000 caracteres.
- [ ] La valoración se puede dejar vacía o establecer como entero del 1 al 5; la interfaz no ofrece filtros ni orden por valoración.
- [ ] La fecha inicial propuesta para un elemento nuevo es el día local actual; la fecha se puede editar sin introducir una hora.
- [ ] Al guardar, los espacios exteriores del título y los detalles se conservan; los detalles vacíos y la valoración vacía se almacenan como `NULL`.
- [ ] Se pueden crear, leer, editar y eliminar elementos, y las eliminaciones muestran confirmación explícita.
- [ ] Se puede eliminar una clasificación vacía con confirmación; una clasificación con elementos no se elimina hasta que estos se cambien o eliminen individualmente.
- [ ] Las clasificaciones se muestran alfabéticamente y el recuento visible coincide con el contenido de cada clasificación; si no se puede consultar el recuento, la eliminación se deshabilita.
- [ ] Los errores de validación, conexión y escritura se muestran de forma comprensible y permiten reintentar; un fallo al guardar no descarta el borrador.
- [ ] La vista inicial incluye todos los elementos, ordenados del día más reciente al más antiguo y con creación más reciente primero en caso de empate.
- [ ] Los filtros admiten clasificación y fecha inicial, final o ambas; incluyen los límites seleccionados y permiten restablecer la consulta inicial.
- [ ] La cabecera de Elementos ofrece únicamente las acciones «Añadir elementos» y «Gestionar elementos». Si aún no existen clasificaciones, la acción de añadir queda deshabilitada y se puede crear una clasificación desde la gestión.
- [ ] «Gestionar elementos», operable con teclado y con `aria-expanded` y `aria-controls`, muestra u oculta las opciones de filtros y de gestión de clasificaciones sin perder borradores, filtros aplicados, orden ni resultados. La gestión empieza plegada al entrar en Elementos.
- [ ] Un intervalo con fecha inicial posterior a la fecha final se rechaza con un mensaje y no ejecuta una consulta inválida.
- [ ] La paginación muestra hasta 50 elementos por página, conserva los filtros y el orden al cambiar de página y ofrece el total de resultados.
- [ ] Aplicar o restablecer filtros abre la primera página. El orden se mantiene estable entre páginas usando fecha y fecha/hora de creación en la dirección seleccionada, con `id` ascendente como desempate final.
- [ ] Si una actualización remota deja vacía la página actual, se muestra la última página disponible sin cambiar los filtros ni el orden.
- [ ] La lista compacta muestra título, clasificación y fecha en la primera línea y los detalles en una segunda línea cuando existan. Las acciones de editar y eliminar aparecen al abrir las acciones de una fila y la eliminación sigue requiriendo confirmación.
- [ ] Al activar la clasificación de una fila, se aplica inmediatamente el filtro de esa clasificación, se limpian los filtros de fecha, se ordena de más reciente a más antiguo y se vuelve a la primera página.
- [ ] Al volver a activar la clasificación que ya está filtrando la lista, se restablece la vista de todos los elementos, ordenados de más reciente a más antiguo.
- [ ] Al abandonar y volver a Elementos, se muestra la consulta inicial, no los filtros u orden anteriores.
- [ ] Una sesión no puede leer, modificar ni eliminar filas de otra cuenta, incluso mediante consultas directas a la Data API.
- [ ] Una modificación de una cuenta aparece en las otras sesiones activas de esa misma cuenta y no aparece en sesiones de otras cuentas.
- [ ] Los eventos de eliminación se filtran de forma que ninguna cuenta reciba información sobre eliminaciones de otra.
- [ ] Si falla la conexión de datos, la interfaz informa y permite reintentar; no presenta cambios locales como si se hubieran guardado.
- [ ] Si falla solo Realtime, no se muestra un aviso intrusivo y la lectura y escritura siguen disponibles. La conexión se reintenta en segundo plano y, al reconectar, se recargan los datos.
- [ ] Las inserciones y actualizaciones se reciben por eventos filtrados por propietario; las eliminaciones llegan solo por Broadcast privado y ningún usuario puede leer el tema de otro.
- [ ] Si Realtime no está disponible durante una eliminación, la eliminación de datos sigue siendo válida; al recuperar la conexión se vuelven a consultar los datos.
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
- **Sí:** agrupar filtros y gestión de clasificaciones tras «Gestionar elementos» para mantener la lista compacta; las opciones empiezan plegadas y su preferencia no se conserva al salir de Elementos.
- **Sí:** permitir alternar el filtro de clasificación pulsando de nuevo la clasificación activa para volver a la lista completa ordenada por fecha descendente.
- **Sí:** exigir reasignar o eliminar individualmente el contenido antes de borrar una clasificación.
- **Sí:** confirmar la eliminación de elementos y clasificaciones vacías.
- **Sí:** ante fallos de red, avisar y permitir reintentar sin descartar el texto del formulario ni simular guardados.
- **Sí:** usar el último guardado aceptado como resolución de ediciones simultáneas y conservar el borrador abierto cuando llegue una actualización remota.
- **Sí:** usar recuentos confirmados para habilitar la eliminación en la interfaz y mantener la clave foránea como protección final ante cambios concurrentes.
- **Sí:** tratar los eventos Realtime como una señal para volver a consultar datos; no como sustituto de la lectura autoritativa de la base de datos.
- **Sí:** mantener la reconexión Realtime en segundo plano sin aviso intrusivo y volver a consultar datos al reconectar.
- **Sí:** si un elemento se elimina durante su edición, conservar el texto e impedir que guardar lo recree automáticamente.
- **Sí:** al reconectar, recargar los datos y mantener cualquier formulario abierto.
- **Sí:** probar las restricciones e aislamiento en Supabase local y complementar con una verificación manual de dos cuentas y dos sesiones.
- **No:** crear una clasificación predeterminada para cuentas nuevas; se ofrece una acción en el estado vacío.
- **No:** añadir traslado masivo, papelera, filtros por valoración, trabajo sin conexión ni resolución automática de conflictos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una política RLS incompleta permite acceso cruzado entre usuarios. | Activar RLS, restringir cada operación por `auth.uid()`, impedir referencias a clasificaciones de otro propietario y probar las políticas con dos usuarios locales. |
| Los eventos de eliminación en Realtime podrían revelar cambios de otras cuentas. | No publicar `DELETE` mediante Postgres Changes. Usar Broadcast privado en un tema derivado del propietario, restringir su lectura mediante RLS en `realtime.messages` y probar el aislamiento entre cuentas. |
| La página actual queda vacía después de una eliminación o de un cambio remoto. | Consultar de nuevo el total y retroceder a la última página disponible, manteniendo filtros y orden. |
| Una conexión interrumpida deja la vista desactualizada o una suscripción inactiva. | Usar los reintentos automáticos de Realtime y reintentar el inicio de la suscripción con espera incremental; volver a consultar elementos, recuentos y clasificaciones al reconectar. |
| Dos dispositivos editan o eliminan el mismo registro. | No se fusionan versiones: prevalece el último guardado aceptado si el registro existe. Si fue eliminado, informar del conflicto y conservar el borrador para recuperación manual. |

## Lo que **no** está en esta spec

- Notas, tareas o búsqueda global.
- Filtros u orden por valoración.
- Traslado masivo, papelera o recuperación de elementos eliminados.
- Edición sin conexión, sincronización posterior o resolución automática de conflictos.
- Funciones de inteligencia artificial.
- Cambios en autenticación, navegación general o diseño general definidos en SPEC 01 y SPEC 02.
