using System.Net;
using System.Net.Http.Json;

namespace LibreriaRGE.Api.Tests;

/// <summary>Los permisos por rol se validan en el backend (no solo ocultando el menú).</summary>
[Collection("api")]
public class RolesTests(ApiFixture api)
{
    [Theory]
    [InlineData("/api/productos")]
    [InlineData("/api/ventas")]
    [InlineData("/api/usuarios")]
    public async Task Sin_token_responde_401(string url) =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonimo.GetAsync(url)).StatusCode);

    [Theory]
    [InlineData("/api/compras")]
    [InlineData("/api/proveedores")]
    [InlineData("/api/usuarios")]
    [InlineData("/api/series")]
    public async Task Vendedor_no_accede_a_compras_ni_administracion(string url) =>
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Vendedor.GetAsync(url)).StatusCode);

    [Theory]
    [InlineData("/api/ventas")]
    [InlineData("/api/clientes")]
    [InlineData("/api/usuarios")]
    public async Task Compras_no_accede_a_ventas_ni_administracion(string url) =>
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Compras.GetAsync(url)).StatusCode);

    [Fact]
    public async Task Vendedor_y_compras_solo_consultan_catalogos()
    {
        Assert.Equal(HttpStatusCode.OK, (await api.Vendedor.GetAsync("/api/productos")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Compras.GetAsync("/api/marcas")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Vendedor.PostAsJsonAsync("/api/categorias", new { nombre = "No permitido" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Compras.PostAsJsonAsync("/api/marcas", new { nombre = "No permitido" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Vendedor.PutAsJsonAsync("/api/configuracion", new { igv = 10, empresaNombre = "x", empresaRuc = "20131312955" })).StatusCode);
    }

    [Fact]
    public async Task Solo_el_administrador_anula()
    {
        var id = await api.CrearProductoAsync(stock: 5);
        var venta = await api.Vendedor.PostAsJsonAsync("/api/ventas", new
        {
            tipoComprobante = "B", idFormaPago = api.IdFormaPago, items = new[] { new { idProducto = id, cantidad = 1 } }
        });
        var idVenta = (await ApiFixture.LeerAsync(venta)).GetProperty("idVenta").GetInt32();

        var r = await api.Vendedor.PostAsJsonAsync($"/api/ventas/{idVenta}/anular", new { motivo = "Intento sin permiso" });

        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal(4, await api.StockAsync(id));
    }

    [Fact]
    public async Task Vendedor_ve_solo_sus_ventas()
    {
        var id = await api.CrearProductoAsync(stock: 5);
        var venta = await api.Vendedor2.PostAsJsonAsync("/api/ventas", new
        {
            tipoComprobante = "B", idFormaPago = api.IdFormaPago, items = new[] { new { idProducto = id, cantidad = 1 } }
        });
        var idVenta = (await ApiFixture.LeerAsync(venta)).GetProperty("idVenta").GetInt32();

        Assert.Equal(HttpStatusCode.NotFound, (await api.Vendedor.GetAsync($"/api/ventas/{idVenta}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Vendedor2.GetAsync($"/api/ventas/{idVenta}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Admin.GetAsync($"/api/ventas/{idVenta}")).StatusCode);

        var lista = await ApiFixture.LeerAsync(await api.Vendedor.GetAsync("/api/ventas?tamanio=500"));
        Assert.DoesNotContain(lista.GetProperty("items").EnumerateArray(), v => v.GetProperty("idVenta").GetInt32() == idVenta);
    }

    [Fact]
    public async Task Compras_crea_productos_con_stock_cero_pero_no_los_edita()
    {
        var r = await api.Compras.PostAsJsonAsync("/api/productos", new
        {
            codigo = "CMP" + Guid.NewGuid().ToString("N")[..8], nombre = "Creado por compras", precioVenta = 3m, stock = 40,
            stockMinimo = 0, tipoProducto = "FISICO", afectoIgv = true, idCategoria = api.IdCategoria, idMarca = api.IdMarca,
            idUnidad = api.IdUnidad, atributos = Array.Empty<object>()
        });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var id = (await ApiFixture.LeerAsync(r)).GetProperty("idProducto").GetInt32();
        Assert.Equal(0, await api.StockAsync(id));
        Assert.Equal(HttpStatusCode.Forbidden, (await api.Compras.PatchAsJsonAsync($"/api/productos/{id}/estado", new { activo = false })).StatusCode);
    }

    [Fact]
    public async Task Tres_intentos_fallidos_bloquean_la_cuenta()
    {
        await api.Admin.PostAsJsonAsync("/api/usuarios", new { nombreUsuario = "bloqueo_t", clave = ApiFixture.ClaveUsuarios, rol = "Vendedor" });
        for (var i = 0; i < 3; i++)
            await api.Anonimo.PostAsJsonAsync("/api/auth/login", new { usuario = "bloqueo_t", clave = "incorrecta" });

        var r = await api.Anonimo.PostAsJsonAsync("/api/auth/login", new { usuario = "bloqueo_t", clave = ApiFixture.ClaveUsuarios });

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.Contains("bloqueada", (await ApiFixture.LeerAsync(r)).GetProperty("title").GetString());
    }
}
