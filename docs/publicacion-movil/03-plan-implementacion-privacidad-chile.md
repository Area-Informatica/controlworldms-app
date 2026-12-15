# Plan preliminar de privacidad: app móvil y backend

> **Documento de trabajo técnico y jurídico.** Fecha de revisión: 15 de diciembre de 2026. Requiere validación por profesionales con acceso a contratos, infraestructura y prácticas reales. No modifica la aplicación ni constituye una declaración de cumplimiento.

## 1. Marco y alcance

La Ley 21.719 modifica la Ley 19.628 y, conforme a su texto actualizado, sus modificaciones principales entran en vigor el **15 de octubre de 2027**. La Ley 19.628 en su versión vigente y otras normas aplicables siguen siendo relevantes antes de esa fecha. [Texto actualizado de la Ley 21.719](https://www.bcn.cl/leychile/Navegar?idNorma=1209272&idVersion=2027-10-15), [Ley 19.628](https://www.bcn.cl/leychile/Navegar?idNorma=141599).

La empresa debe determinar por tratamiento quién es responsable y quién actúa como encargado, incluidas organizaciones clientes, alojamiento, almacenamiento, soporte y correo. No se presume que el consentimiento sea siempre la base apropiada: identificar y documentar la base que corresponda por finalidad y relación, con atención al contexto laboral y a las categorías especiales de datos.

## 2. Implementaciones recomendadas

| Prioridad | Acción | Aplicación al proyecto / evidencia |
| --- | --- | --- |
| Antes de publicar | **Política y contacto reales.** Completar y aprobar el borrador; publicar una página accesible y poner un enlace en la app y Play Console. | `resources/markdown/policy.md` es una plantilla; no se encontró enlace de privacidad en la app. No publicar marcadores pendientes. |
| Antes de publicar | **Canal de solicitudes.** Definir correo o formulario público, responsable, autenticación proporcional, registro y seguimiento; comunicarlo desde la política y, preferiblemente, Perfil. | Cerrar sesión o borrar PDF no es un trámite de acceso, rectificación o eliminación de datos de servidor. |
| Antes de publicar | **Inventario de datos y proveedores.** Levantar qué datos entran, para qué, dónde se guardan y quién accede; validar SDK, logs y contratos. | Cuentas, checklists, incidentes, firmas, fotos, documentos, IP/logs, S3 compatible, correo y respaldos. |
| Antes de publicar | **Seguridad en producción.** Verificar HTTPS y certificados en cada flujo, permisos de almacenamiento, acceso a fotos y respaldos, perfiles de acceso y rotación de credenciales. | Revisar también el respaldo local bajo `public/storage` si falla S3; no asumir que una ruta pública está protegida. |
| Antes de publicar | **Comprobar operación real.** Instalar una versión de prueba distribuida, usar datos ficticios y validar inicio de sesión, QR, firma, foto, cola, reintento, historial y PDF. | La prueba en Expo Go es útil; el AAB distribuido puede diferir en permisos y configuración. |
| Preparar para 2027 | **Matriz de conservación y baja.** Por categoría, documentar propósito, base legal, plazo o criterio, inicio del cómputo, acceso, excepción y destino final. | Definir reglas para registros, fotos, firmas, usuarios desactivados, logs, correos y respaldos. No fijar un plazo uniforme arbitrario. |
| Preparar para 2027 | **Exportación y derechos.** Implementar o documentar localización de datos por titular, verificación de identidad, acceso, rectificación, supresión, oposición, bloqueo y portabilidad cuando corresponda. | Los checklists enlazan datos, archivos y relaciones; el mecanismo debe alcanzar servidor, almacenamiento y, cuando proceda, copias/proveedores. |
| Preparar para 2027 | **Conservación y eliminación técnica.** Diseñar borrado o anonimización por categoría, cascadas, tareas programadas, excepciones justificadas y prueba de restauración. | Actualmente desactivar un usuario conserva checklists y firmas; desactivar no es eliminar. Coordinar cualquier retención por exigencias laborales, contratos o defensa jurídica. |
| Preparar para 2027 | **Dispositivos sin conexión.** Definir medidas frente a pérdida, cambio de usuario, revocación y pendientes que aún no se envían. | Token en SecureStore; la app conserva borradores y pendientes tras cerrar sesión y los reintentos requieren que la app se ejecute. Evaluar cifrado de datos locales y caducidad según riesgos, sin borrar trabajo pendiente inadvertidamente. |
| Preparar para 2027 | **Incidentes y proveedores.** Establecer responsables, registro, contención, evaluación de riesgo, comunicaciones y acuerdos escritos para encargados. | Inventariar almacenamiento, correo, infraestructura, acceso de soporte y posibles transferencias internacionales. |

## 3. Plazos y derechos bajo el texto futuro

El texto que entrará en vigor prevé, como regla del procedimiento ante el responsable, acuse de recibo y respuesta dentro de **30 días corridos**, prorrogables una vez hasta por otros 30 días; también contiene reglas específicas para solicitudes de bloqueo temporal y reclamaciones. Deben revisarse los requisitos y la normativa aplicable al caso concreto; no confundir días corridos con hábiles ni aplicar anticipadamente estas cifras como sustituto del régimen actual. [Artículo 11 de la Ley 19.628 en su versión futura](https://www.bcn.cl/leychile/navegar?idNorma=141599&idVersion=2027-10-15).

La portabilidad de ese texto tiene condiciones, entre ellas tratamiento automatizado basado en consentimiento; no se debe prometer como derecho incondicional para todos los tratamientos. La futura ley exige medidas apropiadas al riesgo y contempla reporte a la Agencia sin dilaciones indebidas cuando una vulneración genere riesgo razonable para los derechos y libertades, además de comunicación a titulares en determinados supuestos. [Medidas y reporte](https://www.bcn.cl/leychile/navegar?idNorma=141599&idVersion=2027-10-15).

## 4. Cuenta creada por administrador y Google Play

Según la información entregada, las cuentas las crea un administrador y la app no ofrece al usuario creación ni lo dirige a un flujo de creación. Bajo la definición de Google, eso **en principio** no activa por sí solo su requisito específico de ofrecer eliminación de cuenta en la app y en la web; verificar la versión publicada y la declaración en Play Console. Esto no elimina el deber de atender derechos de datos que correspondan conforme a la ley chilena. Desactivar una cuenta no equivale a eliminarla. [FAQ de Google](https://support.google.com/googleplay/android-developer/answer/13327111?hl=es).

## 5. Pendientes para aprobar

- Identidad y contactos: **[[PENDIENTE: razón social, RUT, domicilio, representante y canal]]**.
- Finalidades, bases de licitud, categorías especiales y relaciones con clientes: **[[PENDIENTE]]**.
- Proveedores, regiones, transferencias, contratos y subencargados: **[[PENDIENTE]]**.
- Plazos y excepciones de cada categoría, incluidos respaldo y dispositivo: **[[PENDIENTE]]**.
- Procedimiento operativo de derechos, comunicaciones e incidentes: **[[PENDIENTE]]**.
- Responsable de revisión legal y aprobación: **[[PENDIENTE]]**.
