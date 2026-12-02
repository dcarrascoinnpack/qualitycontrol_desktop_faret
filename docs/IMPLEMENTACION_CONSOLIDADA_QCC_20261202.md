# Implementación consolidada QCC (02-12-2026)

Este procedimiento reúne en una sola implementación:

- el requerimiento de Mariela (Calidad NP / 1.8.41);
- la clasificación de pallets;
- Laboratorios;
- el consumo de papel;
- el ID de proceso en Inspecciones Calidad.

**Nada de esto está ejecutado.** Cada intervención la hace el responsable en persona, una por una, y espera la
confirmación antes de pasar a la siguiente.

Reglas que valen para todo el procedimiento:

- Aplica `.claude/DEPLOY_POLICY.md` y `docs/OPERACION_DESPLIEGUE_QCC.md`.
- Sin `-ExecutionPolicy Bypass`, sin `c$`/`admin$`, sin `iisreset` ni `taskkill /IM`.
- Ante una alerta de Kaspersky o un resultado distinto del esperado: **detenerse**, conservar la evidencia y no reintentar
  por otra vía.

## 1. Servidores y componentes

| # | Componente | Servidor | Producción hoy | Versión definitiva | Reinicio |
|---|---|---|---|---|---|
| A | SQL `calidad_db` | SAP_NEW 192.168.1.230 (SSMS, DBA) | SQL 2026_12 aplicada | + migración 016 + datos del flujo del certificado | No |
| B | MySQL `consumo_papel` | 192.168.1.70 (admin MySQL) | sin permiso | + 1 GRANT por columnas | No |
| C | API calidad (Node, PM2 `calidad-api`) | SRV-API `C:\API WEB\api\calidad` | `ae3db07` (main) | `76cfad9` (3 archivos + script) | Solo `calidad-api` |
| D | fps-api (Node, tarea `FpsApi`) | SRV-API `C:\API WEB\api\fps-api` | candidata del 26-11 | + `NumeroMoldes` (1 archivo) | Solo `FpsApi` |
| E | API INNPACK (IIS) | SRV-API `C:\API WEB\api\innpack` | `6c95fb8` | `053595f` (DLL+PDB, SDK 10.0.404) | Solo `QualityControlInnpackPool` |
| F | apisapfaret (IIS) | SRV-API `C:\API WEB\api\apifaret` | `83acf5a` (entrega F de MCC) | `e82ccf7` (incluye `83acf5a`) | `ApiFaretPool` (**todos sus consumidores**) |
| G | Gateway QCC Web | WEBSERVER_FARET (.70), servicio `QccWeb` | 0.11.0 · Photino 1.8.39 | `6576ef7` + `www` de `579ade3` (flujo B) | Solo `QccWeb` |
| H | Escritorio Photino | share `Qcontrol_Updates` | 1.8.39 | 1.8.41, commit `3047b42` (código `579ade3`) | — |

Los componentes G y H **no se publican** hasta terminar las validaciones y recibir autorización expresa. El instalador es
uno solo, consolidado, y `latest.json` va siempre al final.

## 2. Actualizaciones paralelas (no sobrescribir)

**MCC (Faret ProMaintain)**

- MCC publicó en apisapfaret la entrega F (`83acf5a`, 26-11), con la integración SAP **activa**.
- `e82ccf7` se construyó **sobre** `83acf5a` y conserva todo su código. Si producción ya no es `83acf5a`: **detener**.
- El 27-11 MCC publicó su módulo de técnicos. Eso no tocó apisapfaret ni fps-api: su API de estaciones FPS está en MCC
  y apagada.
- No se toca `C:\Deploy\SapMcc*`, `D:\FaretBackups\sap-consumidor`, el worktree `apisapfaret-wt-mcc` ni la política de
  MCC.
- Reciclar `ApiFaretPool` corta unos segundos a MCC, ConsumoPapel, Workspace, QCC escritorio y QCC Web. Hay que
  coordinarlo con el responsable de MCC, fuera de 07–12 h.

**FPS (fps-api, sin git)**

- Se reemplaza solo `src\services\trazabilidad.service.js`.
- Se exige que el hash de producción sea el que TI instaló el 26-11. Si otra sesión cambió ese archivo, **detener**.

**API calidad**

- Se reemplazan solo 3 archivos.
- Se exige que producción tenga exactamente la versión `ae3db07`.

**API INNPACK**

- La configuración opcional `MccLectura` **no se activa** en esta implementación (`UseApi=false` por omisión). Activarla
  requiere declarar la cuenta en MCC: es una tarea aparte de TI.

