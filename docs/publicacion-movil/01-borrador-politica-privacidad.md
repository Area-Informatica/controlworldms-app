# Política de privacidad de Control WorldMS

> **BORRADOR PARA REVISIÓN. NO PUBLICAR TODAVÍA.** Los campos `[[PENDIENTE: ...]]` deben completarse con información real y verificarse con las áreas responsables y asesoría jurídica. El texto cubre la app móvil de checklists y los servicios necesarios para operarla; no describe todas las funciones del sitio web. No afirma que existan medidas, plazos o proveedores que aún no se hayan confirmado. Fecha de elaboración: 15 de diciembre de 2026.

## 1. Responsable y contacto

La aplicación móvil **Control WorldMS** (la «Aplicación») es proporcionada por **[[PENDIENTE: razón social completa]]**, RUT **[[PENDIENTE: RUT]]**, con domicilio en **[[PENDIENTE: domicilio]]**, representada por **[[PENDIENTE: representante legal]]** (en adelante, «la empresa»). Su contacto para privacidad y solicitudes sobre datos personales es **[[PENDIENTE: correo o formulario de privacidad accesible]]**.

Esta política explica el tratamiento de datos asociado al uso de la Aplicación y las funcionalidades de Control WorldMS que la soportan. Si una organización cliente interviene en el tratamiento, sus respectivas responsabilidades y vías de contacto serán las siguientes: **[[PENDIENTE: determinar y explicar roles de la empresa, clientes y empleadores, si corresponde]]**.

Última actualización: **[[PENDIENTE: fecha de aprobación y publicación]]**. Versión: **[[PENDIENTE: número de versión]]**.

## 2. A quién se aplica y de dónde provienen los datos

La Aplicación está destinada a personas autorizadas para utilizar la plataforma, como trabajadores, supervisores y usuarios externos habilitados. Las cuentas son creadas por un administrador; la Aplicación permite iniciar sesión con esas cuentas.

Los datos pueden provenir del administrador que habilita la cuenta, de la propia persona al utilizar la Aplicación, de información de vehículos ya registrada en la plataforma y de otras personas autorizadas que intervienen en los checklists. Las fotografías, observaciones y documentos también podrían contener datos de otras personas; quienes los incorporen deben limitar su contenido a lo necesario para la operación.

## 3. Datos tratados

Según las funciones utilizadas, la Aplicación y la plataforma pueden tratar:

- **Cuenta y acceso:** nombre, correo electrónico, identificador de usuario, roles y permisos; contraseña usada para autenticarse; códigos de verificación en dos pasos cuando estén habilitados; y datos de sesión, como el token y el nombre o modelo del dispositivo informado al iniciar sesión.
- **Checklists:** vehículo, patente, tipo de vehículo, proyecto o centro de costo asociado, kilometraje, fecha y hora, respuestas, observaciones, estado, autor y, cuando corresponda, información de revisión y aprobación.
- **Firmas y fotografías:** imagen de la firma trazada en la Aplicación, fotografías de ítems e incidentes y, cuando corresponda, la firma del supervisor. Su contenido puede identificar a personas si estas aparecen en las imágenes o en información incorporada voluntariamente.
- **Incidentes:** tipo, severidad, descripción, ubicación indicada respecto del vehículo y fotografía asociada. Esa ubicación es un campo del incidente; no implica necesariamente la obtención de coordenadas GPS.
- **Documentos y comprobantes:** información de documentos de vehículos, sus estados y fechas, archivos PDF y comprobantes del checklist que se consulten o descarguen, en la medida en que puedan relacionarse con personas.
- **Datos técnicos y de seguridad:** registros de acceso, errores y operaciones, dirección IP u otros datos que efectivamente recopilen el servidor o sus proveedores, sujetos a confirmación: **[[PENDIENTE: inventariar contenido y finalidad de logs, diagnósticos y servicios de terceros]]**.

La versión prevista para esta publicación prioriza checklists. **[[PENDIENTE: si antes de publicar se habilita visualización de cámaras, describir tratamientos, destinatarios, proveedores y períodos propios de esa función antes de activarla]]**.

## 4. Para qué usamos los datos

Las finalidades previstas son administrar cuentas y sesiones; autenticar usuarios; permitir la consulta de información autorizada de vehículos y documentos; crear, enviar, revisar y conservar checklists, fotografías, incidentes y firmas; permitir la operación sin conexión y su posterior sincronización; emitir comprobantes y avisos relacionados con la operación; y mantener la seguridad y continuidad del servicio.

**[[PENDIENTE: confirmar si existen otras finalidades, como reportes a clientes, gestión laboral, cumplimiento normativo, auditoría, análisis de uso o comunicaciones, y describir cada una de forma específica]]**.

## 5. Base que autoriza el tratamiento

La empresa debe identificar y documentar la base aplicable a cada finalidad, según la relación con cada persona y la legislación aplicable. **[[PENDIENTE: completar por finalidad y categoría la base legal pertinente —por ejemplo, obligación legal, relación contractual, interés legítimo u otra que corresponda— y, cuando se invoque interés legítimo, describirlo y documentar su evaluación]]**. Cuando se utilice consentimiento, se explicará su alcance y cómo retirarlo, sin afirmar que sea la única base disponible.

