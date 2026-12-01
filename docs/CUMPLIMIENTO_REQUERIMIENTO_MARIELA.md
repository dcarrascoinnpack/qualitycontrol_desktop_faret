# Cumplimiento del requerimiento original (INNPACK)

Actualizado el 01-12-2026. Referencia única: `TRAZABILIDAD-DESTRUCCIÓN.txt` (leído completo ese día). Reemplaza como documento de
trabajo a la matriz de auditoría, que queda como historial.

- **Terminado** = construido y probado con datos ficticios o pruebas automáticas.
- **Por validar** = construido; falta probarlo con datos reales o en la ventana Photino.
- **Mariela** = falta una definición de negocio; no se inventa la regla.
- **Fuente** = el dato no tiene hoy una fuente utilizable.

Nada está aceptado todavía por Calidad. El escritorio 1.8.41 no está publicado.

## 1. Trazabilidad Integral

| Pide | Hay | Falta | Sistema | Estado | Solución más simple |
|---|---|---|---|---|---|
| Buscar NP / código / cliente, ítem, limpiar; no mezclar ítems; NP no encontrada y fuente caída (02.01) | Todo, con hora de la consulta | — | FPS, SAP | Por validar | Piloto |
| Filtro "Planta" | No | Qué es "planta" y qué filtra | Paletizado (única fuente que la registra) | Mariela | Preguntar |
| Ficha NP+ítem (02.02) | NV, cliente, cantidades, factor confirmado, guía (texto FPS), perfil SAP, fechas, estado | Revisión de guía y molde; perfil usado al fabricar | FPS, SAP | Fuente | Mostrar "No disponible" hasta identificar dónde se registra |
| Historial y detalle por proceso, registro original, exportar (02.03–02.04) | Todo; hoy se agregaron columnas pedidas y **Exportar datos** | "Pliegos ingresados": FPS no lo registra; turno es estimado | FPS | Por validar | Piloto |
| Materiales y lotes, "vínculo de lote no confirmado" (02.05) | Consumos SAP por OT, proveedor, recepción, categoría, estado; aviso literal agregado hoy | Cuál adjunto es el certificado del proveedor | SAP | Por validar / Mariela | Ver adjuntos de la recepción; Bodega define cómo se identifica |
| Trazabilidad inversa por lote (02.06) | Lote → consumos, OT, NP, clientes, ventas y pallets; desde cada NP se ve el resto | Probar con un lote real | SAP, FPS | Por validar | Piloto |
| Checklist SGI y estados (02.07–02.08) | Carga manual con versiones; **hoy:** lo que FPS, SAP, QCS o QCC ya entregan se ve "Disponible en origen" con Consultar y no figura como faltante; Error de integración y Sin permiso | Lista oficial PRO-SGI-TDO-V04 | CDB y fuentes | Por validar / Mariela | Confirmar la lista y qué registros bastan como documento |
| Sala de tintas y control de plagas | Lotes de tinta SAP; formulación y certificado de plagas por carga manual (el requerimiento lo permite) | — | SAP, manual | Terminado | — |
| POES y control de proceso | Controles y limpieza de FPS por corrida | Cobertura real por proceso | FPS | Por validar | Piloto |
| Mantención y lubricantes | Carga manual | Consulta automática | MCC Faret | Fuente | La equivalencia estación FPS ↔ activo MCC ya existe en la API de estaciones (`FPS_FARET_MANT_ASSET_MAP`; falta confirmar que su clave es el recurso de FPS). Falta que MCC ofrezca una **lectura para sistemas** (sección 8) |
| Camiones | Persona elige la inspección (formularios no registra NP) | — | Formularios | Por validar | Piloto |
| ZIP por área con índice y faltantes | Sí. El ZIP lista archivos: un registro en origen sin archivo sigue en FALTANTES.txt | Adjuntos de nota de venta y recepción en producción | SAP vía apisapfaret | Por validar | Publicar la candidata de apisapfaret (sección 5) |
| Informe REG-SGI-TDP PDF/Excel, guardar sin sobrescribir (02.09) | Secciones, balance, mermas, calidad, anexos, faltantes, versiones | Sustrato y medidas de Corte: sin dato estructurado | FPS | Por validar | Se muestra "Registro no disponible" |

## 2. Balance y Mermas

