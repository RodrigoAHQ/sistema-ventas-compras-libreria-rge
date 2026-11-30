using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace LibreriaRGE.Api.Tests;

/// <summary>El stock siempre queda consistente tras vender, comprar y anular.</summary>
[Collection("api")]
public class StockTests(ApiFixture api)
{
    private Task<HttpResponseMessage> Vender(HttpClient cliente, int idProducto, int cantidad, string tipo = "B", int? idCliente = null) =>
        cliente.PostAsJsonAsync("/api/ventas", new
        {
            tipoComprobante = tipo, idCliente, idFormaPago = api.IdFormaPago,
            items = new[] { new { idProducto, cantidad } }
        });

    private Task<HttpResponseMessage> Comprar(int idProducto, int cantidad) =>
        api.Compras.PostAsJsonAsync("/api/compras", new
        {
            tipoComprobante = "B", idFormaPago = api.IdFormaPago,
            items = new[] { new { idProducto, cantidad, precioUnitario = 2m } }
        });

    [Fact]
    public async Task Venta_descuenta_stock_y_anular_lo_devuelve()
    {
        var id = await api.CrearProductoAsync(stock: 10);

        var venta = await Vender(api.Vendedor, id, 3);
        Assert.Equal(HttpStatusCode.Created, venta.StatusCode);
        Assert.Equal(7, await api.StockAsync(id));

        var idVenta = (await ApiFixture.LeerAsync(venta)).GetProperty("idVenta").GetInt32();
        var anular = await api.Admin.PostAsJsonAsync($"/api/ventas/{idVenta}/anular", new { motivo = "Prueba de anulación" });
        Assert.Equal(HttpStatusCode.NoContent, anular.StatusCode);
        Assert.Equal(10, await api.StockAsync(id));

        // Anular dos veces no devuelve el stock dos veces
        var otraVez = await api.Admin.PostAsJsonAsync($"/api/ventas/{idVenta}/anular", new { motivo = "Prueba de anulación" });
        Assert.Equal(HttpStatusCode.BadRequest, otraVez.StatusCode);
        Assert.Equal(10, await api.StockAsync(id));
    }

    [Fact]
    public async Task No_se_vende_sin_stock_suficiente_y_no_se_guarda_nada()
    {
        var id = await api.CrearProductoAsync(stock: 2);
        var otro = await api.CrearProductoAsync(stock: 50);
        var series = await ApiFixture.LeerAsync(await api.Admin.GetAsync("/api/series"));
        var antes = series.EnumerateArray().Where(s => s.GetProperty("ambito").GetString() == "VENTA").Sum(s => s.GetProperty("ultimoNumero").GetInt32());

        // Venta con dos productos: uno alcanza y el otro no → se revierte todo
        var r = await api.Vendedor.PostAsJsonAsync("/api/ventas", new
        {
            tipoComprobante = "B", idFormaPago = api.IdFormaPago,
            items = new[] { new { idProducto = otro, cantidad = 5 }, new { idProducto = id, cantidad = 3 } }
        });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Contains("Stock insuficiente", (await ApiFixture.LeerAsync(r)).GetProperty("title").GetString());
        Assert.Equal(2, await api.StockAsync(id));
        Assert.Equal(50, await api.StockAsync(otro));
        series = await ApiFixture.LeerAsync(await api.Admin.GetAsync("/api/series"));
        var despues = series.EnumerateArray().Where(s => s.GetProperty("ambito").GetString() == "VENTA").Sum(s => s.GetProperty("ultimoNumero").GetInt32());
        Assert.Equal(antes, despues); // el correlativo no se consumió
    }

    [Fact]
    public async Task Servicios_no_controlan_stock()
    {
        var servicio = await api.CrearProductoAsync(stock: 0, precioVenta: 0.2m, tipo: "SERVICIO");
        var r = await Vender(api.Vendedor, servicio, 100);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal(0, await api.StockAsync(servicio));
    }

    [Fact]
    public async Task Compra_suma_stock_y_anular_lo_resta()
    {
        var id = await api.CrearProductoAsync(stock: 5);
        var compra = await Comprar(id, 10);
        Assert.Equal(HttpStatusCode.Created, compra.StatusCode);
        Assert.Equal(15, await api.StockAsync(id));

        var idCompra = (await ApiFixture.LeerAsync(compra)).GetProperty("idCompra").GetInt32();
        var anular = await api.Admin.PostAsJsonAsync($"/api/compras/{idCompra}/anular", new { motivo = "Prueba de anulación" });
        Assert.Equal(HttpStatusCode.NoContent, anular.StatusCode);
        Assert.Equal(5, await api.StockAsync(id));
    }

    [Fact]
    public async Task No_se_anula_una_compra_si_lo_comprado_ya_se_vendio()
    {
        var id = await api.CrearProductoAsync(stock: 0);
        var compra = await Comprar(id, 10);
        var idCompra = (await ApiFixture.LeerAsync(compra)).GetProperty("idCompra").GetInt32();
        Assert.Equal(HttpStatusCode.Created, (await Vender(api.Vendedor, id, 8)).StatusCode);

        var anular = await api.Admin.PostAsJsonAsync($"/api/compras/{idCompra}/anular", new { motivo = "Prueba de anulación" });

        Assert.Equal(HttpStatusCode.BadRequest, anular.StatusCode);
        Assert.Equal(2, await api.StockAsync(id)); // nunca queda negativo
    }

    [Fact]
    public async Task Factura_exige_cliente_con_ruc_y_boleta_permite_consumidor_final()
    {
        var id = await api.CrearProductoAsync(stock: 10);

        var sinCliente = await Vender(api.Vendedor, id, 1, tipo: "F");
        Assert.Equal(HttpStatusCode.BadRequest, sinCliente.StatusCode);

        var dni = await ApiFixture.LeerAsync(await api.Vendedor.PostAsJsonAsync("/api/clientes",
            new { tipoDocumento = "DNI", numeroDocumento = "45678912", nombre = "Cliente con DNI" }));
        var conDni = await Vender(api.Vendedor, id, 1, tipo: "F", idCliente: dni.GetProperty("idCliente").GetInt32());
        Assert.Equal(HttpStatusCode.BadRequest, conDni.StatusCode);

        var ruc = await api.Vendedor.PostAsJsonAsync("/api/clientes",
            new { tipoDocumento = "RUC", numeroDocumento = "20131312955", nombre = "Empresa SAC", direccion = "Av. Perú 100" });
        var conRuc = await Vender(api.Vendedor, id, 1, tipo: "F", idCliente: (await ApiFixture.LeerAsync(ruc)).GetProperty("idCliente").GetInt32());
        Assert.Equal(HttpStatusCode.Created, conRuc.StatusCode);
        Assert.StartsWith("F", (await ApiFixture.LeerAsync(conRuc)).GetProperty("codigo").GetString());

        var boleta = await Vender(api.Vendedor, id, 1);
        Assert.Equal(HttpStatusCode.Created, boleta.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await ApiFixture.LeerAsync(boleta)).GetProperty("cliente").ValueKind);
    }
}
