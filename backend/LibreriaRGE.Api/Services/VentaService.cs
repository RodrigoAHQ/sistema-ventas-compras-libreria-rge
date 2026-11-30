using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Services;

public class VentaService(AppDbContext db, SerieService series, ConfiguracionService config)
{
    /// <summary>
    /// Registra la venta en una sola transacción: descuenta stock (solo si alcanza),
    /// obtiene el correlativo y guarda cabecera + detalle. Si algo falla, se revierte todo.
    /// </summary>
    public async Task<int> RegistrarAsync(VentaCrearDto dto, int idUsuario)
    {
        var tipo = dto.TipoComprobante;

        // Un mismo producto agregado dos veces se suma en una línea.
        // Ordenar por Id evita bloqueos cruzados entre ventas simultáneas.
        var items = dto.Items
            .GroupBy(i => i.IdProducto)
            .Select(g => (IdProducto: g.Key, Cantidad: g.Sum(x => x.Cantidad)))
            .OrderBy(i => i.IdProducto)
            .ToList();

        Cliente? cliente = null;
        if (dto.IdCliente is int idCliente)
        {
            cliente = await db.Clientes.AsNoTracking().FirstOrDefaultAsync(c => c.IdCliente == idCliente)
                      ?? throw ReglaNegocioException.NoEncontrado("El cliente no existe.");
            if (!cliente.Activo) throw new ReglaNegocioException("El cliente está inactivo.");
        }

        if (tipo == "F")
        {
            if (cliente is null)
                throw new ReglaNegocioException("La factura requiere un cliente con RUC.");
            if (cliente.TipoDocumento != "RUC")
                throw new ReglaNegocioException("Para emitir factura el cliente debe tener RUC.");
            if (string.IsNullOrWhiteSpace(cliente.Direccion))
                throw new ReglaNegocioException("Para emitir factura el cliente debe tener dirección registrada.");
        }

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
        }

        var porcentajeIgv = await config.ObtenerIgvAsync();

        await using var tx = await db.Database.BeginTransactionAsync();

