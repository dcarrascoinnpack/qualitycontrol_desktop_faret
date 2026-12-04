# Inventario de Muestras (INNPACK): diseño para revisión

Estado: **diseño aprobado en lo general (04-12) y validado con 5 NP reales en solo lectura (sección 10); nada implementado.** No se ejecutó SQL, no se modificó código ni se consultó producción.
Es un desarrollo separado de 1.8.42 (ya publicada). Se implementará en una rama nueva y entrará en una versión posterior.

Archivos de este diseño:
- `mockup_inventario_muestras.html`: listado, registro desde NP, edición/historial/anulación y registro manual. Se abre
  en Edge.
- `sql/2026_12_inventario_muestras_BORRADOR.sql`, con su `_rollback_BORRADOR.sql` y
  `_verificacion_SOLO_LECTURA.sql`.
- Fuente: `docs/Inventario Muestras.xlsx`. Se analizó desde una copia; el original no se tocó.

## 1. Qué se registra

Cada fila es una **muestra física que Calidad INNPACK archiva**. La identifican la NP, el pliego y el componente
(SKU + descripción) troquelado.

Planilla actual:
- 232 filas, del 10-03 al 12-11-2026.
- 140 NP Faret, 173 SKU distintos.
- 16 columnas en la Hoja1, filas 6 a 238.

**Hallazgo clave:** un mismo SKU puede tener varios componentes. Por ejemplo, la descripción cambia de `TP.` (tapa) a
`BS.` (base), o de `ES.` a `INT.`, con el mismo SKU, NP y pliego. Por eso un registro nuevo se identifica por el
**proceso FPS** (componente) elegido, no solo por NP + pliego + SKU.

## 2. Las 16 columnas

Siglas usadas en la tabla:
- **Oblig.:** obligatoriedad para registros nuevos o editados.
- **Edit.:** posibilidad de edición.
- **NI:** NP Innpack.

En el histórico importado nada es obligatorio: se conserva tal cual.

| # | Columna (encabezado exacto) | Origen en un registro nuevo | Oblig. | Edit. | Validación (API) |
|---|---|---|---|---|---|
| 1 | Fecha de troquel | FPS: **inicio de preparación** (`SetupStartDate`) de la sesión de TROQUEL del pliego; por defecto la primera, se puede elegir otra (validado: coincide al segundo) | No (vacía = pendiente, como hoy) | Sí | Fecha válida, no futura (+1 día de tolerancia) |
| 2 | NP Faret | FPS (orden) | Sí, o la NI | Bloqueada si viene de FPS | Entero > 0 |
| 3 | NP Innpack | FPS (orden) | No (orden solo Faret) | Bloqueada si viene de FPS | Entero ≥ 0 (0/vacío = sin NI) |
| 4 | Pliego | FPS: `NrPl` del proceso TROQUEL; se sugiere el que coincide con el n.º de ítem del artículo; si hay más de uno posible, se elige | Sí | Bloqueada si viene de FPS | 1–99 |
| 5 | Cliente | FPS (`RazonSocial` de la orden, sin el prefijo «INNPACK SpA-») | Sí | Bloqueada si viene de FPS | ≤ 150 |
| 6 | SKU | Artículo de la nota de venta INNPACK (ya viene en la misma consulta FPS); orden solo Faret: artículo del proceso PEGADO, o se digita y se completa desde SAP | Sí | Bloqueada si viene de FPS | Texto ≤ 40 |
| 7 | Descripcion | Misma fuente que el SKU (texto abreviado TP./CJ./ES., igual que la planilla) | Sí | Bloqueada si viene de FPS | ≤ 250 |
| 8 | Perfil | SAP vía apisapfaret `GET api/articulos/{sku}` (sin empresa): perfil de la compañía **FARET** (en INNPACK viene vacío), regla de fps-api: se usa si el nombre coincide; si no, historial; si no, se digita | No | Sí | ≤ 60 |
| 9 | PxP (pliego) | Historial: último valor del mismo SKU; si no, se digita | No | Sí | 1–999 |
| 10 | Area | Historial: último del mismo SKU, si no el del cliente; catálogo | Sí | Sí | Industrial / Fruta / Prueba |
| 11 | Embalaje | Historial: último del mismo SKU; combo con valores ya usados | No | Sí | ≤ 100 (texto libre con sugerencias) |
| 12 | Fondo o master | Historial; por defecto «No aplica» | Sí | Sí | No aplica / Master / Fondo |
| 13 | Disponibilidad | Automática «No aplica» si (12) es «No aplica»; si no, se elige | Sí | Sí (salvo «No aplica» automático) | No aplica / Disponible / No disponible |
| 14 | Muestra de archivo | Manual | No (vacía = pendiente) | Sí | Innpack / Faret / Innpack - Faret / No aplica / No disponible / No procesado aún |
| 15 | Carpeta | Manual | No (vacía = pendiente) | Sí | Recibida / Duplicado / Recibida - Duplicado |
| 16 | Observaciones | Manual | No | Sí | ≤ 500 |

