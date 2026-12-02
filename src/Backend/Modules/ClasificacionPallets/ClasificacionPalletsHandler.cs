using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using QualityControlCenter.Backend.Services.FaretApi;

namespace QualityControlCenter.Modules.ClasificacionPallets
{
    // "Clasificación de Pallets" (solo INNPACK): consulta y anulación lógica de las clasificaciones AZUL/ROJO/VERDE que la app
    // móvil registra en las inspecciones. Passthrough delgado hacia api/pallets de la API `calidad` (JWT de la sesión INNPACK):
    // las reglas (eventos inmutables, vigente, validación del color, roles que pueden anular) viven ÚNICAMENTE en esa API.
    // Aquí solo se mapea acción → ruta, se valida y acota lo que viaja y se rechaza cualquier sesión que no sea INNPACK.
    // Acciones: .list / .resumen / .defectos / .detalle (lectura) y .anular / .reclasificar / .reclasificacion.anular /
    // .fotos.agregar (escritura; exigen EDITAR en el módulo). La regla de saldo y transición vive en la API.
    public class ClasificacionPalletsHandler
    {
        private const string Base = "pallets/";
        private static readonly Regex FechaRegex = new(@"^\d{4}-\d{2}-\d{2}$", RegexOptions.Compiled);
        private static readonly HashSet<string> Colores = new() { "AZUL", "ROJO", "VERDE", "PARCIAL" };
        private const int MaxFotos = 10;
        private const int MaxBytesFoto = 25 * 1024 * 1024;
        private static readonly string[] CamposEnteros = { "procesoId", "maquinaId", "usuarioId", "defectoId" };
        private const int MaxTexto = 60;
        private const int MaxMotivo = 250;

        private readonly FaretApiClient _client;
        private readonly string _empresa;

        public ClasificacionPalletsHandler(FaretApiClient calidadClient, string empresaSesion)
        {
            _client = calidadClient;
            _empresa = (empresaSesion ?? "").ToUpperInvariant();
        }

