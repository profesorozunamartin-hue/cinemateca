# Prueba móvil de Películas y Series

Desde la raíz del repositorio, usar Python 3 con aiohttp, pillow y playwright, OpenSSL y un ejecutable de Chromium. El entorno de ensayo debe estar aislado, sin cuentas reales. El navegador usa un perfil efímero, sin sandbox, con los nombres externos bloqueados. Solo se sirven archivos de primer nivel de portal y datos sintéticos por HTTPS en 127.0.0.1. No desplegar el servidor de pruebas.

```sh
export CHROME=/ruta/a/chromium
python -B tests/catalog-pair/run.py cases
python -B tests/catalog-pair/run.py visual
python -B tests/catalog-pair/run.py posters
DELAY=30 python -B tests/catalog-pair/run.py
node --test tests/ok-catalog.test.mjs
```

La primera orden de Python prueba llegadas tardías de Anime, enlaces y recuperación. La segunda recorre las dos direcciones. Se excluyen los dos primeros cambios de preparación del cálculo de latencia. El reloj empieza en el clic generado por el toque e incluye la comprobación HTTP de acceso. Termina en el primer fotograma en que una tarjeta visible recibe eventos en su centro. La demora del servidor es 55 ms por solicitud. El primer número junto al recuento de elementos corresponde al heap JS estimado, que no incluye toda la memoria de imágenes o procesos.

Una sola vista adicional se crea bajo demanda. La vista oculta queda inerte. La navegación de cuentas, detalles y reproductores sigue en el documento superior. La URL y el historial deben coincidir con la vista. El servidor sigue siendo responsable de autorizar el acceso. Los teléfonos con ahorro de datos, hasta 2 GB informados o sin soporte para inert conservan el flujo HTML. En PC, TV y aplicaciones nativas se mantiene la ruta tradicional.

Quedan fuera de este ensayo los proveedores y cuentas reales, la PWA instalada, Safari, mandos y la representación física en pantalla. Los resultados locales no autorizan el despliegue.

La prueba posters intercepta las miniaturas de TMDB en el navegador y sirve imágenes de prueba. Comprueba las tarjetas visibles, las dos siguientes con conexión normal, el ahorro de datos, el regreso a la posición inicial, la recarga desde IndexedDB y la liberación de URL temporales. La primera ficha de Series usa otro proveedor y queda fuera del recuento. BASE=1 permite medir la versión anterior sin exigirle la nueva anticipación.
