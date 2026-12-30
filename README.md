# Control WorldMS — app móvil

App para Android e iOS (Expo SDK 58, React Native) de la plataforma **Control WorldMS**.
Comparte backend, usuarios y datos con la web (`../controlworldms`): un checklist hecho en
la app aparece en la web igual que uno hecho en el navegador.

## Qué hace hoy

- **Inicio modular**: accesos a los módulos habilitados para la cuenta; Perfil, conexión
  y almacenamiento son áreas generales. Vehículos e historial están dentro de Checklist.
- **Cámaras**: grupos activos asignados al usuario, búsqueda por grupo, cámara o ubicación
  y visor en vivo para Imou y cámaras IP mediante MediaMTX. Requiere conexión.
- **Monitoreo MP**: equipos autorizados, lecturas, mapa, reportes semanales y mensuales,
  notas y alertas. Requiere conexión y se abre desde Inicio.
- **Permisos laborales**: solicitudes por horas o días, firma del trabajador, seguimiento
  y envío automático al recuperar conexión. Las vacaciones se habilitarán más adelante.
- **Ingreso** con el mismo correo y contraseña de la web (incluye verificación en dos pasos).
- **Vehículos**: listado y búsqueda por patente, para **consultar** la documentación.
- **Documentación a mano**: estado de cada documento (vigente, por vencer, vencido, faltante)
  y PDF descargable, que queda guardado en el teléfono para abrirlo sin señal.
- **Checklist vehicular**: plantilla, odómetro, ítems (sí/no, foto, documentales), incidentes
  con foto, firma con el dedo y QR para la firma del supervisor.
  **Solo se puede iniciar escaneando el QR pegado en el vehículo**, para asegurar que el
  conductor está frente a él (ver "Quién ve qué").
- **Historial** de los checklists propios, con detalle, fotos, firmas y PDF.
- **Funciona sin conexión**: se pueden llenar y firmar checklists y permisos sin señal;
  se envían automáticamente cuando vuelve la conexión.

## Puesta en marcha

### 1. Backend (`../controlworldms`)

La app usa la API `/api/app/v1`, que vive en el backend Laravel.

```bash
php artisan migrate          # checklist y envíos idempotentes de permisos
php artisan serve --host=0.0.0.0 --port=8000   # 0.0.0.0 para que el teléfono llegue por la red
```

Límites de PHP a revisar en el servidor (`php.ini`), porque un checklist sube fotos:

| Directiva             | Por defecto | Recomendado |
| --------------------- | ----------- | ----------- |
| `post_max_size`       | 8M          | 32M         |
| `upload_max_filesize` | 2M          | 8M          |
| `max_file_uploads`    | 20          | 30          |

La app reduce cada foto (lado mayor 1280 px) y limita los incidentes a 8 para caber en los
valores por defecto, y el servidor rechaza el envío si recibe menos archivos de los enviados.

### 2. App

```bash
npm install
cp .env.example .env.local   # y poner la IP de su computador: http://192.168.x.x:8000
npx expo start
```

Abrir con **Expo Go** (escanear el QR de la terminal) con el teléfono en la misma red wifi.
Todos los módulos que usa la app vienen incluidos en Expo Go.

- `.env` apunta a producción (`https://controlworldms.cl`); `.env.local` lo sobreescribe en
  desarrollo y no se sube al repositorio.
- El perfil `production` de `eas.json` fija `EXPO_PUBLIC_API_URL=https://controlworldms.cl`
  y desactiva la demostración. El AAB de Play Store usa así la API pública aunque el
  computador tenga una dirección local configurada para desarrollo.
- En desarrollo la dirección del servidor también se puede cambiar en el teléfono: pantalla
  de ingreso → enlace del servidor al pie. En la app publicada ese enlace no existe: el
  servidor es el que se compiló (ver "Seguridad de la sesión").
- Tras cambiar un `.env`, reiniciar `npx expo start`.

## Quién ve qué

### Módulos y cámaras

`/login` y `/me` agregan `usuario.modulos` sin modificar los campos existentes de `v1`.
Checklist conserva el acceso actual para todos los usuarios autenticados. Cámaras requiere
el permiso web `camaras.view`; el backend entrega únicamente grupos activos asignados al
usuario y cámaras activas dentro de ellos, incluso para administradores de grupos.
La pertenencia al grupo se comprueba nuevamente antes de iniciar cada transmisión.

