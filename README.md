# Mall Tour · Guille & Lu

Un pasaporte digital para visitar, calificar y recordar los malls de Lima y Callao. El catálogo, las fichas y el mapa se pueden consultar sin cuenta. Las visitas, reseñas, fotos, destinos y preferencias compartidas se sincronizan mediante una API privada desplegada en Neon.

## Arrancar en local

Requiere Node.js 22 o superior.

```bash
npm ci
npm run dev
```

La ruleta permite explorar destinos pendientes sin sesión. Para probar la escritura en local, usa una API de prueba con `VITE_MALL_TOUR_API_URL` y el origen local en `MALL_TOUR_ORIGIN`.

## Entrar al espacio privado

En [Mall Tour](https://gpereyradev.github.io/MallTour/), abre **Entrar** y usa el correo y la contraseña asignados a tu perfil. Las cuentas comparten visitas, fotos, progreso y destinos, con reseñas y favoritos propios. Los cambios se cargan al guardar, volver a la pestaña o cada 12 segundos con la página visible.

## Desplegar el backend de Neon

1. Crea un proyecto Neon con Postgres y Functions. Ejecuta [el esquema](server/schema.sql) una vez en la base de datos del proyecto. Para actualizar una instalación anterior, aplica [la migración de correos](server/migrations/001-member-email.sql).
2. Despliega `server/function.mjs` como una [Neon Function Node.js 24](https://neon.com/docs/compute/functions/deploy). La función recibe `DATABASE_URL` de Neon. Para usar otro origen web, configura `MALL_TOUR_ORIGIN` con el origen exacto. Para publicar el frontend con otra API, configura `VITE_MALL_TOUR_API_URL` con la URL de invocación.
3. Asigna a cada perfil un correo en minúsculas y un hash de contraseña en `email` y `password_hash` de `mall_tour.members`. Genera cada hash con `hashPassword` de `server/handler.mjs` en Node.js. Borra los valores de `activation_hash` y `activation_expires_at` al asignar la contraseña. Entrega las credenciales en privado.

El esquema `mall_tour` es privado y la API recibe sesiones opacas por HTTPS. Guarda hashes de sesiones, códigos de activación y contraseñas con scrypt. Cada persona puede editar sus reseñas y las fotos que subió. Ambos pueden editar visitas compartidas y eliminarlas con sus fotos. Las reseñas se administran por separado. Las fotos se guardan como JPEG en la base privada, con un máximo de 3 MiB por foto.

## Supabase opcional

1. Crea un proyecto Supabase. En **SQL Editor**, aplica [la migración](supabase/migrations/202612110001_mall_tour.sql) una vez sobre un proyecto nuevo.
2. En **Authentication → Users**, crea dos cuentas con correo y contraseña. Confirma ambos correos al crearlas o completa la confirmación por correo. En la configuración de autenticación, deshabilita los registros públicos.
3. Copia [el script de miembros](supabase/seed-members.sql) al SQL Editor, sustituye los dos correos y ejecútalo. La pertenencia al tour se concede únicamente desde la base de datos por ID de usuario.
4. Copia [.env.example](.env.example) a `.env.local`. Escribe el **Project URL** y la **Publishable key** del proyecto en `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Las variables `VITE_` se publican en el frontend. Usa la llave publicable del navegador y conserva las llaves de servidor fuera del repositorio.
5. Reinicia Vite. Entra una vez desde cada celular con la cuenta que corresponda. Los cambios se refrescan después de guardar, al volver a la pestaña y cada 12 segundos si está abierta. También se pueden actualizar desde **Ajustes**.

La migración crea un bucket privado, habilita RLS y restringe las visitas, perfiles, reseñas y fotos a Guille y Lu. Cada persona solo cambia sus propias reseñas y fotos. El servidor decide qué reseñas se pueden leer en modo a ciegas. Cualquiera de los dos puede editar los campos compartidos de una salida o eliminarla del álbum. El borrado quita los recuerdos escritos de la salida, limpia las fotos mediante la API de Storage y elimina la fila archivada cuando termina la limpieza. La limpieza se reintenta al iniciar sesión si queda pendiente. Las reseñas se administran por separado desde la ficha del mall.

## Publicar

### GitHub Pages

1. En **Settings → Pages → Build and deployment**, elige **GitHub Actions**.
2. Ejecuta **Publicar Mall Tour en GitHub Pages** desde **Actions**. El flujo también corre en cada push a `main`. Las rutas usan hash para poder abrir una ficha desde un enlace de Pages.
3. Para un despliegue nuevo, define la URL pública de la API en `VITE_MALL_TOUR_API_URL` en **Settings → Secrets and variables → Actions → Variables**. Configura el origen de GitHub Pages en `MALL_TOUR_ORIGIN` del backend. El repositorio ya incluye la URL de producción de Mall Tour.

### Vercel

Importa el repositorio como proyecto Vite, usa `npm run build` y `dist`, agrega `VITE_MALL_TOUR_API_URL` y configura el origen público de Vercel en el backend. Si eliges Supabase, agrega sus dos variables en lugar de `VITE_MALL_TOUR_API_URL` y registra la URL pública como **Site URL** en Supabase.

## Usar y respaldar los datos

- Registra una salida desde la ficha de un mall o desde el botón **Registrar visita**. El progreso cuenta malls distintos, mientras que el álbum y las estadísticas cuentan todas las salidas.
- En la ficha de un mall visitado, cada cuenta puede guardar una nota propia sobre 100. El ranking de la pareja y los premios por categoría se calculan cuando hay dos notas visibles. En el ranking de calidad-precio se promedian en la misma escala la nota de precios y la nota general. El ranking de sobrevaloración usa una pregunta independiente.
- El inicio del reto se puede fijar en **Ajustes**. Si está vacío, se toma la fecha de la primera visita. Las fechas se muestran en hora de Lima.
- **Ajustes → Respaldo** descarga un JSON versionado con los datos activos, las reseñas visibles y, si se elige, los JPEG en Base64. Si hay reseñas a ciegas pendientes, cada integrante descarga también su propio respaldo. El respaldo se puede leer sin la aplicación. Para reconstruir un proyecto con el respaldo se requieren los IDs de las cuentas nuevas y la carga de las fotos al almacenamiento privado. El JSON se guarda de forma privada porque contiene recuerdos y fotos de ambos.
- Las fotos personales se convierten a JPEG con un máximo de 1800 píxeles por lado. La conversión descarta metadatos del archivo original. Los enlaces públicos a las fichas solo contienen información del mall.

## Catálogo, zonas y fotos

El [catálogo](src/catalog.ts) registra cada sede con nombre, zona, dirección y enlace a su fuente. El recorrido usa las seis zonas acordadas. La Molina se agrupa en Lima Este. Los outlets, malls de barrio y centros con una oferta comercial y recreativa verificable cuentan como destinos cuando se distinguen como complejos independientes. Se excluyen los supermercados sueltos, galerías, mercados y proyectos sin operación confirmada. Una reconversión mantiene una sola ficha por complejo. El directorio se contrastó con operadores, carteleras y directorios abiertos al 11 de diciembre de 2026. Los inventarios comerciales del sector varían según su criterio de tamaño y formato.

- [ACCEP y operadores peruanos](https://accep.org.pe/nuestros-asociados-3/)
- [Parque Arauco, portafolio](https://www.parauco.com/portafolio)
- [Mallplaza, portafolio](https://corporativo.mallplaza.com/dev-portfolio/)
- [Binswanger, mapa comercial de Lima](https://binswanger.com.pe/tendencias/el-nuevo-mapa-de-los-centros-comerciales-en-lima/)
- [Cenco Malls Perú](https://cencomalls.pe/)
- [OpenStreetMap](https://www.openstreetmap.org/copyright)

Los créditos y enlaces de [fotografías](src/catalog-photos.ts) también aparecen en cada ficha. Las copias Creative Commons se redimensionaron y convirtieron a WebP. Otras fotografías se cargan desde el sitio que las publica. Si una foto carece de verificación o el servidor de origen deja de entregarla, la ficha muestra un marcador con el distrito. Cuando falta una coordenada comprobada, la ficha y la lista de mapa mantienen el enlace a indicaciones por dirección.

## Verificación

```bash
npm test
npm run test:db
npm run test:neon
npm run build
npx playwright install chromium
npm run test:e2e
```

Las pruebas de base de datos ejecutan la migración en PostgreSQL embebido, con los roles equivalentes a Auth y Storage y dos cuentas de prueba. Playwright simula las respuestas HTTP de un proyecto Supabase y abre dos sesiones independientes. Los datos de fixture solo existen en las pruebas. La prueba de la API de Neon usa PostgreSQL local para verificar activación, inicio y cierre de sesión, privacidad, reseñas a ciegas, edición y sincronización de visitas y fotos.
