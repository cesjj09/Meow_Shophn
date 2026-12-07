# Guía de uso – Meow Shop HN

## 1. Para el cliente
1. Entra a la tienda. El menú (Inicio, Catálogo, Quiénes somos, Contáctanos) se queda fijo arriba; en el celular se abre con el botón de tres rayas.
2. En **Catálogo** puede buscar por nombre y por precio máximo (los filtros se aplican al instante, sin botón; `Restablecer` limpia todo) y filtrar con la lista horizontal de categorías y sexo. Cada categoría muestra cuántos productos tiene. Tocar una categoría la activa; tocarla de nuevo la desactiva.
3. Al tocar una prenda se abre su detalle: fotos (con scroll), nombre, descripción, categorías, sexo, **estado** (Nuevo, Semi-nuevo, Buen estado), **unidades**, talla y color(es) mayoritario(s).
4. **Otros producto** es una sección aparte para objetos, con el mismo buscador (nombre y precio máximo), categorías propias con contador y detalle (estado y unidades; sin sexo, talla ni color).
5. **Comprar por WhatsApp** abre el chat con un mensaje ya escrito: producto, talla, color(es), precio, enlace directo y foto. Va al número de WhatsApp asignado a ese producto.

## 2. Para el administrador
Entra a `admin.html` (`https://cesjj09.github.io/Meow_Shophn/admin.html`) con tu correo y contraseña.

### Productos
Botón `+ Nuevo producto` (o `Editar` en la fila). Campos:

| Campo | Qué es | ¿Lo ve el comprador? |
|---|---|---|
| Nombre, Precio, Sexo, Descripción | Datos básicos | Sí |
| Estado del producto | Nuevo, Semi-nuevo o Buen estado | Sí |
| Unidades | «Prenda única» viene marcada (siempre 1). Si la desmarcas, escribes cuántas unidades hay (entero, mínimo 1) | Sí |
| Categorías | Puedes marcar varias | Sí |
| Talla | Primero eliges el tipo: **Alfabética** (lista: <XS, XS, S, M, L, XL, >XL o «Sin talla») o **Numérica** (campo de texto, ej. 38 o 10-12) | Sí |
| Color(es) mayoritario(s) | Separados por coma | Sí |
| Fotos | Hasta 8; con ← → cambias el orden, la primera es la portada | Sí |
| Visible en la tienda | Mostrar u ocultar | — |
| **Vendedor** | Abigail, Luis, Montserrath o Juan (obligatorio) | **No** |
| **Disponibilidad** | Marcada = «No vendido». Desmarcada = «Vendido» | **No** |
| **Número de WhatsApp** | Uno de los números guardados en Ajustes | **No** (se usa al abrir el chat) |
| **Código (SKU)** | Automático (MS-0001…) si lo dejas vacío | **No** |

- **Vendido = oculto:** al desmarcar «No vendido», el producto pasa a **Oculto** automáticamente y deja de verse en la tienda. Si lo vuelves a marcar como «No vendido», recupera la visibilidad que tenía.
- La tabla muestra Vendedor, Estado, Unidades y la situación (Visible / Oculto / Vendido).
- Eliminar es definitivo y también borra sus fotos.

### Categorías
Pestaña `Categorías`: agrega, **edita el nombre** (`Editar nombre`; Enter guarda, Escape cancela) o elimina. Al renombrar, los productos conservan la categoría.

### Otros producto, Categorías 2 y ventas
- **Otros producto** (objetos): mismo formulario que Productos, sin sexo, talla ni color. Código automático `PR-0001…`. Los campos internos (Vendedor, Disponibilidad, Número de WhatsApp, Código) tampoco los ve el comprador. Vendido = oculto, igual que en ropa.
- **Categorías 2**: categorías exclusivas de «Otros producto» (agregar, editar nombre, eliminar).
- **Venta de Ropa** y **Venta de Objeto**: muestran solo lo marcado como «Vendido», con filtro por vendedor, cantidad y total. Se actualizan al abrir la pestaña y tras cada cambio de disponibilidad.

