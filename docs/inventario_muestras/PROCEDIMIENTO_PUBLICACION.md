# Inventario de Muestras INNPACK — Procedimiento consolidado de publicación

Preparado el 04-12-2026 (Paso 204). **Nada de esto está ejecutado.** Cada etapa requiere autorización expresa y la ejecuta
una persona (SQL: DBA). Base: `.claude/DEPLOY_POLICY.md` y `docs/OPERACION_DESPLIEGUE_QCC.md` (patrones de comando,
WinRM por hostname, sin `Bypass`, sin `c$`, solo el pool o servicio afectado, nunca `iisreset`).

## 0. Versiones y componentes

| Componente | Producción hoy | Candidata | Versión nueva |
|---|---|---|---|
| SQL `calidad_db` | sin `inventario_muestra` | `2026_12_inventario_muestras.sql` + importación | — |
| API INNPACK | `053595f` | rama `feature/inventario-muestras` `2132cd5` (+ commit de los SQL de importación). Contiene `053595f`. Sin remoto. | — |
| apisapfaret | binario sin cambios | **solo configuración** del consumidor `QualityControlWeb` | — |
| Escritorio Photino | 1.8.42 (`latest.json` del share, leído el 04-12) | rama `feature/laboratorio-reg-lab-04` | **1.8.43** |
| QCC Web (.70) | 0.13.0 · 1.8.42 | rama `feature/paridad-photino-1.8.32` | **0.14.0 · 1.8.43** |

Antes de compilar, volver a leer el `latest.json` del share: si otra sesión publicó 1.8.43, usar el siguiente número libre.
Bump del escritorio: `QualityControlCenter.csproj` (`Version`, `AssemblyVersion`, `FileVersion`), `installers/QualityControlCenter.iss`
(incluida `;AppVerName`), texto del sidebar en `src/UI/www/index.html` y `shared/novedades.js` (`ID` y la diapositiva de Inventario de Muestras).
Bump de la web: `backend/pom.xml` a 0.14.0, después de sincronizar `www` con el commit del escritorio que se publique.

Orden obligatorio: **1 SQL → 2 importación → 3 API INNPACK → 4 apisapfaret (config) → 5 instalador → 6 web → 7 `latest.json` → 8 validación**.
La API nueva sin la tabla falla solo en este módulo. El escritorio 1.8.42 no usa la tabla: las etapas 1–4 no le afectan.

## 1. Migración SQL (DBA, SSMS, `calidad_db` en SAP_NEW)

Scripts en `qualitycontrolinnpack_sqlserver_port/QualityControlInnpack.Api/Sql/` (comparar SHA-256 con la tabla del §9).
Son UTF-8 con tildes y Ñ. En SSMS se abren tal cual. Con sqlcmd hay que usar **`-f 65001`**: si no, el texto se deforma y la importación
se deshace sola por no cuadrar.
1. `2026_12_inventario_muestras_prechequeo_SOLO_LECTURA.sql`: debe informar «tabla pendiente», que el usuario de la API
   existe y que `trazabilidad_auditoria` existe.
2. `2026_12_inventario_muestras_respaldo.sql`: respaldo `COPY_ONLY` + `CHECKSUM` + `RESTORE VERIFYONLY`. Anotar ruta y hash del `.bak`.
3. `2026_12_inventario_muestras.sql`: se detiene solo si la base no es la correcta o no hay respaldo de las últimas 24 h.
4. `2026_12_inventario_muestras_verificacion_SOLO_LECTURA.sql`: tabla, índices, CHECK y GRANT de `qcc_innpack_api_sql` (SELECT, INSERT, UPDATE).
- **Rollback:** `2026_12_inventario_muestras_rollback.sql` (se niega si hay registros creados o tocados por usuarios).
  Con datos de usuarios, no borrar: decide el responsable.

## 2. Importación histórica (DBA, inmediatamente después de la etapa 1)

- Fuente: `docs/Inventario Muestras.xlsx`, SHA-256 `fc0dbf82622f7c5e630b2b5f2cdd0b786ccfb85e8c9f741937baa27b413328a0`,
  232 filas (Excel 7–238). **Si la planilla cambia, se regenera** antes de ejecutar:
  `python -I tools/inventario_muestras/generar_importacion.py "<planilla>" <carpeta Sql>`.
  Cerrar la planilla antes: está abierta, existe `~$Inventario Muestras.xlsx`.