## 3. Dependencias y orden

```
A1 respaldo calidad_db → A2 migración 016 → A3 datos flujo certificado
   → C API calidad → C2 relleno ID de proceso (simulación, luego aplicar)
B GRANT MySQL (independiente; antes de E para poder validar)
D fps-api ─┐
E API INNPACK (exige A2: SELECT sobre id_proceso_fps; exige A3: cargos Calidad/Comercial)
F apisapfaret + 3 rutas de QualityControlWeb (antes de G)
→ V validaciones funcionales (escritorio 1.8.41 ejecutado localmente, sin publicar)
→ G QCC Web (flujo B) → H instalador 1.8.41 → latest.json (ÚLTIMO)
```

Compatibilidad durante la transición:

- La migración 016 es aditiva. La API calidad anterior la ignora.
- El 1.8.39 sigue funcionando contra las APIs nuevas, salvo «Confirmar destrucción ejecutada», que ya falla hoy y se
  resuelve con 1.8.41.
- La app Flutter de planta no cambia de contrato: la clasificación sigue igual; reclasificar y agregar fotos es solo
  de QCC.

## 4. Pasos

Notación:

- **[Estación]** = PowerShell normal en el PC del responsable.
- **[SRV-API]** = la misma consola, por WinRM: `$s = New-PSSession -ComputerName SRV-API.ad.faret.cl`.
- **[SSMS]** / **[MySQL]** = consola administrativa del DBA.

### Paso 0 — Línea base (solo lectura) [Estación → SRV-API]

```powershell
$s = New-PSSession -ComputerName SRV-API.ad.faret.cl
Invoke-Command $s { Import-Module WebAdministration
  Get-ChildItem IIS:\AppPools | Group-Object State | Select-Object Name, Count
  (Get-Item 'C:\API WEB\api\apifaret\apifaret.dll').VersionInfo.ProductVersion
  Get-FileHash 'C:\API WEB\api\innpack\QualityControlInnpack.Api.dll','C:\API WEB\api\fps-api\src\services\trazabilidad.service.js','C:\API WEB\api\fps-api\src\routes\trazabilidad.routes.js' | Select-Object Hash, Path
  Get-FileHash 'C:\API WEB\api\calidad\src\controllers\clasificacionPallets.controller.js','C:\API WEB\api\calidad\src\routes\clasificacionPallets.routes.js','C:\API WEB\api\calidad\src\utils\clasificacionPallets.js' | Select-Object Hash, Path
  (Get-PSDrive C).Free/1GB }
```

| Comprobación | Esperado |
|---|---|
| Pools | 23 `Started` |
| apifaret ProductVersion | contiene `83acf5a` |
| fps `trazabilidad.service.js` | `9DF4FF9973341CFF5D941D3974523C6CB22BB554E7E342401E08293E3AEB87B3` |
| fps `trazabilidad.routes.js` | `561F30ADB6518A51A3E26BE2112D047CC2063FA3AC0BA0B1BC0C49E637B22286` |
| calidad controller | CRLF `39B9590215FE4DA2C194EA55ABD8EDC294DE832CBD5B9D76E5B9A3D9C05E6B34` o LF `44F5A0CC3B7FCA19B5D787EC4EC7E70BCFA2D6814ECF48D07F1E8720C687BC5A` |
| calidad routes | CRLF `0A2861D423C52E4E472267D76A6A52CDD16B1CD784619C900036F28CA67816CA` o LF `0099735944216DD7F222AC3BC0DAC1661AE51A0571E42ECF6947A2E182553C1F` |
| calidad utils | CRLF `D865F85CB76A20F25FD35294DFB713DD12DB7EEC49BC20A1DAA3CCF0A598F97C` o LF `412D4C0414D40399FE5DDB6B60E8CAFAE867787A5FC838919379E6803D32DFF8` |
| DLL INNPACK | `D062044A7A8D429609E52E1C163E3A95C53582F053B864CAA5655C61D158CF97` (2019840 B), paquete de `6c95fb8` del 26-11 (`_releases/qcc_1.8.41_0d75a36`); PDB `CD4BF1E9430138CE5937EAA2CA8F495ECD280E1FBE2D69E42E2094CF023928F2` |
| apifaret.dll | `5BED84996CD1CB13F95E275646F743B1A2B20FCB84B9511D745320BA022C7ACC` (huella de la entrega F de MCC) y versión `1.0.0-mcc.20261126f+83acf5a…` |

