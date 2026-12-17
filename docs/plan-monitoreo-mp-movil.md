# Plan de implementación: Monitoreo de material particulado en la app móvil

## Objetivo y alcance

Llevar a Android e iOS las funciones del módulo web disponibles para el rol MEL, adaptadas a pantallas pequeñas y conservando sus reglas de cálculo y autorización. Quedan excluidos la administración de equipos y el **reporte anual dentro del detalle de un equipo**. Los reportes semanales y mensuales y la descarga de sus PDF forman parte del alcance.

Este documento recoge el plan y su estado de implementación. Se revisaron los controladores, modelos, políticas, rutas, vistas y pruebas del proyecto web, además de la arquitectura de la app.

## Estado de implementación

La app ya incorpora el acceso desde Inicio, listado y mapa de equipos, resúmenes, detalle de monitoreo, rangos rápidos y personalizados, gráficos por partícula, eficiencia, disponibilidad, reportes semanal y mensual, descarga de informes PDF, observaciones, alertas y visualización de cámara autorizada. El backend tiene rutas `app/v1` autenticadas que reutilizan el alcance y las políticas existentes. La administración y el reporte anual están excluidos de la app.

El gráfico de monitoreo muestra una partícula seleccionada a la vez. El mapa abre inicialmente y sus marcadores seleccionan el equipo en la lista; el modo de sala de control muestra una vista compacta ampliable con dos dedos y sigue la orientación configurada en la app. Los gráficos de reportes son una adaptación para móvil, con los valores precisos en el detalle por día.

También falta validar en dispositivos Android e iOS y con equipos y permisos reales las transmisiones, mapas, PDF, actualización automática, accesibilidad y rendimiento de rangos extensos. La cuenta Monitoreo MEL no se encuentra en la base local; el rol MEL local tiene `mp.view` y `mp.control_room_camera.view`. No se ha desplegado el backend ni publicado una actualización de la app. La suite de integración web con `RefreshDatabase` necesita un entorno compatible con MySQL: con SQLite se detiene en una migración de checklist ajena a este módulo.

## 1. Funcionalidad que debe conservarse

### Panel de equipos

- Acceso desde Inicio para usuarios con `mp.view`. Mostrar equipos **activos** autorizados, agrupados por centro de costo, con búsqueda por centro, nombre, identificador y ubicación.
- Contador de equipos en línea y estado individual: en línea hasta 10 minutos desde la última lectura, desactualizado hasta 60 minutos y sin conexión después o sin lectura. Mostrar siempre la fecha de la última lectura; distinguir la conexión del equipo de la conexión del teléfono.
- Selección mediante lista y mapa interactivo para equipos con coordenadas. Al seleccionar un marcador, abrir el mismo resumen que desde la lista; permitir consultar los equipos sin coordenadas. Mantener información de ubicación, métricas visibles, valores y enlace al detalle.
- Selector de unidades µg/m³ y mg/m³. Para cada equipo: partículas configuradas, promedios de una hora, gráfico de la última hora, eficiencia de una hora, disponibilidad de 24 horas y estado de las alertas. Mantener correctamente valores nulos, cero y unidades.
- Mostrar última observación y cantidad; abrir su historial paginado y registrar notas de hasta 2.000 caracteres. Mostrar historial de las 50 alertas más recientes, con fechas, umbral, eficiencia, concentraciones, máximo, destinatarios y detalle disponible en la web.
- Actualización automática cada 60 segundos mientras la pantalla esté activa y exista conexión, más actualización manual. El backend debe conservar el proceso existente de evaluación y envío de alertas: el teléfono no debe generar ni duplicar alertas.

### Detalle de equipo