| Pide | Hay | Falta | Sistema | Estado | Solución más simple |
|---|---|---|---|---|---|
| Tabla por proceso, provisional, diferencia ≠ merma, varias corridas (03) | Sí, con detalle, calidad, PDF y Excel. Columnas **En reproceso** y **Saldo en proceso** y KPI de reprocesado como "No disponible". Fila "Paletizado" de referencia (NP de un ítem, sin proceso FPS de esa etapa), con sus pallets; no genera diferencias | Reproceso y saldo en proceso: ningún sistema los registra | FPS, QCS | Por validar / Fuente | Mantener "No disponible" |
| Factor unidades/pliego por ítem y corrida | Factor por NP+ítem que una persona confirma | Fuente confiable por corrida | Guía técnica (texto) | Mariela | ¿Basta por ítem y quién lo confirma? |
| "Conciliar diferencia" (04.05) | Botón general y por fila con diferencia positiva: abre el Cierre NP con la misma NP e ítem para justificarla. No crea merma ni cambia cifras | Regla formal: quién concilia, qué revisa y qué queda registrado | CDB | Mariela | Con la respuesta se define si basta la justificación del Cierre |
| Registro de merma completo, vincular defecto sin duplicar, método, evidencia (04.02–04.03) | Sí | Lista oficial de defectos | CDB | Terminado / Mariela | Lista actual hasta recibir la oficial |
| Acumulados separados por certeza; estados, historial, anulación con motivo (04.04–04.05) | Sí. **01-12:** historial auditado de cada merma y los cinco acumulados en el Excel. Retenida desde QCS; reprocesada sin fuente | — | CDB, QCS | Terminado | — |

## 3. Cierre de Producción NP

| Pide | Hay | Falta | Sistema | Estado | Solución más simple |
|---|---|---|---|---|---|
| Solicitada, diferencia, cumplimiento y casos 0 / negativo (05.01–05.04) | Sí | — | SAP | Terminado | — |
| Cantidad fabricada automática | Origen elegido o manual con responsable. **01-12:** "Paletizado registrado" visible; si la NP tiene un solo ítem, un botón copia las unidades y deja la referencia en observaciones (se guarda como Manual; el responsable lo escribe la persona) | Qué registro es el oficial; con varios ítems Paletizado no permite atribuir | Paletizado, FPS, SAP | Mariela | Definir el registro oficial |
| Justificar sin duplicar, vincular certificados, informe, PDF/Excel, versiones (05.05–05.06) | Sí; liberaciones, despachos e inventario visibles | Cifras de una NP real | CDB, QCS, SAP | Por validar | Piloto |
| Quién solicita y aprueba el cierre; áreas | Estado por área informativo | Cargos y responsables | — | Mariela | Preguntar |

## 4. Certificados de Destrucción

| Pide | Hay | Falta | Sistema | Estado | Solución más simple |
|---|---|---|---|---|---|
| Pestañas por estado y datos 01–09 (06.01–06.03) | Sí, salvo el estado "Pendiente de revisión" | Quién revisa y qué comprueba | SAP, FPS | Por validar / Mariela | Preguntar antes de agregar un estado |
| Seleccionar registros, saldo, parcial, varios lotes/pallets, sin duplicar, evidencias (06.04) | Sí. **01-12:** folios QCS, no conformidades y defectos de inspección se agregan como líneas sin cantidad (la escribe la persona); no se duplica la referencia, avisa si ya está en otro certificado activo y la suma por folio no supera su cantidad. Búsqueda por certificado, cliente o producto | Un lote sin pallet no tiene saldo conocido. El tope por folio se controla en pantalla (no en la API) y requiere cargar los registros de la NP | CDB, QCS | Por validar | Piloto |
| Motivo, categoría, descripción, causa raíz, observaciones, solicitante (06.05–06.10) | Sí; **hoy:** operador elegible desde las corridas FPS | Si la causa manual requiere autorización; jefatura no tiene registro de origen | CDB, FPS | Terminado / Mariela | — |
| Flujo de aprobación (06.11) | Tres cargos, aprobado ≠ ejecutado | Orden, firma, separación de personas. Hoy acepta cualquier orden y que quien crea apruebe los tres | CDB | Mariela | Con la respuesta es una validación en la API |
| Correlativo, bloqueo sin aprobación, anulación, PDF V11, historial, no tocar SAP (06.12–06.13) | Sí | Comprobar el PDF en Photino | CDB | Por validar | Piloto |

## 5. Confirmar destrucción: 1.8.39 y la API nueva

- La 1.8.39 no envía la cantidad destruida; la API en producción la exige y rechaza **antes de escribir**
  ("Debes indicar la cantidad efectivamente destruida"). No se pierde ni se altera ningún dato.