Si algo difiere: no seguir. Esa diferencia es un cambio paralelo que hay que conciliar antes.

### Paso A — SQL Server `calidad_db` [SSMS, SAP_NEW, DBA]

1. **Respaldo:** `BACKUP DATABASE calidad_db TO DISK='…\calidad_db_pre_qcc20261202.bak' WITH COPY_ONLY, CHECKSUM`,
   seguido de `RESTORE VERIFYONLY … WITH CHECKSUM`. Sin respaldo verificado no se continúa.
2. **Migración 016:** `quality_control\backend\migrations\016_pallet_reclasificaciones_fotos.sql`. Es aditiva e
   idempotente. Agrega 2 tablas, la columna `id_proceso_fps` y los GRANT a `quality_control_backend_sql` y a
   `qcc_innpack_api_sql` (SELECT por columna).
   - Validación: las tablas `pallet_reclasificaciones` y `pallet_clasificacion_fotos` existen; la columna está en NULL
     en las filas antiguas; los GRANT aparecen en `sys.database_permissions`.
3. **Datos del flujo del certificado:** `qualitycontrolinnpack_sqlserver_port\QualityControlInnpack.Api\Sql\2026_12_flujo_certificado_calidad_comercial.sql`.
   - Validación: el propio script exige que queden exactamente 2 cargos activos (Calidad = 1, Comercial = 2).

Reversa:

- Datos del certificado: `2026_12_flujo_certificado_calidad_comercial_rollback.sql`.
- Migración 016: `016_…_rollback.sql`, **solo si no hay datos nuevos**.
- El `.bak` se restaura únicamente por decisión del DBA.

### Paso B — GRANT MySQL [MySQL 192.168.1.70, admin]

Se ejecuta `QualityControlInnpack.Api\Sql\2026_12_consumo_papel_grant_ro.sql` en cuatro partes:

1. Verificación: confirma que la cuenta existe con su host exacto y que están las 11 columnas.
2. El `GRANT SELECT (…)` sobre `consumo_papel.tarjas_scan` a `innpack_formularios_ro@SRV-API.ad.faret.cl`.
3. `SHOW GRANTS`.
4. Reversa: el `REVOKE` que trae el mismo archivo.

No crea cuentas, no cambia claves y no requiere reiniciar nada.

### Paso C — API calidad [Estación → SRV-API]

Origen: `quality_control\backend` (commit `76cfad9`, rama main, árbol limpio).

Archivos y hash nuevo (CRLF): controller `19B0EBB682607135FD96F852597CFDC512ECB4284AD931BD6459CC9AA36F2D2F`, routes
`D288AA1D464B28102D960B3A9A468221BBC42F2EC5ACE0C94D7BD249D1535F47`, utils
`8CB8D7368D9DC81524A7159B6BFFEE9E34699F8101FF9BA0DE925C29E4A053D3` y el script nuevo `scripts\completar_id_proceso_fps.js`
`9CA963FA43129D3C2735502A9B87600461C9D459906CE9290D23F543FB216C29`.

1. Respaldo de los 3 archivos actuales en `C:\API WEB\_backups\calidad_pre_qcc20261202_<hora>\`, verificando el hash.
2. Copiar los 4 archivos con `Copy-Item -ToSession` y verificar el hash en destino.
3. Reiniciar solo `calidad-api`:
   `$env:PM2_HOME='C:\Users\administrador.AD\.pm2'; node C:\Users\administrador.AD\AppData\Roaming\npm\node_modules\pm2\bin\pm2 restart calidad-api`.
   Nunca `restart all` ni `jlist`.
4. Validación:
   - `https://api.faret.cl/calidad/api/health` responde 200;
   - el PID del puerto 3000 es nuevo y el del 3002 (fps) es el mismo;
   - la app de planta clasifica un pallet de prueba de forma normal (lo hace Calidad).

Reversa: restaurar los 3 archivos desde el respaldo, borrar el script y reiniciar `calidad-api`.

**C2 — Relleno del ID de proceso** [SRV-API, en `C:\API WEB\api\calidad`]:

1. `node scripts\completar_id_proceso_fps.js` → solo lista lo que completaría y lo que descarta. Revisar con Calidad.
2. Con la aprobación: `node scripts\completar_id_proceso_fps.js --aplicar`. Solo escribe en filas que siguen en NULL.
3. Reversa: `UPDATE pallet_clasificaciones SET id_proceso_fps = NULL WHERE id IN (<ids listados>)`, a cargo del DBA.

