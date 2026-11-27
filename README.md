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

## Acceso y privacidad

1. **Registro**: crea una cuenta con correo electrónico y contraseña. La verificación del correo depende de la configuración de Supabase.
2. **Inicio de sesión**: accede desde cualquier dispositivo compatible. Tus datos se sincronizan con las demás sesiones de tu cuenta cuando hay conexión.

Cada usuario solo puede acceder a su propio espacio. El correo electrónico se utiliza como identificador de la cuenta.

## Instalar como PWA

### iPhone y iPad

1. Abre la aplicación en Safari.
2. Pulsa **Compartir**.
3. Selecciona **Añadir a pantalla de inicio** y confirma.

### Android

1. Abre la aplicación en Chrome u otro navegador compatible.
2. Abre el menú del navegador y selecciona **Instalar aplicación** o **Añadir a la pantalla de inicio**.
3. Confirma la instalación.

### Ordenador

En Chrome o Edge, utiliza el icono de instalación de la barra de direcciones o la opción de instalar/guardar la página como aplicación del menú del navegador.