Para habilitar cámaras, otorgue `camaras.view` y asigne el usuario al grupo desde la web.
Los permisos se actualizan al abrir la app, volver al primer plano o recuperar conexión.
Sesiones de una API anterior conservan Checklist, pero no habilitan Cámaras por defecto.

No se guardan cámaras ni tokens de reproducción para uso sin conexión. El visor se cierra
al salir de la pantalla, perder conexión o pasar la app a segundo plano. Imou utiliza el
SDK existente de `public/vendor/imou` y un kitToken limitado al dispositivo. Las cámaras
IP utilizan el visor web de MediaMTX, que debe ser accesible desde el teléfono; en producción
use HTTPS y configure también la protección de acceso del servicio de video. La autorización
de la API no reemplaza la seguridad del servidor MediaMTX cuando se conoce una URL de video.
Es necesario desplegar los cambios de la API en `../controlworldms` junto con esta app.

### Monitoreo MP

El módulo se muestra en Inicio si la API informa el permiso `mp.view`; no agrega una
pestaña inferior. La API del backend aplica `MpEquipo::visiblesPara` y la política del
equipo a cada solicitud. Para usuarios sin `mp.manage`, se requiere un centro de costo
de sus proyectos y, cuando existen asignaciones explícitas, también estar asignado al
equipo. Los permisos de acceso y cámara se comprueban en el servidor.
La app se limita a las funciones del rol MEL: no ofrece administración de equipos ni
reporte anual. Las asignaciones de proyectos se consultan en el servidor y pueden cambiar.

La información MP se consulta en línea y no se guarda como lectura actual sin señal.
El mapa se abre inicialmente y permite seleccionar equipos. Sus tarjetas muestran el
promedio de una hora y abren un panel con el resumen, las notas, las alertas y el acceso
al detalle. El detalle incluye una sala de control compacta que se puede ampliar con dos dedos.
Los informes descargados quedan en la carpeta temporal de la app, que se limpia al cerrar
sesión.
La versión móvil no incluye el reporte anual. El backend y la app se deben desplegar
conjuntamente para habilitar este módulo.

### Permisos laborales

El módulo aparece en Inicio para las cuentas habilitadas por la API (`solicitar-permiso-laboral`).
Consulta cargos, ubicaciones y jefaturas del servidor; después de cargar el catálogo una vez,
se puede completar y firmar una solicitud sin conexión. La solicitud queda en SQLite con su
firma en los documentos de la app y se envía al recuperar señal. El backend identifica cada
envío mediante `client_uuid`, por lo que un reintento tras perder la respuesta no duplica el
permiso ni sus correos. Las validaciones finales se ejecutan en el servidor; si el catálogo
cambió o la solicitud ya no es válida, queda marcada para atención en el teléfono.

Las solicitudes por horas pueden ser con goce hasta el límite definido por el backend; las
solicitudes por días son sin goce. La app muestra ese cálculo antes de firmar. El módulo
incluye el espacio de Vacaciones como próximamente, sin enviar solicitudes de ese tipo.
Despliegue la migración de `client_uuid` del proyecto `../controlworldms` antes de activar
el módulo en producción.

#### Demostración en desarrollo

Con la app apuntando al Laravel local, ingrese con una cuenta que tenga acceso a los
equipos y grupos de cámaras que quiere presentar. En Expo Go, active o desactive
**Perfil → Aplicación → Demostración**. Esta preferencia del teléfono tiene prioridad
sobre `EXPO_PUBLIC_DEMO_RECURSOS` en `.env.local`, que define el estado inicial.
Para aplicar un cambio en ese archivo, detenga y vuelva a iniciar Metro.

La app sustituye las lecturas, los gráficos y los reportes MP por datos de muestra y
abre una imagen local en los visores de cámara.
El ingreso, los permisos y los listados siguen usando Laravel. La exportación de
informes PDF se deshabilita durante la demostración para evitar mezclar datos.

### Checklist y documentación

Son dos permisos distintos: **ver la documentación** de un vehículo y **hacerle el
checklist**. El primero se limita, el segundo no.