### Paso D — fps-api [Estación → SRV-API]

Se reutiliza `docs/FPS_API_1.8.41_COMANDOS.md`, bloques 1 a 4 y Recuperación, con estos valores:

- `$prod` = el hash nuevo del 26-11:
  - `services\trazabilidad.service.js` = `9DF4FF99…AEB87B3`;
  - `routes\trazabilidad.routes.js` = `561F30AD…37B22286`.
- `$new` = solo `services\trazabilidad.service.js` = `905AE5A490E082491ED574D63B1D7EF490AB342CF96418BC7B1A1E7C917DC298`.
- `$pkg` = `fps-api\fps-api\src`.
- Motivo del respaldo: `fps-api_pre_qcc20261202`.

Validación:

- health 200, con un PID nuevo en 3002;
- en Calidad NP, una NP con factor confirmado muestra los moldes como sugerencia;
- solicitado, liberado y despachado de 2 NP siguen igual que en la línea base.

Criterio de reversa: cualquier fuente marcada «No disponible» que antes funcionaba, por ejemplo un permiso de columna
`NumeroMoldes` en FPS.

Compilaciones locales preparadas (02-12, scratchpad de la sesión):
- API INNPACK `053595f` (SDK 10.0.404, compilada desde la carpeta del repo como el 26-11; staging fuera del repo):
  DLL `202BFE885AB90713D2D00A44FCCF1761C94E46778EE0B127DEAF4E9AAFF87F98` (2075136 B),
  PDB `CC2F746FDCD75ED5B5AA2E587C72B57B7773CF0CB860286554D6BB4793D654B4`.
- apisapfaret `e82ccf7` (determinista, versión `1.0.0-qcc.20261202+e82ccf7…`): solo difieren de la entrega F
  `apifaret.deps.json` `4D3CD1D5…FBB6`, `apifaret.dll` `950FC34D…37D6`, `apifaret.exe` `A9909F4D…3017`,
  `apifaret.pdb` `AEC82168…95A3`, `apifaret.xml` `03342350…2755`. Dependencias, Swagger y runtimeconfig IGUALES.
  La reproducción de `83acf5a` con la versión de MCC dio iguales `deps.json`, `exe`, `xml` y versión.

### Paso E — API INNPACK [Estación → SRV-API]

Se sigue el runbook §6.

