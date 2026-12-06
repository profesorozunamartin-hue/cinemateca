# CINEMATECA v1

Cine clásico a demanda, catálogo privado y programación orientativa. Cloudflare Pages gratuito; sin R2 ni servicios de pago.

## Instalar primero
1. En la cuenta Google con espacio libre, crear un proyecto independiente en https://script.google.com/.
2. Pegar apps-script/Code.gs en el editor y guardar. Ejecutar setup y autorizar. El registro muestra enlaces de carpetas y hoja de administración. No repetir manualmente la creación.
3. Implementar > Nueva implementación > Aplicación web. Ejecutar como Yo; acceso Cualquier persona (si está disponible). Copiar URL /exec. Verificar en incógnito que devuelve un catálogo vacío sin iniciar sesión.
4. Colocar esa URL en portal/config.js (apiUrl). No incluir credenciales.

## Publicar interfaz
Conectar este repositorio a Cloudflare Pages. Rama main, sin framework ni comando de compilación, directorio de salida portal (raíz del proyecto: repositorio). No publicar la carpeta apps-script. Integrar el enlace del nuevo sitio en el diario cuando funcione.

## Películas
Subir videos autorizados a CINEMATECA/Películas, ejecutar importDrive desde el editor. Completar metadatos (licencia y fuente opcionales), compartir individualmente los archivos como lector con enlace y marcar published. La importación no altera permisos ni publica. Para agregar fichas manualmente completar una fila nueva con ID único; las columnas se describen en Instrucciones. validateCatalog revisa estructura y enlaces, no verifica licencias reales.
Proveedores: drive (enlace de archivo), archive (details o MP4/WebM directo), mega (file o embed con clave de enlace público), dropbox (enlace compartido), okru (https://ok.ru/video/ID o https://ok.ru/videoembed/ID). Se necesitan archivos autorizados para difusión. No publicar secretos en el catálogo. El vencimiento oculta la ficha, no elimina el archivo.

La programación orientativa calcula la película correspondiente a la hora UTC; solo los archivos directos intentan iniciar en el minuto previsto. No es una señal continua y no cambia automáticamente de película. Los proveedores pueden limitar transferencias, inicio de sesión y reproducción embebida. Probar anónimamente en móvil y escritorio antes de anunciar. Catálogo vacío de fábrica.

## Actualización de proveedores
Reemplazar Code.gs en el proyecto existente, guardar, ejecutar upgradeProviders y editar la implementación web existente con una versión nueva para conservar la URL. No crear otra base de datos ni modificar config.js. OK.ru utiliza exclusivamente el reproductor oficial y requiere autorización para publicar el contenido.

## Carátulas propias (CineMATE)
El panel admite URL o archivo JPEG, PNG o WebP. El navegador reduce el lado mayor a 1200 px y convierte a JPEG. Al guardar la ficha, Apps Script almacena el archivo en la carpeta Afiches existente, sin cambiar su permiso de Drive; la ruta /api/poster sirve solo imágenes de fichas publicadas. Las imágenes anteriores permanecen en Drive. Para habilitar, reemplazar Code.gs y actualizar la versión de la implementación web existente (misma URL /exec). No ejecutar setup si ya existe la carpeta.

## Cubierta opcional del reproductor
Actualizar Code.gs en la implementación existente de Apps Script. No ejecutar setup: la columna playerCover se añade al guardar una ficha, sin desplazar las anteriores. La opción comienza desactivada; habilitar individualmente desde Administración. El proveedor externo conserva sus controles, restricciones y publicidad. El inicio automático depende del proveedor y navegador.