### Ajustes (números de WhatsApp)
Pestaña `Ajustes`: lista de números con **Nombre** y número. Puedes agregar, `Editar` (nombre y número) o eliminar. El primero es el principal: se usa en «Contáctanos» y en productos sin número asignado. Debe quedar al menos uno. Escribe el número con código de país (ej. 504 + 8 dígitos).

### Identificar un pedido
Cuando un cliente te escriba, toca el enlace «Ver producto» del mensaje. Con tu sesión abierta verás el código del producto.

Al terminar, `Cerrar sesión`, sobre todo en equipos compartidos.

## 3. Configuración inicial (una sola vez)
1. En Supabase > **SQL Editor**, ejecuta completo `supabase/schema.sql`. Se puede repetir sin perder datos.
2. En **Authentication > Users**, crea tu usuario administrador (correo + contraseña fuerte).
3. Ejecuta (con tu correo): `insert into public.admins (user_id) select id from auth.users where email = 'TU_CORREO';`
4. En **Authentication > Sign In / Providers > Email**, desactiva "Allow new users to sign up".
5. `js/config.js` ya trae la clave pública (publishable); los números reales se administran desde el panel.
6. GitHub Pages: Settings > Pages > Branch `main` / `/ (root)`.

## 4. Seguridad
**Qué protege el sitio**
- **Claves:** en el navegador solo hay la clave pública (publishable), que está hecha para eso. Lo que protege los datos son las reglas de la base de datos (RLS). La clave `service_role`/secret nunca va en el repo.
- **Base de datos:** solo los usuarios de `admins` pueden escribir. Los visitantes no pueden leer código, vendedor, disponibilidad ni nombre de los números. La función `is_admin` está en un esquema privado, fuera de la API.
- **Validación en el servidor:** la base rechaza nombres con `<` o `>`, precios/unidades fuera de rango, sexo no permitido, más de 8 fotos, fotos que no sean `https://`, tallas y colores demasiado largos o numerosos. Un producto vendido no puede quedar visible.
- **XSS:** todo texto se escapa antes de mostrarse, las URLs de fotos solo pueden ser `https`, y una política CSP bloquea scripts en línea y de otros sitios.
- **HTTPS:** el sitio se redirige a https y la CSP lo exige. Además activa «Enforce HTTPS» en GitHub (ver abajo).
- **Panel de admin:** sin sesión no se ve nada; sin ser admin no se puede leer ni escribir (lo decide la base, no la página). Bloqueo tras 5 intentos fallidos, mensaje de error genérico, cierre automático a los 20 min sin actividad, `noindex` para buscadores y protección contra iframes (clickjacking).
- **Consultas parametrizadas / CSRF:** el sitio solo usa la API de Supabase (nunca arma SQL con texto). La sesión viaja en un encabezado `Authorization`, no en cookies, así que un sitio externo no puede aprovecharla (CSRF no aplica).

**Lo que debes hacer tú**
1. GitHub > Settings > Pages: marca **Enforce HTTPS**.
2. Supabase > Authentication > Sign In / Providers > Email: desactiva **Allow new users to sign up**.
3. «Leaked password protection» de Supabase solo existe en el plan Pro; en el plan gratuito no aparece. Mientras tanto, usa una contraseña larga y única para el administrador.
4. Si algún día se filtra tu contraseña de admin: cámbiala en Supabase > Authentication > Users.
5. Nunca pegues claves `service_role` ni secret en ningún archivo ni chat.

## 5. Rendimiento y comodidad
- Las fotos se ven completas, sin recortes; el espacio sobrante se rellena con el color Burgundy.
- El detalle de cada producto enlaza a «Envíos, devoluciones y reembolsos».
- El sitio recuerda dónde estaba el visitante (filtros, página, producto abierto y posición) hasta **1 hora** en ese mismo dispositivo; pasada la hora empieza desde cero. Solo guarda la posición, ningún dato personal.
- El catálogo y «Otros producto» muestran 20 productos por página; las páginas se crean según el total.
- Las fotos nuevas se suben en WebP (y el logo, carrito y QR están en WebP). Las fotos subidas antes siguen en JPG: se convierten si las vuelves a subir.
- Las lecturas a la base se hacen una sola vez y en paralelo; el panel no repite consultas.