**Origen en el listado:** cada registro muestra si viene del Excel (importado), de FPS o es manual.

**Campos bloqueados:** los que vienen de FPS no se editan, porque provienen de la orden elegida. Si la orden estaba
mal, se anula el registro y se crea de nuevo. En registros manuales o importados, todos los campos son editables.

**Por qué el historial y no fps-api para PxP y Embalaje:** en la planilla, 59 filas repiten un SKU ya registrado.

| Campo | Coincide con la fila anterior del mismo SKU |
|---|---|
| Área | 59/59 |
| Fondo o master | 59/59 |
| Perfil | 57/59 |
| Embalaje | 51/59 |
| PxP | 47/59 |

Además, 43 de 44 clientes usan siempre la misma Área. El propio historial sugiere bien esos campos **sin modificar
fps-api**. Los moldes de FPS (`NumeroMoldes`) no están en el endpoint que se reutiliza, y no se agregan.

## 3. Flujo (ver mockup)

1. **Nuevo registro desde NP:** la usuaria escribe una NP Faret o Innpack y presiona Enter.
   - Lectura: fps-api `GET /api/produccion/laboratorio/registros?np=`, el mismo que ya usa Laboratorio. Trae la orden,
     los procesos (pliego, SKU, descripción) y las sesiones de TROQUEL.
   - Perfil: apisapfaret `api/articulos/{sku}`, a lo sumo 20 SKU por NP y en cola.
   - Registros existentes: `inventario-muestras?np=`.
2. Aparece un componente por fila:
   - Los ya registrados se marcan «Ya registrado n veces».
   - Si hay varias sesiones de troquel, se elige en un combo.
   - Si la NP corresponde a varias órdenes, primero se elige la orden. No se adivina.
3. La usuaria marca uno o varios componentes y completa una sola vez los campos que faltan; los sugeridos se pueden
   cambiar. Luego registra todo de una vez.
4. **Repetidos:** si ya existe un registro vigente del mismo proceso FPS, o de NP Faret + pliego + SKU + descripción, se
   avisa. Para continuar se exige un motivo (p. ej. «Segunda entrada»), que queda en el historial. Nunca se bloquea,
   porque en la planilla hay segundas entradas legítimas.
5. **Registro manual:** solo si FPS no tiene la NP o no responde. Queda con origen «Manual» y no se completa con
   supuestos.
6. **Editar / Ver historial / Anular:**
   - La anulación es lógica, con motivo obligatorio; no hay borrado.
   - Las anuladas se ven con «Incluir anuladas».
   - Cada creación, edición o anulación queda con usuario, fecha, valor anterior y valor nuevo.
7. **Listado:** usa los filtros del mockup. El orden es por fecha de troquel, con las pendientes al final, como la
   planilla. «No disponible» va en rojo y las celdas amarillas del histórico se conservan.

Típicamente se digita 1 campo (la NP) y se hacen 3 a 6 clics, frente a 16 campos por fila hoy.

## 4. Revisión de los 14 posibles duplicados (no se elimina ninguno)

Se agruparon por NP Faret + NP Innpack + pliego + SKU. Todos se importan como están.

