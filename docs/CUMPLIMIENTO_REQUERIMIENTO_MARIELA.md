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
| Mantención y lubricantes | Carga manual | Consulta automática | MCC Faret | Por validar | **02-12:** OT de MCC de las máquinas FPS de la NP, creadas en el periodo de sus corridas, con sus materiales (checklist MAN-PREV/MAN-CORR/MAN-LUB y detalle en "Consultar"). La API INNPACK lee MCC con una cuenta del perfil de integración de solo lectura (publicado por MCC el 01-12) y la equivalencia `FPS_FARET_MANT_ASSET_MAP` (su clave es `aplatz_id` = `ResourceKey` de FPS, comprobado). Falta configurar la cuenta y el mapa en el servidor (TI) y las preguntas 15-16 |
| Camiones | Persona elige la inspección (formularios no registra NP) | — | Formularios | Por validar | Piloto |
| ZIP por área con índice y faltantes | Sí. El ZIP lista archivos: un registro en origen sin archivo sigue en FALTANTES.txt | Adjuntos de nota de venta y recepción en producción | SAP vía apisapfaret | Por validar | Desplegar apisapfaret `e82ccf7` (sección 7): ya está sobre la versión productiva |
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
| Seleccionar registros, saldo, parcial, varios lotes/pallets, sin duplicar, evidencias (06.04) | Sí. **01-12:** folios QCS, no conformidades y defectos de inspección se agregan como líneas sin cantidad (la escribe la persona); no se duplica la referencia, avisa si ya está en otro certificado activo y la suma por folio no supera su cantidad. Búsqueda por certificado, cliente o producto | Un lote sin pallet no tiene saldo conocido. El tope por folio lo controla la pantalla y, desde la candidata de API `62b0b2e` (sin desplegar), también el servidor: consulta QCS al guardar; sin QCS no guarda. **02-12:** la referencia "Folio QCS N" queda fija en la línea (solo se edita el texto que sigue y la unidad queda en unidades): para desvincular el folio hay que quitar la línea. Una línea manual sin folio ni merma sigue permitida (pregunta 17) | CDB, QCS | Por validar | Piloto |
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
| Reglas de Calidad NP (`tools/calidad_np_tests`) | 169/169 |
| API INNPACK (LocalDB), con 4 nuevas de tope por folio | 221/221 |
| apisapfaret `d21e2b1`, copia limpia del commit | 803 pasan, 0 fallan, 38 omitidas (requieren SAP real) |
| ZIP, anexos SAP simulados y puente (`tools/zip_anexos_tests`) | 24/24 |
| Regresión: Clasificación de pallets / Evaluación por máquina / Evaluación por operador | 135/135 · 144/144 · 194/194 |
| Regresión: Artículos NV / Laboratorio muestras (3 guiones) | 21/21 · 48/48 |
| Compuerta web (`release-web.ps1`: Java, contrato 344/344, puente, paridad 0 críticos y 4 advertencias) | Aprobada |

- `test_inicio_faret.js` falla 10 de 17 (pasan 7): está desactualizado desde antes (prueba del 13-11, controlador del 18-11, ninguno
  tocado).
- apisapfaret necesita `appsettings.json`, que no está en git ni en ese worktree: sin él fallan 271. Para la prueba se
  usó la plantilla `appsettings.Example.json` en una copia temporal.
- La paridad web es "compatible solo por contrato y simulaciones". Las tres huellas aprobadas el 01-12
  (`certificados.get`, `auditoria.list`, `paletizado.list`) las revisó Claude: **conviene que una persona las confirme**.

**Funcionales en navegador** (entorno aislado: front y `MessageRouter` reales, API INNPACK sobre LocalDB, NP ficticia
9999; **no es la ventana Photino**)

- Merma con historial; Excel de mermas y balance; "Conciliar" lleva al Cierre; cierre guardado, PDF y Excel.
- Certificado completo (aprobaciones, emisión, ejecución parcial, V11 en PDF y Excel, búsqueda, anulación).
- **Tope por folio en la API real contra FPS ficticio:** rechaza exceso sumando otros certificados, folio ajeno, pliegos
  y texto escrito a mano; guarda la cantidad exacta disponible y las líneas sin folio.
