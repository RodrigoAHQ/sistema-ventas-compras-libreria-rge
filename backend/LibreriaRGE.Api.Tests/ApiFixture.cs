using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;

namespace LibreriaRGE.Api.Tests;

/// <summary>
/// Levanta la API en memoria contra una base de datos de prueba (LibreriaRGE_Test) creada
/// con los mismos scripts de database/ (01_esquema y 03_semilla). Se borra al terminar.
///
/// Servidor SQL: variable de entorno RGE_TEST_SQLSERVER (por defecto "(localdb)\MSSQLLocalDB").
/// </summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public const string BaseDatos = "LibreriaRGE_Test";
    public static string ClaveUsuarios { get; } = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

    private readonly string claveAdmin = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

    private static readonly string Servidor =
        Environment.GetEnvironmentVariable("RGE_TEST_SQLSERVER") ?? @"(localdb)\MSSQLLocalDB";

    private WebApplicationFactory<Program> fabrica = null!;

    public string CadenaConexion { get; } =
        $"Server={Servidor};Database={BaseDatos};Trusted_Connection=True;TrustServerCertificate=True;";

    public HttpClient Admin { get; private set; } = null!;
    public HttpClient Vendedor { get; private set; } = null!;
    public HttpClient Vendedor2 { get; private set; } = null!;
    public HttpClient Compras { get; private set; } = null!;
    public HttpClient Anonimo { get; private set; } = null!;

    public int IdCategoria { get; private set; }
    public int IdMarca { get; private set; }
    public int IdUnidad { get; private set; }
    public int IdFormaPago { get; private set; }

    public async Task InitializeAsync()
    {
        await CrearBaseDatosAsync();

        fabrica = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Development");
            b.UseSetting("ConnectionStrings:Default", CadenaConexion);
            b.UseSetting("Jwt:Clave", Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)));
        });

        Anonimo = fabrica.CreateClient();
        Admin = await ClienteAsync("admin", claveAdmin);

        foreach (var (usuario, rol) in new[] { ("vendedor_t", "Vendedor"), ("vendedor_t2", "Vendedor"), ("compras_t", "Compras") })
        {
            var r = await Admin.PostAsJsonAsync("/api/usuarios", new { nombreUsuario = usuario, nombreCompleto = usuario, clave = ClaveUsuarios, rol });
            r.EnsureSuccessStatusCode();
        }
        Vendedor = await ClienteAsync("vendedor_t", ClaveUsuarios);
        Vendedor2 = await ClienteAsync("vendedor_t2", ClaveUsuarios);
        Compras = await ClienteAsync("compras_t", ClaveUsuarios);

        IdCategoria = (await LeerAsync(await Admin.PostAsJsonAsync("/api/categorias", new { nombre = "Útiles de prueba" }))).GetProperty("idCategoria").GetInt32();
        IdMarca = await PrimerIdAsync("/api/marcas", "idMarca");
        IdUnidad = await PrimerIdAsync("/api/unidades?buscar=UND", "idUnidad");
        IdFormaPago = await PrimerIdAsync("/api/formas-pago", "idFormaPago");
    }

    public async Task DisposeAsync()
    {
        await fabrica.DisposeAsync();
        SqlConnection.ClearAllPools();
        await EjecutarEnMasterAsync($"""
            IF DB_ID('{BaseDatos}') IS NOT NULL
            BEGIN
                ALTER DATABASE [{BaseDatos}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                DROP DATABASE [{BaseDatos}];
            END
            """);
    }

    // ------------------------------------------------------------------ ayudas

    public async Task<HttpClient> ClienteAsync(string usuario, string clave)
    {
        var r = await Anonimo.PostAsJsonAsync("/api/auth/login", new { usuario, clave });
        r.EnsureSuccessStatusCode();
        var token = (await LeerAsync(r)).GetProperty("token").GetString();
        var cliente = fabrica.CreateClient();
        cliente.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return cliente;
    }

    /// <summary>Crea un producto físico con el stock indicado y devuelve su Id.</summary>
    public async Task<int> CrearProductoAsync(int stock, decimal precioVenta = 5m, string tipo = "FISICO")
    {
        var codigo = "T" + Guid.NewGuid().ToString("N")[..10].ToUpperInvariant();
        var r = await Admin.PostAsJsonAsync("/api/productos", new
        {
            codigo, nombre = "Producto " + codigo, precioVenta, stock, stockMinimo = 0, tipoProducto = tipo,
            afectoIgv = true, idCategoria = IdCategoria, idMarca = IdMarca, idUnidad = IdUnidad, atributos = Array.Empty<object>()
        });
        r.EnsureSuccessStatusCode();
        return (await LeerAsync(r)).GetProperty("idProducto").GetInt32();
    }

    public async Task<int> StockAsync(int idProducto) =>
        (await LeerAsync(await Admin.GetAsync($"/api/productos/{idProducto}"))).GetProperty("stock").GetInt32();

    public async Task EjecutarSqlAsync(string sql)
    {
        await using var cn = new SqlConnection(CadenaConexion);
        await cn.OpenAsync();
        await using var cmd = new SqlCommand(sql, cn);
        await cmd.ExecuteNonQueryAsync();
    }

    public static async Task<JsonElement> LeerAsync(HttpResponseMessage r) =>
        JsonDocument.Parse(await r.Content.ReadAsStringAsync()).RootElement.Clone();

    private async Task<int> PrimerIdAsync(string url, string propiedad) =>
        (await LeerAsync(await Admin.GetAsync(url))).GetProperty("items")[0].GetProperty(propiedad).GetInt32();

    // ------------------------------------------------------------ base de datos

    private async Task CrearBaseDatosAsync()
    {
        await EjecutarEnMasterAsync($"""
            IF DB_ID('{BaseDatos}') IS NOT NULL
            BEGIN
                ALTER DATABASE [{BaseDatos}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                DROP DATABASE [{BaseDatos}];
            END
            """);

        var carpeta = BuscarCarpetaDatabase();
        var cs = new SqlConnectionStringBuilder(CadenaConexion) { InitialCatalog = "master" }.ConnectionString;
        foreach (var archivo in new[] { "01_esquema.sql", "03_semilla.sql" })
        {
            var sql = (await File.ReadAllTextAsync(Path.Combine(carpeta, archivo)))
                .Replace("LibreriaRGE", BaseDatos);
            if (archivo == "03_semilla.sql")
                sql = sql.Replace("$(RGE_SEED_ADMIN_HASH)", BCrypt.Net.BCrypt.HashPassword(claveAdmin));
            // Los scripts usan separadores GO (propios de sqlcmd/SSMS): se ejecutan por lotes
            // en la misma conexión para que el "USE ..." se mantenga entre lotes.
            await using var cn = new SqlConnection(cs);
            await cn.OpenAsync();
            var lotes = Regex.Split(sql, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);
            foreach (var lote in lotes.Where(l => !string.IsNullOrWhiteSpace(l)))
            {
                await using var cmd = new SqlCommand(lote, cn) { CommandTimeout = 120 };
                await cmd.ExecuteNonQueryAsync();
            }
        }
    }

    private async Task EjecutarEnMasterAsync(string sql)
    {
        var cs = new SqlConnectionStringBuilder(CadenaConexion) { InitialCatalog = "master" }.ConnectionString;
        await using var cn = new SqlConnection(cs);
        await cn.OpenAsync();
        await using var cmd = new SqlCommand(sql, cn) { CommandTimeout = 120 };
        await cmd.ExecuteNonQueryAsync();
    }

    private static string BuscarCarpetaDatabase()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir != null; dir = dir.Parent)
        {
            var candidata = Path.Combine(dir.FullName, "database");
            if (File.Exists(Path.Combine(candidata, "01_esquema.sql"))) return candidata;
        }
        throw new DirectoryNotFoundException("No se encontró la carpeta database/ con los scripts SQL.");
    }
}

[CollectionDefinition("api")]
public class ColeccionApi : ICollectionFixture<ApiFixture>;