| Tipo | Grupos (filas Excel) | Qué los diferencia | Lectura propuesta |
|---|---|---|---|
| **A. Componentes distintos** | #4 (75/76), #12 (200/201) | Descripción `ES.`/`INT.` y `BS.`/`TP.` | **No son duplicados**: son piezas distintas del mismo SKU |
| **B. Segunda entrada declarada** | #5 (109/221), #6 (110/219), #7 (161/216), #8 (162/217), #9 (170/220) | Otra fecha de troquel (semanas después) y observación «Segunda entrada» | Nueva producción: muestra legítima |
| **C. Mismo componente, PxP distinto** | #1 (66/72), #2 (67/73), #3 (71/74). NP 22455, sin NP Innpack, misma fecha y hora | PxP 10 frente a 4; en #3 una dice «Solo se emplacó en Innpack» | Probablemente dos troquelados con distinto número de piezas (o un error de PxP). **Consultar** |
| **D. A confirmar** | #10 (195/196), #13 (206/210) | Perfil `P0008179` frente a `P008179`; una sin Muestra de archivo; #13 con otra fecha | Probable fila repetida (o segunda muestra sin nota). **Consultar** |
| | #11 (197/198) | **Cliente distinto** (GRUPO ROSE SPA frente a DOLE CHILE S.A.) con la misma NP | Raro: una NP tiene un solo cliente en FPS. **Consultar** |
| | #14 (208/209) | La descripción difiere solo en un espacio inicial; una sin Muestra de archivo | Probable fila repetida. **Consultar** |

## 5. Celdas amarillas (para consultar con la usuaria)

| Celda | Columna | Valor | Contexto | Hipótesis |
|---|---|---|---|---|
| I12 | Perfil | P001602 | Viña, carpeta Recibida | Perfil verificado o corregido a mano |
| I80, I85, I86 | Perfil | P008053 | Cliente INNPACK SpA, «PRUEBA INDUSTRIAL» Garcés | Perfil de una prueba industrial (provisional o por confirmar) |
| D111 | NP Innpack | 3983 | NP Faret 22751; en Laboratorio esa muestra no tiene proceso FPS | NP Innpack completada o verificada después |
| O124, P124 | Muestra de archivo (vacía), Carpeta | —, Recibida | Observación «Solo se emplacó en Innpack» | Pendiente: no hay muestra de archivo Faret |
| Q151 | Observaciones | «Podría servir para FRUKA mismo perfil» | Mismo perfil que otro cliente | Nota para seguimiento o para compartir |
| N187 | Disponibilidad | No disponible | Master, archivo Innpack | Alerta de muestra no disponible (seguimiento) |

Hipótesis común: **«dato a revisar o confirmar»**.

También hay marcas sin datos claros: una negrita en P12 y bordes gruesos bajo J9, J13, P14 y Q14. Parecen marcas de
avance o de formato.

**Propuesta:**
- Conservar las celdas amarillas en el registro (`celdas_resaltadas`) y volver a pintarlas al exportar el Excel.
- No crear todavía un marcador nuevo de «revisar». Si la usuaria confirma que lo usa, se agrega como un indicador
  simple, en una fase posterior.

## 6. Conservación íntegra del histórico

Se importan **las 232 filas, con todos sus valores tal cual**:
- **Columnas en la base:** sin restricciones de catálogo, para guardar `7`, `788`, `Especial P000112`, NP Innpack `0`,
  espacios iniciales y finales, `recibida` en minúscula, `Sin informacion`, perfiles de 7 dígitos y las 14 posibles
  duplicadas.
- **Respaldo literal:** cada fila guarda además `datos_originales` (JSON con el valor y el tipo de cada celda),
  `fila_excel` y `celdas_resaltadas`.
- **Fechas:** se conservan con hora y milisegundos (`DATETIME2(3)`).
- **Validación:** las reglas de catálogo y de obligatorios se aplican solo a registros nuevos y a los campos que se
  cambien. Editar un registro histórico no obliga a corregir los demás campos.
- **Script de importación:**
  - Es un script SQL de INSERT parametrizado por fila, generado una vez desde la planilla congelada en la fecha de
    corte.
  - Usa `IF NOT EXISTS` por `fila_excel`, de modo que se puede ejecutar dos veces sin duplicar.
  - Las filas quedan con origen `IMPORTACION`.
  - Incluye la verificación de conteos y sumas frente a la planilla.
  - Lo ejecuta el DBA.
- **Exportación:** el Excel exportado de lo importado reproduce los mismos valores.

## 7. Diseño técnico mínimo

**Base de datos** (`calidad_db`, ver `sql/`):
- Una tabla, `dbo.inventario_muestra`.
- `GRANT SELECT, INSERT, UPDATE`, sin DELETE.
- Auditoría: se reutiliza `dbo.trazabilidad_auditoria` con `entidad = 'INVENTARIO_MUESTRA'`. Ya existe y la API ya tiene
  SELECT e INSERT.

