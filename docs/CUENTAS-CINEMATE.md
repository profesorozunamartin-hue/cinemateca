# CineMATE — Cuentas opcionales y Mis pelis

## Estado
Código en rama `cinemate-cuentas`. El catálogo y la administración de películas permanecen en su proyecto Apps Script actual. No ejecutar setup ni reemplazar Code.gs del catálogo. La reproducción pública permanece disponible sin registro. El nuevo módulo no aparece mientras no se configure su API.

## 1. Proyecto independiente de Google
1. Iniciar sesión en https://script.google.com/ como martinozuna.autor@gmail.com y crear un proyecto nuevo llamado CineMATE Cuentas.
2. Copiar el archivo `apps-script/accounts/Code.gs` en su editor. No copiarlo sobre el proyecto existente.
3. En Configuración del proyecto > Propiedades de la secuencia de comandos, crear:
   - PROXY_SECRET: secreto aleatorio de 32 bytes, Base64.
   - PASSWORD_PEPPER: otro secreto aleatorio independiente de 32 bytes, Base64. No cambiarlo después de activar las cuentas sin una migración.
   - ADMIN_KEY: la misma clave privada de Administración del portal, nunca incluirla en GitHub o en el código cliente.
   - PUBLIC_ORIGIN: URL HTTPS de la vista previa de CineMATE (si se prueba una rama, debe ser un subdominio de cinemateca.pages.dev). Para producción, https://cinemateca.pages.dev.
   Para generar cada secreto, ejecutar localmente en PowerShell:
   ```powershell
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $b = New-Object byte[] 32
   $rng.GetBytes($b)
   [Convert]::ToBase64String($b)
   $rng.Dispose()
   ```
   Guardarlos en un lugar seguro; no enviarlos por chat.
4. Ejecutar `setupCineMATEAccounts` y autorizar. Se crea una nueva planilla privada con Usuarios, Sesiones, Enlaces, MisPelis, Incidencias y Actividad. La planilla anterior no se altera. No compartir públicamente esta planilla.
5. Implementar > Nueva implementación > Aplicación web. Ejecutar como Yo y permitir acceso a Cualquier persona. Copiar la URL /exec. Aunque la aplicación acepta solicitudes HTTP, las operaciones requieren el secreto del proxy.

## 2. Cloudflare Pages
En el proyecto existente cinemateca, configurar las variables del entorno de vista previa de la rama:
- CINEMATE_ACCOUNTS_URL: URL /exec del NUEVO proyecto.
- CINEMATE_ACCOUNTS_SECRET: valor de PROXY_SECRET, como secreto.
No modificar la URL del catálogo, su planilla, ni las variables existentes. Desplegar la rama de prueba. Después de validar, repetir las variables para producción y cambiar PUBLIC_ORIGIN a la URL pública. Solo entonces integrar la rama con main.

## 3. Pruebas antes de publicar
- En incógnito: abrir catálogo, mover carrusel, seleccionar película y reproducir sin cuenta; buscar y filtrar por géneros.
- En una cuenta de prueba: registro, recepción de correo desde la cuenta elegida, verificación, inicio de sesión, cerrar y volver a abrir, favoritos y listado con carátulas, historial de selección, recomendaciones por género.
- Recuperación: solicitar correo, cambiar contraseña, comprobar que el enlace no puede reutilizarse y la contraseña anterior ya no funciona.
- En móvil y escritorio: confirmar que Mis pelis aparece sin alterar el carrusel.
- Sin iniciar sesión: informar de un problema; desde Administración > Comunidad CineMATE comprobar título y enlace, resolver y reabrir.
- Administrador: crear invitación, desactivar cuenta y comprobar revocación de sesión.
- Revisar límites de correo y protección contra abuso antes de invitar al público. El sistema usa límites por cliente/cuenta y cuota diaria de MailApp; Google Sheets es una primera etapa para una comunidad pequeña.
- No se registran reproducciones completas ni la posición del vídeo. Las estadísticas de actividad y selección corresponden a cuentas registradas; no se rastrea al visitante anónimo.
- La autenticación deriva el verificador con PBKDF2 en el navegador y HMAC privado en el backend. Los tokens se guardan como digests, la sesión usa una cookie HttpOnly y los enlaces de recuperación son de un solo uso. Realizar una revisión de seguridad y pruebas reales antes de abrir el registro público.

## 4. Aplicaciones Android
La API y el catálogo centralizado permiten reutilizar el sitio en una aplicación nativa con WebView. La construcción, firma y pruebas del APK de celular/tablet y la variante Android TV siguen pendientes. El catálogo y funciones web se actualizarán centralmente; las modificaciones nativas o de seguridad requerirán una nueva versión del APK.