- **Documentación** (listado de Vehículos, ficha y PDF): cada usuario ve solo los vehículos
  de los **proyectos que tiene asignados** —los que se marcan al editarlo en la web,
  "Seleccionar Proyectos"—, igual que el listado de vehículos de la web. Un conductor no
  entra a la documentación de otras faenas. Quien administra la flota (permiso
  `vehiculos.index`) los ve todos. El filtro vive en `AlcanceVehiculos` del backend; un
  vehículo de otro proyecto responde 403 con el motivo, que la app muestra tal cual.
- **Checklist**: a cualquier vehículo, siempre que se escanee el adhesivo pegado en él. Si
  el conductor está parado al lado, puede revisarlo aunque sea de otra faena; es lo mismo
  que hace la web con el QR. El permiso de escaneo vive en memoria (`src/lib/escaneo.ts`),
  vence a los 15 minutos y se borra al terminar o cerrar la app: no se puede "guardar" un
  vehículo para llenarlo después desde el escritorio.
  - Un vehículo fuera de sus proyectos no está en el catálogo descargado, así que solo se
    pide al servidor al escanearlo (`/vehiculos/{id}/para-checklist`): para ese caso hace
    falta señal. La app lo lleva directo al formulario, avisa que es de otro proyecto y no
    lo suma al listado ni descarga sus PDF.
- **Historial**: cada usuario ve solo sus propios checklists. El backend lo acota por
  `usuario_id`, igual que "Mis Checklists" en la web.

> Para ver a quién le queda vacío el listado de vehículos:
>
> ```bash
> php artisan vehiculos:revisar-alcance
> ```
>
> Un usuario sin proyectos asignados no ve la documentación de ninguno (aunque sí puede
> hacer checklists). Para desactivar el filtro, poner `'filtrar_por_proyecto' => false` en
> `config/vehiculos.php`; no es una variable de entorno, se cambia en el repositorio.

## Seguridad de la sesión

La app es pública y no lleva ningún secreto adentro: todo depende de la cuenta. Con
personal que rota, esto es lo que protege los datos:

- **Baja de un usuario**: en la web, Administración → Usuarios → botón de desactivar. Deja
  de poder ingresar a la web y a la app, y se le cierran las sesiones abiertas. No se borra
  nada de lo que hizo. Desde el mismo listado, el botón del teléfono muestra en qué
  dispositivos tiene la cuenta abierta y permite cerrarla en uno solo.
- **Teléfonos sin uso**: tras 60 días sin usar la app, ese teléfono tiene que volver a
  ingresar (`config/app_movil.php` en el backend). Quien la usa a diario nunca lo nota.
- **Al terminar la sesión** —por "Cerrar sesión" o porque el servidor la rechazó— la app
  borra del teléfono el catálogo de vehículos, el historial y los PDF descargados
  (`src/lib/limpieza.ts`). El siguiente conductor que ingrese en ese teléfono no ve nada
  del anterior. Se conservan los checklists terminados sin enviar y los borradores, que
  quedan atados a su usuario.
- **Servidor fijo**: en la app publicada no se puede cambiar la dirección del servidor,
  para que nadie pueda desviar a un conductor a un servidor falso y quedarse con su
  contraseña.

Límite conocido: la app abre sin consultar al servidor para poder trabajar sin señal. Un
teléfono con la sesión revocada que no se conecta (modo avión) sigue mostrando lo que ya
tenía descargado hasta que logre hablar con el servidor.

## Archivos guardados en el teléfono

Los PDF (documentos de vehículos y comprobantes de checklist) se descargan **una sola vez**
y quedan en la carpeta de documentos de la app, no en la caché: así el sistema no los borra
al liberar espacio y siguen disponibles sin señal.

- Cada archivo lleva su versión en el nombre, tomada de `actualizado_en`. Si el documento se
  renueva o el checklist se firma o aprueba, se baja la versión nueva y se borra la anterior.
- Antes de darlos por buenos se comprueba que sean un PDF legible. Si la descarga se cortó,
  el archivo se borró desde fuera de la app o quedó corrupto, se vuelve a descargar solo.
- El comprobante se puede bajar desde el propio listado del historial, sin entrar al detalle.
- En Perfil → Archivos descargados se ve cuánto ocupan y se pueden borrar todos.

