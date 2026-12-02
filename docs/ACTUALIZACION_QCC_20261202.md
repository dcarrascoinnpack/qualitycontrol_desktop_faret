# Nueva actualización QCC (02-12-2026): pallets, laboratorio, inspecciones

Commits locales sin push (escritorio `fb21db9`, web `57dfc76`, API INNPACK `6389fde`, API calidad `76cfad9`). No hay instalador, paquete, publicación ni despliegue. No se intervino producción.
Las pruebas usaron datos ficticios y LocalDB.

## Bloque 1 — Clasificación de pallets (solo INNPACK)

**Reclasificación AZUL → ROJO o VERDE**
- Puede ser total o parcial.
- La cantidad que no se reclasifica conserva AZUL. No se inventa su destino.
- El estado del pallet resulta de los colores presentes:
  - un solo color presente → ese color;
  - más de uno → **PARCIAL** (incluye ROJO+VERDE sin AZUL, por decisión del usuario).
- El panel muestra las cantidades por color y el historial de cada reclasificación: usuario, fecha y motivo.
- Una reclasificación se anula con motivo. No se borra.

**Validaciones (en la API)**
- Solo se reclasifica la clasificación AZUL vigente y no anulada.
- La cantidad debe ser mayor que 0 y tener 2 decimales como máximo.
- La cantidad no puede superar el saldo AZUL.
- Si FPS no informa la cantidad del pallet, solo se admite una reclasificación total.
- Hay bloqueo de concurrencia (`UPDLOCK, HOLDLOCK` sobre la clasificación). Verificado en LocalDB con dos sesiones reales:
  dos reclasificaciones simultáneas de 700 sobre un saldo de 1000 → una pasa y la otra se rechaza (saldo 300, un solo
  registro). Dos anulaciones simultáneas de la misma reclasificación → solo una la marca y el saldo vuelve una vez.

**Fotografías**
- Se seleccionan, ven, adjuntan y consultan desde el panel.
- Formato JPG o PNG, validado por su contenido.
- Hasta 10 por envío y 25 MB cada una.
- Se guardan en el almacenamiento existente (`uploads/control`, con URL firmada).

**Permisos**
- Escritorio y web: EDITAR en el módulo.
- API: ADMIN, ADMIN_TI y CALIDAD (el mismo permiso que anular).

**Archivos modificados**
- API `calidad` (`quality_control/backend`):
  - `migrations/016_pallet_reclasificaciones_fotos.sql` + `_rollback.sql`
  - `clasificacionPallets.controller.js` y `.routes.js`
  - `utils/clasificacionPallets.js`
- Escritorio:
  - `ClasificacionPalletsHandler` (`.reclasificar`, `.reclasificacion.anular`, `.fotos.agregar`)
  - `FaretApiClient.PostMultipartFilesAsync`
  - Módulo `clasificacion-pallets`
- Web Java:
  - Handler, reglas y ruta de archivos (`BridgeController.ACCIONES_ARCHIVO` y `web-bridge.js`)
  - Pruebas

## Bloque 2 — Laboratorios

**2.1 Informe consolidado por NP**
- Se agrega el botón «Informe consolidado NP» en Laboratorio. Usa la NP del filtro. El informe individual no cambia.
- Reutiliza las lecturas existentes:
  - `muestraLab.list` (NP exacta) y `muestraLab.detalle` (ensayos y adjuntos);
  - `registrosControl.obtenerRegistros` (se dejan solo las de NP exacta);
  - `trazabilidad.documentos.list`.
- Reutiliza las mismas tablas, CSS y plantilla del informe individual, extraídos a métodos compartidos. El informe individual
  sale idéntico.
- No hay duplicados: cada registro se toma una sola vez por su id.
- Una fuente caída o sin permiso aparece como «No disponible: motivo», nunca como 0. Las inspecciones exigen acceso a
  Inspecciones Calidad y los documentos, acceso a algún módulo de Calidad NP. La web Java aplica el mismo criterio en
  `PermisosModulo`.
- Se identifican la NP y la empresa en la cabecera.

