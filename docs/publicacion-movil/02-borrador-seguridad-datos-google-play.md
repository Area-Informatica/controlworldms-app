# Base de trabajo: Seguridad de los datos de Google Play

> **BORRADOR INTERNO, NO ES UNA DECLARACIÓN LISTA PARA ENVIAR.** Fecha: 15 de diciembre de 2026. Está basado en el código disponible de la app y el servidor local; el AAB final, producción y las prácticas de proveedores pueden ser distintos. «Por verificar» significa que no hay evidencia suficiente para responder Sí o No. Cámaras remotas se dejan fuera del alcance inicial mientras no estén habilitadas.

## 1. Cómo completar el formulario

Google pregunta por los datos que la app y sus SDK transmiten fuera del dispositivo, por ejemplo al servidor de la empresa; también pregunta si determinados datos se comparten, por qué se usan y si son opcionales. Deben revisarse todas las variantes y funciones de la versión distribuida, incluidos SDK y WebView controlados por la app.

Un dato que queda **solo en el teléfono** no se considera recogido por el mero almacenamiento local bajo la definición de este formulario; si luego se sincroniza, debe evaluarse como dato transmitido. Una transferencia a un proveedor que procesa exclusivamente por cuenta de la empresa puede quedar exceptuada de la definición específica de «compartir» de Google; se debe analizar el contrato y el uso real, sin confundir esa respuesta con omitir al proveedor de la política de privacidad.

Fuentes: [instrucciones del formulario y definiciones de Google](https://support.google.com/googleplay/android-developer/answer/10787469?hl=es) y [política de datos de usuario](https://support.google.com/googleplay/android-developer/answer/10144311?hl=es).

## 2. Preguntas generales

| Pregunta | Base preliminar | Verificación necesaria |
| --- | --- | --- |
| ¿Se recogen o comparten datos? | **Sí, se transmiten datos al servidor** al iniciar sesión y enviar checklists. | Completar los tipos de datos y revisar todos los SDK/proveedores. |
| ¿Se cifran todos en tránsito? | **Por verificar.** La URL prevista de producción usa HTTPS. | Comprobar la app distribuida y todos los destinos, redirecciones, archivos, correo/proveedores pertinentes y tráfico de SDK. No marcar Sí solo por usar HTTPS en una ruta. |
| ¿Puede solicitarse la eliminación de datos? | **Por definir.** No se identificó en la app un canal de solicitud de derechos. | Definir y habilitar un canal real, procedimiento de identidad, respuesta, excepciones y alcance; declarar lo que efectivamente se ofrece. |
| ¿La app permite crear cuentas? | **No se identificó creación ni redirección a creación en la app**; el usuario indica que las cuentas las crea un administrador. | Comprobar la versión final y contestar según la experiencia real. Si se añade creación o redirección a un flujo de creación, revisar el requisito de eliminación de cuenta. |
| ¿Todas las transferencias son temporales? | **No asumirlo.** Los checklists y sus adjuntos se guardan en el servidor. | Clasificar por tipo de dato; el hecho de transmitir una contraseña para autenticación no determina automáticamente el tratamiento de todos los datos. |

## 3. Inventario preliminar por categoría

| Categoría de Google | Evidencia y datos | Uso probable | Declaración que se debe confirmar |
| --- | --- | --- | --- |
| Información personal: **nombre** | La cuenta incluye nombre y los registros pueden asociarse a su autor. | Gestión de cuenta y funcionalidad. | Si los flujos y SDK lo transmiten; obligatorio u opcional según el flujo. |
| Información personal: **dirección de correo** | Se envía para iniciar sesión; puede usarse para comprobantes. | Gestión de cuenta, funcionalidad y comunicaciones, según práctica real. | Recogida, finalidad y si se comparte fuera del ámbito de proveedores. |
| Información personal: **IDs de usuario** | El servidor devuelve un ID asociado al usuario y se vinculan checklists a él. | Cuenta y funcionamiento. | Cómo y cuándo se transmite y clasifica en el formulario. |
| Fotos y vídeos: **fotos** | La app toma o adjunta fotografías de ítems e incidentes, que se envían al sincronizar. | Funcionalidad de checklists. | Opcionalidad real: depende del ítem y del incidente; no asumir que todas las fotos son opcionales. |
| Archivos y documentos / **otro contenido generado por usuarios** | Firma dibujada como imagen, observaciones y descripciones; archivos y comprobantes vinculados al usuario. | Documentar revisión, incidentes y firmas. | Determinar la categoría exacta según definiciones vigentes; no asumir que la imagen de firma encaja automáticamente en una sola categoría. |
| IDs de dispositivo u otros | Se envía un nombre que incluye modelo del dispositivo; el checklist genera un UUID. | Identificar sesión y evitar duplicados. | Verificar si alguno es un identificador de dispositivo en el sentido de Google; un modelo genérico o UUID de operación no equivale automáticamente a un ID de dispositivo. |
| Datos técnicos, diagnóstico o interacción | El backend puede registrar accesos, fallos y operaciones. | Seguridad y funcionamiento, si se usan para ello. | Inventariar logs y SDK efectivamente transmitidos y relacionables con una persona o dispositivo; no marcar casillas por suposiciones. |
| Ubicación aproximada o precisa | El código revisado no muestra permiso GPS; el campo ubicación del incidente describe una parte o lugar del vehículo. | No está establecida una finalidad de ubicación del dispositivo. | Verificar si proveedores o backend infieren ubicación a partir de IP u otros datos, y si se incorporó un SDK de ubicación. |
| Salud, información financiera u otras categorías sensibles | Los campos de texto o fotos podrían contener datos inesperados. | No se identificó una función prevista para recolectar estas categorías. | Revisar formularios, operación real y SDK; no afirmar de forma absoluta que no puedan aparecer. |

Para cada tipo finalmente aplicable se debe responder: **recogido / compartido; temporal o no; obligatorio u opcional; finalidades; destinatarios**. La recogida de fotos obligatorias para un tipo de checklist debe evaluarse conforme a la funcionalidad principal y a las reglas de Google, no solo porque otras fotos sean opcionales.

## 4. Terceros y controles pendientes

- Identificar la organización responsable y si existen clientes con tratamiento independiente de datos.
- Inventariar alojamiento, base de datos, S3 o proveedor equivalente, correo, respaldos, diagnóstico, Google Play Services y otros SDK, con países y funciones reales.
- Revisar el AAB y sus permisos efectivos: cámara, selector de fotos, almacenamiento y cualquier permiso incorporado por dependencias. Verificar que no se declaren permisos de fotos o vídeos de acceso amplio sin justificación conforme a [la política de permisos de Google](https://support.google.com/googleplay/android-developer/answer/16935362).
- Confirmar qué recibe y almacena el proveedor de correo cuando se envía un comprobante, incluidos adjuntos y logs.
- Verificar las políticas de conservación y solicitudes antes de hacer afirmaciones públicas.
- Validar si se recopilan datos para publicidad, analítica o identificadores de publicidad; no se ha hecho una auditoría completa del AAB y de todos los proveedores.

## 5. Revisión y mantenimiento

Responsable de completar y aprobar: **[[PENDIENTE: nombre/cargo]]**. Fecha de revisión: **[[PENDIENTE]]**. Versión Android/AAB revisada: **[[PENDIENTE]]**. Servidor y entorno verificados: **[[PENDIENTE]]**. Proveedores y contratos revisados: **[[PENDIENTE]]**.

Actualizar la declaración cuando cambien los datos recogidos, el uso, las funciones habilitadas o las prácticas de un SDK o proveedor.
