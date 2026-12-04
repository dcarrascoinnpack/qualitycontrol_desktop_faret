"""Genera el SQL de importacion historica de Inventario de Muestras desde la planilla congelada (una sola vez).

Uso:  python -I generar_importacion.py "<Inventario Muestras.xlsx>" <carpeta Sql de la API INNPACK>
Solo lee la planilla (openpyxl) y escribe dos archivos .sql:
  2026_12_inventario_muestras_importacion.sql            INSERT por fila con IF NOT EXISTS por fila_excel (re-ejecutable)
  2026_12_inventario_muestras_importacion_rollback.sql   borra solo filas IMPORTACION sin tocar por usuarios
Los valores se conservan tal cual (espacios, minusculas, NP Innpack 0, textos en columnas numericas de la planilla).
"""
import datetime
import hashlib
import json
import os
import sys

from openpyxl import load_workbook

HOJA, PRIMERA, ULTIMA_COL = "Hoja1", 7, 17   # datos desde la fila 7, columnas B..Q
ENCABEZADO = ["Fecha de troquel", "NP Faret", "NP Innpack", "Pliego", "Cliente", "SKU", "Descripcion", "Perfil", "PxP (pliego)",
              "Area", "Embalaje", "Fondo o master", "Disponibilidad", "Muestra de archivo", "Carpeta", "Observaciones"]
# (columna SQL, tipo, largo maximo) en el orden de la planilla
COLUMNAS = [("fecha_troquel", "fecha", None), ("np_faret", "int", None), ("np_innpack", "int", None), ("pliego", "smallint", None),
            ("cliente", "texto", 150), ("sku", "texto", 40), ("descripcion", "texto", 250), ("perfil", "texto", 60),
            ("pxp_pliego", "smallint", None), ("area", "texto", 30), ("embalaje", "texto", 100), ("fondo_master", "texto", 40),
            ("disponibilidad", "texto", 30), ("muestra_archivo", "texto", 30), ("carpeta", "texto", 30), ("observaciones", "texto", 500)]
AMARILLO = "FFFFFF00"


def exigir(condicion, detalle):
    # No usar assert: python -O las quita.
    if not condicion:
        raise SystemExit("Planilla no esperada, no se genera nada: %r" % (detalle,))