**2.2 CSS del informe**
- Se revisó visualmente un A4 en Edge, con datos ficticios y Gramaje primero.
- Problemas corregidos:
  - el pie «fijo» se superponía al título de la página siguiente;
  - una sección grande saltaba completa de página y dejaba media hoja vacía;
  - las palabras se partían («Cumplimient/o»);
  - el promedio quedaba apretado en una columna angosta.
- Se mantiene la identidad corporativa. Las demás tablas comparten el mismo CSS.

**2.3 Formato de 2 decimales**
- Formateador común: `window.FormatoNumero` en `shared/utils.js`. Solo afecta la visualización.
- Ejemplos: 125,4567 → 125,46; 12,5 → 12,50; 8 → 8,00; 0 → 0,00. Vacío → «-».
- Se aplica en Laboratorio INNPACK (pantalla e informe) y en Laboratorio FARET (resultados).
- Los valores guardados y los cálculos de la API no cambian.

**2.4 Fuerza ECT**
- Usa `FormatoNumero.ectFuerza`: 2 decimales sin separador de miles (p. ej. «112,02»). La regla general no la altera.
- Decisión del usuario (02-12): sin ceros a la izquierda ni límites de ingreso; se conserva la precisión original (la API
  guarda 4 decimales). **Pendiente solo:** confirmar con Calidad el formato específico «3 enteros + 2 decimales».

**2.5 Consumo de papel LCC** (investigado con el código de las aplicaciones y el inventario RO del 25-09; sin consultas a producción)
- **Quién captura:** la aplicación PHP `consumo_papel` (`consumo_papel.faret.cl`, IIS en 192.168.1.70). Cada lectura de PAPEL
  escanea el QR de la bobina e inserta en MySQL `consumo_papel.tarjas_scan`. LCC escritorio solo lista y cambia estado/salida.
- **Qué es `np`:** la **NV de FARET** (`DocNum`). Desde el commit `44ee51f` de `consumo_papel` se valida al guardar contra
  apifaret (`GET api/ventas/notaventa/buscar?docNum=N&empresa=FARET`). Lecturas anteriores: texto libre sin validar.
  Las máquinas son de FARET (Dimensionadora Apolo, Dimensionadora China, West River, Agnati; `aplatz_id` FPS 12/91/85/48).
- **Qué es `lote`:** el `DistNumber` del QR de la bobina, resuelto en SAP **INNPACK** (`OBTN/OBTQ`, 192.168.1.231). Es el mismo
  lote que registran las muestras de recepción de Laboratorio (`bobinaLote`).
- **Relaciones exactas:** NV FARET ↔ `tarjas_scan.np` (validada) y lote de bobina ↔ `tarjas_scan.lote`. **No existe relación
  exacta con la NP INNPACK**: la numeración es de otra empresa y no hay tabla que las una. Por la directriz multiempresa no se
  muestra el consumo FARET en Calidad NP INNPACK. Encaje correcto: Laboratorio FARET (por NV) y, por lote, la muestra de
  recepción de la bobina (con FARET identificado como origen del consumo).
- **Accesos existentes revisados (ninguno sirve sin intervención):**
  - API INNPACK `MySqlControlBins` → cuenta `innpack_formularios_ro@SRV-API.ad.faret.cl`: SELECT solo en 7 tablas de
    `control_bins`.
  - apifaret: consumidor `ConsumoPapel` (preparado, no desplegado) solo valida NV; no expone `tarjas_scan`.
  - fps-api `np-contexto`: solo NP/máquinas/insumos; no expone consumo.
  - `lcc_migracion_ro`: cuenta de inventario restringida al host `mcastro-pcn`; no es un acceso de aplicación.
  - LCC escritorio y `consumo_papel` usan credenciales propias de esas aplicaciones: no se reutilizan.
