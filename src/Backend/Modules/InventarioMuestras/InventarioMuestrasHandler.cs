using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using QualityControlCenter.Backend.Services.FpsApi;
using QualityControlCenter.Backend.Services.InnpackApi;
using QualityControlCenter.Backend.Services.SapRecepcionApi;

namespace QualityControlCenter.Modules.InventarioMuestras
{
    // Inventario de Muestras (solo INNPACK). Los datos viven en la API INNPACK (api/inventario-muestras), que además verifica
    // contra FPS todo registro creado desde una NP y exige VER/EDITAR. Aquí solo se arma la consulta de la NP para la pantalla:
    // fps-api (el mismo endpoint de Laboratorio) + perfil de SAP (apisapfaret) + historial propio. Nada de lo que llega del
    // frontend se reenvía sin pasar por las listas cerradas de campos.
    public class InventarioMuestrasHandler
    {
        private const string Ruta = "api/inventario-muestras";
        private const int MaxSkuPorNp = 20;

        private static readonly string[] CamposFiltro =
        { "desde", "hasta", "np", "cliente", "texto", "area", "fondoMaster", "disponibilidad", "archivo", "carpeta" };

        // Campos de un registro (mismos nombres que la API). El vínculo FPS solo se envía al crear.
        private static readonly string[] CamposRegistro =
        {
            "fechaTroquel", "npFaret", "npInnpack", "pliego", "cliente", "sku", "descripcion", "perfil", "pxpPliego", "area",
            "embalaje", "fondoMaster", "disponibilidad", "muestraArchivo", "carpeta", "observaciones",
        };
        private static readonly string[] CamposVinculoFps = { "ordenTrabajo", "idProcesoFps", "recordKeyFps" };

        private static readonly JsonSerializerOptions _jsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        private readonly InnpackApiClient _api;
        private readonly FpsRegistroProduccionApiService _fps;
        private readonly SapRecepcionApiClient _sap;

        public InventarioMuestrasHandler(InnpackApiClient api, FpsRegistroProduccionApiService fps, SapRecepcionApiClient sap)
        {
            _api = api;
            _fps = fps;
            _sap = sap;
        }