## Rendimiento en equipos de gama baja

La app está pensada para teléfonos modestos de terreno:

- Listas virtualizadas con `initialNumToRender` bajo, `windowSize` reducido y
  `removeClippedSubviews` en Android: solo se dibuja lo que se ve.
- Tarjetas de ítem y filas memoizadas, con manejadores estables: responder un ítem
  redibuja esa tarjeta, no las otras 40 del checklist.
- Las fotos se reducen a 1280 px de lado mayor antes de guardarse, y se toman de a una.
- Los modales (incidente, firma) se montan solo al abrirlos.
- El borrador se guarda con medio segundo de espera entre escrituras, no en cada tecla.

## Cómo funciona sin conexión

```
Formulario ──► borrador (SQLite, se guarda mientras se llena)
     │
     └─ firmar ──► cola de envío (SQLite) + fotos y firma en disco
                        │
                        ├─ con señal: se envía de inmediato
                        └─ sin señal: queda "por enviar" y se reintenta solo al recuperar
                           conexión, al abrir la app y cada minuto mientras está abierta
```

- **Catálogo** (`src/lib/catalogo.ts`): al iniciar sesión se descarga `/catalogo` —vehículos
  con documentos e incidentes abiertos, plantillas con sus ítems— y se guarda en SQLite. Con
  eso se puede abrir la ficha de un vehículo y llenar un checklist sin señal.
- **Cola** (`src/lib/cola.ts`): todo checklist terminado pasa por la cola, haya o no señal.
  Cada uno lleva un `client_uuid`; el backend lo usa para que un reintento nunca cree un
  registro duplicado.
- **Fecha real**: el checklist se registra con la hora en que se terminó (`realizado_en`),
  no con la hora en que se sincronizó, así el reporte semanal lo cuenta en el día correcto.
- **Errores**: fallos pasajeros (sin señal, 5xx) se reintentan; un rechazo de validación
  (422) queda como "requiere atención" con el motivo, para reintentar o descartar a mano.
- **Estado de documentos**: se recalcula en el teléfono con la fecha del día, porque los
  datos guardados pueden tener días. El servidor lo vuelve a calcular al recibir el checklist.
- Lo que **no** hace todavía: enviar con la app cerrada (ver "Siguientes pasos").

## Estructura

```
src/
  app/                      Rutas (Expo Router)
    _layout.tsx             Fuentes, sesión y guardas de acceso
    login.tsx
    (app)/
      _layout.tsx           Navegación + arranque de la sincronización
      (tabs)/               Inicio · Checklist · Cámaras · Perfil
      vehiculos.tsx         Catálogo y búsqueda de vehículos
      historial.tsx         Historial de checklists propios
      camara/[id].tsx       Visor en vivo (solo con conexión)
      escanear.tsx          Lector de QR
      vehiculo/[id].tsx     Ficha y documentos
      checklist/nuevo/[vehiculoId].tsx    Formulario
      checklist/resultado/[uuid].tsx      Enviado / guardado / con error
      checklist/[id].tsx    Detalle de un checklist del servidor
      visor.tsx             Visor de PDF (iOS)
  components/               Interfaz (ui/ = piezas base, checklist/ = formulario)
  constants/theme.ts        Colores de la web (primary #009486, slate, semánticos)
  lib/
    api.ts  config.ts       Cliente HTTP y dirección del servidor
    db.ts                   SQLite: caché y cola
    sesion.tsx              Token (SecureStore) y usuario
    catalogo.ts cola.ts borrador.ts sincronizacion.ts   Trabajo sin conexión
    checklist.ts vehiculos.ts formato.ts                Reglas (sin dependencias nativas)
    documentos.ts archivos.ts fotos.ts                  Archivos en el teléfono
pruebas/                    Jest
scripts/generar-iconos.mjs  Ícono y pantalla de carga
```

## API del backend (`/api/app/v1`)

Autenticación con token personal de Sanctum (`Authorization: Bearer …`). Código en
`controlworldms/app/Http/Controllers/Api/App` y `app/Services/Vehiculos`.