def fecha_iso(v):
    return v.strftime("%Y-%m-%dT%H:%M:%S.") + "%03d" % (v.microsecond // 1000)


def sql_texto(s):
    return "N'" + s.replace("'", "''") + "'"


def main(xlsx, carpeta):
    ws = load_workbook(xlsx)[HOJA]
    exigir([ws.cell(PRIMERA - 1, c).value for c in range(2, ULTIMA_COL + 1)] == ENCABEZADO, "Encabezado distinto: planilla no esperada")
    filas, sumas = [], {"np_faret": 0, "np_innpack": 0, "pliego": 0, "pxp_pliego": 0, "caracteres": 0, "fechas": 0, "resaltadas": 0}
    for r in range(PRIMERA, ws.max_row + 1):
        crudos = [ws.cell(r, c).value for c in range(2, ULTIMA_COL + 1)]
        if all(v is None or (isinstance(v, str) and not v.strip()) for v in crudos):
            continue
        exigir(not any(isinstance(v, str) and v.startswith("=") for v in crudos), (r, "formula"))   # se importan valores, no formulas
        valores, originales = [], {}
        for (col, tipo, largo), v, letra in zip(COLUMNAS, crudos, "BCDEFGHIJKLMNOPQ"):
            originales[letra] = None if v is None else {"t": type(v).__name__, "v": fecha_iso(v) if isinstance(v, datetime.datetime) else v}
            if v is None:
                valores.append("NULL")
            elif tipo == "fecha":
                exigir(isinstance(v, datetime.datetime), (r, col, v))
                valores.append("'" + fecha_iso(v) + "'")
                sumas["fechas"] += 1
            elif tipo in ("int", "smallint"):
                exigir(isinstance(v, int) and not isinstance(v, bool), (r, col, v))
                exigir(-32768 <= v <= 32767 or tipo == "int", (r, col, v))
                valores.append(str(v))
                sumas[col] += v
            else:
                s = str(v)                       # SKU o fondo numericos de la planilla se guardan como su texto
                exigir(len(s) <= largo, (r, col, len(s)))
                valores.append(sql_texto(s))
                sumas["caracteres"] += len(s)
        amarillas = [chr(64 + c) for c in range(2, ULTIMA_COL + 1) if ws.cell(r, c).fill.fill_type]
        for c in amarillas:
            exigir(ws.cell(r, ord(c) - 64).fill.fgColor.rgb == AMARILLO, (r, c))
        if amarillas:
            sumas["resaltadas"] += 1
        filas.append((r, valores, ",".join(amarillas) or None, json.dumps(originales, ensure_ascii=False, separators=(",", ":"))))

    with open(xlsx, "rb") as f:
        huella = hashlib.sha256(f.read()).hexdigest()
    n = len(filas)
    lista_filas = ",".join(str(f[0]) for f in filas)
    cols = ", ".join(c for c, _, _ in COLUMNAS)
    out = []
    w = out.append
    w("-- Inventario de Muestras - IMPORTACION HISTORICA (generado por tools/inventario_muestras/generar_importacion.py; NO editar a mano).")
    w("-- Planilla: Inventario Muestras.xlsx SHA-256 %s, %d filas (filas Excel %d..%d)." % (huella, n, filas[0][0], filas[-1][0]))
    w("-- Requisitos: migracion 2026_12_inventario_muestras.sql aplicada y respaldo COPY_ONLY con CHECKSUM de las ultimas 24 h.")
    w("-- Re-ejecutable: cada fila se inserta solo si su fila_excel no existe (indice unico). Todo en una transaccion: si algo falla,")
    w("-- no queda nada a medias. Al final verifica conteos y sumas contra la planilla. Lo ejecuta el DBA / persona autorizada.")
    w("USE calidad_db;\nGO\nSET NOCOUNT ON;\nSET XACT_ABORT ON;\nSET ANSI_NULLS ON;\nSET QUOTED_IDENTIFIER ON;\nGO")
    w("IF DB_NAME() <> N'calidad_db' OR OBJECT_ID(N'dbo.inventario_muestra', N'U') IS NULL")
    w("BEGIN\n    RAISERROR(N'ABORTADO: base distinta de calidad_db o falta dbo.inventario_muestra (aplicar antes la migracion). No se ha modificado nada.', 16, 1);\n    SET NOEXEC ON;\nEND\nGO")
    w("-- Una fila_excel ya usada por un registro que NO es de la importacion seria un conflicto: se detiene.")
    w("IF EXISTS (SELECT 1 FROM dbo.inventario_muestra WHERE fila_excel IS NOT NULL AND origen <> N'IMPORTACION')")
    w("BEGIN\n    RAISERROR(N'ABORTADO: hay filas con fila_excel que no son de la importacion. No se ha modificado nada.', 16, 1);\n    SET NOEXEC ON;\nEND\nGO")
    w("DECLARE @EXIGIR_RESPALDO BIT = 1;   -- no cambiar en produccion")
    w("BEGIN TRY")
    w("    IF @EXIGIR_RESPALDO = 1 AND (SELECT COUNT(*) FROM dbo.inventario_muestra WHERE origen = N'IMPORTACION') < %d AND NOT EXISTS (" % n)
    w("        SELECT 1 FROM msdb.dbo.backupset b JOIN msdb.dbo.backupmediafamily m ON m.media_set_id = b.media_set_id")
    w("         WHERE b.database_name = DB_NAME() AND b.type = 'D' AND b.is_copy_only = 1 AND b.has_backup_checksums = 1")
    w("           AND m.device_type = 2 AND b.backup_finish_date >= DATEADD(HOUR, -24, GETDATE()))")
    w("        THROW 50001, N'ABORTADO: falta un respaldo COPY_ONLY con CHECKSUM de las ultimas 24 h (2026_12_inventario_muestras_respaldo.sql). No se ha modificado nada.', 1;")
    w("END TRY\nBEGIN CATCH\n    DECLARE @msg NVARCHAR(2048) = CASE WHEN ERROR_NUMBER() = 50001 THEN ERROR_MESSAGE()")
    w("        ELSE N'ABORTADO: no se pudo verificar el respaldo en msdb (' + ERROR_MESSAGE() + N'). No se ha modificado nada.' END;")
    w("    RAISERROR(N'%s', 16, 1, @msg);\n    SET NOEXEC ON;\nEND CATCH\nGO")
    w("BEGIN TRANSACTION;")
    w("DECLARE @antes INT = (SELECT COUNT(*) FROM dbo.inventario_muestra WHERE origen = N'IMPORTACION');")
    for r, valores, amarillas, originales in filas:
        w("IF NOT EXISTS (SELECT 1 FROM dbo.inventario_muestra WHERE fila_excel = %d)" % r)
        w("    INSERT INTO dbo.inventario_muestra (%s, origen, fila_excel, celdas_resaltadas, datos_originales, creado_por)" % cols)
        w("    VALUES (%s, N'IMPORTACION', %d, %s, %s, N'importacion');" % (", ".join(valores), r, sql_texto(amarillas) if amarillas else "NULL", sql_texto(originales)))
    w("-- Verificacion dentro de la transaccion: si no cuadra con la planilla, se deshace todo.")
    w("DECLARE @n INT, @npf BIGINT, @npi BIGINT, @pl BIGINT, @pxp BIGINT, @car BIGINT, @fe INT, @am INT;")
    w("SELECT @n = COUNT(*), @npf = SUM(CAST(np_faret AS BIGINT)), @npi = SUM(CAST(np_innpack AS BIGINT)), @pl = SUM(CAST(pliego AS BIGINT)),")
    w("       @pxp = SUM(CAST(pxp_pliego AS BIGINT)), @fe = COUNT(fecha_troquel), @am = COUNT(celdas_resaltadas),")
    w("       @car = SUM(CAST(ISNULL(DATALENGTH(cliente),0) + ISNULL(DATALENGTH(sku),0) + ISNULL(DATALENGTH(descripcion),0) + ISNULL(DATALENGTH(perfil),0)")
    w("            + ISNULL(DATALENGTH(area),0) + ISNULL(DATALENGTH(embalaje),0) + ISNULL(DATALENGTH(fondo_master),0) + ISNULL(DATALENGTH(disponibilidad),0)")
    w("            + ISNULL(DATALENGTH(muestra_archivo),0) + ISNULL(DATALENGTH(carpeta),0) + ISNULL(DATALENGTH(observaciones),0) AS BIGINT)) / 2")
    w("  FROM dbo.inventario_muestra WHERE origen = N'IMPORTACION' AND fila_excel IN (%s);" % lista_filas)
    w("IF @n <> %d OR @npf <> %d OR @npi <> %d OR @pl <> %d OR @pxp <> %d OR @car <> %d OR @fe <> %d OR @am <> %d" % (
        n, sumas["np_faret"], sumas["np_innpack"], sumas["pliego"], sumas["pxp_pliego"], sumas["caracteres"], sumas["fechas"], sumas["resaltadas"]))
    w("BEGIN\n    ROLLBACK TRANSACTION;")
    w("    RAISERROR(N'ABORTADO: la verificacion no cuadra con la planilla (filas %%d). Se deshizo la importacion.', 16, 1, @n);\nEND")
    w("ELSE\nBEGIN\n    COMMIT TRANSACTION;")
    w("    PRINT CONCAT(N'Importacion correcta: ', @n - @antes, N' filas nuevas, %d en total. Conteos y sumas cuadran con la planilla.');\nEND\nGO" % n)
    w("SET NOEXEC OFF;\nGO")
    escribir(os.path.join(carpeta, "2026_12_inventario_muestras_importacion.sql"), out)

    rb = [
        "-- Inventario de Muestras - ROLLBACK de la IMPORTACION HISTORICA (generado; NO editar a mano). Lo ejecuta el DBA.",
        "-- Borra solo las %d filas de la planilla (origen IMPORTACION) y SOLO si ninguna fue editada ni anulada por un usuario." % n,
        "-- Si alguna se toco, se niega: respaldar y decidir con el responsable. No toca registros FPS/MANUAL ni la auditoria.",
        "USE calidad_db;\nGO\nSET XACT_ABORT ON;\nGO",
        "IF DB_NAME() <> N'calidad_db' OR OBJECT_ID(N'dbo.inventario_muestra', N'U') IS NULL",
        "BEGIN\n    RAISERROR(N'Rollback negado: base distinta de calidad_db o la tabla no existe.', 16, 1);\n    SET NOEXEC ON;\nEND\nGO",
        "IF EXISTS (SELECT 1 FROM dbo.inventario_muestra WHERE origen = N'IMPORTACION' AND (modificado_por IS NOT NULL OR anulado = 1 OR version <> 1))",
        "BEGIN\n    RAISERROR(N'Rollback negado: hay filas importadas editadas o anuladas por usuarios.', 16, 1);\n    SET NOEXEC ON;\nEND\nGO",
        "BEGIN TRANSACTION;",
        "DELETE FROM dbo.inventario_muestra WHERE origen = N'IMPORTACION' AND creado_por = N'importacion' AND fila_excel IN (%s);" % lista_filas,
        "PRINT CONCAT(N'Rollback de la importacion: ', @@ROWCOUNT, N' filas eliminadas.');",
        "COMMIT TRANSACTION;\nGO\nSET NOEXEC OFF;\nGO",
    ]
    escribir(os.path.join(carpeta, "2026_12_inventario_muestras_importacion_rollback.sql"), rb)
    print("Filas:", n, "Sumas:", sumas, "Planilla SHA-256:", huella)


def escribir(ruta, lineas):
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lineas) + "\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
