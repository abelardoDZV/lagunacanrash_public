# Laguna Canrash Public

Sitio estático de Laguna Canrash, versión 2. Conserva la información,
fotografías, rutas, servicios y contactos del sitio existente.

## Desarrollo

Desde la raíz del worktree, instalar las dependencias y generar los estilos:

```bash
npm ci
npm run build
```

`assets/css/site-source.css` es la fuente de estilos y `tailwind.config.cjs`
define el tema y los archivos que analiza Tailwind. El resultado
`assets/css/site.css` se versiona y se sirve como archivo estático en el VPS.
Regenerarlo al modificar la fuente,
la configuración o las clases de HTML y JavaScript. `assets/css/carta.css`
contiene los estilos independientes del visor de carta.

Para revisar desde la VPN, consultar la IPv4 actual de `tailscale0` y usarla
en lugar de `DIRECCION_TAILSCALE`:

```bash
ip -4 addr show tailscale0
python3 -m http.server 8080 --bind DIRECCION_TAILSCALE
```

Abrir esa dirección con el puerto 8080. El servidor debe iniciarse desde la
raíz del worktree de Public; las páginas son `index.html` y `carta.html`.
La compilación y la vista previa no publican cambios.

## Privacidad de la atención por WhatsApp

`privacidad.html` contiene la política de privacidad de Laguna
Canrash Admin para la atención compartida por WhatsApp. Incluye el responsable,
los datos y fines de la atención, proveedores, conservación de conversaciones
durante 12 meses desde el último mensaje y solicitudes de acceso, corrección
y eliminación al número del restaurante. La portada enlaza la página y el
sitemap incluye su dirección. El documento funciona sin JavaScript y utiliza
estilos propios para apariencia clara, oscura e impresión.

La página se sirve desde el VPS en
`https://lagunacanrash.com/privacidad.html`. Publicarla no habilita
la recepción de mensajes ni crea la bandeja del Admin. Antes de usar la URL en
Meta hay que comprobar que responde sin autenticación.
La retención y la eliminación descritas deben implementarse también en Admin
antes de activar su almacenamiento de conversaciones. Los registros de reservas
y comprobantes son independientes. Actualizar esta política si cambian el
responsable, los proveedores, el canal de solicitudes o el uso de los datos.

Verificación local: documento y recursos accesibles sin sesión ni JavaScript;
sin desbordamiento ni solapamiento de cabecera a 320, 820 y 1440 px, en claro
y oscuro; navegación de teclado al contenido, enlaces locales y sitemap
comprobados. La página no solicita datos ni envía mensajes.

