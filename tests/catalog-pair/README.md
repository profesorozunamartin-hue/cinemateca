# Prueba móvil de Películas y Series

Desde la raíz del repositorio, usar Python 3 con aiohttp, pillow y playwright, OpenSSL y un ejecutable de Chromium. El entorno de ensayo debe estar aislado, sin cuentas reales. El navegador usa un perfil efímero, sin sandbox, con los nombres externos bloqueados. Solo se sirven archivos de primer nivel de portal y datos sintéticos por HTTPS en 127.0.0.1. No desplegar el servidor de pruebas.

```sh
export CHROME=/ruta/a/chromium
python -B tests/catalog-pair/run.py cases
python -B tests/catalog-pair/run.py sections
python -B tests/catalog-pair/run.py visual
python -B tests/catalog-pair/run.py posters
DELAY=30 python -B tests/catalog-pair/run.py
node --test tests/ok-catalog.test.mjs
```

La prueba cases cubre llegadas tardías de Anime, enlaces y recuperación. La orden sin argumentos recorre las dos direcciones. Se excluyen los dos primeros cambios de preparación del cálculo de latencia. El reloj empieza en el clic generado por el toque e incluye la comprobación HTTP de acceso. Termina en el primer fotograma en que una tarjeta visible recibe eventos en su centro. La demora del servidor es 55 ms por solicitud. El primer número junto al recuento de elementos corresponde al heap JS estimado, que no incluye toda la memoria de imágenes o procesos.

Se conserva la página inicial y se crean hasta dos vistas adicionales bajo demanda, una en el modo liviano. Se descarta primero la vista oculta menos reciente. La vista oculta queda inerte. La navegación de cuentas, detalles y reproductores sigue en el documento superior. La URL y el historial deben coincidir con la vista. El servidor sigue siendo responsable de autorizar el acceso. Los teléfonos con ahorro de datos, hasta 2 GB informados o sin soporte para inert conservan el flujo HTML. En PC, TV y aplicaciones nativas se mantiene la ruta tradicional.

Quedan fuera de este ensayo los proveedores y cuentas reales, la PWA instalada, Safari, mandos y la representación física en pantalla. Los resultados locales no autorizan el despliegue.

La prueba posters intercepta las miniaturas de TMDB en el navegador y sirve imágenes de prueba. Comprueba las tarjetas visibles, las dos siguientes con conexión normal, el ahorro de datos, el regreso a la posición inicial, la recarga desde IndexedDB y la liberación de URL temporales. La primera ficha de Series usa otro proveedor y queda fuera del recuento. BASE=1 permite medir la versión anterior sin exigirle la nueva anticipación.

La prueba sections recorre Inicio, Películas, Series, Infantil, Música y Documentales. Usa 50 cambios con las tres primeras vistas preparadas y verifica posición al regresar, límites de documentos, historial tras descartar vistas, salida a fichas, búsqueda general, presentación y pulsaciones rápidas. Los tiempos miden hasta la detección de la fila en un fotograma y no incluyen la decodificación completa. No se mantienen juegos, lectores, radios ni reproductores en esta caché. Los dispositivos con poca memoria pueden volver a la navegación HTML cuando no queda una vista inactiva para descartar.