        public async Task<string> Handle(string action, Dictionary<string, object> data)
        {
            try
            {
                var p = data.TryGetValue("data", out var raw) && raw is JsonElement el ? el : default;
                return action switch
                {
                    "inventarioMuestras.list" => Unwrap(await _api.GetAsync(Ruta + Query(p, true))),
                    "inventarioMuestras.detalle" => Id(p, out var id) ? Unwrap(await _api.GetAsync($"{Ruta}/{id}")) : Error("Registro no válido"),
                    "inventarioMuestras.sugerencias" => Unwrap(await _api.GetAsync($"{Ruta}/sugerencias?sku={Esc(Texto(p, "sku"))}&cliente={Esc(Texto(p, "cliente"))}")),
                    "inventarioMuestras.exportarExcel" => Unwrap(await _api.GetAsync($"{Ruta}/excel" + Query(p, false))),
                    "inventarioMuestras.articuloSap" => await ArticuloSap(Texto(p, "sku")),
                    "inventarioMuestras.consultarNp" => await ConsultarNp(p),
                    "inventarioMuestras.crear" => Unwrap(await _api.PostJsonWithStatusAsync(Ruta, Crear(p))),
                    "inventarioMuestras.actualizar" => Id(p, out var idA)
                        ? Unwrap(await _api.PutJsonWithStatusAsync($"{Ruta}/{idA}", Copiar(p, CamposRegistro.Append("version"))))
                        : Error("Registro no válido"),
                    "inventarioMuestras.anular" => Id(p, out var idN)
                        ? Unwrap(await _api.PostJsonWithStatusAsync($"{Ruta}/{idN}/anular", Copiar(p, new[] { "version", "motivo" })))
                        : Error("Registro no válido"),
                    _ => Error($"Acción no reconocida en Inventario de Muestras: {action}"),
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[InventarioMuestras] {action}: {ex.GetType().Name}");
                return Error("No se pudo completar la operación. Intenta de nuevo.");
            }
        }

        private static object Crear(JsonElement p)
        {
            var filas = new List<Dictionary<string, object?>>();
            if (p.ValueKind == JsonValueKind.Object && p.TryGetProperty("filas", out var arr) && arr.ValueKind == JsonValueKind.Array)
                foreach (var f in arr.EnumerateArray())
                    filas.Add(Copiar(f, CamposRegistro.Concat(CamposVinculoFps)));
            return new { filas, motivoRepetido = Texto(p, "motivoRepetido") };
        }

        // ---------------- Consulta de la NP (FPS + SAP + historial) ----------------

        private async Task<string> ConsultarNp(JsonElement p)
        {
            if (!long.TryParse(Texto(p, "np"), NumberStyles.None, CultureInfo.InvariantCulture, out var np) || np <= 0 || np > int.MaxValue)
                return Error("Escribe una NP numérica (Faret o Innpack)");

            var (ok, datos, error) = await _fps.ObtenerRegistrosLaboratorioAsync(np);
            if (!ok || datos == null)
                return Error(string.IsNullOrWhiteSpace(error) ? "FPS no respondió." : error!, new { fpsSinDatos = true });

            var avisos = new List<string>();
            if (!datos.ArticulosInnpackDisponible || !string.IsNullOrEmpty(datos.ArticulosInnpackError))
                avisos.Add("SAP no entregó los artículos de la nota de venta INNPACK: el SKU puede salir solo del pegado.");

            var ordenes = datos.Ordenes.Select(o => new
            {
                ordenTrabajo = o.OrdenTrabajo,
                npFaret = Entero(o.NpFaret),
                npInnpack = Entero(o.NpInnpack) ?? 0,
                cliente = NormalizarCliente(o.Cliente),
            }).ToList();

            var troqueles = datos.Procesos.Where(x => Categoria(x, "TROQUEL")).ToList();
            var pliegos = troqueles.Select(x => new
            {
                ordenTrabajo = x.OrdenTrabajo,
                idProceso = x.IdProceso,
                pliego = Entero(x.Item),
                nombre = x.ItemName,
                sesiones = datos.Registros.Where(r => r.IdProceso == x.IdProceso)
                    .OrderBy(r => r.SetupStartDate, StringComparer.Ordinal)
                    .Select(r => new { recordKey = r.RecordKey, fecha = r.SetupStartDate, maquina = r.Maquina, operador = r.Operador })
                    .ToList(),
            }).ToList();

            // Componentes candidatos de cada orden: artículos de la NV INNPACK y productos del PEGADO (el troquel trae el código
            // del pliego, no el SKU). Un SKU de la NV prevalece sobre el mismo SKU del pegado.
            var componentes = new List<Componente>();
            foreach (var o in datos.Ordenes)
            {
                foreach (var a in o.ArticulosInnpack)
                    if (!componentes.Any(c => c.OrdenTrabajo == o.OrdenTrabajo && c.Sku == a.ItemCode.Trim()))
                        componentes.Add(new Componente(o.OrdenTrabajo, a.ItemCode.Trim(), a.Descripcion.Trim(), a.Items, "NV"));
                foreach (var x in datos.Procesos.Where(x => x.OrdenTrabajo == o.OrdenTrabajo && Categoria(x, "PEGADO")))
                    if (x.ItemCode.Trim().Length > 0 && !componentes.Any(c => c.OrdenTrabajo == o.OrdenTrabajo && c.Sku == x.ItemCode.Trim()))
                        componentes.Add(new Componente(o.OrdenTrabajo, x.ItemCode.Trim(), x.ItemName.Trim(), new List<string> { x.Item.Trim() }, "PEGADO"));
            }

            // Perfil (SAP) y sugerencias del historial: una consulta por SKU distinto, en cola y con tope.
            var skus = componentes.Select(c => c.Sku).Distinct().Take(MaxSkuPorNp).ToList();
            if (componentes.Select(c => c.Sku).Distinct().Count() > MaxSkuPorNp)
                avisos.Add($"La NP tiene más de {MaxSkuPorNp} SKU: el perfil y las sugerencias se consultan solo para los primeros.");
            var cliente = ordenes.Count == 1 ? ordenes[0].cliente : "";
            var perfiles = new Dictionary<string, Perfil?>();
            var sugerencias = new Dictionary<string, JsonElement?>();
            var sapCaido = false;
            JsonElement? general = null;
            foreach (var sku in skus)
            {
                if (!sapCaido)
                {
                    var (perfil, caido) = await PerfilSap(sku);
                    perfiles[sku] = perfil;
                    sapCaido = caido;
                }
                var s = Datos(await _api.GetAsync($"{Ruta}/sugerencias?sku={Esc(sku)}&cliente={Esc(cliente)}"));
                sugerencias[sku] = s;
                general ??= s;
            }
            if (sapCaido) avisos.Add("SAP no respondió: el perfil se toma del historial o se digita.");
            if (general == null && cliente.Length > 0)
                general = Datos(await _api.GetAsync($"{Ruta}/sugerencias?cliente={Esc(cliente)}"));

            var registrados = Datos(await _api.GetAsync($"{Ruta}?np={np}"));

            return Ok(new
            {
                np,
                ordenes,
                pliegos,
                componentes = componentes.Select(c =>
                {
                    perfiles.TryGetValue(c.Sku, out var perfil);
                    sugerencias.TryGetValue(c.Sku, out var sug);
                    return new
                    {
                        ordenTrabajo = c.OrdenTrabajo,
                        sku = c.Sku,
                        descripcion = c.Descripcion,
                        items = c.Items,
                        origen = c.Origen,
                        perfil = perfil?.Codigo,
                        perfilAviso = perfil?.Aviso,
                        ultimo = sug is { } u && u.TryGetProperty("ultimoMismoSku", out var x) && x.ValueKind == JsonValueKind.Object ? x : (JsonElement?)null,
                    };
                }).ToList(),
                areaCliente = general is { } g && g.TryGetProperty("areaCliente", out var ac) && ac.ValueKind == JsonValueKind.String ? ac.GetString() : null,
                embalajes = general is { } g2 && g2.TryGetProperty("embalajes", out var em) ? em : (JsonElement?)null,
                registrados = registrados is { } r && r.TryGetProperty("filas", out var fl) ? fl : (JsonElement?)null,
                avisos,
            });
        }

        private sealed record Componente(long OrdenTrabajo, string Sku, string Descripcion, List<string> Items, string Origen);
        private sealed record Perfil(string? Codigo, string? Aviso, string? NombreInnpack);

        // Registro manual: descripción y perfil desde SAP para el SKU digitado.
        private async Task<string> ArticuloSap(string sku)
        {
            sku = sku.Trim();
            if (sku.Length == 0 || sku.Length > 40) return Error("Escribe el SKU");
            var (perfil, caido) = await PerfilSap(sku);
            if (caido) return Error("SAP no respondió: completa la descripción y el perfil a mano.");
            if (perfil == null) return Error("SAP no tiene ese SKU.");
            return Ok(new { descripcion = perfil.NombreInnpack, perfil = perfil.Codigo, perfilAviso = perfil.Aviso });
        }

        // Regla de fps-api (trazabilidad.service.js, perfilArticulo): perfil de INNPACK; el de FARET solo si el artículo tiene el
        // mismo nombre en ambas compañías; si ambos existen y difieren, ninguno (se avisa). caido = SAP no respondió.
        private async Task<(Perfil? Perfil, bool Caido)> PerfilSap(string sku)
        {
            if (sku.Length == 0 || sku.All(ch => ch == '.')) return (null, false); // "." o ".." no son SKU: no se arma una ruta relativa hacia SAP
            if (!_sap.IsConfigured) return (null, true);
            var (ok, body) = await _sap.GetAsync($"api/articulos/{Uri.EscapeDataString(sku)}");
            if (!ok) return (null, true);
            try
            {
                using var doc = JsonDocument.Parse(body);
                if (!doc.RootElement.TryGetProperty("data", out var data) || data.ValueKind != JsonValueKind.Array) return (null, true);
                string? nombreI = null, perfilI = null, nombreF = null, perfilF = null;
                foreach (var a in data.EnumerateArray())
                {
                    var empresa = Texto(a, "empresa").ToUpperInvariant();
                    var nombre = Texto(a, "itemName");
                    var perfil = a.TryGetProperty("atributosTecnicos", out var at) ? Texto(at, "perfil") : "";
                    // apisapfaret informa la CompanyDB (INNPACK_PRODUCCION, FARET_PRODUCCION): se compara por prefijo.
                    if (empresa.StartsWith("INNPACK")) { nombreI = nombre; perfilI = perfil; }
                    else if (empresa.StartsWith("FARET")) { nombreF = nombre; perfilF = perfil; }
                }
                // Compañías que fallaron (errors). También trae las omitidas por permiso (LENIAN, PHARPACK), que no cuentan.
                bool Fallo(string pre) => doc.RootElement.TryGetProperty("errors", out var errs) && errs.ValueKind == JsonValueKind.Array
                    && errs.EnumerateArray().Any(e => Texto(e, "empresa").ToUpperInvariant().StartsWith(pre));
                // Sin fila de INNPACK ni FARET: si alguna falló, SAP no respondió; si no, el SKU no existe.
                if (nombreI == null && nombreF == null) return (null, Fallo("INNPACK") || Fallo("FARET"));
                // Sin INNPACK por falla de esa compañía: el perfil no se puede decidir (FARET solo vale si coincide con INNPACK).
                if (nombreI == null && Fallo("INNPACK")) return (null, true);
                var faret = !string.IsNullOrEmpty(perfilF) && nombreI != null && nombreI == nombreF ? perfilF : null;
                var innpack = string.IsNullOrEmpty(perfilI) ? null : perfilI;
                if (innpack != null && faret != null && innpack != faret)
                    return (new Perfil(null, $"SAP INNPACK ({innpack}) y SAP FARET ({faret}) no coinciden: revisar", nombreI ?? nombreF), false);
                return (new Perfil(innpack ?? faret, null, nombreI ?? nombreF), false);
            }
            catch (JsonException)
            {
                return (null, true);
            }
        }

        // ---------------- Apoyo ----------------

        private static bool Categoria(ProcesoLaboratorioFpsDto p, string c) => string.Equals(p.Categoria?.Trim(), c, StringComparison.OrdinalIgnoreCase);

        private static string NormalizarCliente(string cliente)
        {
            var c = (cliente ?? "").Trim();
            const string prefijo = "INNPACK SpA-";
            return c.StartsWith(prefijo, StringComparison.OrdinalIgnoreCase) ? c[prefijo.Length..].Trim() : c;
        }

        private static int? Entero(string? s) =>
            int.TryParse((s ?? "").Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out var n) && n > 0 ? n : null;

        private static string Query(JsonElement p, bool conAnuladas)
        {
            var partes = CamposFiltro.Select(c => (c, v: Texto(p, c).Trim())).Where(x => x.v.Length > 0).Select(x => $"{x.c}={Esc(x.v)}").ToList();
            if (conAnuladas && p.ValueKind == JsonValueKind.Object && p.TryGetProperty("incluirAnuladas", out var a) && a.ValueKind == JsonValueKind.True)
                partes.Add("incluirAnuladas=true");
            return partes.Count == 0 ? "" : "?" + string.Join("&", partes);
        }

        private static Dictionary<string, object?> Copiar(JsonElement origen, IEnumerable<string> campos)
        {
            var d = new Dictionary<string, object?>();
            if (origen.ValueKind != JsonValueKind.Object) return d;
            foreach (var c in campos)
                if (origen.TryGetProperty(c, out var v)) d[c] = v.Clone();
            return d;
        }

        private static bool Id(JsonElement p, out int id) =>
            int.TryParse(Texto(p, "id"), NumberStyles.None, CultureInfo.InvariantCulture, out id) && id > 0;

        private static string Esc(string s) => Uri.EscapeDataString(s ?? "");

        private static string Texto(JsonElement o, string prop) =>
            o.ValueKind == JsonValueKind.Object && o.TryGetProperty(prop, out var v)
                ? v.ValueKind switch { JsonValueKind.String => v.GetString() ?? "", JsonValueKind.Number => v.GetRawText(), _ => "" }
                : "";

        // data de una respuesta correcta de la API (o null).
        private static JsonElement? Datos((bool ok, string body) r)
        {
            if (!r.ok) return null;
            try
            {
                using var doc = JsonDocument.Parse(r.body);
                return doc.RootElement.TryGetProperty("success", out var s) && s.ValueKind == JsonValueKind.True
                    && doc.RootElement.TryGetProperty("data", out var d) ? d.Clone() : null;
            }
            catch (JsonException)
            {
                return null;
            }
        }

        // ApiResponse {success,message,data}. En un rechazo se conserva data (repetidos o versionActual de un 409).
        private static string Unwrap((bool ok, string body) r) => Unwrap((r.ok ? 200 : 0, r.body));

        private static string Unwrap((int status, string body) r)
        {
            try
            {
                using var doc = JsonDocument.Parse(r.body);
                var root = doc.RootElement;
                var data = root.TryGetProperty("data", out var d) ? d.Clone() : (JsonElement?)null;
                if (r.status is >= 200 and < 300 && root.TryGetProperty("success", out var s) && s.ValueKind == JsonValueKind.True)
                    return Ok(data);
                var msg = root.TryGetProperty("message", out var m) && m.ValueKind == JsonValueKind.String ? m.GetString() : null;
                return Error(string.IsNullOrWhiteSpace(msg) ? "Error al comunicarse con la API Innpack" : msg!, data);
            }
            catch (JsonException)
            {
                return Error("Error al comunicarse con la API Innpack");
            }
        }

        private static string Ok(object? data) => JsonSerializer.Serialize(new { ok = true, data, error = (string?)null }, _jsonOpts);

        private static string Error(string message, object? data = null) =>
            JsonSerializer.Serialize(new { ok = false, data, error = message }, _jsonOpts);
    }
}