**API INNPACK:** `InventarioMuestrasController` y `InventarioMuestrasRepository`, con SqlClient parametrizado como
ProductoTerminado. Todos los endpoints llevan `[RequiereModulo(..., "inventario-muestras")]` (la prueba por reflexión
existente lo exige).

| Método y ruta | Uso | Permiso |
|---|---|---|
| `GET api/inventario-muestras?desde&hasta&np&cliente&texto&area&fondoMaster&disponibilidad&archivo&carpeta&incluirAnuladas` | Listado | VER |
| `GET api/inventario-muestras/{id}` | Detalle con historial | VER |
| `POST api/inventario-muestras` | Crear de 1 a 50 filas en una transacción; devuelve los posibles repetidos si falta `motivoRepetido` | EDITAR |
| `PUT api/inventario-muestras/{id}` | Editar; los campos de FPS no se aceptan si el origen es FPS | EDITAR |
| `POST api/inventario-muestras/{id}/anular` | Anular con motivo obligatorio | EDITAR |
| `GET api/inventario-muestras/excel?(filtros)` | Excel con el formato de la planilla (base64) | VER |
| `GET api/inventario-muestras/sugerencias?sku&cliente` | Sugerencias del historial: último del mismo SKU, área del cliente, embalajes usados | VER |

**Seguridad en el backend:**
- El usuario se toma del JWT, nunca del payload.
- Todas las consultas son parametrizadas. Los filtros se arman con parámetros; ordenamiento y columnas van por lista
  blanca.
- Validación de tipos, largos y catálogos.
- Límite de 50 filas por creación y de 5.000 en el listado.
- Las respuestas de error no exponen SQL.
- Solo INNPACK: el módulo se registra como INNPACK y la API rechaza sesiones FARET.

**Excel con el formato exacto:**
- Lo genera la API usando la **planilla original sin filas como plantilla embebida**. Esa plantilla conserva logo,
  título, anchos, filtro, paneles fijos, formato condicional «No disponible», impresión y estilos.
- Solo se reemplazan las filas de datos, copiando el estilo de la fila 7 de la plantilla, y se ajustan el rango del
  filtro y del formato condicional. Las celdas resaltadas se pintan en amarillo.