| Método | Ruta                                        | Uso                                            |
| ------ | ------------------------------------------- | ---------------------------------------------- |
| POST   | `/login`                                    | Entrega el token                               |
| GET    | `/me` · POST `/logout`                      | Usuario actual · revoca el token               |
| GET    | `/camaras/grupos`                           | Grupos y cámaras autorizados                   |
| POST   | `/camaras/{camara}/transmision`             | Visor MediaMTX o kitToken Imou autorizado      |
| GET    | `/catalogo`                                 | Todo lo necesario para trabajar sin conexión   |
| GET    | `/vehiculos/{id}`                           | Un vehículo al día                             |
| GET    | `/vehiculos/{id}/documentos/{doc}/archivo`  | PDF del documento                              |
| GET    | `/checklists`                               | Historial propio (paginado, filtro por estado) |
| POST   | `/checklists`                               | Crea un checklist (multipart, idempotente)     |
| GET    | `/checklists/{id}` · `/checklists/{id}/pdf` | Detalle · PDF                                  |
| GET    | `/permisos/catalogo`                          | Cargos, ubicaciones, jefaturas y reglas      |
| GET    | `/permisos?vista=propios`                     | Solicitudes propias                          |
| POST   | `/permisos`                                   | Registra una solicitud firmada e idempotente |
| GET    | `/permisos/{id}`                              | Detalle y estado de una solicitud            |

## Verificación

```bash
npm test             # reglas, colas sin conexión (SQLite real) y pantallas
npm run typecheck
npm run lint
npx expo-doctor
```

## Publicar

`eas.json` trae tres perfiles. Con una cuenta de Expo (`npx eas-cli@latest login`):

```bash
npx eas-cli@latest build --profile preview --platform android   # APK para instalar directo
npx eas-cli@latest build --profile production --platform all    # tiendas
```

El identificador de la app (`bundleIdentifier` / `package` en `app.json`) es
`cl.worldclassms.control`; una vez publicada en las tiendas no se puede cambiar. Si se quiere,
reemplazar el ícono antes del primer build (`npm run iconos`, ver el script).
El servidor de producción debe usar **https**: iOS y Android bloquean http en apps publicadas.

## Actualizar la app ya instalada

Hay dos formas de hacer llegar un cambio, según qué se tocó:

| Cambio                                                           | Cómo se entrega                    | Comando                                                          |
| ---------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| Pantallas, textos, lógica, estilos, imágenes (JS/TS)             | Sola, al abrir la app (EAS Update) | `npx eas-cli@latest update --channel production -m "qué cambió"` |
| Ícono, permisos, versión de Expo, una librería con código nativo | Build nuevo, por la tienda         | `npx eas-cli@latest build --profile production`                  |

Con EAS Update el teléfono baja el cambio en segundo plano al abrir la app y lo aplica la
**siguiente** vez que se abre: un conductor lo ve al segundo arranque, no al primero. Sin
señal sigue funcionando con la versión que ya tiene.

**La regla que no hay que olvidar:** una actualización solo llega a los builds con la misma
`version` de `app.json` (`runtimeVersion` usa la política `appVersion`). Cada vez que un
cambio exija build nuevo, **suba `version`** (1.0.0 → 1.1.0) antes de compilar. Si no, una
actualización de JS que use código nativo nuevo le llegaría a teléfonos con el build viejo
y la app se cerraría al abrir.

Cada perfil de `eas.json` escucha su propio canal (`development`, `preview`,
`production`), así que se puede probar un cambio en `preview` antes de mandarlo a todos.

Configuración inicial, una sola vez y con la cuenta de Expo de la empresa:

```bash
npx eas-cli@latest login
npx eas-cli@latest init               # crea el proyecto y anota su projectId en app.json
npx eas-cli@latest update:configure   # anota la URL de actualizaciones en app.json
```

Las actualizaciones no funcionan en Expo Go ni en `npx expo start`: solo en builds.

## Siguientes pasos sugeridos

1. Envío en segundo plano con la app cerrada (`expo-background-task`; requiere build propio).
2. Notificaciones: checklist aprobado o rechazado, documentos por vencer.
3. Firma del supervisor dentro de la app (hoy es por QR hacia la web).
4. Abrir la app al escanear el QR con la cámara del teléfono (enlaces universales).
5. Nuevos módulos sobre la misma base: incidentes, mantenciones, activos fijos.