        public async Task<string> Handle(string action, Dictionary<string, object> payload)
        {
            try
            {
                // FARET no usa este control: nunca llega a la API aunque la acción venga de otro módulo.
                if (_empresa != "INNPACK")
                    return Error("Este módulo es exclusivo de INNPACK.");

                var data = payload.TryGetValue("data", out var raw) && raw is JsonElement el && el.ValueKind == JsonValueKind.Object
                    ? el
                    : default;

                switch (action)
                {
                    case "clasificacionPallets.list":
                        return Respuesta(await _client.GetAsync(Base + "clasificaciones" + Consulta(data, paginado: true)));

                    case "clasificacionPallets.resumen":
                        return Respuesta(await _client.GetAsync(Base + "clasificaciones/resumen" + Consulta(data, paginado: false)));

                    case "clasificacionPallets.defectos":
                        return Respuesta(await _client.GetAsync(Base + "clasificaciones/defectos" + Consulta(data, paginado: false)));

                    case "clasificacionPallets.detalle":
                        if (!TryId(data, out var idDetalle))
                            return Error("Identificador inválido");
                        return Respuesta(await _client.GetAsync($"{Base}clasificaciones/{idDetalle}"));

                    case "clasificacionPallets.anular":
                        if (!TryId(data, out var idAnular))
                            return Error("Identificador inválido");
                        var motivo = Texto(data, "motivo")?.Trim();
                        if (string.IsNullOrEmpty(motivo))
                            return Error("Debes indicar el motivo de la anulación.");
                        if (motivo.Length > MaxMotivo)
                            return Error($"El motivo no puede superar {MaxMotivo} caracteres.");
                        return Respuesta(await _client.PostJsonAsync($"{Base}clasificaciones/{idAnular}/anular", new { motivo }));

                    case "clasificacionPallets.reclasificar":
                    {
                        if (!TryId(data, out var idReclas))
                            return Error("Identificador inválido");
                        var destino = Texto(data, "colorDestino")?.Trim().ToUpperInvariant();
                        if (destino != "ROJO" && destino != "VERDE")
                            return Error("El color de destino debe ser ROJO o VERDE.");
                        var motivoR = Texto(data, "motivo")?.Trim();
                        if (string.IsNullOrEmpty(motivoR) || motivoR.Length > MaxMotivo)
                            return Error($"Indica el motivo (hasta {MaxMotivo} caracteres).");
                        // Sin cantidad = total del saldo AZUL. La cantidad viaja como número (JsonElement), nunca como texto.
                        decimal? cantidad = null;
                        if (data.TryGetProperty("cantidad", out var cv) && cv.ValueKind != JsonValueKind.Null)
                        {
                            if (cv.ValueKind != JsonValueKind.Number || !cv.TryGetDecimal(out var dc) || dc <= 0)
                                return Error("La cantidad debe ser un número mayor que 0.");
                            cantidad = dc;
                        }
                        return Respuesta(await _client.PostJsonAsync($"{Base}clasificaciones/{idReclas}/reclasificar", new { colorDestino = destino, cantidad, motivo = motivoR }));
                    }

                    case "clasificacionPallets.reclasificacion.anular":
                    {
                        if (!TryId(data, out var idRa))
                            return Error("Identificador inválido");
                        var motivoA = Texto(data, "motivo")?.Trim();
                        if (string.IsNullOrEmpty(motivoA) || motivoA.Length > MaxMotivo)
                            return Error($"Indica el motivo (hasta {MaxMotivo} caracteres).");
                        return Respuesta(await _client.PostJsonAsync($"{Base}reclasificaciones/{idRa}/anular", new { motivo = motivoA }));
                    }

                    case "clasificacionPallets.fotos.agregar":
                    {
                        if (!TryId(data, out var idFotos))
                            return Error("Identificador inválido");
                        if (!data.TryGetProperty("fotos", out var fotosEl) || fotosEl.ValueKind != JsonValueKind.Array || fotosEl.GetArrayLength() == 0)
                            return Error("Selecciona al menos una fotografía.");
                        if (fotosEl.GetArrayLength() > MaxFotos)
                            return Error($"Máximo {MaxFotos} fotografías por envío.");
                        var archivos = new List<(string, byte[], string)>();
                        foreach (var f in fotosEl.EnumerateArray())
                        {
                            var nombre = f.ValueKind == JsonValueKind.Object && f.TryGetProperty("nombre", out var n) && n.ValueKind == JsonValueKind.String ? n.GetString() ?? "foto" : "foto";
                            var b64 = f.ValueKind == JsonValueKind.Object && f.TryGetProperty("base64", out var b) && b.ValueKind == JsonValueKind.String ? b.GetString() : null;
                            byte[] bytes;
                            try { bytes = Convert.FromBase64String(b64 ?? ""); }
                            catch (FormatException) { return Error($"La fotografía \"{nombre}\" no se pudo leer."); }
                            if (bytes.Length == 0 || bytes.Length > MaxBytesFoto)
                                return Error($"La fotografía \"{nombre}\" está vacía o supera 25 MB.");
                            var mime = EsJpeg(bytes) ? "image/jpeg" : EsPng(bytes) ? "image/png" : null;
                            if (mime == null)
                                return Error($"\"{nombre}\" no es una fotografía JPG o PNG.");
                            archivos.Add((nombre.Length > 200 ? nombre[..200] : nombre, bytes, mime));
                        }
                        return Respuesta(await _client.PostMultipartFilesAsync($"{Base}clasificaciones/{idFotos}/fotos", "fotos", archivos));
                    }

                    default:
                        return Error($"Acción no reconocida en Clasificación de Pallets: {action}");
                }
            }
            catch (Exception ex)
            {
                return Error(ex.Message);
            }
        }

        // Lectura para Trazabilidad: exige una NP numérica (sin NP la API devolvería todas las clasificaciones).
        public async Task<string> PorNp(Dictionary<string, object> payload)
        {
            var data = payload.TryGetValue("data", out var raw) && raw is JsonElement el && el.ValueKind == JsonValueKind.Object ? el : default;
            var np = Texto(data, "np")?.Trim() ?? "";
            if (!Regex.IsMatch(np, @"^\d{1,9}$"))
                return Error("NP no válida.");
            var filtro = JsonSerializer.SerializeToElement(new { np, vista = "vigentes", limite = 200 });
            return await Handle("clasificacionPallets.list", new Dictionary<string, object> { ["data"] = filtro });
        }

