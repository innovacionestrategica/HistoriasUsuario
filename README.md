# Gestor de historias de usuario del CFIA

El equipo de cada proyecto puede registrar historias de usuario, acordar sus criterios de aceptación, vincular diseños y consultar el historial de los cambios.

[Abrir el gestor](https://historias-usuario-cfia-cpic.innovacion-c-2190.chatgpt.site/)

## Acceso y perfiles

La portada consulta la configuración vigente de Supabase. Cuando el proveedor está activo, **Continuar con Google** abre el acceso de Google. Con las altas habilitadas, el primer ingreso crea la cuenta. La persona revisa su nombre y apellidos y selecciona su departamento en **Mi perfil**. Puede crear un proyecto propio o compartir su ID de integrante con el Product Owner de otro proyecto. **Ingresar con correo** está disponible para las cuentas que ya tienen contraseña.

Supabase Auth gestiona las identidades. El alta crea un perfil vinculado al identificador de la cuenta. Los permisos se asignan por proyecto mediante las políticas de acceso de PostgreSQL.

## Configurar Google

1. En Google Auth Platform, selecciona el proyecto del gestor, configura la audiencia prevista y crea o selecciona un cliente OAuth de tipo **Aplicación web**. Registra el origen HTTPS del sitio. En **URI de redireccionamiento autorizados** agrega el retorno que muestra Supabase para este proyecto, `https://wyqdrzivjjwjdzaipmqo.supabase.co/auth/v1/callback`.
2. En [los proveedores de autenticación del gestor](https://supabase.com/dashboard/project/wyqdrzivjjwjdzaipmqo/auth/providers), abre **Google**, habilita el proveedor y guarda allí el ID y el secreto del cliente. Verifica que las altas de usuarios estén habilitadas. Si el cliente de Google usa una audiencia de prueba, agrega las cuentas autorizadas en Google Auth Platform.
3. En **Authentication → URL Configuration**, establece la **Site URL** del entorno desplegado. Para el sitio actual, permite el retorno exacto `https://historias-usuario-cfia-cpic.innovacion-c-2190.chatgpt.site/`. Si habilitas GitHub Pages, agrega también su URL con la subcarpeta y la barra final. En desarrollo, agrega la URL local exacta del servidor.
4. Abre el sitio en una ventana privada y pulsa **Continuar con Google**. Con una cuenta nueva, completa el perfil. Cierra la sesión y vuelve a entrar con la misma cuenta para comprobar que conserva su ID y sus proyectos.

El navegador usa PKCE y la clave publicable de Supabase. El secreto OAuth de Google se configura exclusivamente en el panel del proveedor. [Guía de Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## Desarrollo y publicación

Con Node.js 22.12 o posterior, instala las dependencias con `npm ci`. Copia `.env.example` a `.env.local`, completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` y ejecuta `npm run dev`. Usa `npm test` para comprobar el flujo de acceso y `npm run build` para validar TypeScript y generar `dist/`.

El sitio publicado usa el proyecto existente. Para preparar una base nueva, consulta el [esquema de datos](base/Esquema_historias_Supabase.sql) y el [diagrama de relaciones](base/Modelo_ER_historias_de_usuario.pdf).

El flujo de GitHub Pages compila y publica cuando el repositorio tiene definidas las dos variables públicas y **Settings → Pages → GitHub Actions** está habilitado. También puede iniciarse manualmente. El directorio `dist/` se puede servir en otro alojamiento HTTPS.