- Información general, estado, última lectura, selector de unidades y selección de cualquiera de las partículas visibles: PM1, PM2.5, PM4.25, PM10 y TSP, según la configuración. Mostrar lectura actual, promedio, máximo, margen y estado aplicables; el umbral corresponde a la partícula configurada, no a todas.
- Eficiencia de supresión del rango y eficiencia histórica total, partícula de referencia, línea base, umbral, disponibilidad, cantidad de lecturas, segmentos de disponibilidad y fecha de última lectura. Conservar las fórmulas, sus límites y el tratamiento de datos ausentes del servidor/web.
- Gráfico de cada lectura con rangos rápidos de 1 h, 6 h, 24 h y 7 días, rango de fecha y hora personalizado, leyenda y opción «Solo tramos con actividad». El rango elegido debe actualizar también los indicadores asociados. Mantener las últimas 20 lecturas y sus partículas visibles.
- Actualizar los datos en vivo cada 60 segundos y el agregado histórico cada 15 minutos, como en la web, cuando la pantalla esté activa. Evitar afirmar que una lectura antigua está en vivo.
- **Reporte semanal:** semana anterior/siguiente/actual, indicadores, tendencia, disponibilidad y detalle por día para turnos de día y noche. Respetar semanas ISO de lunes a domingo, día 08:00–19:59 y noche 20:00–07:59, y la disponibilidad basada en una lectura esperada por minuto y el tiempo transcurrido.
- **Reporte mensual:** mes anterior/siguiente/actual, indicadores, gráfico de barras/líneas, opción de máximos diarios, calendario de eficiencia y disponibilidad, y detalle por día.
- Informes PDF semanales o mensuales: selección de hasta seis períodos y descarga de un PDF o ZIP según corresponda. Conservar validaciones, límites y mensajes del backend.
- Cámara asociada a la sala de control: visualización de la cámara activa asignada, con soporte para los tipos Imou e IP que usa la web. El modo de sala de control/pantalla completa se adapta al móvil.

### Administración de equipos (fuera del alcance móvil)

Se excluyen creación y edición de equipos, ajuste de línea base, importación histórica, selección de cámara, enlaces de TV y envío de informes por correo.

## 2. Autorización: fuente de verdad en Laravel

Reutilizar `MpEquipo::visiblesPara`, `MpEquipoPolicy` y las reglas existentes; no volver a implementar el alcance solo en la app. Verificar autorización en cada solicitud, incluso lecturas, mapa, reportes, PDFs, notas, cámara, importaciones y acceso directo por identificador.

| Operación | Regla actual que se debe respetar |
| --- | --- |
| Entrar al módulo y consultar equipo | `mp.view` y `MpEquipoPolicy::view`. |
| Alcance para quien no tiene `mp.manage` | Centro de costo del equipo incluido en los centros de costo de proyectos asignados al usuario. Si el usuario tiene al menos una asignación explícita de equipos, se aplica además esa lista como intersección. Una asignación explícita no concede acceso a otro centro de costo ni sustituye un proyecto asignado. |
| Alcance con `mp.manage` | `visiblesPara` no aplica el filtro por centro ni la restricción por equipo; para consultar se sigue exigiendo `mp.view`. El panel lista solo equipos activos. |
| Crear | `mp.create`, además del acceso general exigido por el controlador web. |
| Editar, importar, generar enlace de TV y enviar informes | `mp.manage`, manteniendo las comprobaciones específicas de cada operación. |
| Línea base | `mp.config_linea_base` y visibilidad del equipo para el ajuste específico; respetar también las reglas existentes al crear y editar. |
| Cámara de sala de control | `mp.control_room_camera.view` o `mp.control_room_camera` para ver; solo `mp.control_room_camera` para elegir/desasignar. También se exige acceso al equipo. No sustituir estas reglas por la pertenencia a grupos del módulo Cámaras. |
| Observaciones, historial de alertas y descarga de informes | `mp.view` y acceso al equipo, como en los controladores actuales. |

Comprobar el mismo comportamiento en asignaciones múltiples, equipos sin centro, proyectos que comparten centro, equipo de otro centro, restricciones explícitas vacías/no vacías, cambios de permiso y equipos inactivos. La interfaz puede ocultar controles con capacidades devueltas por el servidor, pero el servidor siempre debe decidir. No incluir correos, ubicaciones, cámaras o mediciones de equipos fuera del alcance en listados, marcadores ni respuestas agregadas.

## 3. Arquitectura y API