## 6. Permisos del dispositivo

La Aplicación solicita acceso a la **cámara** para leer códigos QR y tomar fotografías del checklist. Si el usuario selecciona una imagen existente, se utiliza la función de selección de archivos o fotos disponible en el dispositivo. El usuario puede gestionar los permisos desde la configuración del sistema; si no los concede, las funciones que los necesitan podrían no estar disponibles.

**[[PENDIENTE: confirmar permisos efectivos del AAB final y prácticas de todos los SDK. Indicar expresamente cualquier acceso adicional a ubicación, micrófono, fotos, vídeo u otros datos que se active en la versión publicada]]**.

## 7. Almacenamiento sin conexión y sincronización

Para permitir el trabajo sin conexión, la Aplicación guarda en el dispositivo información descargada, borradores y checklists pendientes, incluidas sus fotografías y firma. Al recuperar conexión, iniciar la Aplicación o volver a ella, la cola puede intentar enviar los registros pendientes; el envío depende de que exista una sesión y conexión adecuadas.

Al cerrar sesión, la Aplicación intenta borrar el token de acceso y datos descargados de la sesión, incluidos los PDF descargados. Los borradores y checklists que aún no se han enviado se conservan en el dispositivo asociados al usuario, para que pueda recuperarlos al volver a ingresar. La aplicación permite descartar un checklist pendiente y borrar los PDF descargados desde Perfil. Desinstalar la Aplicación o borrar sus datos puede eliminar el trabajo que aún no se haya enviado.

**[[PENDIENTE: verificar comportamiento en todos los dispositivos y definir política de conservación, borrado, respaldo y protección de datos locales, incluidos pendientes de usuarios desactivados]]**.

## 8. Destinatarios y proveedores

Los datos pueden ser consultados por personal autorizado de la empresa y, cuando corresponda, por supervisores, administradores o usuarios de organizaciones relacionadas conforme a los permisos y finalidades informadas.

La plataforma utiliza servicios de almacenamiento, infraestructura y correo para operar; el código contempla almacenamiento compatible con S3 y el envío de un comprobante de checklist por correo. Los proveedores reales, sus funciones y condiciones deben confirmarse antes de publicar: **[[PENDIENTE: listar proveedor de alojamiento, nube/almacenamiento, correo, soporte, clientes u otros destinatarios; especificar roles y datos tratados]]**.

**[[PENDIENTE: confirmar si se realizan transferencias internacionales, países o categorías de destinatarios y salvaguardas aplicables; describirlas solo si corresponden]]**.

## 9. Plazos de conservación y eliminación

Los datos se conservarán durante los períodos necesarios para las finalidades informadas y las obligaciones aplicables, conforme a la siguiente política: **[[PENDIENTE: completar plazos o criterios concretos para cuentas, checklists, firmas, fotos, incidentes, documentos, logs, correos y copias de seguridad; indicar evento que inicia cada plazo y excepciones justificadas]]**.

La desactivación de una cuenta impide su uso, pero no equivale por sí sola a borrar los datos asociados. Si se solicita su eliminación o anonimización, la empresa evaluará la solicitud y las obligaciones o motivos que exijan conservar determinados registros, informando su resultado y las categorías que deban mantenerse cuando corresponda.

## 10. Medidas de seguridad

La Aplicación utiliza almacenamiento seguro del dispositivo para el token de sesión. La plataforma contempla autenticación, permisos y desactivación de usuarios. La versión de producción debe usar canales cifrados para transmitir información.

**[[PENDIENTE: comprobar y describir medidas efectivamente implementadas para HTTPS en todos los flujos, acceso a archivos, cifrado y protección del dispositivo, copias, registro de accesos, proveedores y respuesta a incidentes. No afirmar cifrado integral o ausencia de riesgos sin verificar]]**.

## 11. Derechos y solicitudes

Las personas pueden dirigirse a **[[PENDIENTE: correo o enlace público para solicitudes]]** para consultar por el tratamiento de sus datos y ejercer los derechos que les reconozca la legislación aplicable, incluidos acceso, rectificación, supresión y los demás derechos que correspondan. La empresa podrá solicitar información razonable para verificar la identidad y evaluar la solicitud, sin requerir la contraseña.

**[[PENDIENTE: describir procedimiento real, responsable de respuesta, plazos aplicables, posibilidad de reclamar y, cuando corresponda, bloqueo, oposición y portabilidad. Actualizar para la regulación vigente desde el 15 de octubre de 2027 y las instrucciones aplicables]]**.

## 12. Actualizaciones

Si cambian las funciones, finalidades, proveedores o prácticas de tratamiento, la empresa revisará esta política y publicará la versión actualizada con su fecha. **[[PENDIENTE: definir cómo se informarán los cambios relevantes y cómo se conservarán las versiones anteriores]]**.

## 13. Información por completar antes de publicar

**[[PENDIENTE: confirmar edad y público objetivo, publicidad o analítica, categorías especiales de datos, rol de terceros y destinatarios, transferencias internacionales, medidas técnicas, tratamiento de cuentas creadas por administradores y contacto efectivo para solicitudes]]**.
