using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Services;

/// <summary>
/// Supuesto de compras: el sistema genera su propio correlativo (series de ámbito COMPRA,
/// independientes de las de venta) y guarda aparte el N.° de documento del proveedor.
/// Para usar solo el número del proveedor: quitar la llamada a series.SiguienteAsync y
/// volver obligatorio NroDocumentoProveedor.
/// </summary>
public class CompraService(AppDbContext db, SerieService series, ConfiguracionService config)
{
    public async Task<int> RegistrarAsync(CompraCrearDto dto, int idUsuario)
    {
        var tipo = dto.TipoComprobante;

        // Si un producto se repite, se suma la cantidad y se toma el último precio.
        var items = dto.Items
            .GroupBy(i => i.IdProducto)
            .Select(g => (IdProducto: g.Key, Cantidad: g.Sum(x => x.Cantidad), Precio: g.Last().PrecioUnitario))
            .OrderBy(i => i.IdProducto)
            .ToList();

        Proveedor? proveedor = null;
        if (dto.IdProveedor is int idProveedor)
        {
            proveedor = await db.Proveedores.AsNoTracking().FirstOrDefaultAsync(p => p.IdProveedor == idProveedor)
                        ?? throw ReglaNegocioException.NoEncontrado("El proveedor no existe.");
            if (!proveedor.Activo) throw new ReglaNegocioException("El proveedor está inactivo.");
        }
        if (tipo == "F" && proveedor is null)
            throw new ReglaNegocioException("Una compra con factura requiere proveedor.");

        if (!await db.FormasPago.AnyAsync(f => f.IdFormaPago == dto.IdFormaPago && f.Activo))
            throw new ReglaNegocioException("La forma de pago no existe o está inactiva.");

        var ids = items.Select(i => i.IdProducto).ToList();
        var productos = await db.Productos.AsNoTracking()
            .Where(p => ids.Contains(p.IdProducto))
            .ToDictionaryAsync(p => p.IdProducto);

        foreach (var item in items)
        {
            if (!productos.TryGetValue(item.IdProducto, out var p))
                throw ReglaNegocioException.NoEncontrado($"El producto {item.IdProducto} no existe.");
            if (!p.Activo)
                throw new ReglaNegocioException($"El producto \"{p.Nombre}\" está inactivo.");
            if (p.TipoProducto == Producto.Servicio)
                throw new ReglaNegocioException($"\"{p.Nombre}\" es un servicio: no se registra en compras.");
        }

        var porcentajeIgv = await config.ObtenerIgvAsync();

        await using var tx = await db.Database.BeginTransactionAsync();

        foreach (var (idProducto, cantidad, _) in items)
        {
            await db.Productos.Where(x => x.IdProducto == idProducto)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Stock, x => x.Stock + cantidad));
        }

        var (serie, numero) = await series.SiguienteAsync("COMPRA", tipo);

        var detalles = items.Select(i => new DetalleCompra
        {
            IdProducto = i.IdProducto,
            Cantidad = i.Cantidad,
            PrecioUnitario = i.Precio,
            SubTotal = Math.Round(i.Cantidad * i.Precio, 2)
        }).ToList();

        var (subtotal, igv, total) = Montos.Calcular(
            detalles.Select(d => (d.SubTotal, productos[d.IdProducto].AfectoIgv)), porcentajeIgv);

        var ahora = DateTime.Now;
        var compra = new Compra
        {
            TipoComprobante = tipo,
            Serie = serie,
            Numero = numero,
            NroDocumentoProveedor = dto.NroDocumentoProveedor.Limpio(),
            Fecha = ahora,
            IdProveedor = proveedor?.IdProveedor,
            IdFormaPago = dto.IdFormaPago,
            PorcentajeIgv = porcentajeIgv,
            Subtotal = subtotal,
            Igv = igv,
            Total = total,
            IdUsuarioCreacion = idUsuario,
            FechaCreacion = ahora,
            Detalles = detalles
        };
        db.Compras.Add(compra);
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return compra.IdCompra;
    }

    /// <summary>Anula la compra y retira del stock lo que ingresó (si ya se vendió, no se permite).</summary>
    public async Task AnularAsync(int idCompra, string motivo, int idUsuario)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        var cambiados = await db.Compras
            .Where(c => c.IdCompra == idCompra && c.Estado == EstadoComprobante.Emitido)
            .ExecuteUpdateAsync(s => s
                .SetProperty(c => c.Estado, EstadoComprobante.Anulado)
                .SetProperty(c => c.MotivoAnulacion, motivo.Trim())
                .SetProperty(c => c.IdUsuarioAnulacion, idUsuario)
                .SetProperty(c => c.FechaAnulacion, DateTime.Now));

        if (cambiados == 0)
        {
            if (!await db.Compras.AnyAsync(c => c.IdCompra == idCompra))
                throw ReglaNegocioException.NoEncontrado("La compra no existe.");
            throw new ReglaNegocioException("La compra ya está anulada.");
        }

        var lineas = await db.DetallesCompra
            .Where(d => d.IdCompra == idCompra && d.Producto!.TipoProducto == Producto.Fisico)
            .GroupBy(d => new { d.IdProducto, d.Producto!.Nombre })
            .Select(g => new { g.Key.IdProducto, g.Key.Nombre, Cantidad = g.Sum(d => d.Cantidad) })
            .OrderBy(x => x.IdProducto)
            .ToListAsync();

        foreach (var l in lineas)
        {
            var actualizados = await db.Productos
                .Where(p => p.IdProducto == l.IdProducto && p.Stock >= l.Cantidad)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - l.Cantidad));
            if (actualizados == 0)
                throw new ReglaNegocioException(
                    $"No se puede anular: \"{l.Nombre}\" ya no tiene stock suficiente (parte de lo comprado ya se vendió).");
        }

        await tx.CommitAsync();
    }

    public Task<PagedResult<CompraResumenDto>> ListarAsync(ComprobanteQuery q)
    {
        var query = db.Compras.AsNoTracking().AsQueryable();

        if (q.Desde is DateOnly desde) query = query.Where(c => c.Fecha >= desde.ToDateTime(TimeOnly.MinValue));
        if (q.Hasta is DateOnly hasta) query = query.Where(c => c.Fecha < hasta.AddDays(1).ToDateTime(TimeOnly.MinValue));
        if (q.TipoComprobante.Limpio() is string tipo) query = query.Where(c => c.TipoComprobante == tipo);
        if (q.Codigo.Limpio() is string codigo)
            query = query.Where(c => c.Codigo.Contains(codigo) || (c.NroDocumentoProveedor != null && c.NroDocumentoProveedor.Contains(codigo)));
        if (q.Persona.Limpio() is string persona)
            query = query.Where(c => c.Proveedor != null &&
                                     (c.Proveedor.RazonSocial.Contains(persona) || c.Proveedor.Ruc.Contains(persona)));
        if (q.IdFormaPago is short fp) query = query.Where(c => c.IdFormaPago == fp);
        if (q.Estado.Limpio() is string estado) query = query.Where(c => c.Estado == estado);

        return query
            .OrderByDescending(c => c.Fecha).ThenByDescending(c => c.IdCompra)
            .Select(c => new CompraResumenDto(c.IdCompra, c.Codigo, c.TipoComprobante, c.Fecha,
                c.Proveedor != null ? c.Proveedor.RazonSocial : null,
                c.Proveedor != null ? c.Proveedor.Ruc : null,
                c.NroDocumentoProveedor,
                c.FormaPago != null ? c.FormaPago.Descripcion : null,
                c.Total, c.Estado, c.UsuarioCreacion!.NombreUsuario))
            .PaginarAsync(q);
    }

    public async Task<CompraDetalleDto> ObtenerAsync(int idCompra)
    {
        var c = await db.Compras.AsNoTracking()
            .Where(x => x.IdCompra == idCompra)
            .Select(x => new CompraDetalleDto(
                x.IdCompra, x.Codigo, x.TipoComprobante, x.Fecha,
                x.Proveedor == null ? null : new ProveedorDto(x.Proveedor.IdProveedor, x.Proveedor.Ruc,
                    x.Proveedor.RazonSocial, x.Proveedor.Telefono, x.Proveedor.Direccion, x.Proveedor.Activo),
                x.NroDocumentoProveedor,
                x.FormaPago == null ? null : x.FormaPago.Descripcion,
                x.PorcentajeIgv, x.Subtotal, x.Igv, x.Total,
                x.Estado, x.MotivoAnulacion, x.UsuarioCreacion!.NombreUsuario,
                x.UsuarioAnulacion == null ? null : x.UsuarioAnulacion.NombreUsuario, x.FechaAnulacion,
                x.Detalles.OrderBy(d => d.IdDetalleCompra).Select(d => new DetalleDto(
                    d.IdProducto, d.Producto!.Codigo, d.Producto.Nombre, d.Producto.Unidad!.Abreviatura,
                    d.Cantidad, d.PrecioUnitario, d.SubTotal)).ToList()))
            .FirstOrDefaultAsync();

        return c ?? throw ReglaNegocioException.NoEncontrado("La compra no existe.");
    }
}