        // Solo los filtros conocidos viajan a la API, validados y codificados (nunca texto libre sin acotar en la URL).
        internal static string Consulta(JsonElement data, bool paginado)
        {
            var q = new List<string>();

            foreach (var campo in new[] { "desde", "hasta" })
            {
                var v = Texto(data, campo);
                if (v != null && FechaRegex.IsMatch(v)) q.Add($"{campo}={v}");
            }

            var color = Texto(data, "color")?.ToUpperInvariant();
            if (color != null && Colores.Contains(color)) q.Add($"color={color}");

            foreach (var campo in CamposEnteros)
                if (Entero(data, campo) is int n && n > 0) q.Add($"{campo}={n}");

            foreach (var campo in new[] { "operador", "np", "palletCodigo" })
            {
                var v = Texto(data, campo)?.Trim();
                if (!string.IsNullOrEmpty(v))
                    q.Add($"{campo}={Uri.EscapeDataString(v.Length > MaxTexto ? v[..MaxTexto] : v)}");
            }

            q.Add(Texto(data, "vista") == "eventos" ? "vista=eventos" : "vista=vigentes");

            if (paginado)
            {
                if (data.ValueKind == JsonValueKind.Object && data.TryGetProperty("incluirAnuladas", out var ia) && ia.ValueKind == JsonValueKind.True)
                    q.Add("incluirAnuladas=1");
                q.Add($"pagina={Math.Clamp(Entero(data, "pagina") ?? 1, 1, 100000)}");
                q.Add($"limite={Math.Clamp(Entero(data, "limite") ?? 50, 1, 200)}");
            }

            return "?" + string.Join("&", q);
        }

        private static string? Texto(JsonElement data, string clave) =>
            data.ValueKind == JsonValueKind.Object && data.TryGetProperty(clave, out var v) && v.ValueKind == JsonValueKind.String
                ? v.GetString()
                : null;

        // El payload Photino llega como JsonElement: un número no se puede leer con GetString (ver CLAUDE.md), y puede venir como texto.
        private static int? Entero(JsonElement data, string clave)
        {
            if (data.ValueKind != JsonValueKind.Object || !data.TryGetProperty(clave, out var v)) return null;
            if (v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n)) return n;
            if (v.ValueKind == JsonValueKind.String && int.TryParse(v.GetString(), out var s)) return s;
            return null;
        }

        private static bool EsJpeg(byte[] b) => b.Length >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF;
        private static bool EsPng(byte[] b) => b.Length >= 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47;

        private static bool TryId(JsonElement data, out int id)
        {
            id = Entero(data, "id") ?? 0;
            return id > 0;
        }

        // La API responde { ok, data } o { ok:false, message } (también en 4xx/5xx); el cliente HTTP sintetiza { ok:false, error }.
        private static string Respuesta((bool ok, string body) r)
        {
            try
            {
                using var doc = JsonDocument.Parse(r.body);
                var root = doc.RootElement;
                if (root.TryGetProperty("ok", out var ok) && ok.ValueKind == JsonValueKind.True)
                {
                    object? datos = root.TryGetProperty("data", out var d) ? d.Clone() : null;
                    return JsonSerializer.Serialize(new { ok = true, data = datos });
                }
                var mensaje =
                    (root.TryGetProperty("message", out var m) && m.ValueKind == JsonValueKind.String ? m.GetString() : null)
                    ?? (root.TryGetProperty("error", out var e) && e.ValueKind == JsonValueKind.String ? e.GetString() : null);
                return Error(mensaje ?? "No se pudo completar la operación");
            }
            catch
            {
                // El servidor respondió algo que no es JSON (p. ej. una página 404): la API aún no incluye este módulo.
                return Error("El servidor no tiene habilitada la clasificación de pallets. Pide a TI que actualice la API de Calidad.");
            }
        }

        private static string Error(string mensaje) => JsonSerializer.Serialize(new { ok = false, error = mensaje });
    }
}