- Se hace con `System.IO.Compression` y XML de .NET: **sin dependencias nuevas**.
- Ventaja: una sola implementación, que el escritorio y la web Java solo reenvían (no se repite el caso REG-LAB-04 con
  C# y Java duplicados).
- El título lleva el año del filtro: «INVENTARIO MUESTRAS CAJA MASTER Y FONDOS 2026».

**PDF:** `PrintExporter.printTable`, el exportador de tablas ya existente, en horizontal y sobre el listado filtrado.
Funciona igual en Photino y en la web.

**Escritorio (Photino):**
- `src/Backend/Modules/InventarioMuestras/InventarioMuestrasHandler.cs`, más el servicio de la API INNPACK.
- Rama `inventarioMuestras` en `MessageRouter`.

| Acción del bridge | Tipo | Registro en permisos |
|---|---|---|
| `inventarioMuestras.list`, `.detalle` | Lectura (por sufijo) | — |
| `inventarioMuestras.consultarNp` | Lectura | Agregar a `AccionesLectura` |
| `inventarioMuestras.exportarExcel` | Lectura | Agregar a `AccionesLectura` |
| `inventarioMuestras.crear`, `.actualizar`, `.anular` | Escritura | — |

- `consultarNp` reutiliza `FpsRegistroProduccionApiService.ObtenerRegistrosLaboratorioAsync` (fps-api ya desplegado) y
  `SapRecepcionApiClient` para el perfil. Si SAP rechaza la ruta, el perfil sale del historial o se digita.
- `PermisosService.Modulos["inventario-muestras"]`, solo INNPACK.
- Front `modules/inventario-muestras/` con prefijo CSS `inm-`, entrada en el sidebar y novedades de la versión que lo
  incluya.
- Los botones de escritura llevan textos («Registrar», «Guardar», «Anular») para que el modo VER los oculte.

**Web Java (compatibilidad):**
- Reglas INNPACK en `BridgeConfig.java` y `PermisosModulo.java`, con listas blancas de campos para crear y actualizar.
- `InventarioMuestrasBridgeHandler` como proxy de la API, con `exportarExcel` en base64.
- `consultarNp` reutiliza los clientes FPS (Laboratorio) y apisapfaret (Recepción) que ya tiene.
- Pruebas de contrato y huellas, más la sincronización del `www`.

**Sin cambios en fps-api.**

## 8. Por confirmar antes o durante la implementación

1. **Acceso a `api/articulos/{sku}`:** apisapfaret de producción tiene una lista blanca de rutas por consumidor. TI
   confirma si el consumidor del escritorio y de la web la incluye. Si no, el perfil sale del historial o se digita.
   No hace falta tocar fps-api.
2. **Con datos reales, en solo lectura y con autorización:**
   - Que `NrPl` sea el pliego de la planilla.
   - Que `ItemCode` e `ItemName` sean el SKU y la descripción.
   - Qué hora usa la usuaria como fecha de troquel.
   - Muestra sugerida: 5 NP de la planilla.
3. **Preguntas para la usuaria** (con valor por defecto):

| Pregunta | Por defecto |
|---|---|
| Celdas amarillas | Se conservan; no se agrega marcador nuevo |
| Duplicados de tipo C y D | Se importan tal cual; ella decide si anula alguno después |
| Fecha de troquel: ¿inicio o término de la sesión? | Inicio |
| Las 56 filas solo Faret (sin NP Innpack) | Se incluyen; las archiva Calidad INNPACK y FARET queda como origen identificado |
| Quién edita y anula | Permiso EDITAR del módulo |

## 9. Fases y orden de despliegue

| Fase | Contenido | Esfuerzo |
|---|---|---|
| 0 | Aprobación de este diseño, respuestas de la usuaria, confirmación de TI (ruta SAP) y fecha de corte | — |
| 1 | SQL (DBA) y API (CRUD, Excel con plantilla, pruebas de API y del xlsx) | 1,5–2 d |
| 2 | Escritorio (handler, permisos, front, PDF, novedades); arnés con puente simulado y E2E en el entorno aislado | 2 d |
| 3 | Script de importación más verificación de conteos frente a la planilla | 0,5 d |
| 4 | Web Java y contrato | 1–1,5 d |

**Orden de despliegue:** SQL → importación → API INNPACK → escritorio (instalador consolidado) → web.

Cada paso se hace con autorización. Las pruebas nativas de Photino y las de sesión real las hace una persona.

## 10. Validación técnica con datos reales (04-12-2026, solo lectura)

Se ejecutó un arnés temporal fuera del repo, solo con GET, y luego se borró junto con la copia de `config.json`. Las NP
fueron 22455, 22501/3900, 22782/3996, 23063/4119 y 23067/4122: 22 filas de la planilla y 14 SKU.

| Dato | Resultado | Decisión |
|---|---|---|
| NP Faret / NP Innpack | Una orden por NP; coinciden en las 5 (22455 sin NP Innpack = 0) | FPS |
| Cliente | FPS lo entrega como «INNPACK SpA-DOLE CHILE S.A.»; la planilla, como «DOLE CHILE S.A.» | Quitar el prefijo «INNPACK SpA-» |
| Pliego | Es el `NrPl` del proceso TROQUEL. El número de ítem de la nota de venta coincide con el pliego en las órdenes de fruta. En 22501 dos piezas (ES. e INT.) salen del mismo pliego 1 | Sugerir y dejar elegir |
| SKU y descripción | El proceso TROQUEL trae el código del pliego troquelado (`ST110…`), **no el SKU**. El SKU y la descripción abreviada salen de los **artículos de la nota de venta INNPACK** (ya vienen en la consulta) o del proceso PEGADO | Fuente: NV INNPACK + PEGADO |
| Fecha de troquel | Coincide **al segundo** con el **inicio de preparación** de la sesión de troquel (12:56:03, 08:41:52, 12:01:17, 14:16:25, 11:42:16, 13:58:58, 07:00:00). Las segundas entradas corresponden a sesiones posteriores | `SetupStartDate`, eligiendo la sesión |
| Perfil | apisapfaret responde **HTTP 200** con la clave actual del escritorio. En la compañía INNPACK el perfil viene vacío; en FARET está y coincide con la planilla en **14/14** SKU. «P008179» de la planilla no existe en SAP: el valor de SAP es «P0008179» | FARET, con la regla de nombre |
| Orden solo Faret (22455) | FPS tiene 2 pliegos troquelados y 3 pegados; la planilla tiene 10 filas con 7 pliegos y tapas que no figuran en FPS. Su fecha (02-07) no coincide con ninguna sesión (el troquel fue el 15-07) | Esas filas se cargan manualmente digitando el SKU, que SAP completa (descripción y perfil) |
| PxP | Sin fuente en la consulta (no se modifica fps-api) | Historial o digitación |

**Inconsistencias confirmadas en el histórico.** Se conservan tal cual; no se corrigen:
- Fila 76: el SKU de la pieza INT. debería ser 4309008000001 según la nota de venta; la planilla repite el de ES.
- Fila 197: el cliente «GRUPO ROSE SPA» no corresponde a la orden (FPS: DOLE CHILE S.A.).
- Filas 196 y 210: perfil «P008179», cuando SAP dice «P0008179».
- Grupo #10 (filas 195/196): misma sesión de troquel, fila repetida. Grupo #13 (206/210): dos sesiones distintas
  (29-10 y 31-10), segunda muestra sin nota.

**Permisos SAP.** El escritorio ya puede consultar `api/articulos` sin ampliar nada. La web Java usa otra clave
(consumidor propio en modo de control estricto). No se pudo comprobar sin leer su configuración, así que **TI debe
confirmar** que esa clave incluye la ruta `GET api/articulos/{itemCode}` (permiso de catálogo). Mientras tanto, en la
web el perfil sale del historial o se digita.

**Revisión de los borradores SQL:**
- **Compatibilidad:** mismo estilo y opciones SET que las migraciones existentes. El índice único filtrado ya se usa en
  otras migraciones. Se quitó `ROWVERSION`, que ningún otro módulo usa, para no introducir un patrón nuevo.
- **Seguridad:**
  - La guarda verifica base, usuario de la API y existencia de `trazabilidad_auditoria`. Si falla, `SET NOEXEC ON`
    impide ejecutar el resto.
  - Permiso GRANT por objeto, sin DELETE.
- **Idempotencia:** todo va con `IF NOT EXISTS`; el GRANT se puede repetir.
- **Reversibilidad:** el rollback revoca y elimina la tabla, y se niega si hay datos creados, editados o anulados por
  usuarios.
- **Histórico:** sin restricciones de catálogo, más `datos_originales`, `fila_excel` y `celdas_resaltadas`. Así entran
  las 232 filas íntegras.

**¿Listos para implementar?** Sí, con los ajustes de esta sección. Solo quedan las respuestas de la usuaria (ver
`PREGUNTAS_USUARIA.md`) y la confirmación de TI sobre la clave de la web. Ninguna bloquea empezar por la base y la API.

## 11. Fase 1 implementada en local (04-12-2026)

Detalle y procedimiento: `FASE1_PROCEDIMIENTO_SQL.md`.

- **SQL definitivo:** en la API INNPACK, rama local `feature/inventario-muestras` (`Sql/2026_12_inventario_muestras*.sql`).
  Los borradores de `docs/inventario_muestras/sql` se eliminaron.
- **Ajustes al borrador:**
  - `id_proceso_fps` pasa a BIGINT: los id de proceso FPS superan el rango de INT.
  - Edición simultánea con una columna `version INT`: cada cambio la incrementa y la API responde 409 si cambió. Es la
    solución mínima y no usa ROWVERSION.
  - Se agregó la guarda de respaldo COPY_ONLY, igual que en las migraciones de Alertas y Calidad NP.
- **API:** `InventarioMuestrasController`, `InventarioMuestrasService` (reglas por campo), `InventarioMuestrasRepository`
  (SQL parametrizado y auditoría en la misma transacción) e `InventarioMuestrasExcel`. La plantilla
  `Reportes/inventario_muestras_plantilla.xlsx` va incrustada en la DLL, sin filas, sin datos ni nombres.
- **Verificado:** el Excel de las 232 filas reales es idéntico a la planilla (3.356 celdas y 9 amarillas).
- **Límite conocido:** la API no vuelve a consultar FPS al crear. Confía en los datos FPS que envía el escritorio, que
  los obtiene de fps-api. Mitigación:
  - se exige el permiso EDITAR;
  - los datos FPS quedan bloqueados después de crear;
  - todo queda auditado.

## 12. Cierre de la Fase 1 y Fase 2 en local (04-12-2026)

**Fase 1 cerrada:** commit `b97ddde` en la rama `feature/inventario-muestras` de la API INNPACK, sin push ni despliegue. 304/304
pruebas.
- Verificación FPS en el servidor (una consulta a fps-api por NP; si FPS no responde, no se crea).
- Fecha de un registro FPS solo desde una sesión verificada.
- VER por defecto y EDITAR solo explícito.
- Endurecimiento por revisión de seguridad: guarda de respaldo con TRY/CATCH, XML válido en el Excel, límite de cuerpo (256 KB)
  y de NP por envío (10).
- La migración cambió de hash (ver `FASE1_PROCEDIMIENTO_SQL.md`).

**Fase 2 (escritorio, local, sin commit):**
- `InventarioMuestrasHandler` (rama `inventarioMuestras.` del `MessageRouter`).
- Permisos: módulo `inventario-muestras` con VER por defecto. `inventarioMuestras.*` exige el módulo venga de donde venga la
  acción.
- Pantalla `modules/inventario-muestras` (prefijo `inm-`) y entrada en el sidebar después de Laboratorio - Muestras.
- Flujo:
  - Una fila por pliego troquelado. El componente se sugiere solo si es inequívoco (ítem de la NV = pliego, o un único
    componente).
  - «Duplicar fila» sirve para dos piezas del mismo pliego.
  - La fecha la completa la API desde la sesión elegida.
  - El perfil sale de SAP con la regla de nombre de fps-api; si no, del historial.
- Excel: plantilla de la API guardada con `excel.guardar`. PDF: `PrintExporter.printTable`.

**Validado en el entorno aislado** (LocalDB, API local, front y router reales en navegador; FPS/SAP ficticios temporales fuera del
repo):
- búsqueda por NP Faret y NP Innpack;
- NP con dos órdenes;
- NP inexistente → manual con SAP;
- registro múltiple (4 filas);
- repetidos con motivo;
- edición con historial;
- conflicto de versión;
- dato FPS bloqueado;
- anulación con motivo e «Incluir anuladas»;
- manipulación por el puente rechazada;
- Excel (6 filas vigentes) y PDF (17 columnas);
- VER sin botones de escritura;
- EDITAR explícito y SIN_ACCESO.

Pendiente: Photino nativo (persona), web Java (Fase 3, incluye `PermisosModulo.java`), SQL supervisado, importación histórica.

## 13. Cierre de la Fase 2 y Fase 3 web (04-12-2026, local)

- **API** `2132cd5`: la fecha de troquel de un registro FPS ya no se edita, como el resto de los datos FPS (prueba incluida,
  304/304).
- **Escritorio** `f17ff04` (módulo).
- **Web Java** (sin commit):
  - `InventarioMuestrasBridgeHandler`: reutiliza la consulta FPS de Laboratorio;
  - reglas del gateway y `PermisosModulo` con la misma regla VER/EDITAR;
  - contrato 359/359 y snapshot del front promovido a `f17ff04`.

  El front es el mismo de Photino.
- **Diferencia conocida web:** apisapfaret no autoriza `GET api/articulos/{itemCode}` al consumidor `QualityControlWeb`. Sin
  ampliar permisos (pendiente de autorización), la web trata SAP como no disponible: el perfil sale del historial o se digita.
- Endurecimiento común: un SKU formado solo por puntos no arma una ruta hacia SAP.
- Validación manual: `GUIA_VALIDACION_MANUAL.md`.
- **Validación local de la web:** gateway 0.13.0 local contra el entorno aislado (API `2132cd5`, FPS/SAP ficticios). Resultados:
  - búsqueda por ambas NP y NP con dos órdenes;
  - NP inexistente;
  - componentes preseleccionados igual que en Photino;
  - registro con datos inyectados ignorados (`origen`/`creadoPor`);
  - sesión ajena rechazada;
  - repetido sin motivo rechazado (llega `data.repetidos`);
  - fecha FPS bloqueada;
  - conflicto de versión (llega `versionActual`);
  - anulación;
  - Excel;
  - VER sin escritura.

  Java 1355/1355, contrato Python 90/90, Node 37/37.
