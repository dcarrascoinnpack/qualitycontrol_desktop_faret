// Inventario de Muestras (solo INNPACK). Listado con filtros, registro desde NP (FPS + SAP + historial), registro manual,
// detalle con edición, historial y anulación lógica, y exportación Excel (plantilla de la API) / PDF (PrintExporter).
// Las reglas viven en la API (catálogos, obligatorios, verificación FPS, repetidos, versión): aquí solo se ayuda a digitar menos.
window.InventarioMuestrasController = function () {
    const CATALOGOS = {
        area: ["Industrial", "Fruta", "Prueba"],
        fondoMaster: ["No aplica", "Master", "Fondo"],
        disponibilidad: ["No aplica", "Disponible", "No disponible"],
        muestraArchivo: ["Innpack", "Faret", "Innpack - Faret", "No aplica", "No disponible", "No procesado aún"],
        carpeta: ["Recibida", "Duplicado", "Recibida - Duplicado"],
    }
    // Mismo orden que la planilla (columnas B a Q: la letra marca las celdas amarillas del histórico).
    const CAMPOS = [
        { k: "fechaTroquel", l: "Fecha de troquel", t: "fecha", col: "fecha_troquel" },
        { k: "npFaret", l: "NP Faret", t: "num", fps: 1, col: "np_faret" },
        { k: "npInnpack", l: "NP Innpack", t: "num", fps: 1, col: "np_innpack" },
        { k: "pliego", l: "Pliego *", t: "num", fps: 1, col: "pliego" },
        { k: "cliente", l: "Cliente *", ancho: 2, fps: 1, max: 150, col: "cliente" },
        { k: "sku", l: "SKU *", fps: 1, max: 40, col: "sku" },
        { k: "descripcion", l: "Descripción *", ancho: 4, fps: 1, max: 250, col: "descripcion" },
        { k: "perfil", l: "Perfil", max: 60, col: "perfil" },
        { k: "pxpPliego", l: "PxP (pliego)", t: "num", col: "pxp_pliego" },
        { k: "area", l: "Área *", cat: "area", col: "area" },
        { k: "embalaje", l: "Embalaje", ancho: 2, max: 100, lista: 1, col: "embalaje" },
        { k: "fondoMaster", l: "Fondo o master *", cat: "fondoMaster", col: "fondo_master" },
        { k: "disponibilidad", l: "Disponibilidad *", cat: "disponibilidad", col: "disponibilidad" },
        { k: "muestraArchivo", l: "Muestra de archivo", cat: "muestraArchivo", vacio: "(pendiente)", col: "muestra_archivo" },
        { k: "carpeta", l: "Carpeta", cat: "carpeta", vacio: "(pendiente)", col: "carpeta" },
        { k: "observaciones", l: "Observaciones", ancho: 4, max: 500, col: "observaciones" },
    ]
    const COLUMNAS_PLANILLA = "BCDEFGHIJKLMNOPQ"
    const COMUNES = CAMPOS.slice(8)                              // lo que se completa una vez para todos los componentes
    const ETIQUETA = Object.fromEntries(CAMPOS.map(c => [c.col, c.l.replace(" *", "")]))
    const ORIGEN = { IMPORTACION: "Excel", FPS: "FPS", MANUAL: "Manual" }
    const MAX_FILAS = 50

    const $ = id => document.getElementById(id)
    const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
    const send = (action, data) => window.PhotinoBridge.send({ action, data })
    const soloVista = () => window.App?.nivelModulo?.("inventario-muestras") === "VER"
    const fmtFecha = v => {
        const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
        return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}:${m[5]}` : (v ? String(v) : "")
    }
    const aLocal = v => { const m = String(v || "").match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/); return m ? `${m[1]}T${m[2]}` : "" }

    let filas = []
    let detalle = null
    let consulta = null      // respuesta de consultarNp
    let orden = null         // orden FPS elegida
    let componentes = []     // filas de la tabla «Elige los pliegos / componentes»
    const limpiezas = []

    // ---------------- Formularios ----------------

    function opciones(cat, valor, vacio) {
        const lista = CATALOGOS[cat].slice()
        if (valor && !lista.includes(valor)) lista.unshift(valor)  // histórico fuera de catálogo: se muestra tal cual
        return `<option value="">${esc(vacio || "— elegir —")}</option>` + lista.map(o => `<option${o === valor ? " selected" : ""}>${esc(o)}</option>`).join("")
    }

    function campoHtml(c, pref, valor, bloqueado, origen) {
        const id = `${pref}-${c.k}`
        const marca = origen ? ` <span class="inm-origen ${origen === "FPS" ? "f" : origen === "SAP" ? "s" : "h"}">${origen}</span>` : ""
        const ro = bloqueado ? " readonly" : ""
        let control
        if (c.cat) control = `<select id="${id}" data-k="${c.k}"${bloqueado ? " disabled" : ""}>${opciones(c.cat, valor, c.vacio)}</select>`
        else if (c.t === "fecha") control = `<input type="datetime-local" id="${id}" data-k="${c.k}" value="${esc(aLocal(valor))}"${ro}>`
        else if (c.t === "num") control = `<input type="number" min="0" step="1" id="${id}" data-k="${c.k}" value="${esc(valor ?? "")}"${ro}>`
        else control = `<input id="${id}" data-k="${c.k}" maxlength="${c.max || 100}" value="${esc(valor ?? "")}"${c.lista ? ` list="${pref}-lista-embalaje"` : ""}${ro}>`
        return `<div class="${c.ancho ? "inm-ancho" + c.ancho : ""}"><label for="${id}">${esc(c.l)}${marca}</label>${control}</div>`
    }

    function pintarForm(cont, campos, pref, valores, opts = {}) {
        cont.innerHTML = campos.map(c => campoHtml(c, pref, valores[c.k], opts.bloquear?.(c), opts.origen?.(c))).join("")
            + `<datalist id="${pref}-lista-embalaje">${(opts.embalajes || []).map(e => `<option value="${esc(e)}">`).join("")}</datalist>`
        const fondo = cont.querySelector(`[data-k="fondoMaster"]`), disp = cont.querySelector(`[data-k="disponibilidad"]`)
        if (fondo && disp) {
            const ajustar = () => {
                if (fondo.value === "No aplica") { disp.value = "No aplica"; disp.disabled = true }
                else { disp.disabled = fondo.disabled; if (disp.value === "No aplica") disp.value = "" }
            }
            fondo.addEventListener("change", ajustar)
            if (fondo.value === "No aplica") { disp.value = "No aplica"; disp.disabled = true }
        }
    }

    function leerForm(cont) {
        const v = {}
        cont.querySelectorAll("[data-k]").forEach(el => {
            const c = CAMPOS.find(x => x.k === el.dataset.k)
            const t = el.value.trim()
            if (!t) v[c.k] = null
            else if (c.t === "num") v[c.k] = Number(t)
            else v[c.k] = t
        })
        return v
    }

    function mensaje(texto, info) {
        const m = $("inmMensaje")
        m.style.display = texto ? "" : "none"
        m.className = "inm-mensaje" + (info ? " inm-info" : "")
        m.textContent = texto || ""
    }

    function vista(nombre) {
        ["inmListado", "inmNuevo", "inmManual"].forEach(id => { $(id).style.display = id === nombre ? "" : "none" })
    }

    // ---------------- Listado ----------------

    function filtros() {
        const f = {
            desde: $("inmDesde").value, hasta: $("inmHasta").value, np: $("inmNp").value.trim(), cliente: $("inmCliente").value.trim(),
            texto: $("inmTexto").value.trim(), area: $("inmArea").value, fondoMaster: $("inmFondo").value, disponibilidad: $("inmDisp").value,
            archivo: $("inmArchivo").value, carpeta: $("inmCarpeta").value,
        }
        return Object.fromEntries(Object.entries(f).filter(([, v]) => v))
    }

    async function buscar() {
        mensaje("Buscando...", true)
        const r = await send("inventarioMuestras.list", { ...filtros(), incluirAnuladas: $("inmAnuladas").checked })
        if (!r?.ok) { filas = []; pintar(); return mensaje(r?.error || "No se pudo consultar") }
        filas = r.data.filas || []
        mensaje(r.data.truncado ? `Se muestran los primeros ${r.data.maximo} registros: acota el período o los filtros.` : "", true)
        pintar()
    }

    function pintar() {
        $("inmCuerpo").innerHTML = filas.map((f, i) => {
            const amarillas = new Set(String(f.celdasResaltadas || "").split(",").map(s => s.trim().toUpperCase()).filter(Boolean))
            const celdas = CAMPOS.map((c, j) => {
                let v = f[c.k]
                if (c.k === "fechaTroquel") v = fmtFecha(v)
                const clases = [c.k === "cliente" || c.k === "descripcion" || c.k === "observaciones" || c.k === "embalaje" ? "inm-izq" : "",
                    amarillas.has(COLUMNAS_PLANILLA[j]) ? "inm-amarilla" : "", c.k === "disponibilidad" && v === "No disponible" ? "inm-rojo" : ""].filter(Boolean)
                return `<td${clases.length ? ` class="${clases.join(" ")}"` : ""}>${esc(v ?? "")}</td>`
            }).join("")
            const obs = f.anulado ? `<span title="${esc(f.motivoAnulacion)}">Anulada</span>` : ""
            return `<tr class="${f.anulado ? "inm-anulada" : ""}">${celdas}<td><span class="inm-chip ${esc(f.origen)}">${esc(ORIGEN[f.origen] || f.origen)}</span> ${obs}</td>`
                + `<td class="inm-no-exportar"><button class="btn-secondary" data-ver="${i}">Ver</button></td></tr>`
        }).join("") || `<tr><td colspan="18">Sin registros para los filtros elegidos.</td></tr>`
        $("inmContador").textContent = `${filas.length} registro${filas.length === 1 ? "" : "s"}`
    }

    function limpiar() {
        ["inmDesde", "inmHasta", "inmNp", "inmCliente", "inmTexto", "inmArea", "inmFondo", "inmDisp", "inmArchivo", "inmCarpeta"].forEach(id => { $(id).value = "" })
        $("inmAnuladas").checked = false
        buscar()
    }

    async function exportarExcel() {
        mensaje("Generando Excel...", true)
        const r = await send("inventarioMuestras.exportarExcel", filtros())
        if (!r?.ok) return mensaje(r?.error || "No se pudo generar el Excel")
        const g = await send("excel.guardar", { fileName: r.data.nombreArchivo, base64: r.data.contenidoBase64 })
        if (!g?.ok) return mensaje(g?.error || "No se pudo guardar el Excel")
        mensaje("")
        window.ToastExito?.mostrar("Excel guardado en " + g.data.path)
    }

    function exportarPdf() {
        if (!filas.length) return mensaje("No hay registros para exportar.", true)
        const tabla = $("inmTabla").cloneNode(true)
        tabla.id = "inmTablaPdf"
        tabla.querySelectorAll(".inm-no-exportar").forEach(el => el.remove())
        tabla.style.cssText = "position:absolute;left:-10000px;top:0"
        document.body.appendChild(tabla)
        const f = filtros()
        const sub = [f.desde || f.hasta ? `Troquel ${f.desde || "…"} a ${f.hasta || "…"}` : "", f.np ? `NP ${f.np}` : "", f.cliente ? `Cliente: ${f.cliente}` : "",
            $("inmAnuladas").checked ? "Incluye anuladas" : ""].filter(Boolean).join(" · ")
        try {
            window.PrintExporter.printTable({ tableSelector: "#inmTablaPdf", titulo: "Inventario de Muestras", empresa: "INNPACK", subtitulo: esc(sub), totalRegistros: filas.length })
        } finally {
            setTimeout(() => tabla.remove(), 1000)
        }
    }

    // ---------------- Detalle: editar / historial / anular ----------------

    async function abrirDetalle(id) {
        const r = await send("inventarioMuestras.detalle", { id })
        if (!r?.ok) return mensaje(r?.error || "No se pudo abrir el registro")
        detalle = r.data.registro
        const d = detalle, fps = d.origen === "FPS", ver = soloVista() || d.anulado
        $("inmModalTitulo").textContent = `Muestra #${d.id} · NP Faret ${d.npFaret ?? "—"} · Pliego ${d.pliego ?? "—"}${d.anulado ? " · ANULADA" : ""}`
        pintarForm($("inmFormDetalle"), CAMPOS, "inmD", d, {
            bloquear: c => ver || (fps && (c.fps || c.k === "fechaTroquel")),
            origen: c => fps && (c.fps || c.k === "fechaTroquel") ? "FPS" : null,
        })
        $("inmNotaDetalle").textContent = d.anulado
            ? `Anulado por ${d.anuladoPor || "—"} el ${fmtFecha(d.fechaAnulacion)}: ${d.motivoAnulacion || ""}`
            : fps ? "Los datos traídos de FPS quedan bloqueados (vienen de la orden elegida). Si la orden estaba mal, anula el registro y créalo de nuevo. Cada cambio queda en el historial."
                : "Registro histórico de Excel o manual: todos los campos son editables. Cada cambio queda en el historial con usuario, fecha y valores anterior y nuevo."
        $("inmHistorial").innerHTML = (r.data.historial || []).map(h =>
            `<tr><td>${esc(fmtFecha(h.fechaHora))}</td><td>${esc(h.usuario)}</td><td>${esc(accion(h.accion, d))}</td><td>${esc(detalleHistorial(h))}</td></tr>`).join("")
            || `<tr><td colspan="4">Sin movimientos registrados.</td></tr>`
        $("inmBtnGuardar").style.display = $("inmBtnAnular").style.display = ver ? "none" : ""   // VER o anulado: sin escritura
        $("inmPanelAnular").style.display = "none"
        $("inmMotivoAnular").value = ""
        $("inmModal").style.display = ""
    }

    const accion = (a, d) => a === "CREAR" ? `Creado (${ORIGEN[d.origen] || d.origen})` : a === "EDITAR" ? "Editado" : a === "ANULAR" ? "Anulado" : a

    function detalleHistorial(h) {
        const json = t => { try { return t ? JSON.parse(t) : null } catch { return null } }
        const ant = json(h.valorAnterior), nue = json(h.valorNuevo)
        if (h.accion === "EDITAR" && nue) {
            return Object.keys(nue).map(k => `${ETIQUETA[k] || k}: ${val(ant?.[k])} → ${val(nue[k])}`).join(" · ")
        }
        if (h.accion === "CREAR" && nue) {
            const v = [nue.orden_trabajo ? `Orden ${nue.orden_trabajo}` : "", nue.id_proceso_fps ? `proceso ${nue.id_proceso_fps}` : "",
                nue.record_key_fps ? `sesión ${nue.record_key_fps}` : ""].filter(Boolean).join(" · ")
            return [v, h.justificacion ? `Motivo: ${h.justificacion}` : ""].filter(Boolean).join(" · ")
        }
        return h.justificacion || ""
    }
    const val = v => v === null || v === undefined || v === "" ? "(vacío)" : /^\d{4}-\d{2}-\d{2}T/.test(String(v)) ? fmtFecha(v) : String(v)

    async function guardarDetalle() {
        const nuevos = leerForm($("inmFormDetalle"))
        const cambios = {}
        for (const c of CAMPOS) {
            const antes = c.k === "fechaTroquel" ? aLocal(detalle[c.k]) || null : detalle[c.k] ?? null
            const ahora = nuevos[c.k] ?? null
            if (c.k === "fechaTroquel" ? antes !== ahora : String(antes ?? "") !== String(ahora ?? "")) cambios[c.k] = ahora
        }
        if (!Object.keys(cambios).length) return alertaModal("No hay cambios que guardar.")
        const r = await send("inventarioMuestras.actualizar", { id: detalle.id, version: detalle.version, ...cambios })
        if (!r?.ok) {
            if (r?.data?.versionActual !== undefined) { await abrirDetalle(detalle.id); return alertaModal((r.error || "Otro usuario modificó el registro") + ". Se recargó: revisa y vuelve a guardar.") }
            return alertaModal(r?.error || "No se pudo guardar")
        }
        window.ToastExito?.mostrar("Cambios guardados")
        cerrarModal()
        buscar()
    }

    async function confirmarAnular() {
        const motivo = $("inmMotivoAnular").value.trim()
        if (motivo.length < 5) return alertaModal("Indica el motivo de la anulación (mínimo 5 caracteres).")
        const r = await send("inventarioMuestras.anular", { id: detalle.id, version: detalle.version, motivo })
        if (!r?.ok) return alertaModal(r?.error || "No se pudo anular")
        window.ToastExito?.mostrar("Registro anulado")
        cerrarModal()
        buscar()
    }

    function alertaModal(texto) {
        $("inmNotaDetalle").textContent = texto
        $("inmNotaDetalle").style.color = "#b91c1c"
        setTimeout(() => { $("inmNotaDetalle").style.color = "" }, 4000)
    }

    function cerrarModal() { $("inmModal").style.display = "none"; detalle = null }

    // ---------------- Nuevo desde NP ----------------

    function abrirNuevo() {
        consulta = null; orden = null; componentes = []
        $("inmNuevoNp").value = ""
        $("inmNuevoEstado").textContent = ""
        $("inmOrdenes").style.display = "none"
        $("inmAvisos").innerHTML = ""
        $("inmPaso1").style.display = $("inmPaso2").style.display = "none"
        vista("inmNuevo")
        $("inmNuevoNp").focus()
    }

    async function consultarNp() {
        const np = $("inmNuevoNp").value.trim()
        const estado = $("inmNuevoEstado")
        if (!/^\d{1,9}$/.test(np)) { estado.className = "inm-estado inm-error"; estado.textContent = "Escribe una NP numérica"; return }
        estado.className = "inm-estado"; estado.textContent = "Consultando FPS y SAP..."
        $("inmPaso1").style.display = $("inmPaso2").style.display = "none"
        $("inmOrdenes").style.display = "none"
        $("inmAvisos").innerHTML = ""
        const r = await send("inventarioMuestras.consultarNp", { np })
        if (!r?.ok) {
            estado.className = "inm-estado inm-error"
            estado.innerHTML = `${esc(r?.error || "No se pudo consultar FPS")} <button class="btn-secondary" id="inmIrManual">+ Registro manual</button>`
            $("inmIrManual").onclick = () => abrirManual({ npFaret: Number(np) })
            return
        }
        consulta = r.data
        $("inmAvisos").innerHTML = (consulta.avisos || []).map(a => `<div class="inm-aviso">⚠ ${esc(a)}</div>`).join("")
        if (consulta.ordenes.length === 1) return elegirOrden(consulta.ordenes[0])
        // Varias órdenes para la NP: se elige, no se adivina.
        estado.textContent = `La NP ${np} corresponde a ${consulta.ordenes.length} órdenes: elige una.`
        const cont = $("inmOrdenes")
        cont.innerHTML = consulta.ordenes.map((o, i) =>
            `<label><input type="radio" name="inmOrden" value="${i}"> Orden ${esc(o.ordenTrabajo)} · NP Faret ${esc(o.npFaret ?? "—")} · NP Innpack ${esc(o.npInnpack || "—")} · ${esc(o.cliente)}</label>`).join("")
        cont.style.display = ""
        cont.querySelectorAll("input").forEach(el => el.addEventListener("change", () => elegirOrden(consulta.ordenes[Number(el.value)])))
    }

    function elegirOrden(o) {
        orden = o
        const comps = consulta.componentes.filter(c => c.ordenTrabajo === o.ordenTrabajo)
        const pliegos = consulta.pliegos.filter(p => p.ordenTrabajo === o.ordenTrabajo)
        $("inmNuevoEstado").className = "inm-estado"
        $("inmNuevoEstado").textContent = `✓ Orden ${o.ordenTrabajo} · NP Faret ${o.npFaret ?? "—"} · NP Innpack ${o.npInnpack || "—"} · ${o.cliente} · ${pliegos.length} pliego${pliegos.length === 1 ? "" : "s"} troquelado${pliegos.length === 1 ? "" : "s"}`
        if (!pliegos.length) {
            $("inmAvisos").insertAdjacentHTML("beforeend", `<div class="inm-aviso">FPS no tiene troquelado para esta orden. <button class="btn-secondary" id="inmIrManual2">+ Registro manual</button></div>`)
            $("inmIrManual2").onclick = () => abrirManual({ npFaret: o.npFaret, npInnpack: o.npInnpack || null, cliente: o.cliente })
            $("inmPaso1").style.display = $("inmPaso2").style.display = "none"
            return
        }
        // Una fila por pliego troquelado; el componente se sugiere solo si es inequívoco (ítem de la NV = pliego, o un único componente).
        componentes = pliegos.map(p => {
            const porItem = comps.filter(c => (c.items || []).map(String).includes(String(p.pliego)))
            const comp = porItem.length === 1 ? porItem[0] : comps.length === 1 ? comps[0] : null
            return nuevaFila(p, comp)
        })
        componentes.forEach(f => { f.sel = !!f.comp && f.pliego != null && registrados(f) === 0 })
        pintarComponentes()
        sugerirComunes()
        $("inmPaso1").style.display = $("inmPaso2").style.display = ""
    }

    function nuevaFila(p, comp) {
        const f = { p, pliego: p.pliego, sel: false, recordKey: p.sesiones[0]?.recordKey ?? "" }
        ponerComponente(f, comp)
        return f
    }

    function ponerComponente(f, comp) {
        f.comp = comp
        f.descripcion = comp?.descripcion || ""
        f.perfil = comp?.perfil || comp?.ultimo?.perfil || ""
        f.perfilOrigen = comp?.perfil ? "SAP" : comp?.ultimo?.perfil ? "HISTORIAL" : ""
    }

    const norm = s => String(s ?? "").trim().toUpperCase()
    function registrados(f) {
        if (!f.comp) return 0
        return (consulta.registrados || []).filter(r => !r.anulado && Number(r.pliego) === Number(f.pliego) && norm(r.sku) === norm(f.comp.sku)
            && norm(r.descripcion) === norm(f.descripcion) && (orden.npFaret ? r.npFaret === orden.npFaret : r.npInnpack === orden.npInnpack)).length
    }

    function pintarComponentes() {
        const comps = consulta.componentes.filter(c => c.ordenTrabajo === orden.ordenTrabajo)
        $("inmComponentes").innerHTML = componentes.map((f, i) => {
            const n = registrados(f)
            const sesiones = f.p.sesiones.length
                ? f.p.sesiones.map((s, j) => `<option value="${esc(s.recordKey)}"${String(s.recordKey) === String(f.recordKey) ? " selected" : ""}>${esc(fmtFecha(s.fecha) || "(sin fecha)")} ${j === 0 ? "(inicio)" : `(${j + 1}.ª sesión)`}${s.maquina ? " · " + esc(s.maquina) : ""}</option>`).join("")
                : `<option value="">(sin sesión: fecha pendiente)</option>`
            const opcionesComp = `<option value="">— elegir componente —</option>` + comps.map((c, j) =>
                `<option value="${j}"${f.comp === c ? " selected" : ""}>${esc(c.sku)} · ${esc(c.descripcion)}${c.origen === "PEGADO" ? " (pegado)" : ""}</option>`).join("")
            return `<tr class="${f.sel ? "" : "inm-sin-elegir"}">
                <td><input type="checkbox" data-i="${i}" data-campo="sel"${f.sel ? " checked" : ""}${f.pliego == null ? " disabled title=\"Pliego no numérico en FPS\"" : ""}></td>
                <td>${esc(f.pliego ?? "?")}</td>
                <td><select data-i="${i}" data-campo="comp" style="max-width:300px">${opcionesComp}</select></td>
                <td class="inm-izq"><input data-i="${i}" data-campo="descripcion" maxlength="250" value="${esc(f.descripcion)}" style="width:100%"></td>
                <td><input data-i="${i}" data-campo="perfil" maxlength="60" value="${esc(f.perfil)}" style="width:105px" title="${esc(f.comp?.perfilAviso || "")}">${f.perfilOrigen ? ` <span class="inm-origen ${f.perfilOrigen === "SAP" ? "s" : "h"}">${f.perfilOrigen}</span>` : f.comp?.perfilAviso ? ' <span title="' + esc(f.comp.perfilAviso) + '">⚠</span>' : ""}</td>
                <td><select data-i="${i}" data-campo="recordKey">${sesiones}</select></td>
                <td>${n ? `<span class="inm-chip inm-ya">Ya registrado ${n} ${n === 1 ? "vez" : "veces"}</span>` : `<span class="inm-chip inm-nuevo">Nuevo</span>`}</td>
                <td><button class="btn-secondary" data-duplicar="${i}" title="Otro componente del mismo pliego (p. ej. tapa y base)">Duplicar fila</button></td>
            </tr>`
        }).join("")
        actualizarResumen()
    }

    function actualizarResumen() {
        const elegidos = componentes.filter(f => f.sel)
        $("inmCantidad").textContent = elegidos.length
        $("inmBtnRegistrar").textContent = `Registrar ${elegidos.length} muestra${elegidos.length === 1 ? "" : "s"}`
        const rep = elegidos.filter(f => registrados(f) > 0)
        $("inmAvisoRepetido").style.display = rep.length ? "" : "none"
        $("inmAvisoRepetidoTexto").textContent = rep.length
            ? `⚠ ${rep.map(f => `Pliego ${f.pliego} (SKU ${f.comp.sku})`).join(", ")} ya ${rep.length === 1 ? "está registrado" : "están registrados"}. Si es una nueva muestra, indica el motivo:`
            : ""
    }

    function eventoComponentes(e) {
        const el = e.target
        if (el.dataset.duplicar !== undefined && e.type === "click") {
            const i = Number(el.dataset.duplicar), o = componentes[i]
            const copia = nuevaFila(o.p, null)
            copia.recordKey = o.recordKey
            componentes.splice(i + 1, 0, copia)
            return pintarComponentes()
        }
        const i = Number(el.dataset.i), campo = el.dataset.campo
        if (Number.isNaN(i) || !campo || (e.type === "click")) return
        const f = componentes[i]
        if (campo === "sel") f.sel = el.checked
        else if (campo === "comp") {
            const comps = consulta.componentes.filter(c => c.ordenTrabajo === orden.ordenTrabajo)
            ponerComponente(f, el.value === "" ? null : comps[Number(el.value)])
            if (f.comp && f.pliego != null) f.sel = true
            pintarComponentes()
            if (f.sel) sugerirComunes()
            return
        } else if (campo === "descripcion") f.descripcion = el.value
        else if (campo === "perfil") { f.perfil = el.value; f.perfilOrigen = "" }
        else if (campo === "recordKey") f.recordKey = el.value
        if (campo === "sel" || (campo === "descripcion" && e.type === "change")) pintarComponentes()
        else actualizarResumen()
    }

    // Sugerencias del historial (último registro del mismo SKU; si no, área más usada por el cliente). Solo llenan campos vacíos.
    function sugerirComunes() {
        const cont = $("inmFormComun")
        const actuales = cont.children.length ? leerForm(cont) : {}
        const ultimo = componentes.find(f => f.sel && f.comp?.ultimo)?.comp.ultimo || {}
        const sug = { pxpPliego: ultimo.pxpPliego, area: ultimo.area || consulta.areaCliente, embalaje: ultimo.embalaje, fondoMaster: ultimo.fondoMaster }
        const valores = { ...actuales }
        const origenes = {}
        for (const [k, v] of Object.entries(sug)) if ((valores[k] ?? null) === null && v) { valores[k] = v; origenes[k] = "HISTORIAL" }
        if (!valores.fondoMaster) valores.fondoMaster = "No aplica"
        pintarForm(cont, COMUNES, "inmC", valores, { origen: c => origenes[c.k] || null, embalajes: consulta.embalajes || [] })
    }

    async function registrarNuevo() {
        const elegidos = componentes.filter(f => f.sel)
        if (!elegidos.length) return avisoNuevo("Marca al menos un componente.")
        if (elegidos.length > MAX_FILAS) return avisoNuevo(`Máximo ${MAX_FILAS} filas por registro.`)
        const sinComp = elegidos.find(f => !f.comp)
        if (sinComp) return avisoNuevo(`Elige el componente (SKU) del pliego ${sinComp.pliego}.`)
        const comun = leerForm($("inmFormComun"))
        const motivo = $("inmMotivoRepetido").value.trim()
        if (elegidos.some(f => registrados(f) > 0) && !motivo) { $("inmMotivoRepetido").focus(); return avisoNuevo("Indica el motivo de la nueva muestra para los componentes ya registrados.") }
        // Fecha de troquel: la completa la API desde la sesión FPS verificada (no se envía desde aquí).
        const filasEnvio = elegidos.map(f => ({
            ...comun, fechaTroquel: null, npFaret: orden.npFaret, npInnpack: orden.npInnpack || 0, pliego: f.pliego, cliente: orden.cliente,
            sku: f.comp.sku, descripcion: f.descripcion.trim(), perfil: f.perfil.trim() || null,
            ordenTrabajo: orden.ordenTrabajo, idProcesoFps: f.p.idProceso, recordKeyFps: f.recordKey === "" ? null : Number(f.recordKey),
        }))
        $("inmBtnRegistrar").disabled = true
        try {
            const r = await send("inventarioMuestras.crear", { filas: filasEnvio, motivoRepetido: motivo })
            if (!r?.ok) {
                if (r?.data?.repetidos) {
                    $("inmAvisoRepetido").style.display = ""
                    $("inmAvisoRepetidoTexto").textContent = `⚠ ${r.error} Ya existen: ${r.data.repetidos.map(x => `NP ${x.npFaret ?? x.np ?? ""} pliego ${x.pliego} SKU ${x.sku}`).join("; ")}.`
                    $("inmMotivoRepetido").focus()
                    return
                }
                return avisoNuevo(r?.error || "No se pudo registrar")
            }
            window.ToastExito?.mostrar(`${r.data.ids.length} muestra${r.data.ids.length === 1 ? "" : "s"} registrada${r.data.ids.length === 1 ? "" : "s"}`)
            $("inmNp").value = String(orden.npFaret ?? orden.npInnpack)
            vista("inmListado")
            buscar()
        } finally {
            $("inmBtnRegistrar").disabled = false
        }
    }

    function avisoNuevo(texto) {
        const e = $("inmNuevoEstado")
        e.className = "inm-estado inm-error"
        e.textContent = texto
    }

    // ---------------- Registro manual ----------------

    function abrirManual(valores = {}) {
        pintarForm($("inmFormManual"), CAMPOS, "inmM", { fondoMaster: "No aplica", ...valores }, { embalajes: consulta?.embalajes || [] })
        mensajeManual("")
        $("inmManualRepetido").style.display = "none"
        $("inmManualMotivo").value = ""
        const sku = $("inmM-sku")
        sku.addEventListener("change", () => completarDesdeSap(sku.value.trim()))
        vista("inmManual")
    }

    async function completarDesdeSap(sku) {
        if (!sku) return
        const cont = $("inmFormManual")
        const [a, s] = await Promise.all([
            send("inventarioMuestras.articuloSap", { sku }),
            send("inventarioMuestras.sugerencias", { sku, cliente: $("inmM-cliente").value.trim() }),
        ])
        const poner = (k, v) => { const el = cont.querySelector(`[data-k="${k}"]`); if (el && !el.value && v) { el.value = v; el.dispatchEvent(new Event("change")) } }
        if (a?.ok) { poner("descripcion", a.data.descripcion); poner("perfil", a.data.perfil) }
        const u = s?.ok ? s.data.ultimoMismoSku : null
        if (u) { poner("perfil", u.perfil); poner("pxpPliego", u.pxpPliego); poner("area", u.area); poner("embalaje", u.embalaje) }
        if (s?.ok) poner("area", s.data.areaCliente)
        mensajeManual(a?.ok ? "" : a?.error || "", true)
    }

    async function registrarManual() {
        const v = leerForm($("inmFormManual"))
        const motivo = $("inmManualMotivo").value.trim()
        const r = await send("inventarioMuestras.crear", { filas: [v], motivoRepetido: motivo })
        if (!r?.ok) {
            if (r?.data?.repetidos) { $("inmManualRepetido").style.display = ""; $("inmManualMotivo").focus() }
            return mensajeManual(r?.error || "No se pudo registrar")
        }
        window.ToastExito?.mostrar("Muestra registrada")
        vista("inmListado")
        buscar()
    }

    function mensajeManual(texto, info) {
        const m = $("inmManualMensaje")
        m.style.display = texto ? "" : "none"
        m.className = "inm-mensaje" + (info ? " inm-info" : "")
        m.textContent = texto || ""
    }

    // ---------------- Ciclo de vida ----------------

    function on(el, ev, fn) { el.addEventListener(ev, fn); limpiezas.push(() => el.removeEventListener(ev, fn)) }

    this.init = function () {
        document.querySelectorAll(".inm-filtros select[data-catalogo]").forEach(s => {
            s.innerHTML = `<option value="">${esc(s.dataset.todos)}</option>`
                + (s.dataset.pendiente ? `<option value="PENDIENTE">(vacía = pendiente)</option>` : "")
                + CATALOGOS[s.dataset.catalogo].map(o => `<option>${esc(o)}</option>`).join("")
        })
        on($("inmBtnBuscar"), "click", buscar)
        on($("inmBtnLimpiar"), "click", limpiar)
        on($("inmBtnExcel"), "click", exportarExcel)
        on($("inmBtnPdf"), "click", exportarPdf)
        on($("inmBtnNuevo"), "click", abrirNuevo)
        on($("inmBtnManual"), "click", () => abrirManual())
        on($("inmCuerpo"), "click", e => { const b = e.target.closest("[data-ver]"); if (b) abrirDetalle(filas[Number(b.dataset.ver)].id) })
        on($("inmBtnCerrarModal"), "click", cerrarModal)
        on($("inmBtnGuardar"), "click", guardarDetalle)
        on($("inmBtnAnular"), "click", () => { $("inmPanelAnular").style.display = ""; $("inmMotivoAnular").focus() })
        on($("inmBtnConfirmarAnular"), "click", confirmarAnular)
        on($("inmBtnConsultar"), "click", consultarNp)
        on($("inmNuevoNp"), "keydown", e => { if (e.key === "Enter") consultarNp() })
        on($("inmComponentes"), "change", eventoComponentes)
        on($("inmComponentes"), "input", e => { if (e.target.dataset.campo === "descripcion" || e.target.dataset.campo === "perfil") eventoComponentes(e) })
        on($("inmComponentes"), "click", e => { if (e.target.dataset.duplicar !== undefined) eventoComponentes(e) })
        on($("inmBtnRegistrar"), "click", registrarNuevo)
        on($("inmBtnCancelarNuevo"), "click", () => vista("inmListado"))
        on($("inmBtnVolver"), "click", () => vista("inmListado"))
        on($("inmBtnRegistrarManual"), "click", registrarManual)
        on($("inmBtnCancelarManual"), "click", () => vista("inmListado"))
        ;["inmNp", "inmCliente", "inmTexto"].forEach(id => on($(id), "keydown", e => { if (e.key === "Enter") buscar() }))
        // Por defecto, el año en curso (como la planilla).
        $("inmDesde").value = `${new Date().getFullYear()}-01-01`
        buscar()
    }

    this.destroy = function () {
        limpiezas.splice(0).forEach(f => f())
        document.getElementById("inmTablaPdf")?.remove()
    }
}
