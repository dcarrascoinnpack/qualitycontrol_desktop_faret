# Nueva actualización QCC (02-12-2026): pallets, laboratorio, inspecciones

Todo local y sin commit. No hay instalador, paquete, publicación ni despliegue. No se intervino producción.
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
- Hay bloqueo de concurrencia (`UPDLOCK`).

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
- **Confirmar con Calidad:** no se encontró en el código una regla previa de «3 enteros + 2 decimales». No se agregó relleno
  con ceros ni ninguna restricción de ingreso.

**2.5 Consumo de papel LCC** (investigación, sin integración)
- **Dónde está:** LogisticControlCenter, módulo «Consumo Papel». Base MySQL `consumo_papel` (192.168.1.70), tabla
  `tarjas_scan`, con unas 1.759 filas según el inventario de solo lectura del 25-09-2026.
  - Columnas útiles: `fecha`, `codigo`, `descripcion`, `consumo_kg`, `tarja_kg`, `saldo_kg`, `np` (varchar(20), puede ser
    nulo), `lote` (con índice), `maquina` y `eliminado`.
- **Relación con la NP sin inventar:**
  - `np` es un dato capturado por LCC. Falta confirmar si corresponde a la NP INNPACK o a la NV Faret.
  - `lote` es el lote de la bobina, que también registran las muestras de Laboratorio (`bobinaLote`). Es una llave exacta
    por lote, no por NP.
- **Acceso:** QCC hoy no tiene ninguno.
  - La cuenta de solo lectura de la API INNPACK (`innpack_formularios_ro`) solo puede leer 7 tablas de `control_bins`.
  - LCC está planificada para migrar a SQL Server (ola 2: `consumo_papel` + `control_bins`).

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
  - Las clasificaciones anteriores quedan sin dato y se ven como «No identificado».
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
| API calidad | 136/0 |
| SQL 016 en LocalDB (pallets) | 10/10 |
| SQL «ID de proceso» en LocalDB (incluye migración, orden, filtro y rollback) | 4/4 |
| API INNPACK | 234/0 |
| `calidad_np_tests` | 189/0 |
| Arnés ZIP/permisos | 24/24 |
| Compilación del escritorio | OK |
| Web Java (incluye la prueba nueva `PermisosLaboratorioConsolidadoTest`) | 1341/0 |

Pendientes:
- El contrato web Photino requiere un commit del escritorio. Se actualiza en cuanto se autoricen los commits locales.
- La pantalla de pallets no se revisó en la ventana Photino nativa. Esa revisión la hace una persona.

## Para TI (ejecución supervisada; nada de esto se ejecutó)

1. **DBA, en `calidad_db`:** respaldar y ejecutar `quality_control/backend/migrations/016_pallet_reclasificaciones_fotos.sql`.
   - Es aditiva e idempotente: crea 2 tablas, agrega la columna `id_proceso_fps` y otorga GRANTs a `quality_control_backend_sql`.
   - También da `SELECT (registro_id, id_proceso_fps, anulado)` a `qcc_innpack_api_sql`.
   - Reversa: `_rollback.sql`. Aborta si ya hay reclasificaciones o fotos.
2. **Desplegar la API `calidad`** (PM2, con respaldo previo) **después** del SQL.
3. **Desplegar la API INNPACK** (`RegistrosControl`) **después** del SQL; sin él, la consulta falla. Se compila con SDK
   10.0.404, solo DLL+PDB.
4. **Web Java:** sincronizar su `www` con el commit del escritorio (`tools/sync-photino-www.ps1`, supervisado) y desplegar
   el gateway.
5. **Escritorio:** entra en el instalador único consolidado. No se genera hasta que se autorice.
6. **LCC (opcional, para integrar el consumo de papel):** definir con TI y Calidad.
   - Confirmar si `tarjas_scan.np` corresponde a la NP INNPACK o a la NV Faret.
   - Si se aprueba, otorgar `SELECT` por columna sobre `consumo_papel.tarjas_scan` (fecha, codigo, descripcion, consumo_kg,
     tarja_kg, saldo_kg, np, lote, maquina, eliminado) a la cuenta de solo lectura existente de la API INNPACK, o esperar la
     migración de LCC a SQL Server. No se crearon cuentas ni se cambiaron credenciales.