- Ejecutar `2026_12_inventario_muestras_importacion.sql`. Comportamiento:
  - Una sola transacción, con `INSERT` solo si la `fila_excel` no existe. Reejecutarlo da «0 filas nuevas, 232 en total».
  - Se detiene antes de escribir si:
    - la base no es la correcta o falta la tabla;
    - una `fila_excel` pertenece a un registro no importado;
    - falta el respaldo de 24 h.
  - Antes de confirmar, verifica:
    - 232 filas;
    - sumas: NP Faret 5.253.150, NP Innpack 701.427, pliego 339 y PxP 1.034;
    - 35.437 caracteres de texto;
    - 225 fechas;
    - 8 filas resaltadas.

    Si algo no cuadra, deshace todo.
  - Los valores se guardan sin limpieza: espacios, mayúsculas, NP 0 y celdas vacías. Además:
    - `datos_originales` conserva el valor y el tipo de cada celda;
    - `celdas_resaltadas` conserva las celdas amarillas;
    - `origen` es `IMPORTACION` y `creado_por` es `importacion`.
- **Verificación:** mensaje «Importación correcta… cuadran» y `SELECT COUNT(*) FROM dbo.inventario_muestra WHERE origen=N'IMPORTACION'` = 232.
- **Rollback:** `2026_12_inventario_muestras_importacion_rollback.sql`.
  - Borra solo esas 232 filas.
  - Se niega si alguna fue editada, anulada o cambió de versión.
- Probado en LocalDB aislada:
  - importar, reimportar, rollback y reimportar;
  - comparación celda a celda: 3.712/3.712 iguales;
  - rollback negado con una fila editada.

## 3. API INNPACK (SRV-API, pool `QualityControlInnpackPool`) — runbook §6

1. Staging fuera del repo, **SDK 10.0.404**, desde el commit de la rama `feature/inventario-muestras`:
   `dotnet publish QualityControlInnpack.Api/QualityControlInnpack.Api.csproj -c Release -o <staging>`.
   Antes, compilar `053595f` con el mismo SDK y comparar contra el DLL productivo para confirmar que la base es la desplegada.