- **Integración (Paso 192, local):** solo lectura, separada por empresa, sin cruzar NP con NV.
  - API INNPACK `api/consumo-papel` (escritorio `579ade3`, web `6576ef7`, API `053595f`). Reutiliza la conexión
    `MySqlControlBins` de Formularios: sin cuentas, claves ni configuración nuevas.
    - `GET lotes?lote=..` (hasta 20 lotes): `[RequiereModulo]` Laboratorio INNPACK. La cuenta de servicio FARET no entra.
      No devuelve la NV.
    - `GET nv/{nv}`: exige el JWT del usuario Faret en `X-Faret-User-Token`, verificado con `FaretIdentidadService` (el
      mismo de Alertas), y acceso a Laboratorio FARET. CONSULTA y SIN_ACCESO quedan fuera.
    - Sin el permiso en MySQL responde 503 «falta el permiso de lectura en MySQL (TI)». Hasta 500 lecturas por consulta.
  - Laboratorio FARET: botón «Ver consumo de papel de la NV» en el detalle de la muestra (la «NP» FARET es la NV; acción
    `faretLab.consumoPapel`).
  - Laboratorio INNPACK: botón «Ver consumo de papel de las bobinas» en el detalle de las muestras de **Control de
    recepción** con lote de bobina (lotes de las bobinas de los ensayos y de las muestras REG-LAB-04; acción
    `muestraLab.consumoPapel`).
  - Tabla común `window.ConsumoPapelVista` (fecha, lote, código, descripción, consumo, peso tarja, saldo, máquina y total
    de consumo, 2 decimales). Si falla: «No disponible: motivo».
  - Web Java: mismas dos acciones; en FARET reenvía el JWT del trabajador con la cuenta de servicio. Contrato 350/350.
  - No probado contra MySQL real (no hay MySQL local ni acceso). Se valida tras el GRANT con la prueba del script.

## Bloque 3 — Empresas

Sin cambios. La empresa ya se elige en la pantalla de inicio. Clasificación de pallets y Calidad NP siguen siendo solo de
INNPACK.

## Bloque 4 — «ID de proceso» en Inspecciones Calidad (INNPACK, `registros-control`)

- **Llave exacta única:** la tarja que se clasificó en la inspección. Su `record_key` corresponde a
  `WorkOrderRecords.WorkOrderKey` de FPS, que es el `Id_Proceso`.
  - Las inspecciones no guardan ninguna otra referencia a FPS.
  - No se aproxima por NP, máquina ni hora: para INNPACK no existe una equivalencia verificada de máquinas QCC↔FPS.
- **Guardado:** la API `calidad` guarda `pallet_clasificaciones.id_proceso_fps` al clasificar.
  - Solo cuando FPS lo verificó. Si FPS no respondió, el dato enviado por la app no se usa.
- **Históricos:** `quality_control/backend/scripts/completar_id_proceso_fps.js` completa las clasificaciones previas con la
  misma relación exacta (tarja `pallet_codigo` → `CodigoPadre` = `RecordKey` → `WorkOrderKey`), consultando FPS por lotes de
  500. Descarta: tarja sin proceso, tarja con más de un proceso, o `record_key` guardado distinto al de FPS. Por defecto solo
  lista; escribe con `--aplicar` y solo en filas NULL. Usa las conexiones y permisos actuales de la API (UPDATE ya otorgado).
- **Fuentes revisadas sin otra llave exacta:**
  - `registros_control`: NP, máquina, proceso, fecha/hora, producto. Ninguna llave FPS.
  - `registro_control_bobinas`: lote y DocNum SAP de la bobina consumida (no identifican el proceso FPS).
  - Histórico informal de pallets (observaciones 27-05 a 19-11): texto libre, sin tarjas.
  - Máquina + hora: no hay equivalencia verificada de máquinas INNPACK QCC↔FPS (solo 1 confirmada en el análisis de NC).
  - NP + tipo de proceso: una NP tiene varios procesos; elegir uno sería aproximar.
- **Cobertura:** solo las inspecciones con tarja clasificada (clasificación de pallets desde 1.8.39 y su histórico, una vez
  rellenado). Las demás quedan «No identificado» porque no existe un vínculo exacto. Para ampliarla de verdad, la app debe
  capturar la tarja (o el Id_Proceso) en la inspección; queda como propuesta a Calidad.