- **Solución más simple: no cambiar la API.** Las ejecuciones se confirman desde un equipo con 1.8.41 (instalación
  manual, decisión de TI) o esperan su publicación.
- Se descartó que la API asuma la cantidad aprobada cuando falta: registraría una destrucción que nadie declaró.

## 6. Pruebas (01-12)

**Automáticas**

| Prueba | Resultado |
|---|---|
| Reglas de Calidad NP (`tools/calidad_np_tests`) | 167/167 |
| ZIP, anexos y puente (`tools/zip_anexos_tests`) | 24/24 |
| Compilación del escritorio | Sin errores (3 advertencias) |
| Pasarela web (`mvnw test`) | 1339/1339 |
| Compuerta web `release-web.ps1` (Java, contrato Python, puente Node, contrato 344/344, paridad 0 críticos y 4 advertencias, sin secretos) | Aprobada |
| apisapfaret / API INNPACK | Sin cambios desde el 26-11 (803 pasan y 38 omitidas / 217) |

La paridad web se declara "compatible solo por contrato y simulaciones". Las tres huellas aprobadas el 01-12
(`certificados.get`, `auditoria.list`, `paletizado.list`) las revisó Claude: **conviene que una persona las confirme**.

**Funcionales en navegador** (entorno aislado: front y `MessageRouter` reales, API INNPACK sobre LocalDB, NP ficticia
9999; **no es la ventana Photino**)

- Merma: alta, corrección con justificación e historial; Excel de mermas (con acumulado) y de balance.
- "Conciliar diferencias" y el botón por fila llevan al Cierre (el botón por fila, simulando una NP de un ítem).
- Cierre: sugeridos, guardado como nueva versión, PDF y Excel.
- Certificado: línea desde folio, duplicado y exceso bloqueados, aviso entre certificados, borrador, tres aprobaciones,
  emisión con correlativo y documento conservado, ejecución parcial (exige cantidad), PDF/Excel V11, búsqueda por
  correlativo y anulación con motivo obligatorio.
- Trazabilidad: procesos, 23 documentos del checklist, ZIP con índice y faltantes (8 adjuntos SAP listados como no
  incluidos: no hay apisapfaret en el entorno), informe guardado, V05 y Excel.
- Carga de los módulos INNPACK sin errores propios. Salir rápido de Admin planta o Formularios deja un error de consola
  anterior a estos cambios.
- Paletizado: verificado con respuesta simulada; en el entorno no existe y muestra "No disponible".

El PDF se comprobó hasta la generación del documento (la impresión estaba simulada).

**Con datos reales:** nada de lo construido el 01-12. Solo existe la comparación parcial de 8 NP hecha por TI el 26-11
con la fps-api anterior (85 coinciden, 7 difieren, despachos no validables).

**No ejecutado:** ventana Photino, módulos FARET en pantalla, web en navegador y piloto. La prueba 14 del texto
(ejercicio completo en 4 horas) solo puede medirla Calidad.

## 7. Candidata 1.8.41 (local; nada publicado ni desplegado)

- Escritorio `564102c`: instalador `C:\Installers\QualityControlCenter_Setup_v1.8.41.exe` (SHA256 `F845BD44362968EE…`).
- Web `e9874e6`: `qcc-web-0.11.0_photino-1.8.41_564102c_web-e9874e6`.
- Paquete: `Desktop\Proyectos\_releases\qcc_1.8.41\` (el anterior quedó en `qcc_1.8.41_0d75a36`). Ver `CANDIDATA_1.8.41.md`.
- API INNPACK `6c95fb8` y fps-api: ya en producción (TI, 26-11); sin cambios.
- apisapfaret `d21e2b1` (adjuntos de nota de venta y recepción sobre la rama de MCC). Antes de desplegar, MCC debe
  confirmar los dos commits que su rama tiene sobre la versión productiva (`ee3ce6e`) y TI contrastar la DLL.

## 8. Pedido a Mantención (MCC), para su propia sesión de trabajo

- Una lectura para sistemas (credencial de servidor, solo GET): recibe uno o varios `activo_id` y un rango de fechas;
  entrega OT preventivas y correctivas (número, tipo, estado, fechas, descripción) y los lubricantes usados. Hoy las OT
  exigen una sesión de usuario con permiso `OtVer` y la API de estaciones tiene otro fin.
- Confirmar que la clave de `FPS_FARET_MANT_ASSET_MAP` es el recurso de FPS y entregar el mapa vigente.
- No se modificó MCC (tiene desarrollo en paralelo el 01-12).
