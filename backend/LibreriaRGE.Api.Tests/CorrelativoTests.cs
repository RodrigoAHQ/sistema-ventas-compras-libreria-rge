using System.Net;
using System.Net.Http.Json;

namespace LibreriaRGE.Api.Tests;

/// <summary>Generación de códigos B001-000001 / F001-000001: atómica, sin duplicados y con cambio de serie.</summary>
[Collection("api")]
public class CorrelativoTests(ApiFixture api)
{
    private object Boleta(int idProducto) =>
        new { tipoComprobante = "B", idFormaPago = api.IdFormaPago, items = new[] { new { idProducto, cantidad = 1 } } };

    [Fact]
    public async Task Ventas_simultaneas_no_repiten_codigo_y_son_correlativas()
    {
        var idProducto = await api.CrearProductoAsync(stock: 100);

        // 20 ventas a la vez, repartidas entre dos vendedores
        var tareas = Enumerable.Range(0, 20)
            .Select(i => (i % 2 == 0 ? api.Vendedor : api.Vendedor2).PostAsJsonAsync("/api/ventas", Boleta(idProducto)));
        var respuestas = await Task.WhenAll(tareas);

        Assert.All(respuestas, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var codigos = new List<string>();
        foreach (var r in respuestas)
            codigos.Add((await ApiFixture.LeerAsync(r)).GetProperty("codigo").GetString()!);

        Assert.Equal(20, codigos.Distinct().Count());                       // sin duplicados
        Assert.All(codigos, c => Assert.Matches(@"^B\d{3}-\d{6}$", c));      // formato
        var numeros = codigos.Select(c => int.Parse(c[5..])).Order().ToList();
        Assert.Equal(numeros.Count - 1, numeros[^1] - numeros[0]);          // sin huecos
        Assert.Equal(80, await api.StockAsync(idProducto));                 // stock consistente
    }

    [Fact]
    public async Task Al_llegar_a_999999_pasa_a_la_siguiente_serie()
    {
        // Se usa la serie F de COMPRAS para no afectar a las demás pruebas.
        await api.EjecutarSqlAsync("UPDATE Serie SET UltimoNumero = 999998 WHERE Ambito = 'COMPRA' AND Serie = 'F001'");
        var idProveedor = (await ApiFixture.LeerAsync(await api.Compras.PostAsJsonAsync("/api/proveedores",
            new { ruc = "20131312955", razonSocial = "Proveedor de prueba" }))).GetProperty("idProveedor").GetInt32();
        var idProducto = await api.CrearProductoAsync(stock: 0);

        async Task<string> FacturaCompra()
        {
            var r = await api.Compras.PostAsJsonAsync("/api/compras", new
            {
                tipoComprobante = "F", idProveedor, idFormaPago = api.IdFormaPago,
                items = new[] { new { idProducto, cantidad = 1, precioUnitario = 1m } }
            });
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            return (await ApiFixture.LeerAsync(r)).GetProperty("codigo").GetString()!;
        }

        Assert.Equal("F001-999999", await FacturaCompra());
        Assert.Equal("F002-000001", await FacturaCompra());
    }

    [Fact]
    public async Task Ventas_y_compras_tienen_series_independientes()
    {
        var idProducto = await api.CrearProductoAsync(stock: 10);
        var compra = await api.Compras.PostAsJsonAsync("/api/compras", new
        {
            tipoComprobante = "B", idFormaPago = api.IdFormaPago,
            items = new[] { new { idProducto, cantidad = 1, precioUnitario = 1m } }
        });
        var venta = await api.Vendedor.PostAsJsonAsync("/api/ventas", Boleta(idProducto));

        var codigoCompra = (await ApiFixture.LeerAsync(compra)).GetProperty("codigo").GetString()!;
        var codigoVenta = (await ApiFixture.LeerAsync(venta)).GetProperty("codigo").GetString()!;
        var series = (await ApiFixture.LeerAsync(await api.Admin.GetAsync("/api/series"))).EnumerateArray().ToList();
        int Ultimo(string ambito) => series.First(s => s.GetProperty("ambito").GetString() == ambito && s.GetProperty("serie").GetString() == "B001").GetProperty("ultimoNumero").GetInt32();

        // Cada ámbito lleva su propio contador: la venta sale del contador de VENTA y la compra del de COMPRA.
        Assert.Equal(HttpStatusCode.Created, venta.StatusCode);
        Assert.Equal($"B001-{Ultimo("VENTA"):D6}", codigoVenta);
        Assert.Equal($"B001-{Ultimo("COMPRA"):D6}", codigoCompra);
    }
}
