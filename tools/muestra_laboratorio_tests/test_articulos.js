// Pruebas breves de "Ítem / Artículo" (NV INNPACK) en Laboratorio - Muestras: solo el ítem que el usuario
// eligió al crear la muestra (proceso FPS guardado). Puente simulado: no consulta FPS ni SAP.
// Uso: node tools/muestra_laboratorio_tests/test_articulos.js
const fs = require("fs"), path = require("path");
const base = path.join(__dirname, "../../src/UI/www/modules/muestra-laboratorio/");
let fallos = 0; const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fallos++; };

const vista = fs.readFileSync(base + "muestra-laboratorio.view.html", "utf8");
const thead = vista.split('id="mlbMuestrasBody"')[0].split("<thead>").pop();
ok("Registros: 'Cód. producción (registrado)' + 'Ítem / Artículo' (13 columnas)",
  /<th[^>]*>Cód\. producción \(registrado\)<\/th>\s*<th[^>]*>Ítem \/ Artículo<\/th>/.test(thead) && (thead.match(/<th/g) || []).length === 13);
ok("Registros: columnas 'NP Faret' y 'NP Innpack' en lugar de 'NP'",
  /<th[^>]*>NP Faret<\/th>\s*<th[^>]*>NP Innpack<\/th>/.test(thead) && !/<th>NP<\/th>/.test(thead));
const ctrl = fs.readFileSync(base + "muestra-laboratorio.controller.js", "utf8");
ok("Ver muestra: 'Ítem / Artículo (NV INNPACK)' separado de 'Cód. producción (registrado)'",
  ctrl.includes("</b>Ítem / Artículo (NV INNPACK)</div>") && ctrl.includes("</b>Cód. producción (registrado)</div>"));

// DOM mínimo
const els = {}, celdas = [], celdasFaret = [], celdasInnpack = [];
const el = id => els[id] || (els[id] = { id, value: "", textContent: "", innerHTML: "", style: { display: "" }, readOnly: false, disabled: false, closest: () => null });
global.window = {};
global.performance = { now: () => 0 };
global.document = {
  getElementById: el,
  querySelectorAll: sel => (sel.includes("mlb-articulos") ? celdas : sel.includes("mlb-np-faret") ? celdasFaret : sel.includes("mlb-np-innpack") ? celdasInnpack : []),
};
eval(ctrl);
const c = new window.MuestraLaboratorioController();

// Respuestas simuladas del backend por (np, idProcesoFps), formato de ArticulosNpResolver (datos reales SAP INNPACK).
const par = (item, articulo) => ({ item, articulo });
const resp = {
  "4137|701": { estado: "OK", articulos: ["4487012602196"], items: [par("2", "4487012602196")], npFaret: "23132", npInnpack: "4137" },
  "4137|0": { estado: "SIN_ITEM_ELEGIDO", articulos: [], items: [], npFaret: "23132", npInnpack: "4137" },
  "4137|702": { estado: "OK", articulos: ["4487008602196"], items: [par("3", "4487008602196")] },
  "4124|801": { estado: "OK", articulos: ["4820011000001"], items: [par("1", "4820011000001")] },
  "23259|901": { estado: "SIN_NV_INNPACK", articulos: [], items: [] },
  "4300|902": { estado: "SAP_NO_DISPONIBLE", articulos: [], items: [] },
  "4500|903": { estado: "ITEM_NO_EN_NV", articulos: [], items: [] },
};
const llamadas = [];
let caido = false;
window.PhotinoBridge = {
  send: async ({ action, data }) => {
    if (action !== "muestraLab.articulosNp") return { ok: true, data: [] };
    llamadas.push(data.muestras.map(m => m.np + "#" + m.idProcesoFps));
    if (caido) return { ok: false, error: "Acción no soportada" };
    return { ok: true, data: data.muestras.map(m => ({ np: Number(m.np), idProcesoFps: m.idProcesoFps,
      ...(resp[m.np + "|" + m.idProcesoFps] || { estado: "PROCESO_NO_ENCONTRADO", articulos: [], items: [] }) })) };
  },
};
const lineas = html => [...html.matchAll(/<div[^>]*>([^<]*)<\/div>/g)].map(m => m[1]);

