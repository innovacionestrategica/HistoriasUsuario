# Pruebas del Gestor de historias de usuario del CFIA

## Versión publicada el 11 de diciembre de 2026

| Comprobación | Resultado observado |
| --- | --- |
| Acceso público | La portada de la aplicación, el repositorio y el diagrama de datos abrieron sin iniciar sesión. |
| Caso de evaluación | En el proyecto App CFIA · Carné digital, HU-2 corresponde a «Consultar mi carné digital» y contiene CA-1. El proyecto tiene participantes con los roles Product Owner y Scrum Máster. |
| Navegación de escritorio | Con datos de prueba en navegador se comprobó la búsqueda, la limpieza de filtros, el acceso a las seis secciones y el regreso del criterio a su historia y de la historia a la lista. |
| Navegación móvil | Se revisó la interfaz a 320 y 390 píxeles de ancho. El selector permitió cambiar de sección y los filtros de historias quedaron plegados al entrar. |
| Pruebas automatizadas | El comando `npm test` ejecutó cinco pruebas de acceso y retorno. Las cinco pasaron. Las pruebas cubren selección del método de acceso, retorno, cancelación y recuperación de una ficha protegida. |

[Versión del código](https://github.com/innovacionestrategica/HistoriasUsuario/commit/7bec3c70c9e45fad85eec7430f98ad0934d3d75b) · [Pruebas automatizadas](https://github.com/innovacionestrategica/HistoriasUsuario/blob/7bec3c70c9e45fad85eec7430f98ad0934d3d75b/tests/auth-return.test.mjs) · [Diagrama entidad-relación](https://github.com/innovacionestrategica/HistoriasUsuario/blob/7bec3c70c9e45fad85eec7430f98ad0934d3d75b/base/Modelo_ER_historias_de_usuario.pdf)

## Ensayo funcional registrado el 9 de diciembre de 2026

En dos sesiones con las cuentas de evaluación, el Product Owner creó la historia HU-3 y el criterio CA-2. El Scrum Máster intentó modificar el título y el sistema denegó el cambio. A continuación actualizó la estimación de 3 a 5 puntos y registró una nota. El criterio pudo consultarse desde la otra sesión y el historial identificó al Scrum Máster. La consulta de verificación del ensayo devolvió nueve controles correctos. Estos resultados corresponden a aquel ensayo con datos ficticios.

## Recorrido que puede repetir el docente

1. Abrir el sitio y seleccionar **Ingresar con correo**. Usar la cuenta Product Owner facilitada por la persona estudiante.
2. Abrir **App CFIA · Carné digital**. Buscar **CA-1** en **Historias**, abrirlo y regresar a **HU-2**. Desde la ficha se pueden consultar los criterios, el diseño asociado y el historial.
3. Para comprobar la colaboración con registros propios, crear una historia con una estimación inicial y agregar un criterio. Abrir otra sesión como Scrum Máster, ajustar la estimación y guardar.
4. Recargar la primera sesión y consultar el historial de esa historia para comparar los valores e identificar quién realizó el cambio.

[Registro de uso de Codex](uso-codex.md) · [Aplicación](https://historias-usuario-cfia-cpic.innovacion-c-2190.chatgpt.site/)