Referencias para la revisión del contenido:
[deber de informar de la ANPD](https://cdn.www.gob.pe/uploads/document/file/4566447/Gui%CC%81a%20pra%CC%81ctica%20para%20la%20observancia%20del%20%C2%ABDeber%20de%20Informar%C2%BB.pdf)
y [política de WhatsApp](https://www.whatsapp.com/legal/privacy-policy).

## Despliegue automático

Cada push a `main` ejecuta [Sitio público](.github/workflows/public.yml).
También se puede repetir desde Actions sobre `main`. El primer trabajo compila
el CSS y comprueba que coincida con el versionado, valida las imágenes y el
JavaScript y ejecuta las pruebas del sitio y del despliegue. El segundo trabajo
usa el entorno `public-vps`, limitado a la rama `main`. GitHub Pages está desactivado.

El VPS recibe únicamente el SHA. El [instalador](scripts/deploy-public.sh)
comprueba la punta de `main`, obtiene el código desde GitHub con una cuenta local
sin privilegios y prepara una revisión completa en
`/opt/lagunacanrash-public/releases/<SHA>`. Rechaza enlaces simbólicos y evita
mezclar archivos de revisiones distintas. Para ahorrar espacio, rsync reutiliza
los archivos idénticos mediante enlaces físicos. Solo cambia el servicio `public`.
La comprobación compara los archivos de portada, carta, privacidad, Movilidades
y los recursos de la carta con lo servido por HTTPS. Si falla la activación o
la comprobación, se restaura la referencia anterior y el trabajo indica error.

Para diagnosticar una entrega, revisar el trabajo de Actions, `release.env`
y la salud del servicio. Antes de activar otra revisión se guarda la referencia
en `history/before-<SHA>.env`. Para revertir de manera permanente, revertir el
cambio en `main`. La recuperación manual y el Compose se describen en
[la guía del VPS](https://github.com/abelardoDZV/vps-deploy#sitio-público).
Los cambios de platos y precios siguen llegando desde Admin sin despliegue.

### Configuración del VPS

Sobre la instalación de Compose existente, crear una vez el usuario de sistema
`canrash-public` sin inicio de sesión y con directorio propio en
`/var/lib/canrash-public`. Inicializar con ese usuario un repositorio bare en
`/var/lib/canrash-public/repo.git`. Crear `history` y `releases` bajo
`/opt/lagunacanrash-public`, propiedad de root. Instalar la copia revisada de
`scripts/deploy-public.sh` en `/usr/local/sbin/canrash-public-deploy` como
root con modo 0755. Actualizar esa copia por separado cuando cambie el instalador.

Usar una clave SSH exclusiva. En `authorized_keys` de root anteponer
`restrict,command="/usr/local/sbin/canrash-public-deploy"` a su clave pública.
Guardar la privada como secreto `PUBLIC_DEPLOY_KEY` del entorno. Configurar
`PUBLIC_VPS_HOST` con el host y `PUBLIC_KNOWN_HOSTS` con la entrada completa
de la clave del servidor verificada por un canal independiente. Las pruebas
locales con `bash tests/deploy-public.sh` usan Git local y simulan Compose y HTTPS.

## Carta para clientes

La sección `index.html#carta` y la página `carta.html` muestran la carta como
contenido de la página, sin iframe ni desplazamiento interno. Ambas usan
`assets/js/menu.js` y la composición de clientes de Admin, adaptada en
`assets/css/customer-menu.css`; mantenerla coordinada con `CustomerMenu` y
`customer-documents.css` de Admin cuando cambie ese formato.

Los datos proceden de `https://admin.lagunacanrash.com/carta/carta_api`, sin
credenciales ni caché. Se conservan las categorías, el orden de las filas,
los platos repetidos, los precios y la anticipación recibidos. La carta permanece
en español y con el mismo fondo claro en ambos temas. Se actualiza cada minuto
mientras la página está visible y al volver a ella. Si falla una actualización,
se conserva la última lectura con aviso; si falla la primera carga, se ofrece
reintentar. Sin JavaScript se indica cómo habilitarlo y el contacto de WhatsApp.
No se muestran enlaces al dominio de Admin, tampoco en los mensajes de error.

Los platos con «ceviche» o «cebiche» en el nombre, incluido el dúo, indican
1 hora y 30 minutos de anticipación por la cocción del camote y el choclo.
Si la API indica días de anticipación, se conserva ese plazo para esa fila.

«Copiar Carta» genera el PNG del documento a doble resolución para pegarlo en
WhatsApp. Si el portapapeles de imágenes no está disponible, abre la vista
previa para copiar o descargar. El generador se carga al usar el botón.
`assets/vendor/html2canvas-1.4.1.min.js` y su licencia proceden de la distribución
de `html2canvas@1.4.1` en npm, la misma versión que usa Admin.

La API debe permitir los orígenes públicos por CORS; este contrato ya existe
en Admin. Public no accede a la base de datos ni usa el archivo histórico
`assets/data/carta.json`. La opción del sitio se entrega desde Public de forma
independiente de la ruta `/carta/publica` de Admin.
La versión estática se publica con el [despliegue automático](#despliegue-automático).

Verificación local del 2026-11-07: compilación y sintaxis JavaScript correctas;
las dos páginas comprobadas a 320, 390, 820, 1024 y 1440 px, en ambos temas,
sin desbordamiento horizontal ni scroll vertical interno en la carta.
Con API simulada se comprobaron filas repetidas, anticipación, precios, texto
seguro, error inicial, reintento, respuesta incompleta, conservación de la última
lectura, recuperación y acceso sin JavaScript. Con los archivos locales servidos
bajo ambos orígenes públicos en el navegador se verificaron el CORS real de
Admin, sus 21 filas vigentes y la copia del teléfono. La comprobación se hizo
con archivos locales.

## Contenido y verificaciones

El sitio mantiene español e inglés mediante `assets/js/i18n.js`; la carta
original permanece en español y conserva su presentación. La galería usa
`assets/data/images.json` y `assets/data/image-variants.json`. Las fotos con
botes son decorativas: no se ofrecen paseos en bote. Las consultas y reservas
se coordinan por WhatsApp; el sitio no confirma disponibilidad.

```bash
node --check assets/js/site.js
node --check assets/js/i18n.js
node --check assets/js/visit.js
node --check assets/js/menu.js
npm run images:validate
```

Revisar también navegación móvil, cambio de idioma, galería y carta en celular,
tablet y escritorio. Horarios, tarifas de servicios y venta mayorista conservan
los datos existentes; esta versión no incorpora una consulta de disponibilidad
ni una actualización automática de esos valores.

## Revisión de la versión 2

La carta y las cuatro rutas aparecen después de la portada. Los detalles del
camino, ambientes, seguridad e historia se pueden desplegar; los precios y
acciones de consulta permanecen visibles. Hospedaje y estacionamiento tienen mensajes
propios de WhatsApp. La capacidad del estacionamiento no se presenta como disponibilidad
actual.

Las imágenes usan variantes existentes con `srcset`, `sizes` y dimensiones
explícitas. Los vídeos tienen controles nativos y `preload="none"`: se reproducen
por decisión del visitante. Las fuentes se sirven localmente desde
`assets/fonts/`, con sus licencias originales y procedencia en `sources.json`.
La carta conserva la composición para clientes de Admin.

La navegación mantiene enlaces con fragmento y mueve el foco al destino. Los
filtros de galería son botones con estado, el recuento se anuncia y el visor
devuelve el foco al cerrar. El cambio de idioma funciona incluso si el navegador
bloquea el almacenamiento local. El contenido no depende de animaciones de
entrada para hacerse visible.

La galería comienza con una selección variada de fotografías. Su visor permite
deslizar horizontalmente, muestra la posición dentro del filtro elegido y ofrece
un reintento cuando falla una imagen. Una miniatura fallida conserva su posición
para evitar duplicados al cargar más fotos.

La sección de contacto prepara una consulta de restaurante con fecha y número
de personas opcionales. `assets/js/visit.js` valida la fecha según el día de Perú
y permite solo cantidades enteras positivas. Al continuar, el formulario abre
WhatsApp con el texto preparado: no envía mensajes automáticamente, no almacena
los datos y no confirma reservas. Sin JavaScript mantiene una consulta genérica.
El acceso flotante se oculta mientras están visibles la carta o esta sección.

Verificación del 2026-10-23: navegación y carta sin desbordamiento entre 320 y
1440 px, en apariencia clara y oscura del navegador; comparación visual idéntica
del documento incrustado con Admin al mismo ancho; teclado, galería, idiomas y
consultas comprobados. Axe no encontró infracciones en Public a 390 y 1440 px
con los desplegables abiertos; esto no certifica el iframe de Admin ni sustituye
la revisión manual. Los vídeos no hicieron solicitudes MP4 antes de pulsar Play
y ambos se reprodujeron correctamente después. Las medidas se hicieron en el
servidor local, no representan rendimiento real de producción.

La última revisión comprobó los nuevos bloques en 14 combinaciones de ancho y
apariencia (320–1440 px), sin desbordamientos ni infracciones de Axe en contacto,
consulta y reseñas a 390 y 1440 px. El formulario se verificó vacío, con datos,
con valores inválidos y al cambiar entre español e inglés, sin enviar consultas.
El visor se probó con teclado, gestos, fallos de carga y recuperación.

Referencias de la revisión: [contraste de WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html),
[foco visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
y [carga de vídeos de web.dev](https://web.dev/articles/lazy-loading-video).

## Videos del sitio

Los videos del camino y del pastor se sirven sin pista de audio y con el atributo
`muted`. Conservan los controles de reproducción, pero el cliente no puede activar
sonido porque los archivos no contienen audio. Sus URL incluyen una versión para
evitar reutilizar las copias anteriores con sonido. Los recursos de música para
la TV se conservan independientemente.

## Precios de trucha por kilo

La sección `#mayor` conserva los cuatro intervalos y consulta
`https://admin.lagunacanrash.com/carta/precios-trucha_api` mediante
`assets/js/trout-prices.js`, sin cookies. Los precios se editan en Admin,
en la tarjeta «Precio de trucha por kilo» de Carta; no se duplican en HTML.
Se actualizan cada minuto mientras la página esté visible y al volver a ella.
Una respuesta incompleta o un fallo conserva la última lectura y muestra aviso;
sin primera lectura se invita a consultar por WhatsApp. Los intervalos y el resto
de la sección mantienen la traducción ES/EN.

Publicar primero Admin con la migración `c0e2a4f6b8d1` autorizada y aplicada;
después desplegar y verificar Public en el VPS.
Pruebas de consulta y actualización: `node --test tests/trout-prices.test.cjs`.
## Vista del estacionamiento para clientes

`/estacionamiento/` recibe desde Admin un enlace personal por ingreso. El
token va en el fragmento de la URL y se envía por POST al backend sin
cookies. La página muestra la hora de Perú y la antigüedad de la última
foto junto con la hora prevista para la próxima captura y los minutos
restantes. La cuenta regresiva también aparece mientras se espera la primera
foto. Al llegar la hora programada se indica que la actualización está
pendiente hasta recibir la siguiente respuesta. La página recalcula los
minutos localmente, consulta cada minuto con la pestaña visible y al volver
a ella, y retira la foto al vencer el enlace.
Admin decide cuándo hay una foto vigente y corta el acceso tras la salida.
La página no se incluye en la navegación ni en el mapa del sitio.

Tras una respuesta válida, la página visible informa de su apertura por
`POST /api/public/v1/estacionamiento/foto/uso`. Genera un identificador
aleatorio de 16 bytes por carga y lo reutiliza al volver a la pestaña,
actualizar la foto o reintentar. Al cargar la imagen informa también de
`capturada_en`. La confirmación de uso es independiente de la consulta de
la foto y no requiere cookies ni almacenamiento local.

Instalar primero Admin con la migración `b87a0ce462d3`. Las páginas anteriores
siguen mostrando fotos sin registrar aperturas.
`node --test tests/estacionamiento.test.cjs` verifica la consulta, el registro
de uso y la retirada de la foto con respuestas simuladas.

## Movilidades inscritas

El chat de Admin comparte manualmente `/movilidades/#<token>` durante siete
días. La página ES/EN no aparece en el menú ni en el sitemap. Envía el
fragmento únicamente en el cuerpo de un POST JSON sin cookies a
`https://clientes.lagunacanrash.com/api/public/v1/transportistas/movilidades`.
La lista muestra las capacidades y referencias temporales. Al pulsar WhatsApp
se consulta la referencia elegida y se abre el borrador del conductor. Si el
enlace ya no sirve, el cliente puede pedir otro por WhatsApp.

Instalar la API de Admin y la revisión `e3ac9724bd16` antes de usar el flujo.
El paquete de Public incluye `movilidades/`, los archivos de `assets/` y
`privacidad.html`. La hoja de estilos del directorio es independiente.
Ejecutar `node --test tests/movilidades.test.cjs` para comprobar los estados
del enlace, la consulta y la apertura manual de WhatsApp.
