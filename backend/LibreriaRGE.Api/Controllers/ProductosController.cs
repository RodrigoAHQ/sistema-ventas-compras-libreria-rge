using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Controllers;

[ApiController, Route("api/productos"), Authorize]
public class ProductosController(AppDbContext db) : ControllerBase
{
    /// <summary>Listado con filtros. Vendedor y Compras solo ven productos activos.</summary>
    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<ProductoDto>> Listar([FromQuery] ProductoQuery q)
    {
        var query = db.Productos.AsNoTracking().AsQueryable();

        if (!User.IsInRole(Roles.Admin)) q.Activo = true;

        if (q.Buscar.Limpio() is string b)
            query = query.Where(p => p.Nombre.Contains(b) || p.Codigo.Contains(b) || (p.CodigoBarras != null && p.CodigoBarras == b));
        if (q.IdMarca is short m) query = query.Where(p => p.IdMarca == m);
        if (q.IdCategoria is short c) query = query.Where(p => p.IdCategoria == c);
        if (q.IdSubcategoria is short s) query = query.Where(p => p.IdSubcategoria == s);
        if (q.TipoProducto.Limpio() is string t) query = query.Where(p => p.TipoProducto == t);
        if (q.Activo is bool a) query = query.Where(p => p.Activo == a);
        if (q.StockBajo == true) query = query.Where(p => p.TipoProducto == Producto.Fisico && p.Stock <= p.StockMinimo);

        return query
            .OrderBy(p => p.Nombre)
            .Select(p => new ProductoDto(p.IdProducto, p.Codigo, p.CodigoBarras, p.Nombre,
                p.Marca!.Nombre, p.Categoria!.Nombre, p.Subcategoria == null ? null : p.Subcategoria.Nombre,
                p.Unidad!.Abreviatura, p.PrecioCompra, p.PrecioVenta, p.Stock, p.StockMinimo,
                p.TipoProducto, p.AfectoIgv, p.Activo,
                p.TipoProducto == Producto.Fisico && p.Stock <= p.StockMinimo))
            .PaginarAsync(q);
    }

    [HttpGet("{id}"), Authorize(Roles = Roles.Todos)]
    public async Task<ProductoDetalleDto> Obtener(short id)
    {
        var p = await db.Productos.AsNoTracking()
            .Where(x => x.IdProducto == id)
            .Select(x => new ProductoDetalleDto(x.IdProducto, x.Codigo, x.CodigoBarras, x.Nombre, x.Descripcion,
                x.PrecioCompra, x.PrecioVenta, x.Stock, x.StockMinimo, x.FechaVencimiento,
                x.TipoProducto, x.AfectoIgv, x.Ubicacion, x.ImagenUrl,
                x.IdCategoria, x.IdSubcategoria, x.IdMarca, x.IdUnidad, x.Activo, x.FechaRegistro,
                x.Atributos.OrderBy(a => a.Clave).Select(a => new AtributoDto(a.Clave, a.Valor)).ToList()))
            .FirstOrDefaultAsync();
        return p ?? throw ReglaNegocioException.NoEncontrado("El producto no existe.");
    }

    /// <summary>
    /// Crear producto: Administrador y Compras (el almacén registra la mercadería nueva al comprarla).
    /// Compras siempre lo crea con stock 0: el stock entra con la compra. Editar y desactivar: solo Administrador.
    /// </summary>
    [HttpPost, Authorize(Roles = Roles.AdminCompras)]
    public async Task<IActionResult> Crear(ProductoGuardarDto dto)
    {
        if (!User.IsInRole(Roles.Admin)) dto.Stock = 0;
        var p = new Producto { FechaRegistro = DateTime.Now };
        await Aplicar(p, dto, null);
        db.Productos.Add(p);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Obtener), new { id = p.IdProducto }, new { p.IdProducto });
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Editar(short id, ProductoGuardarDto dto)
    {
        var p = await db.Productos.Include(x => x.Atributos).FirstOrDefaultAsync(x => x.IdProducto == id)
                ?? throw ReglaNegocioException.NoEncontrado("El producto no existe.");
        await Aplicar(p, dto, id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Activar / desactivar (borrado lógico).</summary>
    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var p = await db.Productos.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El producto no existe.");
        p.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task Aplicar(Producto p, ProductoGuardarDto dto, short? id)
    {
        var codigo = dto.Codigo.Trim().ToUpperInvariant();
        var barras = dto.CodigoBarras.Limpio();

        if (await db.Productos.AnyAsync(x => x.Codigo == codigo && x.IdProducto != id))
            throw ReglaNegocioException.Duplicado("Ya existe un producto con ese código (SKU).");
        if (barras != null && await db.Productos.AnyAsync(x => x.CodigoBarras == barras && x.IdProducto != id))
            throw ReglaNegocioException.Duplicado("Ya existe un producto con ese código de barras.");
        if (dto.PrecioCompra > dto.PrecioVenta)
            throw new ReglaNegocioException("El precio de compra no puede ser mayor al precio de venta.");
        if (!await db.Categorias.AnyAsync(x => x.IdCategoria == dto.IdCategoria))
            throw new ReglaNegocioException("La categoría seleccionada no existe.");
        if (dto.IdSubcategoria is short sub &&
            !await db.Subcategorias.AnyAsync(x => x.IdSubcategoria == sub && x.IdCategoria == dto.IdCategoria))
            throw new ReglaNegocioException("La subcategoría no pertenece a la categoría seleccionada.");
        if (!await db.Marcas.AnyAsync(x => x.IdMarca == dto.IdMarca))
            throw new ReglaNegocioException("La marca seleccionada no existe.");
        if (!await db.Unidades.AnyAsync(x => x.IdUnidad == dto.IdUnidad))
            throw new ReglaNegocioException("La unidad de medida seleccionada no existe.");

        var atributos = dto.Atributos
            .Where(a => !string.IsNullOrWhiteSpace(a.Clave) && !string.IsNullOrWhiteSpace(a.Valor))
            .Select(a => new ProductoAtributo { Clave = a.Clave.Trim(), Valor = a.Valor.Trim() })
            .ToList();
        if (atributos.GroupBy(a => a.Clave, StringComparer.OrdinalIgnoreCase).Any(g => g.Count() > 1))
            throw new ReglaNegocioException("Hay atributos repetidos.");

        var esServicio = dto.TipoProducto == Producto.Servicio;

        p.Codigo = codigo;
        p.CodigoBarras = barras;
        p.Nombre = dto.Nombre.Trim();
        p.Descripcion = dto.Descripcion.Limpio();
        p.PrecioCompra = dto.PrecioCompra;
        p.PrecioVenta = dto.PrecioVenta;
        p.Stock = esServicio ? 0 : dto.Stock;            // los servicios no controlan stock
        p.StockMinimo = esServicio ? 0 : dto.StockMinimo;
        p.FechaVencimiento = dto.FechaVencimiento;
        p.TipoProducto = dto.TipoProducto;
        p.AfectoIgv = dto.AfectoIgv;
        p.Ubicacion = dto.Ubicacion.Limpio();
        p.ImagenUrl = dto.ImagenUrl.Limpio();
        p.IdCategoria = dto.IdCategoria;
        p.IdSubcategoria = dto.IdSubcategoria;
        p.IdMarca = dto.IdMarca;
        p.IdUnidad = dto.IdUnidad;

        p.Atributos.Clear();
        p.Atributos.AddRange(atributos);
    }
}