1. Extender de forma **aditiva y compatible** `/api/app/v1`: el login y `/me` deben incorporar `monitoreo_mp` en `usuario.modulos` cuando corresponda, sin cambiar la forma de las respuestas existentes. La app debe tratar la ausencia del módulo como no autorizado, compatible con servidores antiguos.
2. Añadir controladores móviles autenticados con Sanctum y un presentador/servicio de MP; coordinar sus contratos con `src/types.ts`. Las rutas web actuales de lectura `/api/mp/...` están en `routes/web.php` y requieren sesión web: no deben suponerse accesibles con el token móvil. Compartir servicios, cálculos, políticas y validaciones con la web para evitar divergencias y no romper `v1`.
3. Utilizar endpoints para: lista/resumen y mapa; detalle/últimas lecturas; historial, promedios y disponibilidad; informes semanales y mensuales; alertas y observaciones; transmisión de cámara y descarga de informes. La asignación de rutas e identificadores (`id` interno frente a `device_id`) debe quedar documentada y ser consistente.
4. Devolver capacidades por operación y por equipo sin exponer datos de más; errores HTTP coherentes, resultados vacíos y paginación de observaciones/listados. No modificar las rutas existentes de ingestión de sensores ni alterar telemetría o registros históricos.
5. Reutilizar agregaciones del servidor y sus límites exactos. Los rangos personalizados pueden abarcar muchas lecturas: añadir validación de rango, paginación o transporte eficiente sin cambiar el significado del gráfico «cada lectura, sin promediar». Probar precisión numérica, zona horaria y horario de verano de Chile con datos reales representativos. No tratar un valor ausente como cero.
6. Para las observaciones, gestionar estados de envío, errores y resultados inciertos sin afirmar que se guardaron antes de la respuesta del servidor.

## 4. Diseño para celulares

- Añadir acceso Monitoreo MP a Inicio y navegación protegida con Expo Router, sin saturar la barra inferior. Usar pantallas de pila con regreso para listado, detalle y acciones; evitar pestañas ocultas que redirijan al inicio en la versión instalada.
- En el listado, priorizar búsqueda y equipos en tarjetas o lista virtualizada. Abrir el mapa en una vista conmutada o desplegable, con controles táctiles y lista equivalente accesible. Al seleccionar un equipo, mostrar su resumen de forma vertical.
- En detalle, usar secciones «Monitoreo», «Semanal» y «Mensual», seleccionables sin tablas anchas. Organizar indicadores en tarjetas apilables; convertir tablas a filas/tarjetas por día y turno. Mostrar unidades y fechas junto a cada valor, no solo mediante color.
- Mantener gráficos legibles con interacción táctil, selección de rangos y alternativa textual/tabular accesible. Un calendario mensual puede abrir el detalle de cada día; admitir texto ampliado, lector de pantalla, temas claro/oscuro y teléfonos estrechos.
- Separar edición, notas, alertas, informes e importación en pantallas o formularios de un solo flujo; conservar teclado, mensajes de validación y botones táctiles amplios. Modo de sala de control adaptado a pantalla completa y orientación disponible sin esconder la salida.
- Usar colores de `src/constants/theme.ts`, componentes existentes y listas virtualizadas. Antes de añadir librerías de mapa, gráficos, selección de archivos o APIs nativas, comprobar la documentación de Expo SDK 58, compatibilidad Android/iOS, uso sin conexión y si requieren un nuevo build; elegir soluciones concretas tras una prueba técnica.

## 5. Conexión, seguridad y rendimiento

- El módulo consulta telemetría y operaciones en servidor: anunciar explícitamente qué funciones requieren conexión. No presentar información almacenada como actual ni prometer funcionamiento sin señal.
- Propuesta inicial: datos MP y transmisiones solo en línea; al perder conexión, mostrar estado y permitir reintento. Mantener texto no enviado en memoria mientras la pantalla permanezca abierta; no afirmar que una observación, cambio, informe o importación quedó guardado si no fue confirmado. Definir después una caché o cola persistente solo con aislamiento por usuario, fecha de actualización, revocación y garantías de reintento.
- Al abrir la app, volver a primer plano o recuperar conexión, actualizar permisos y acceso como en Cámaras. Ante 401/403 o revocación, retirar información y cerrar transmisiones; detener sondeos y reproducción al salir, entrar en segundo plano o perder conexión. No persistir tokens de cámara; eliminar posibles archivos temporales y datos de usuario al cerrar sesión.
- Consultar resúmenes de forma agrupada y pedir series detalladas solo al seleccionar equipo/rango. No repetir en el teléfono una consulta completa por cada gráfico de cada equipo; limitar concurrencia, cancelar solicitudes obsoletas y suspender la actualización en segundo plano. Mantener intervalos y resultados equivalentes a la web.

