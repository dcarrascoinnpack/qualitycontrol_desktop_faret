# Inventario de Muestras: Fase 1, procedimiento SQL (ejecución supervisada)

Estado (04-12-2026): scripts definitivos y API implementados en local y probados. **Nada se ejecutó en producción.**

- Los ejecuta el DBA o una persona autorizada, en el servidor de `calidad_db`.
- Los scripts están en la rama local `feature/inventario-muestras` del repo `qualitycontrolinnpack_sqlserver_port`, carpeta
  `QualityControlInnpack.Api/Sql/` (commit local, sin push ni despliegue).

## Scripts y hashes (SHA-256)

Compruebe el hash antes de ejecutar:

| # | Script | Tipo | SHA-256 |
|---|---|---|---|
| 1 | `2026_12_inventario_muestras_prechequeo_SOLO_LECTURA.sql` | Solo lectura | `ab429fe9…b56c4a` |
| 2 | `2026_12_inventario_muestras_respaldo.sql` | Respaldo COPY_ONLY (ajustar `@Ruta`) | `8a54f868…b975` |
| 3 | `2026_12_inventario_muestras.sql` | Migración (crea 1 tabla + GRANT) | `90416255…1c84` |
| 4 | `2026_12_inventario_muestras_verificacion_SOLO_LECTURA.sql` | Solo lectura | `4dc21bff…1182` |
| 5 | `2026_12_inventario_muestras_rollback.sql` | Solo si se decide revertir | `ef38af5f…ce61` |

Los hashes completos están en la entrega del Paso 201 de `contex.md`. Si se modifica un script, hay que recalcular su hash.
Los hashes son de los archivos con saltos de línea LF, como están en el repositorio. Si se copian desde un *checkout* nuevo con
`core.autocrlf=true`, quedan en CRLF y el hash cambia: copiarlos desde el commit `b97ddde` tal cual o recalcularlos.

## Orden y resultado esperado

```powershell
# En el servidor, en una copia local de los scripts. Sin -ExecutionPolicy Bypass.
Get-FileHash .\2026_12_inventario_muestras*.sql -Algorithm SHA256

# 1. Prechequeo: sin FALLA. Anotar las líneas base: tablas y filas de trazabilidad_auditoria.
sqlcmd -S <servidor> -E -C -b -d calidad_db -f 65001 -i .\2026_12_inventario_muestras_prechequeo_SOLO_LECTURA.sql -o .\im_antes.txt

# 2. Respaldo. ANTES, en la copia del script, reemplazar COMPLETAR_RUTA_COMPLETA\..._AAAAMMDD.bak por la ruta real.
sqlcmd -S <servidor> -E -C -b -f 65001 -i .\2026_12_inventario_muestras_respaldo.sql -o .\im_respaldo.txt

# 3. Migración: debe imprimir «inventario_muestra lista».
sqlcmd -S <servidor> -E -C -b -I -d calidad_db -f 65001 -i .\2026_12_inventario_muestras.sql -o .\im_migracion.txt

# 4. Verificación: 7 comprobaciones en PASA y «Verificacion correcta».
sqlcmd -S <servidor> -E -C -b -d calidad_db -f 65001 -i .\2026_12_inventario_muestras_verificacion_SOLO_LECTURA.sql -o .\im_despues.txt
```

**Protecciones de la migración:**
- Se detiene sin modificar nada si:
  - la base no es `calidad_db`;
  - falta el usuario `qcc_innpack_api_sql`;
  - falta `dbo.trazabilidad_auditoria`;
  - no hay un respaldo COPY_ONLY con CHECKSUM de las últimas 24 horas.
- Es idempotente: ejecutarla dos veces no cambia nada.
- Es aditiva: no altera ni borra objetos existentes.

**Rollback (paso 5):**
- Se niega si hay registros creados, editados o anulados por usuarios.
- Si solo hay historial importado sin tocar, revoca el permiso y elimina la tabla.
- No toca `trazabilidad_auditoria`.
- Antes de ejecutarlo, hay que volver a la DLL anterior de la API.

## Orden de despliegue de la fase completa (no ahora)

SQL (pasos 1 a 4) → API INNPACK (DLL + PDB; la plantilla Excel va dentro de la DLL) → escritorio (fase 2) → web Java (fase 3).

La importación de las 232 filas es otra fase, con su propio script y una verificación de conteos y sumas.