- Documentos impresos: V11 revisado visualmente (secciones 1–10, correlativo, ejecución y aprobaciones); informe de
  cierre revisado por contenido. La impresión del sistema no se probó.
- Trazabilidad: 23 documentos, ZIP con índice y faltantes, informe guardado, V05 y Excel.
- Regresión de pantallas: 23 de INNPACK y 19 de FARET abiertas. FARET sin errores de JavaScript, **sin datos** (el
  entorno no tiene sus API ni permite iniciar sesión FARET). INNPACK: Producto terminado muestra error de filtros porque
  la base de pruebas no tiene `parametros_control_visual.empresa` (código del 23-11, sin cambios); al cambiar muy rápido
  de módulo aparecen errores de consola anteriores (no se reprodujeron navegando con pausa).

**Con datos reales:** nada de lo construido el 01-12. Solo existe la comparación parcial de 8 NP hecha por TI el 26-11
con la fps-api anterior (85 coinciden, 7 difieren, despachos no validables). La comparación nueva
(`tools/entorno_aislado/comparar_reales.js --produccion`, `PILOTO_1.8.41.md`) pide credenciales y la ejecuta TI. El
acceso SQL de solo lectura disponible a Claude está declarado solo para `FARET_PRODUCCION`: no se usó sobre INNPACK.

**No ejecutado:** ventana Photino, datos reales, adjuntos con SAP real, web en navegador y piloto. La prueba 14 del texto
(ejercicio completo en 4 horas) solo puede medirla Calidad.

## 7. Candidata 1.8.41 (local; nada publicado ni desplegado)

- Escritorio `ba2247f`: instalador `C:\Installers\QualityControlCenter_Setup_v1.8.41.exe` (SHA256 `1934244C642005A8…`).
- Web: `qcc-web-0.11.0_photino-1.8.41_ba2247f_web-e9874e6`.
- API INNPACK `62b0b2e` (tope por folio; DLL SHA256 `B19F30F8A8C472AC…`, SDK 10.0.404; sin SQL). **Sin desplegar:**
  producción sigue en `6c95fb8`. El escritorio funciona con ambas. Requiere que la API productiva tenga configurado FPS
  (la misma sección `FpsApi` que ya usa para liberaciones); si no, rechaza los certificados que referencien folios.
- **02-12:** escritorio `3432f31`, web `6c4ff0b` (contrato 345/345) y API INNPACK `16cfa2b`, commits locales sin push.
  **No hay instalador ni paquete con estos cambios** (decisión del usuario: se genera uno solo, consolidado, tras las
  próximas solicitudes de desarrollo). API INNPACK con `GET api/trazabilidad-documentos/mantencion` (lectura de MCC, sin SQL).
  Configuración nueva en el servidor, sección `MccLectura`: `UseApi`, `BaseUrl` (`https://api.faret.cl/mantenimiento`),
  `Origin` (`https://mcc.faret.cl`), `Usuario`, `Contrasena` (cuenta propia en `CuentasIntegracionLectura` de MCC, no
  la de SPAD) y `Activos` (copia del valor de `FPS_FARET_MANT_ASSET_MAP`). Sin configurar responde "no configurada" y el
  checklist muestra error de integración; el resto no cambia.
- fps-api: ya en producción, sin cambios.
- apisapfaret `e82ccf7` (rama `feature/adjuntos-nv-recepcion-sobre-mcc`): adjuntos de nota de venta y recepción
  (`d21e2b1`) más el despacho de la NV por Service Layer (`d87d118`, que había quedado en otra rama). **02-12:** la
  producción es `83acf5a` (entrega F de MCC, 26-11, registro de MCC `22_CIERRE_FASE1.md`), que es exactamente la base:
  ya no hay commits de MCC por confirmar. Pruebas 808/0 (copia temporal con la plantilla Example). Al desplegar, TI
  agrega al consumidor `QualityControlWeb` (Enforce) las rutas GET `api/documentos/notaventa/{docEntry:int}/despacho`,
  `api/documentos-adjuntos/{tipo}/{docEntry:int}` y `api/documentos-adjuntos/{tipo}/{docEntry:int}/{linea:int}/archivo`;
  el escritorio está en Shadow y no lo necesita.