## 6. Orden de implementación

1. **Contrato y paridad:** levantar ejemplos reales anonimizados, documentar respuestas, permisos, campos, límites y diferencias entre valores nulos y cero. Crear matriz de paridad web/móvil de esta lista y casos de referencia de cálculos.
2. **Backend:** extraer o reutilizar servicios existentes, incorporar endpoints `app/v1`, presentador y capacidades. Implementar primero autorización por equipo y pruebas; conservar rutas y respuestas web existentes.
3. **Acceso y panel móvil:** permisos de módulo, listado, búsqueda, mapa, resumen, unidades, observaciones y alertas, con estados vacíos y sin conexión.
4. **Detalle:** monitoreo en vivo, rangos, gráficos, lecturas, eficiencia, disponibilidad, informes semanal y mensual; luego informes PDF y cámara.
5. **Sala de control:** vista de monitoreo y cámara autorizada; administración y configuración quedan fuera del alcance móvil.
6. **Validación y entrega:** pruebas de extremo a extremo, rendimiento y accesibilidad en Android e iOS; actualizar documentación y coordinar despliegue del backend antes de habilitar la app. Evaluar si hace falta un nuevo build según las dependencias nativas elegidas.

Las fases ordenan el trabajo; la administración y el reporte anual quedan fuera del alcance móvil.

## 7. Criterios de aceptación y pruebas

- Cada función incluida se compara con la web usando el mismo equipo, usuario, período y datos: valores, unidades, estados, horarios, selección de partículas, fórmulas y errores coinciden. No aparece el reporte anual en detalle.
- Probar sin `mp.view`, con `mp.view` y ningún centro, con uno o varios proyectos, centros compartidos, con/sin asignaciones explícitas, asignaciones de otros centros, con `mp.manage`, y con permisos parciales de línea base y cámara. Probar acceso directo y todos los endpoints con un equipo ajeno, incluidos PDF, alertas, notas y cámara.
- Verificar acceso retirado durante la sesión, pérdida/recuperación de red, usuario desactivado, 401/403, conexión lenta, datos vacíos, lecturas obsoletas, valor cero/nulo, valores extremos y horarios de transición. Confirmar que no se guarden ni reenvíen acciones sin indicación.
- Comparar semana ISO, cambio de mes/año, turnos nocturnos, turno futuro o incompleto y disponibilidad de 1 lectura/minuto; validar exactitud y límites de eficiencia y conversión µg/m³ ↔ mg/m³. Probar grandes rangos y numerosos equipos sin bloquear la interfaz.
- Verificar que las funciones administrativas no aparezcan, y probar descarga PDF/ZIP, apertura de cámara IP/Imou y cierre seguro del visor.
- Ejecutar pruebas de backend existentes y nuevas para la API móvil, `npm test`, typecheck y lint de la app; probar físicamente en Android e iOS, diferentes tamaños, letra grande y lectores de pantalla. Registrar cualquier limitación antes de publicar.

## Referencias del código revisado

- Web: `app/Models/MpEquipo.php`, `app/Policies/MpEquipoPolicy.php`, `app/Http/Controllers/MpMonitoreoController.php`, `MpEquipoObservacionController.php`, `MpInformeController.php` y `app/Http/Controllers/Api/MpTelemetryController.php`.
- Web: `resources/views/mp-monitoreo/index.blade.php`, `show.blade.php`, `create.blade.php`, `edit.blade.php` e `informes/index.blade.php`; `routes/web.php` y `routes/api.php`.
- Pruebas web: `tests/Feature/MpEquiposCentroCostoAccessTest.php`, `tests/Unit/MpEquipoObservacionesTest.php`, `tests/Unit/MpInformeTest.php` y `tests/Feature/ImportMpLegacyLecturasTest.php`.
- Móvil: `README.md`, `src/lib/modulos.ts`, `src/lib/sesion.tsx`, `src/app/(app)/(tabs)/camaras.tsx`, `src/types.ts` y `src/constants/theme.ts`.