// Celda
ok("Celda: solo el ítem elegido → 'Ítem 2: artículo'", lineas(c._celdaArticulos(resp["4137|701"], "4137")).join("|") === "Ítem 2: 4487012602196");
ok("Celda: muestra sin proceso FPS → '-' 'Sin ítem elegido', sin consultar",
  /title="Sin ítem elegido[^"]*">-</.test(c._celdaArticulos(c._articulosDe({ np: "4137", idProcesoFps: null }), "4137")));
ok("Celda: ítem que no está en la NV → '-' con motivo", /no figura en la nota de venta INNPACK">-</.test(c._celdaArticulos(resp["4500|903"], "4500")));
ok("Celda: NP no numérica (recepción/manual) → '-'", c._celdaArticulos(undefined, "") === "-" && c._celdaArticulos(undefined, "ABC") === "-");

(async () => {
  // Registros: misma NP con dos ítems distintos, una repetida, una sin proceso, una sin NP
  const items = [
    { id: 1, np: "4137", idProcesoFps: 701 }, { id: 2, np: "4137", idProcesoFps: 702 }, { id: 3, np: "4137", idProcesoFps: 701 },
    { id: 4, np: "4124", idProcesoFps: 801 }, { id: 5, np: "4137", idProcesoFps: null }, { id: 6, np: "", idProcesoFps: null },
    { id: 7, np: "23259", idProcesoFps: 901 }, { id: 8, np: "4300", idProcesoFps: 902 },
  ];
  items.forEach(m => celdas.push({ dataset: { clave: c._claveArticulos(m.np, m.idProcesoFps) }, innerHTML: c._celdaArticulos(c._articulosDe(m), m.np) }));
  items.forEach(m => {
    const [f, n] = c._htmlCeldasNp(c._fpsDe(m), m.np)
    celdasFaret.push({ dataset: { clave: c._claveArticulos(m.np, m.idProcesoFps) }, innerHTML: f })
    celdasInnpack.push({ dataset: { clave: c._claveArticulos(m.np, m.idProcesoFps) }, innerHTML: n })
  });
  ok("NP: antes de consultar FPS → '…' y NP registrada en gris", celdasFaret[0].innerHTML.includes("…") && celdasInnpack[0].innerHTML.includes("4137"));
  await c._resolverArticulosLista(items);
  ok("Registros: una llamada; cada (NP, proceso) una vez; la muestra sin proceso también (para su NP)",
    llamadas.length === 1 && llamadas[0].join() === "4124#801,4137#701,4137#702,4137#0,4300#902,23259#901");
  ok("NP: con proceso → NP Faret y NP Innpack de FPS", celdasFaret[0].innerHTML === "23132" && celdasInnpack[0].innerHTML === "4137");
  ok("NP: sin proceso con orden única → NP de FPS", celdasFaret[4].innerHTML === "23132" && celdasInnpack[4].innerHTML === "4137");
  ok("NP: FPS sin orden inequívoca → NP Faret '-' y NP registrada en gris 'sin verificar'",
    celdasFaret[3].innerHTML === "-" && /sin verificar en FPS[^"]*">4124</.test(celdasInnpack[3].innerHTML));
  ok("NP: sin NP → '-' en ambas", celdasFaret[5].innerHTML === "-" && celdasInnpack[5].innerHTML === "-");
  ok("Registros: misma NP, cada fila con SOLO su ítem",
    lineas(celdas[0].innerHTML).join("|") === "Ítem 2: 4487012602196" && lineas(celdas[1].innerHTML).join("|") === "Ítem 3: 4487008602196"
    && lineas(celdas[2].innerHTML).join("|") === "Ítem 2: 4487012602196" && lineas(celdas[3].innerHTML).join("|") === "Ítem 1: 4820011000001");
  ok("Registros: sin proceso / sin NP / FARET / SAP caído → '-'",
    /Sin ítem elegido[^"]*">-</.test(celdas[4].innerHTML) && celdas[5].innerHTML === "-" && [6, 7].every(i => />-</.test(celdas[i].innerHTML)));

  llamadas.length = 0;
  await c._resolverArticulosLista(items);
  ok("Recarga: no repite lo resuelto; reintenta SAP caído", llamadas.length === 1 && llamadas[0].join() === "4300#902");

  llamadas.length = 0;
  await c._resolverArticulosLista(Array.from({ length: 120 }, (_, i) => ({ id: i, np: String(5000 + i), idProcesoFps: 1 })));
  ok("120 muestras nuevas → 3 lotes (50/50/20)", llamadas.map(l => l.length).join() === "50,50,20");

  caido = true; celdas.length = 0; celdas.push({ dataset: { clave: c._claveArticulos("9001", 5) }, innerHTML: "" });
  await c._resolverArticulosLista([{ id: 1, np: "9001", idProcesoFps: 5 }]);
  ok("Acción no disponible → '-' sin romper la tabla", />-</.test(celdas[0].innerHTML));
  caido = false;

  // Ver muestra
  llamadas.length = 0;
  el("mlbDetId").textContent = "33";
  await c._mostrarArticulosDetalle({ id: 33, np: "4137", idProcesoFps: 702 });
  ok("Ver: solo el ítem elegido (desde caché, sin nueva consulta)", lineas(el("mlbDetArticulos").innerHTML).join("|") === "Ítem 3: 4487008602196" && llamadas.length === 0);
  el("mlbDetId").textContent = "34";
  await c._mostrarArticulosDetalle({ id: 34, np: "4137", idProcesoFps: null });
  ok("Ver: muestra sin proceso FPS → '-' sin consultar", /Sin ítem elegido[^"]*">-</.test(el("mlbDetArticulos").innerHTML) && llamadas.length === 0);
  el("mlbDetId").textContent = "35";
  await c._mostrarArticulosDetalle({ id: 35, np: "", idProcesoFps: null });
  ok("Ver: sin NP → '-'", el("mlbDetArticulos").textContent === "-");

  // Nueva muestra: orden elegida (formato de fps-api: articulosInnpack con items)
  const orden = { npInnpack: "4137", articulosInnpack: [
    { itemCode: "4487011602196", items: ["1"] }, { itemCode: "4487012602196", items: ["2"] }, { itemCode: "4487008602196", items: ["3"] }] };
  c._ponerDatosNotaVentaFps(orden);
  ok("Nueva muestra: sin registro elegido → todos los ítems de la orden",
    el("mlbNmArticulosTexto").textContent === "Ítem 1: 4487011602196 · Ítem 2: 4487012602196 · Ítem 3: 4487008602196" && el("mlbNmArticulosWrap").style.display === "");
  c._pintarArticulosNm("02");
  ok("Nueva muestra: registro del ítem 2 → solo 'Ítem 2' (\"02\" = \"2\")", el("mlbNmArticulosTexto").textContent === "Ítem 2: 4487012602196");
  c._pintarArticulosNm("7");
  ok("Nueva muestra: ítem que no está en la NV → aviso, sin inventar", el("mlbNmArticulosTexto").textContent === "el ítem 7 no figura en la nota de venta INNPACK");
  c._soltarRegistroFps();
  ok("Nueva muestra: al soltar el registro vuelven todos los ítems", el("mlbNmArticulosTexto").textContent.split(" · ").length === 3);
  c._ponerDatosNotaVentaFps({ npInnpack: "", articulosInnpack: [] });
  ok("Nueva muestra: orden sin NV INNPACK → aviso", el("mlbNmArticulosTexto").textContent === "la orden no tiene nota de venta INNPACK");
  c._ponerDatosNotaVentaFps(null);
  ok("Nueva muestra: sin orden → oculto", el("mlbNmArticulosWrap").style.display === "none");
  c._ponerDatosNotaVentaFps({ npInnpack: "4006" });
  ok("Nueva muestra: FPS API sin el campo → oculto, sin afirmar nada", el("mlbNmArticulosWrap").style.display === "none");

  // ---------------- Filtro NP: NP Faret o NP Innpack (1.8.42) ----------------
  // FPS: NP Faret 22651 <-> NP Innpack 3951 (orden 1); 3951 tambien esta en la orden 2 con NP Faret 22999.
  const muestrasApi = [
    { id: 40, np: "22651", idProcesoFps: 5002, fechaIngreso: "2026-11-20" },   // registrada con la NP Faret
    { id: 41, np: "3951", idProcesoFps: 5003, fechaIngreso: "2026-11-25" },    // registrada con la NP Innpack, misma orden
    { id: 42, np: "3951", idProcesoFps: 5004, fechaIngreso: "2026-11-26" },    // NP Innpack 3951 pero de la orden 2 (Faret 22999)
  ];
  const fpsNp = {
    "5002": { estado: "OK", articulos: [], items: [], npFaret: "22651", npInnpack: "3951" },
    "5003": { estado: "OK", articulos: [], items: [], npFaret: "22651", npInnpack: "3951" },
    "5004": { estado: "OK", articulos: [], items: [], npFaret: "22999", npInnpack: "3951" },
  };
  const pedidosList = [];
  let fpsCaido = false;
  window.PhotinoBridge = {
    send: async ({ action, data }) => {
      if (action === "muestraLab.consultarRegistrosFps") {
        if (fpsCaido) return { ok: false, error: "FPS no disponible" };
        return { ok: true, data: { ordenes: [{ ordenTrabajo: 1, npFaret: "22651", npInnpack: "3951" }] } };
      }
      if (action === "muestraLab.list") { pedidosList.push(data.np); return { ok: true, data: muestrasApi.filter(m => m.np === data.np) }; }
      if (action === "muestraLab.articulosNp")
        return { ok: true, data: data.muestras.map(m => ({ np: Number(m.np), idProcesoFps: m.idProcesoFps, ...fpsNp[String(m.idProcesoFps)] })) };
      return { ok: true, data: [] };
    },
  };
  const r1 = await c._muestrasPorNp("22651");
  ok("Filtro NP Faret 22651: incluye la registrada con la NP Innpack de la misma orden (40 y 41, no la 42)",
    r1.items.map(m => m.id).join() === "41,40" && pedidosList.sort().join() === "22651,3951", r1.items.map(m => m.id).join());
  ok("Filtro NP: avisa que NP equivalente se incluyo", /registradas con la NP 3951/.test(r1.nota));
  pedidosList.length = 0;
  const r2 = await c._muestrasPorNp("3951");
  ok("Filtro NP Innpack 3951: las registradas con 3951 y la registrada con la NP Faret 22651", r2.items.map(m => m.id).sort().join() === "40,41,42");
  fpsCaido = true; pedidosList.length = 0;
  const r3 = await c._muestrasPorNp("22651");
  ok("Filtro NP con FPS caido: solo la NP registrada, con aviso", r3.items.map(m => m.id).join() === "40" && pedidosList.join() === "22651" && /FPS no respondi/.test(r3.nota));
  fpsCaido = false; pedidosList.length = 0;
  const r4 = await c._muestrasPorNp("", { estado: "Pendiente" });
  ok("Filtro sin NP: una sola consulta, sin FPS ni aviso", pedidosList.length === 1 && r4.nota === "");

  // ---------------- Ver: NP Faret / NP Innpack ----------------
  el("mlbDetId").textContent = "40";
  await c._mostrarNpsDetalle({ id: 40, np: "22651", idProcesoFps: 5002 });
  ok("Ver: NP Faret y NP Innpack de la orden FPS", el("mlbDetNpFaret").innerHTML === "22651" && el("mlbDetNpInnpack").innerHTML === "3951");
  el("mlbDetId").textContent = "50";
  window.PhotinoBridge = { send: async () => ({ ok: false, error: "FPS no disponible" }) };
  await c._mostrarNpsDetalle({ id: 50, np: "7777", idProcesoFps: null });
  ok("Ver: FPS caido -> NP Faret '-' y NP registrada en gris sin verificar",
    el("mlbDetNpFaret").innerHTML === "-" && /sin verificar en FPS[^"]*">7777</.test(el("mlbDetNpInnpack").innerHTML));

  console.log(fallos ? `\n${fallos} FALLOS` : "\nTODAS PASARON"); process.exit(fallos ? 1 : 0);
})();