- Paquete: `Desktop\Proyectos\_releases\qcc_1.8.41\` (anteriores: `qcc_1.8.41_0d75a36` y `qcc_1.8.41_564102c`).

## 8. Pedido a Mantención (MCC), para su propia sesión de trabajo

**Resuelto el 02-12:** MCC publicó el 01-12 el perfil de integración de solo lectura (rol CONSULTA, 39 rutas GET; guía
`faret-mantenimiento/docs/integracion-spad/GUIA_CONEXION_SPAD.md`). Solo falta que TI declare una cuenta para QCC en
`Autenticacion:Local:CuentasIntegracionLectura` (configuración, sin código). Lo de abajo queda como antecedente.

- Una lectura para sistemas (credencial de servidor, solo GET): recibe uno o varios `activo_id` y un rango de fechas;
  entrega OT preventivas y correctivas (número, tipo, estado, fechas, descripción) y los lubricantes usados. Hoy las OT
  exigen una sesión de usuario con permiso `OtVer` y la API de estaciones tiene otro fin.
- Confirmar que la clave de `FPS_FARET_MANT_ASSET_MAP` es el recurso de FPS y entregar el mapa vigente.
- No se modificó MCC (tiene desarrollo en paralelo el 01-12).
- Revisado otra vez el 01-12: MCC sin cambios desde el 27-11; sus rutas externas son de estaciones y exigen técnico.

## 9. Dónde entra cada respuesta de Mariela

Numeración de `CUESTIONARIO_MARIELA.md`. Es el punto de partida; el alcance final depende de la respuesta.

| Preg. | Punto de entrada |
|---|---|
| 1 Cierre: cargos y áreas | API `CalidadNpController` (cierre y cierre por área); hoy el estado por área es informativo |
| 2 Aprobación del certificado | Tabla `cert_destruccion_flujo` (cargo, orden, activo); orden y separación de personas en `Decidir`; aprobadores en `EsAprobador` |
| 3 Pendiente de revisión | El estado ya existe en el SQL aplicado, la API y el front: falta la transición y su botón. Sin migración |
| 4 Causa raíz manual | `LeerCertificado` (API) y formulario del certificado |
| 5 Conciliar | `conciliar()` en Balance y Mermas |
| 6 Fabricada | Origen del Cierre y `CalidadNp.paletizadoNp`. **El SQL solo admite QCS, FPS o MANUAL**: otro origen requiere migración |
| 7 Nota de crédito | La regla vive en dos sitios: `fps-api` y `apisapfaret` (`DespachoNotaVentaService`), con pruebas de paridad |
| 8 Factor | `trazabilidad_factor_item` y su confirmación |
| 9–10 Documentos | Catálogo (SQL `2026_11_trazabilidad_documentos_factor`) y `registroEnOrigen` en Trazabilidad |
| 11 Certificado del proveedor | Adjuntos de recepción (apisapfaret) |
| 12 Planta | Búsqueda de Trazabilidad |
| 13 Defectos | Lista de defectos de merma y certificado |
| 14 Guía y molde | Ficha NP + ítem |
| 15 Periodo de mantención | `cargarMantencion` en Trazabilidad (`desde`/`hasta`) |
| 16 Lubricantes | `registroEnOrigen` caso `MAN-LUB` y `verMantencion` |
| 17 Línea manual | `GuardarCertificado` (API, bloque de folios) y `excesoFolios` |

## 10. Respuestas de Mariela incorporadas (02-12; commits locales sin push ni despliegue)

| Definición | Cómo quedó |
|---|---|
| Cierre: lo pide el cliente o SGI; participan todas las áreas | Cierre NP: "Solicitud de cierre" (Cliente / Área SGI, guardada como primera línea de observaciones, sin cambio de esquema); áreas en lista fija y tabla de participación por área ("Sin respuesta" si no contestó). **Aprobador final: no definido** (no se inventa) |
| Certificado: Calidad emite; Calidad y Comercial revisan y aprueban en conjunto | Script de datos `Sql/2026_12_flujo_certificado_calidad_comercial.sql` (+ rollback; probado en LocalDB, repetible), lo ejecuta el DBA: cargos activos `Calidad` y `Comercial`. Ambos son obligatorios (APROBADO solo con los dos), sin orden, y por **personas distintas** (si no, un usuario completaría el flujo solo). Al reenviar, filas de cargos antiguos no cuentan. Estado rotulado "Pendiente de revisión y aprobación". Sin firmas, anulación ni autoaprobación nuevas; aprobadores siguen siendo los roles admin/admin_ti |
| Causa raíz manual sin NC | Ya permitido; rótulo aclarado |
| Conciliación entre procesos | Balance: "perdidas entre X y Y"; "Conciliar diferencia" abre la merma con etapa, cantidad, unidad y nota precargadas y exige el motivo. La merma reduce la diferencia y el Cierre la toma una sola vez |
| Liberado y despachado como referencia, por ítem | Fabricado, liberado y despachado se muestran por separado; el origen de lo fabricado lo elige la persona (lo liberado **no** se convierte en fabricado). Ítems nunca se suman; compras FARET siguen como "Recibido por compra (FARET)" |
| Devoluciones/NC | Certificado: devoluciones y NC SAP del ítem como antecedente con referencia fija ("NC SAP N"). Cierre: "Despacho de producto conforme" = despachado neto − destruido con NC sin reingreso (devoluciones y NC con reingreso ya restadas: sin doble descuento). Sin certificado = "condición no registrada"; nunca se supone recuperable. Lo destruido de una devolución/NC no se suma a la justificación de solicitado − fabricado (ya fue fabricado y despachado). API: `BaseJustificacion` entrega esas líneas |
| Factor común a la NP, desde FPS | En cálculos solo un factor CONFIRMADO (del ítem o común a la NP). fps-api entrega `ZZZProcesosProductivos.NumeroMoldes`; FPS-Desktop lo registra como "Número de moldes" junto a "Costo por molde", sin evidencia de que sea unidades por pliego: solo se muestra como sugerencia y precarga "Proponer factor". **Pendiente del piloto (P16)** |
| Documentación física por área | Ya cubierto por el panel documental (POES, tintas, mantención, plagas con "Adjuntar"); MCC complementa mantención. Quién adjunta = permiso EDITAR de Trazabilidad que asigna ADMIN_TI |
| CoA en SAP | Se indica revisar adjuntos del documento de origen; sin asociación automática. **Pendiente José** |
| Quitar filtro Planta | No existe filtro Planta en los módulos (solo columna informativa en Paletizado): nada que quitar. Separación INNPACK/FARET intacta |
| Defectos existentes | Sugerencias en merma y certificado desde el catálogo de NC (`categoriasDefecto`) y los defectos de inspecciones de la NP; sin catálogo nuevo; sin permiso = lista vacía |
| Guía/molde usado | Se rotula que lo mostrado es lo vigente. **Pendiente Desarrollo** (histórico) |

**Directriz multiempresa de TI (02-12, confirmada por el usuario):** Calidad NP permanece exclusivamente en INNPACK; no se extiende a FARET. Se mantiene la separación estricta INNPACK/FARET de datos, permisos, configuración
y módulos. Calidad NP sigue siendo solo INNPACK; FARET aparece solo como origen identificado (compras FARET). Nada se habilita
automáticamente sin verificar fuente y permisos.

Pruebas: `calidad_np_tests` 189/0; API INNPACK 234/0 (incluye el script de flujo); fps-api 73/0; arnés ZIP 24/24; build del
escritorio OK; web 1339/0 y contrato 90/90 (345/345 compatibles, referencia `d356af1`).
Commits locales sin push: escritorio `d356af1`, API INNPACK `c162e24`, web `47a932b`; fps-api sin git (cambio local).

Pendientes externos (no bloquean las nuevas solicitudes):
- Mariela: quién aprueba definitivamente el cierre; quién puede anular/firmar el certificado (no se inventa).
- José: ubicación exacta del CoA en SAP. Desarrollo: histórico de guía técnica y molde usado en fabricación.
- Piloto con datos reales: si el N° de moldes de FPS equivale a unidades por pliego (P16).
- TI: desplegar fps-api y la API INNPACK; el DBA ejecuta el SQL de flujo; validar en Photino nativo.
