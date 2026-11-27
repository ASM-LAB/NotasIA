# Especificación funcional y de interfaz — MVP

## Propósito y alcance

Notas Inteligentes es una PWA personal para organizar elementos de interés, notas y tareas. Esta especificación concreta la primera versión descrita en `README.md`; no define arquitectura ni decisiones visuales que aún no estén acordadas.

### Dentro del MVP

- Registro e inicio de sesión con correo electrónico y contraseña.
- Gestión de elementos agrupados en clasificaciones personales.
- Gestión de notas libres.
- Gestión de listas de tareas y sus tareas.
- Consulta, filtros por fecha, orden y búsqueda básica.
- Sincronización en tiempo real entre sesiones de la misma cuenta cuando hay conexión.
- Interfaz adaptable e instalable como PWA en dispositivos compatibles.

### Fuera del MVP

- Consultar o modificar datos sin conexión y sincronizar después.
- Fechas límite individuales para tareas.
- Filtrar u ordenar elementos por valoración.
- Funcionalidades de inteligencia artificial, incluida la búsqueda de direcciones.

## Requisitos funcionales

### Acceso y privacidad

- **ACC-1**: La persona puede registrarse e iniciar sesión con correo electrónico y contraseña.
- **ACC-2**: La verificación del correo depende de la configuración de Supabase.
- **ACC-3**: Cada cuenta solo puede consultar y modificar sus propios datos. El aislamiento debe aplicarse en el backend mediante RLS, no solo ocultando contenido en la interfaz.

**Criterio de aceptación:** una sesión autenticada no puede leer ni modificar datos pertenecientes a otra cuenta, tampoco mediante solicitudes directas al backend.

### Elementos y clasificaciones

- **ELE-1**: Crear, renombrar y eliminar clasificaciones propias.
- **ELE-2**: Crear, consultar, editar y eliminar elementos asociados a una clasificación.
- **ELE-3**: Cada elemento contiene título obligatorio, detalles opcionales, fecha de alta automática y editable, y valoración opcional de 1 a 5.
- **ELE-4**: La valoración es independiente de la clasificación y está disponible para todos los elementos.
- **ELE-5**: Consultar elementos por clasificación; filtrar por intervalo de fechas y ordenar por fecha ascendente o descendente. El orden inicial es del más reciente al más antiguo.
- **ELE-6**: Mostrar la valoración junto con los demás datos; no ofrecer filtros ni orden por valoración.
- **ELE-7**: No permitir eliminar una clasificación mientras contenga elementos. La persona debe reasignar o eliminar primero esos elementos.

**Criterios de aceptación:**

- Un elemento nuevo recibe una fecha automáticamente y la persona puede cambiarla al crear o editar.
- La valoración puede omitirse; si se introduce, solo admite valores del 1 al 5.
- Intentar eliminar una clasificación con contenido explica cómo resolverlo y no elimina sus elementos.

### Notas

- **NOT-1**: Crear, consultar, editar y eliminar notas.
- **NOT-2**: Cada nota contiene título, contenido de texto y fecha de alta editable.
- **NOT-3**: Permitir ordenar y filtrar notas por fecha.

**Criterio de aceptación:** una nota guardada muestra sus cambios al volver a consultarla desde la lista o la búsqueda.

### Tareas y listas

- **TAR-1**: Crear, renombrar y eliminar listas personales.
- **TAR-2**: Crear, editar y eliminar tareas cortas dentro de una lista.
- **TAR-3**: Marcar una tarea como completada o pendiente. Las completadas se conservan y se distinguen de las pendientes.
- **TAR-4**: No incluir fechas límite individuales.
- **TAR-5**: No permitir eliminar una lista mientras contenga tareas; primero se deben reasignar o eliminar.

**Criterios de aceptación:**

- Cambiar el estado de una tarea no la elimina.
- Intentar eliminar una lista con contenido explica cómo resolverlo y no elimina sus tareas.

### Búsqueda

- **BUS-1**: Buscar texto en títulos y detalles de elementos, títulos y contenido de notas, y texto de tareas.
- **BUS-2**: Agrupar resultados por tipo de contenido (elementos, notas y tareas).

**Criterio de aceptación:** una coincidencia aparece en el grupo correspondiente y permite identificar el contenido coincidente.

### Sincronización y conectividad

- **SIN-1**: Propagar inserciones, actualizaciones y eliminaciones en tiempo real a sesiones activas de la misma cuenta.
- **SIN-2**: Se requiere conexión a Internet para consultar y guardar datos.
- **SIN-3**: No presentar la edición sin conexión ni la sincronización posterior como capacidades disponibles.