2. Pruebas: `dotnet test` (304/304).
3. Fase A: crear `C:\API WEB\_backups\innpack_pre_inventario_<ts>` con el DLL y el PDB productivos y sus hashes; copiar los nuevos a `nuevo\` y verificar el hash.
4. Fase B: `Stop-WebAppPool QualityControlInnpackPool` → copiar el DLL y el PDB → `Start-WebAppPool`.
5. Verificar:
   - health 200 y hash en destino igual al de staging;
   - evento «started successfully»;
   - 23/23 pools;
   - `GET /innpack/api/inventario-muestras` sin token da 401.
- **Rollback:** detener el pool, restaurar el DLL y el PDB desde el respaldo, iniciar y comprobar health.

## 4. apisapfaret — solo configuración de `QualityControlWeb` (SRV-API, `ApiFaretPool`)

Objetivo: que QCC Web lea **solo** `GET api/articulos/{itemCode}` (ficha del SKU para el perfil). El binario no cambia.
`ArticulosController` exige `catalogo:read`. Otra sesión publica apisapfaret (tag `produccion-etiquetas-20261203`):
**verificar el hash del binario y de `appsettings.Production.json` justo antes de editar**.

Cambio (agregar; no tocar `Modo` global, Workspace, QualityControlDesktop, ConsumoPapel ni las keys) dentro de
`Security:Autorizacion:Consumidores:QualityControlWeb`:
```json
"Permisos": [ ...los 3 actuales..., { "Scope": "catalogo:read", "Empresas": [ "FARET", "INNPACK" ] } ],
"Rutas":    [ ...las 6 actuales...,  { "Metodo": "GET", "Ruta": "api/articulos/{itemCode}" } ]
```
1. Respaldo de `appsettings.Production.json` con hash en `C:\API WEB\_backups\apifaret_pre_inventario_<ts>`.
2. Validar el JSON editado (`ConvertFrom-Json`) **antes** de copiarlo. Una configuración inválida cierra solo a QCW (todo 403).
3. `Stop-WebAppPool ApiFaretPool` → reemplazar → `Start-WebAppPool`. Corte de unos segundos para todos los consumidores: hacerlo en baja carga.
4. Verificar con la key de QCW (`tools/deploy/diagnostico/probar-sap.ps1` del repo web, ejecutado por una persona):

   | Solicitud | Resultado esperado |
   |---|---|
   | `GET api/articulos/<sku>` | 200 |
   | `?empresa=PHARPACK` | 403 |
   | `/stock`, `/precios`, `buscar`, `api/almacenes`, `api/lotes/X/trazabilidad` | 403 |
   | `POST api/articulos/<sku>` | 405 o 403 |
   | Sin key o key falsa | 401 |
   | Las 6 rutas anteriores | igual que antes |
   | Workspace y Desktop | sin cambios |

- Probado localmente con el binario del tag `produccion-etiquetas-20261203` y Service Layer apagado:
  - la ruta da 200, y LENIAN/PHARPACK quedan omitidas como `errors` 403;
  - las demás rutas dan 403, el POST 405 y sin key 401;
  - Desktop sigue con 200.
- **Rollback:** detener el pool, restaurar `appsettings.Production.json` del respaldo e iniciar. QCW vuelve a 403 en artículos; el perfil
  en la web queda «SAP no respondió», que es el comportamiento seguro actual.
- Documentar el resultado en `docs/enforce-qualitycontrolweb.md` de apisapfaret (tabla de permisos: 7 rutas, 4 scopes).

## 5. Instalador Photino 1.8.43 — runbook §8

Bump (§0) → `dotnet publish QualityControlCenter.csproj -c Release -r win-x64 --self-contained true` → `ISCC.exe installers\QualityControlCenter.iss`.
Verificar:
- tamaño, SHA-256 y ProductVersion;
- que el instalador se compiló después del último commit.

Copiarlo al share sin sobrescribir y comprobar el hash. **Todavía no** tocar `latest.json`.

## 6. QCC Web 0.14.0 · 1.8.43 (.70, servicio `QccWeb`) — como el §23 de `docs/despliegue-iis-desktop.md`

1. `tools/sync-photino-www.ps1 -Commit <commit 1.8.43>`; contrato con `--aprobar` solo si REVISAR corresponde a lo portado. Después, pom 0.14.0.
2. `tools/release-web.ps1 -Commit <sha>` (sin Bypass) como gate:
   - Java, Python y Node;
   - contrato y paridad;
   - sin secretos;
   - paquete con SHA256SUMS.
3. Staging en .70 → `01-preflight` → respaldo `pre-0.14.0-<ts>` con `HASHES.txt` → detener QccWeb → `02-instalar.ps1 -Fase Servicio -Confirmar` → health.
4. Verificar:
   - `/desktop/version` = 0.14.0 · 1.8.43;
   - paridad COMPLETA;
   - log sin ERROR.
- **Rollback:** `99-rollback.ps1 -Raiz C:\deploy\qcc-web -Fase Version -VolverAVersion qcc-web-0.13.0_photino-1.8.42_abb37a6_web-a95a2a9 -Confirmar`.

## 7. `latest.json` (siempre al final) — runbook §9

Requisito: las etapas 1–6 están validadas.
1. Respaldar en `latest.backup-<ts>.json`.
2. Escribir el JSON en una línea por valor y validarlo con `node -e "JSON.parse(...)"`.
3. Copiarlo al share y revalidarlo desde allí: versión 1.8.43 y hash del instalador.

- **Rollback:** restaurar el respaldo. Los equipos ya actualizados reinstalan el Setup 1.8.42.

## 8. Validación manual

`docs/inventario_muestras/GUIA_VALIDACION_MANUAL.md`, en Photino y en la web, con 3 usuarios: EDITAR, VER por defecto y SIN_ACCESO.

Además:
- las 232 filas visibles, con las celdas amarillas marcadas;
- Excel exportado comparado con la planilla en una muestra de filas;
- perfil SAP de un SKU en la web (requiere la etapa 4).

Escrituras de prueba: una alta y una anulación con motivo, sobre una fila de prueba acordada.

## 9. Huellas de los scripts

Comparar antes de ejecutar (`sha256sum` en la carpeta `Sql/`). Completar con el commit de la API que se despliegue.

| Script | SHA-256 |
|---|---|
| `2026_12_inventario_muestras.sql` | `904162558466737b26f3a12f2d7d4078ff710da620dff1d8b58c3f0c1c781c84` |
| `2026_12_inventario_muestras_importacion.sql` | `016012ba3b29801888520b501ab40e9888c981913c96f051b74d35b1eaf46baa` |
| `2026_12_inventario_muestras_importacion_rollback.sql` | `59d2fc9ba286a01aed107f0f75795cf8bc79ce35dd1e1cdfdde7da6f283bb3cd` |
| `2026_12_inventario_muestras_prechequeo_SOLO_LECTURA.sql` | `ab429fe92c59003bc74d2f8d712df13ff267693a0f1e829f2a5c0c5373b56c4a` |
| `2026_12_inventario_muestras_respaldo.sql` | `8a54f8683bc09a6f1afad2453635387e2406e6c94fa5809123aac5cb3665b975` |
| `2026_12_inventario_muestras_rollback.sql` | `ef38af5f39fbdc482687ca9aa5b644360bd0d6fd95d7831b761f3e95f2aece61` |
| `2026_12_inventario_muestras_verificacion_SOLO_LECTURA.sql` | `4dc21bff73e3c3335addc8ea21ba0862f95f15ffb799de210968c38b53601182` |