- **Listado:** la API INNPACK lo entrega en la misma consulta, agregado por inspección.
  - Sin llamadas por fila.
  - Los ids distintos se muestran separados por coma.
  - Excluye las clasificaciones anuladas.
- **Pantalla:**
  - nueva columna «ID de proceso» (vacía = «No identificado»);
  - filtro exacto «ID de proceso (FPS)»;
  - orden por servidor al hacer clic en el encabezado, con los «No identificado» siempre al final;
  - incluido en Exportar Excel e Imprimir.
- **Parámetros:** `idProcesoFps` (número > 0) y `orden` (`idProcesoAsc`/`idProcesoDesc`, lista blanca) en el escritorio, en
  la API INNPACK y en la web Java.

## Pruebas

| Prueba | Resultado |
|---|---|
| API calidad (incluye relleno histórico exacto) | 137/0 |
| SQL 016 en LocalDB (pallets, incluye 2 sesiones simultáneas) | 12/12 |
| SQL «ID de proceso» en LocalDB (incluye migración, orden, filtro y rollback) | 4/4 |
| API INNPACK (incluye `ConsumoPapelTests`) | 243/0 |
| `calidad_np_tests` | 189/0 |
| Arnés ZIP/permisos | 24/24 |
| Compilación del escritorio | OK |
| Web Java | 1344/0 |
| Contrato escritorio–web (referencia `579ade3`) | 350/350; pytest 90/90 |

Pendientes:
- La pantalla de pallets y las fotografías no se revisaron en la ventana Photino nativa. Esa revisión la hace una persona.

## Para TI (ejecución supervisada; nada de esto se ejecutó)

1. **DBA, en `calidad_db`:** respaldar y ejecutar `quality_control/backend/migrations/016_pallet_reclasificaciones_fotos.sql`.
   - Es aditiva e idempotente: crea 2 tablas, agrega la columna `id_proceso_fps` y otorga GRANTs a `quality_control_backend_sql`.
   - También da `SELECT (registro_id, id_proceso_fps, anulado)` a `qcc_innpack_api_sql`.
   - Reversa: `_rollback.sql`. Aborta si ya hay reclasificaciones o fotos.
2. **Desplegar la API `calidad`** (PM2, con respaldo previo) **después** del SQL.
3. **Relleno histórico** (después del 2, en el servidor de la API calidad, supervisado):
   `node scripts/completar_id_proceso_fps.js` (revisar la lista) y luego `--aplicar`.
4. **Desplegar la API INNPACK** (`RegistrosControl`) **después** del SQL; sin él, la consulta falla. Se compila con SDK
   10.0.404, solo DLL+PDB.
5. **Web Java:** sincronizar su `www` con el commit del escritorio (`tools/sync-photino-www.ps1`, supervisado) y desplegar
   el gateway.
6. **Escritorio:** entra en el instalador único consolidado. No se genera hasta que se autorice.
7. **Consumo de papel (habilita el botón de Laboratorio; después del 4):** en MySQL **192.168.1.70** con un usuario
   administrador, ejecutar `qualitycontrolinnpack_sqlserver_port/QualityControlInnpack.Api/Sql/2026_12_consumo_papel_grant_ro.sql`.
   - Antes, confirmar con sus consultas que la cuenta existe y anotar su host exacto. La cuenta es
     `innpack_formularios_ro`, la de Formularios, que ya funciona en producción desde SRV-API.
   - Permiso mínimo, solo SELECT por columnas, sin cuentas ni claves nuevas:
     `GRANT SELECT (id, fecha, codigo, descripcion, consumo_kg, tarja_kg, saldo_kg, np, lote, maquina, eliminado) ON consumo_papel.tarjas_scan TO 'innpack_formularios_ro'@'SRV-API.ad.faret.cl';`
   - Sin reinicio ni cambio de configuración. Reversa: el `REVOKE` del mismo script.
   - Nota: la memoria de Formularios recomendaba una cuenta por consumidor para ampliar accesos; por instrucción del usuario
     (sin cuentas nuevas) se amplía la existente.