**Criterios de aceptación:**

- Un cambio guardado en una sesión aparece en otra sesión conectada de la misma cuenta sin recarga manual.
- Si no hay conexión o una operación falla, se informa a la persona y se ofrece una vía para reintentar cuando corresponda; no se indica que un cambio se guardó si no se confirmó.

### PWA

- **PWA-1**: La aplicación puede instalarse como PWA en dispositivos y navegadores compatibles.
- **PWA-2**: La interfaz no debe prometer consulta o edición de datos sin conexión.

## Especificación de interfaz

### Estructura y navegación

- La interfaz ofrece acceso reconocible a Elementos, Notas y Tareas, y a la búsqueda.
- La navegación se adapta a móvil, tableta y escritorio sin ocultar las secciones ni las acciones principales.
- El destino actual se identifica visualmente y de forma programática; no depende solo del color.
- Usar estructura semántica, un encabezado principal por vista y nombres accesibles para controles y regiones de navegación.
- La navegación por teclado sigue un orden lógico y mantiene un indicador visible de foco.

### Listas, filtros y formularios

- Los formularios presentan etiquetas visibles y persistentes; el texto de ejemplo no sustituye a una etiqueta.
- Los controles de fecha, valoración y estado comunican su propósito y valor actual sin depender solo del color o de un icono.
- Los errores indican cómo corregir el campo, se asocian programáticamente al control y no aparecen mientras se escribe antes de que la persona haya interactuado o enviado el formulario.
- Al enviar un formulario inválido, el foco se dirige al primer campo incorrecto o a un resumen de errores.
- Las confirmaciones para operaciones destructivas dejan claro qué contenido se eliminará. En un diálogo modal, la opción segura recibe el foco inicial; el cierre restaura el foco al control que lo abrió.
- Los filtros indican qué criterios están activos y ofrecen una forma comprensible de cambiarlos o limpiarlos.

### Estados de interfaz

Cada sección contempla, según corresponda:

- **Carga**: comunicar que el contenido se está obteniendo sin anuncios repetitivos.
- **Vacío**: explicar que todavía no hay contenido y ofrecer la acción para crear el primero.
- **Error**: explicar que la operación no se completó y ofrecer reintento cuando sea posible.
- **Sin conexión**: explicar que se requiere conexión para consultar o guardar; no presentar cambios pendientes como guardados.
- **Guardado**: confirmar el resultado de forma perceptible y accesible.
- **Búsqueda sin resultados**: distinguir entre no tener contenido y no encontrar coincidencias para la consulta actual.

Los cambios asíncronos de estado se anuncian de manera no intrusiva; reservar anuncios urgentes para fallos que requieran atención inmediata.

### Adaptabilidad y accesibilidad

- El contenido y los controles se adaptan a móvil, tableta, escritorio, ampliación de texto y distintos tamaños de ventana sin solaparse ni perder acciones.
- Los controles se pueden usar con teclado y puntero táctil; tienen objetivos táctiles cómodos, foco visible y contraste suficiente.
- Usar elementos nativos apropiados para enlaces, botones, formularios y diálogos antes de construir controles personalizados.
- Los iconos decorativos no sustituyen el nombre accesible de una acción; los botones solo con icono tienen un nombre accesible contextual.
- Respetar las preferencias del sistema para reducir movimiento y ampliar texto.

## Criterios de aceptación de la interfaz

1. Las funciones principales se pueden alcanzar y operar con teclado, sin trampas de foco.
2. El foco visible, las etiquetas, los mensajes de error y los estados de guardado son perceptibles sin depender exclusivamente del color.
3. En un viewport estrecho, las funciones principales siguen accesibles y el contenido no requiere desplazamiento horizontal de página.
4. En pantallas grandes, la presentación aprovecha el espacio sin cambiar el orden lógico del contenido ni del foco.
5. La interfaz diferencia de forma comprensible los estados vacío, carga, fallo, búsqueda sin resultados y falta de conexión.
6. Las operaciones destructivas no se confunden con las acciones de guardar o cancelar y no eliminan contenido dependiente accidentalmente.

## Decisiones pendientes

- Paleta, tipografía, estilo visual, iconografía y breakpoints concretos.
- Si los filtros se aplican inmediatamente o mediante una acción explícita.
- Reglas de búsqueda sobre mayúsculas, acentos y coincidencias parciales.
- Política de navegadores y versiones mínimas compatibles.
- Flujos adicionales de cuenta no descritos en el README, como recuperación de contraseña o cierre de sesión.
