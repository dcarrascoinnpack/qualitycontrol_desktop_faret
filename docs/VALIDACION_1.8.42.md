# Validación manual 1.8.42 (Photino y QCC Web)

Candidata **1.8.42**, sin instalador ni publicación. Las pruebas las ejecuta una persona, en modo de consulta, con
datos de producción. **No guardar, editar ni eliminar muestras ni registros durante la validación.**

Contenido de la versión:

1. **Inicio Faret:** selector «Contar por» (Fecha de fabricación / Fecha de ingreso) en «Evolución mensual de No
   Conformidades».
2. **Íconos SVG:** en Inicio (INNPACK y Faret) y en algunos botones.
3. **Laboratorio INNPACK:**
   - Columnas NP Faret y NP Innpack, con líneas divisorias.
   - Filtro NP por cualquiera de las dos.
   - «Ver» con ambas NP.
   - REG-LAB-04 e informes con ambas NP.

## A. Photino (escritorio)

Preparación: compilar el commit candidato y ejecutar con `dotnet run` desde la raíz. Usa la configuración normal del
equipo. Para volver a ver las novedades, ejecutar en la consola de desarrollo:
`localStorage.removeItem("qcc_novedades_visto")`

| # | Empresa | Prueba | Resultado esperado |
|---|---|---|---|
| A1 | FARET | Abrir Inicio. | Modal «Novedades · v1.8.42» con 2 ventanas: Evolución e Íconos. Sin la de Laboratorio. |
| A2 | FARET | En «Evolución mensual», cambiar «Contar por» a Fecha de ingreso y volver a fabricación. Revisar noviembre 2026. | Por fabricación noviembre suma 2 cuarentenas más que por ingreso: ids 1118 y 1119, ingresados el 01-12. El año seleccionado no cambia y los demás gráficos no cambian. |
| A3 | FARET / INNPACK | Revisar las tarjetas de Inicio, el modo oscuro y los botones «Ver» de Control Documental y «Seleccionar Excel». | Íconos de línea, sin emoji, legibles en tema claro y oscuro. |
| A4 | INNPACK | Abrir Inicio. | Modal con 2 ventanas: Laboratorio e Íconos. |
| A5 | INNPACK | En Laboratorio → Registros, abrir el listado sin filtros. | Líneas verticales entre columnas. Columnas «NP Faret» y «NP Innpack» con valores. Una NP en gris al pasar el cursor dice «NP registrada, sin verificar en FPS (motivo)». |
| A6 | INNPACK | Filtro NP = **22651**, Buscar. Repetir con **3951**. | Con 22651 aparecen las muestras 40 y 41 y un aviso: «incluye muestras registradas con la NP 3951». Con 3951 aparece la muestra 40 (registrada como 22651), además de las registradas como 3951. |
| A7 | INNPACK | Filtro NP = **3996**. | Aparecen las muestras 1040 y 42, ambas registradas con la NP Faret 22782. |
| A8 | INNPACK | Botón «Ver» de la muestra 40. | El resumen muestra NP Faret 22651 y NP Innpack 3951, además del ítem/artículo. |
| A9 | INNPACK | Botón «Ver» de una muestra sin registro FPS elegido, por ejemplo la 38. | NP Faret 22751 y NP Innpack 3983. Si FPS no confirma una única orden, se ven «-» y la NP en gris. |
| A10 | INNPACK | Exportar el REG-LAB-04 en Excel y en PDF de la muestra 1067. | Campo «NP Faret – Innpack» = «23063 – 4119». En «Resultados del sistema», fila «NP registrada». |
| A11 | INNPACK | Informe de la muestra 40, y botón «Informe consolidado NP» con el filtro NP 22651. | El informe por muestra trae ambas NP. El consolidado incluye las mismas muestras que el listado (40 y 41) y la nota de NP equivalente. |
| A12 | INNPACK | Usuario con nivel **VER** en Laboratorio: repetir A5, A6 y A8. | Mismos resultados, y no aparecen botones de escritura. |
| A13 | INNPACK | Desconectar o simular FPS caído (si TI lo permite) y filtrar por NP. | Aviso «FPS no respondió: se buscó solo la NP registrada». Ninguna NP se inventa. |

## B. QCC Web (gateway Java)

El backend Java del REG-LAB-04 y del resolvedor va en el commit de `qualitycontrol_web_faret`. El frontend se toma del
commit del escritorio.

1. En `qualitycontrol_web_faret`, revisar el script y luego ejecutar (sin `-ExecutionPolicy Bypass`):
   `powershell -File tools\sync-photino-www.ps1 -Commit <sha del commit de escritorio 1.8.42>`
   El contrato debe salir **no bloqueante**: el filtro y «Ver» usan solo acciones existentes (`muestraLab.list`,
   `muestraLab.consultarRegistrosFps`, `muestraLab.articulosNp`).
2. Compilar y levantar el gateway local según su README (`tools\run-gateway-local.ps1`, ejecución supervisada).
3. Repetir A2, A3, A5–A11 en el navegador (Edge) con un usuario INNPACK y uno FARET. En el REG-LAB-04 web (A10) se
   espera el mismo texto «23063 – 4119».
4. Revisar en la consola del navegador que no haya errores, salvo el `favicon` si aplica.

## C. Criterio de aprobación

Se aprueba si A1–A12 y B1–B4 cumplen. Cualquier NP Faret o NP Innpack que difiera de FPS se reporta con el id de la
muestra; no se corrige a mano. Con la aprobación, y solo con autorización expresa: instalador único 1.8.42 →
publicación según `docs/OPERACION_DESPLIEGUE_QCC.md`, con `latest.json` al final.
