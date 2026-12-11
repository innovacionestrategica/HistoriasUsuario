# Uso de Codex en el Gestor de historias de usuario del CFIA

El gestor permite a los equipos que desarrollan servicios digitales del CFIA definir historias, acordar criterios de aceptación y consultar quién cambió una estimación. El caso de evaluación es el carné digital de la persona colegiada.

## Una decisión de producto y su comprobación

El 9 de diciembre de 2026 se documentó la instrucción «Solo el product owner puede crear y editar las historias» y la aclaración posterior sobre estimaciones y notas. La decisión fue reservar la definición de la historia al Product Owner y permitir al Scrum Máster y al Desarrollador ajustar las estimaciones y las notas.

Codex implementó los controles en la base de datos y adaptó los formularios al rol. En el ensayo con la historia HU-3, el intento de cambiar el título con la cuenta de Scrum Máster fue denegado. La misma cuenta pudo cambiar la estimación de 3 a 5 puntos y el historial identificó al responsable. [Formulario por rol](https://github.com/innovacionestrategica/HistoriasUsuario/blob/7bec3c70c9e45fad85eec7430f98ad0934d3d75b/src/story.tsx#L223) · [Esquema de datos](https://github.com/innovacionestrategica/HistoriasUsuario/blob/7bec3c70c9e45fad85eec7430f98ad0934d3d75b/base/Esquema_historias_Supabase.sql)

## Una decisión de diseño y su comprobación

El 11 de diciembre de 2026 la persona solicitante pidió que la interfaz fuera «sencilla de navegar». El alcance solicitado se limitó a la interfaz y la navegación.

Codex incorporó un regreso desde el criterio a su historia y desde la historia a la lista del proyecto. En celular, un selector da acceso a las seis secciones del proyecto. El recorrido se comprobó en navegador con datos de prueba y se revisó la presentación con anchos de 320 y 390 píxeles. [Cambio en GitHub](https://github.com/innovacionestrategica/HistoriasUsuario/commit/7bec3c70c9e45fad85eec7430f98ad0934d3d75b) · [Navegación entre las fichas](https://github.com/innovacionestrategica/HistoriasUsuario/blob/7bec3c70c9e45fad85eec7430f98ad0934d3d75b/src/project.tsx#L131)

## Cómo mostrarlo en la exposición

1. Ingresar con el rol Product Owner y abrir **App CFIA · Carné digital**.
2. Buscar **CA-1** y abrir su ficha. Usar **Volver a HU-2** para ver la historia **Consultar mi carné digital**.
3. Abrir el historial y explicar quién puede editar la historia y quién puede ajustar su estimación. Usar HU-3 si se desea ilustrar el ensayo documentado del 9 de diciembre.
4. Abrir el cambio de navegación en GitHub y mostrar la misma acción en el sitio.

[Sitio publicado](https://historias-usuario-cfia-cpic.innovacion-c-2190.chatgpt.site/) · [Pruebas y resultados](pruebas.md)
