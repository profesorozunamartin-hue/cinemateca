# CineMATE TV · Prueba de 500 cuentas

Este módulo agrupa consultas de la aplicación con identificador CineMATE-TV. El navegador de escritorio y la aplicación móvil siguen consultando el servicio habitual. La capacidad real depende de Apps Script, R2, Cloudflare y los proveedores de video.

## Activación gradual

1. Ejecutar desde la raíz `node --test tests/*.test.mjs`. El ensayo usa cuentas sintéticas, almacenamiento en memoria y el código del servicio de cuentas. No verifica tiempos de Internet, cuotas ni video real.
2. Mantener `CM_TV_BATCH` desactivado al publicar Pages. Actualizar la implementación existente de Apps Script de Cuentas con `apps-script/accounts/Code.gs`. Conservar su URL, las propiedades y la hoja. Verificar primero una cuenta de prueba.
3. Publicar el Worker privado desde `workers/tv-accounts` con su configuración Wrangler. Usar la misma cuenta Cloudflare y configurar mediante secretos `CINEMATE_ACCOUNTS_URL` y `CINEMATE_ACCOUNTS_SECRET` del entorno correspondiente. No guardar valores en Git. No asignar rutas públicas. Separar prueba y producción.
4. En Pages, vincular `TV_ACCOUNTS` a la clase `TVAccounts` del Worker correspondiente. Habilitar `CM_TV_BATCH=1` solo en el entorno de prueba y volver a desplegar Pages. Comprobar inicio, perfil, reproducción, salida, suspensión y retiro de dispositivo.
5. Con aprobación para pruebas reales, aumentar gradualmente la carga a 10, 50, 100, 250 y 500 cuentas ya activas. Medir picos de entrada y uso sostenido por separado. Controlar errores, percentil 95 de latencia, consumo de solicitudes, tiempo al primer cuadro y cortes por proveedor. Interrumpir la subida si hay saturación o regresiones. Habilitar en producción únicamente con autorización y tras revisar las métricas.

## Límites y recuperación

- El alta inicial de cuentas pendientes sigue registrando cada usuario en Google y actualizando el registro de suscripciones. Preparar las altas en grupos antes de un evento. Los límites por IP y cuenta permanecen vigentes.
- Cada envío incluye hasta 100 operaciones. Se procesan hasta dos envíos en paralelo y se limita la espera. No hay reintentos automáticos de escritura si Google no responde.
- En los registros del Worker, revisar `tv_accounts_full`, `tv_accounts_expired`, `tv_accounts_slow_or_failed` y `tv_accounts_batch_unavailable`. Los registros de aplicación incluyen solo cifras. No habilitar captura de cuerpos, cabeceras ni cookies.
- Para volver al flujo individual, desactivar `CM_TV_BATCH` en Pages y volver a desplegar. Hacerlo antes de revertir Apps Script o retirar el vínculo. Mantener el control de suscripciones y dispositivos habilitado.