1. Claude compila `053595f` con SDK 10.0.404 en un staging fuera del repo y entrega el hash de la DLL y del PDB.
2. Fase A: respaldo `innpack_pre_qcc20261202_<hora>` y subida a `nuevo\`.
3. Fase B: solo `QualityControlInnpackPool`.
4. Validación:
   - health 200, 23/23 pools y el evento «started successfully»;
   - `api/consumo-papel/lotes` sin token responde 401;
   - en QCC (1.8.39) Inspecciones Calidad muestra la columna; en Laboratorio, consumo de papel según el paso B.

Reversa: runbook §6.5.

### Paso F — apisapfaret [Estación → SRV-API], coordinado con MCC

1. Claude publica `e82ccf7` en modo determinista (`-p:ContinuousIntegrationBuild=true -p:Deterministic=true`) y entrega
   la lista de archivos que difieren de producción. No se incluyen `web.config` ni `appsettings*.json`.
2. Respaldo de la carpeta en `D:\FaretBackups\apifaret\pre_qcc20261202_<hora>`, con un hash por archivo, y una copia de
   `appsettings.Production.json`.
3. Detener `ApiFaretPool`, copiar solo los archivos que difieren y editar `appsettings.Production.json`. En
   `Security:Autorizacion:Consumidores:QualityControlWeb:Rutas` se **agregan** estas 3 entradas, sin cambiar las demás:
   ```json
   { "Metodo": "GET", "Ruta": "api/documentos/notaventa/{docEntry:int}/despacho" },
   { "Metodo": "GET", "Ruta": "api/documentos-adjuntos/{tipo}/{docEntry:int}" },
   { "Metodo": "GET", "Ruta": "api/documentos-adjuntos/{tipo}/{docEntry:int}/{linea:int}/archivo" }
   ```
   Después, iniciar `ApiFaretPool`.
4. Validación:
   - las rutas de mantenimiento siguen respondiendo 401 sin key;
   - `mantenimiento/health/sap` queda igual que antes;
   - en QCC, una NP con NV muestra el despacho SAP y los adjuntos;
   - ConsumoPapel, Workspace y MCC operan normalmente;
   - el log de auditoría no muestra `deny` inesperados para QCW.

Reversa: detener el pool, restaurar los archivos y `appsettings.Production.json` desde el respaldo, e iniciar el pool.

### Paso V — Validaciones funcionales (antes de G/H)

Las ejecuta una persona con el escritorio 1.8.41 corriendo localmente (`dotnet run`), solo en modo consulta en
producción, siguiendo `docs/PILOTO_1.8.41.md`.

- **Calidad NP:** los cuatro módulos y la navegación NP+ítem; el certificado con firmas Calidad/Comercial.
- **Pallets:** reclasificación parcial, total y anulación; fotos en la ventana nativa de Photino. Las escrituras solo
  en el entorno aislado o con un pallet acordado con Calidad.
- **Laboratorio:** el informe consolidado por NP; números con 2 decimales.
- **Consumo de papel:** FARET por NV e INNPACK por lote.
- **Inspecciones Calidad:** «ID de proceso» o «No identificado».
- **Regresión** de Despachos Diarios, NC y Formularios.

### Pasos G y H — Solo con autorización expresa, después de V

**G. QCC Web, flujo B** (`qualitycontrol_web_faret\docs\despliegue-iis-desktop.md`):

1. Subir la versión del `pom` a 0.12.0.
2. `tools\sync-photino-www.ps1 -Commit 579ade3`.
3. Ejecutar `tools\release-web.ps1 -Commit 579ade3`.
4. Ejecutar las etapas A y B con su token de autorización.

**H. Escritorio:**

1. Publicar con `QualityControlCenter.csproj` explícito.
2. Compilar el instalador con `ISCC`.
3. Copiar el instalador al share y verificar el hash.
4. Respaldar `latest.json` y escribir el nuevo **al final**.

## 4b. Resultado (02-12-2026)

| Paso | Estado | Versión / evidencia | Respaldo |
|---|---|---|---|
| A | OK (usuario) | 016 + flujo Calidad/Comercial | `C:\SQLBackups\CalidadNp\calidad_db_PRE_CONSOLIDADO_20261202_153623.bak` |
| B | OK (usuario) | GRANT 11 columnas | REVOKE del mismo script |
| C | OK (usuario) | API calidad `76cfad9`, PID 7296 | `C:\API WEB\_backups\calidad_pre_qcc20261202_155105` |
| C2 | OK | 258/258, 0 descartes, huella de los demás campos idéntica | archivos de simulación y aplicado en el respaldo de C |
| D | OK | fps-api `905AE5A4…`, PID 12816; única diferencia `NumeroMoldes` | `C:\API WEB\_backupsps-api_pre_qcc20261202_20261202_160144` |
| E | OK | API INNPACK `053595f` (`202BFE88…`) | `C:\API WEB\_backups\innpack_pre_qcc20261202_20261202_160341` |
| F | OK | apisapfaret `ff3ea78` = `b52e820` (Insumos, publicado por otra sesión 15:55) + `e82ccf7`; QCW 9 rutas | `C:\API WEB\_backupspifaret_pre_qcc20261202_20261202_160914` |
| V | OK (usuario, escritorio local contra producción) | consola sin errores; MCC «no configurada» esperado (MccLectura apagada) | |
| H | PUBLICADO 16:37 | Setup 1.8.41 (commit `4519219`), SHA-256 `C1299C42F77A9255138A4C59A10A600EE96A691BB95101D0876C713C33640922`, 59.141.393 B | `latest.backup-20261202-163728.json` en el share |
| G | DESPLEGADO 16:56 | QCC Web 0.12.0 · Photino 1.8.41 (`4519219`), web `e36808f`, 350/350; zip SHA-256 `d5679939…f758`; corte ~22 s, línea base IIS/Flutter idéntica, 0 ERROR/WARN (detalle: web `docs/despliegue-iis-desktop.md` §22) | `C:\deploy\qcc-web\backup\pre-0.12.0-20261202-165542`; `99-rollback.ps1 -Fase Version -VolverAVersion qcc-web-0.11.0_photino-1.8.39_efe9b25_web-2ac6289` |

## 5. Registro

Por cada paso, anotar:

- la hora;
- la carpeta de respaldo;
- los hashes anterior y nuevo;
- el resultado de la validación.

Al cerrar, actualizar `contex.md`, `docs/ACTUALIZACION_QCC_20261202.md` y `docs/CUMPLIMIENTO_REQUERIMIENTO_MARIELA.md`.