        // 1. Stock: el UPDATE solo afecta la fila si hay stock suficiente (atómico).
        foreach (var (idProducto, cantidad) in items)
        {
            var p = productos[idProducto];
            if (p.TipoProducto == Producto.Servicio) continue;

            var actualizados = await db.Productos
                .Where(x => x.IdProducto == idProducto && x.Stock >= cantidad)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Stock, x => x.Stock - cantidad));

            if (actualizados == 0)
            {
                var disponible = await db.Productos.Where(x => x.IdProducto == idProducto).Select(x => x.Stock).FirstAsync();
                throw new ReglaNegocioException(
                    $"Stock insuficiente para \"{p.Nombre}\". Disponible: {disponible}, solicitado: {cantidad}.");
            }
        }

        // 2. Correlativo atómico
        var (serie, numero) = await series.SiguienteAsync("VENTA", tipo);

        // 3. Montos (precio tomado de la BD, nunca del cliente)
        var detalles = items.Select(i =>
        {
            var p = productos[i.IdProducto];
            return new DetalleVenta
            {
                IdProducto = i.IdProducto,
                Cantidad = i.Cantidad,
                PrecioUnitario = p.PrecioVenta,
                SubTotal = Math.Round(i.Cantidad * p.PrecioVenta, 2)
            };
        }).ToList();

        var (subtotal, igv, total) = Montos.Calcular(
            detalles.Select(d => (d.SubTotal, productos[d.IdProducto].AfectoIgv)), porcentajeIgv);

        var ahora = DateTime.Now;
        var venta = new Venta
        {
            TipoComprobante = tipo,
            Serie = serie,
            Numero = numero,
            Fecha = ahora,
            IdCliente = cliente?.IdCliente,
            IdFormaPago = dto.IdFormaPago,
            PorcentajeIgv = porcentajeIgv,
            Subtotal = subtotal,
            Igv = igv,
            Total = total,
            IdUsuarioCreacion = idUsuario,
            FechaCreacion = ahora,
            Detalles = detalles
        };
        db.Ventas.Add(venta);
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return venta.IdVenta;
    }

    /// <summary>Anula la venta (no se borra) y devuelve el stock, en una transacción.</summary>
    public async Task AnularAsync(int idVenta, string motivo, int idUsuario)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        // Cambio de estado condicionado: si dos personas anulan a la vez, solo una lo logra.
        var cambiados = await db.Ventas
            .Where(v => v.IdVenta == idVenta && v.Estado == EstadoComprobante.Emitido)
            .ExecuteUpdateAsync(s => s
                .SetProperty(v => v.Estado, EstadoComprobante.Anulado)
                .SetProperty(v => v.MotivoAnulacion, motivo.Trim())
                .SetProperty(v => v.IdUsuarioAnulacion, idUsuario)
                .SetProperty(v => v.FechaAnulacion, DateTime.Now));

        if (cambiados == 0)
        {
            if (!await db.Ventas.AnyAsync(v => v.IdVenta == idVenta))
                throw ReglaNegocioException.NoEncontrado("La venta no existe.");
            throw new ReglaNegocioException("La venta ya está anulada.");
        }

        var lineas = await db.DetallesVenta
            .Where(d => d.IdVenta == idVenta && d.Producto!.TipoProducto == Producto.Fisico)
            .GroupBy(d => d.IdProducto)
            .Select(g => new { IdProducto = g.Key, Cantidad = g.Sum(d => d.Cantidad) })
            .OrderBy(x => x.IdProducto)
            .ToListAsync();

        foreach (var l in lineas)
        {
            await db.Productos.Where(p => p.IdProducto == l.IdProducto)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + l.Cantidad));
        }

        await tx.CommitAsync();
    }

    /// <param name="soloUsuario">Si tiene valor, solo devuelve ventas de ese usuario (vendedor).</param>
    public Task<PagedResult<VentaResumenDto>> ListarAsync(ComprobanteQuery q, int? soloUsuario)
    {
        var query = db.Ventas.AsNoTracking().AsQueryable();

        if (soloUsuario is int u) query = query.Where(v => v.IdUsuarioCreacion == u);
        if (q.Desde is DateOnly desde) query = query.Where(v => v.Fecha >= desde.ToDateTime(TimeOnly.MinValue));
        if (q.Hasta is DateOnly hasta) query = query.Where(v => v.Fecha < hasta.AddDays(1).ToDateTime(TimeOnly.MinValue));
        if (q.TipoComprobante.Limpio() is string tipo) query = query.Where(v => v.TipoComprobante == tipo);
        if (q.Codigo.Limpio() is string codigo) query = query.Where(v => v.Codigo.Contains(codigo));
        if (q.Persona.Limpio() is string persona)
            query = query.Where(v => v.Cliente != null &&
                                     (v.Cliente.Nombre.Contains(persona) || v.Cliente.NumeroDocumento.Contains(persona)));
        if (q.IdFormaPago is short fp) query = query.Where(v => v.IdFormaPago == fp);
        if (q.Estado.Limpio() is string estado) query = query.Where(v => v.Estado == estado);

        return query
            .OrderByDescending(v => v.Fecha).ThenByDescending(v => v.IdVenta)
            .Select(v => new VentaResumenDto(v.IdVenta, v.Codigo, v.TipoComprobante, v.Fecha,
                v.Cliente != null ? v.Cliente.Nombre : null,
                v.Cliente != null ? v.Cliente.NumeroDocumento : null,
                v.FormaPago!.Descripcion, v.Total, v.Estado, v.UsuarioCreacion!.NombreUsuario))
            .PaginarAsync(q);
    }

    public async Task<VentaDetalleDto> ObtenerAsync(int idVenta, int? soloUsuario)
    {
        var v = await db.Ventas.AsNoTracking()
            .Where(x => x.IdVenta == idVenta && (soloUsuario == null || x.IdUsuarioCreacion == soloUsuario))
            .Select(x => new VentaDetalleDto(
                x.IdVenta, x.Codigo, x.TipoComprobante, x.Fecha,
                x.Cliente == null ? null : new ClienteDto(x.Cliente.IdCliente, x.Cliente.TipoDocumento,
                    x.Cliente.NumeroDocumento, x.Cliente.Nombre, x.Cliente.Direccion, x.Cliente.Telefono, x.Cliente.Activo),
                x.FormaPago!.Descripcion, x.PorcentajeIgv, x.Subtotal, x.Igv, x.Total,
                x.Estado, x.MotivoAnulacion, x.UsuarioCreacion!.NombreUsuario,
                x.UsuarioAnulacion == null ? null : x.UsuarioAnulacion.NombreUsuario, x.FechaAnulacion,
                x.Detalles.OrderBy(d => d.IdDetalleVenta).Select(d => new DetalleDto(
                    d.IdProducto, d.Producto!.Codigo, d.Producto.Nombre, d.Producto.Unidad!.Abreviatura,
                    d.Cantidad, d.PrecioUnitario, d.SubTotal)).ToList()))
            .FirstOrDefaultAsync();

        return v ?? throw ReglaNegocioException.NoEncontrado("La venta no existe.");
    }
}
