using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Controllers;

/// <summary>Clientes: el vendedor los consulta y registra (al emitir factura); el admin además edita y desactiva.</summary>
[ApiController, Route("api/clientes"), Authorize]
public class ClientesController(AppDbContext db) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.AdminVendedor)]
    public Task<PagedResult<ClienteDto>> Listar([FromQuery] CatalogoQuery q)
    {
        if (!User.IsInRole(Roles.Admin)) q.Activo = true;
        return db.Clientes.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Nombre.Contains(q.Buscar) || x.NumeroDocumento.Contains(q.Buscar))
                        && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.Nombre)
            .Select(x => Mapear(x))
            .PaginarAsync(q);
    }

    /// <summary>Busca un cliente por DNI/RUC exacto (para el formulario de venta).</summary>
    [HttpGet("documento/{numero}"), Authorize(Roles = Roles.AdminVendedor)]
    public async Task<ClienteDto> PorDocumento(string numero)
    {
        var c = await db.Clientes.AsNoTracking().FirstOrDefaultAsync(x => x.NumeroDocumento == numero.Trim())
                ?? throw ReglaNegocioException.NoEncontrado("No hay un cliente registrado con ese documento.");
        return Mapear(c);
    }

    [HttpPost, Authorize(Roles = Roles.AdminVendedor)]
    public async Task<ClienteDto> Crear(ClienteGuardarDto dto)
    {
        var c = new Cliente();
        await Aplicar(c, dto, null);
        db.Clientes.Add(c);
        await db.SaveChangesAsync();
        return Mapear(c);
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<ClienteDto> Editar(int id, ClienteGuardarDto dto)
    {
        var c = await db.Clientes.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El cliente no existe.");
        await Aplicar(c, dto, id);
        await db.SaveChangesAsync();
        return Mapear(c);
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(int id, EstadoDto dto)
    {
        var c = await db.Clientes.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El cliente no existe.");
        c.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task Aplicar(Cliente c, ClienteGuardarDto dto, int? id)
    {
        var numero = dto.NumeroDocumento.Trim();
        if (dto.TipoDocumento == "DNI" && !Documentos.DniValido(numero))
            throw new ReglaNegocioException("El DNI debe tener 8 dígitos.");
        if (dto.TipoDocumento == "RUC" && !Documentos.RucValido(numero))
            throw new ReglaNegocioException("El RUC no es válido (11 dígitos, prefijo 10/15/16/17/20 y dígito verificador).");
        if (dto.TipoDocumento == "RUC" && string.IsNullOrWhiteSpace(dto.Direccion))
            throw new ReglaNegocioException("Para clientes con RUC la dirección es obligatoria (se usa en la factura).");
        if (await db.Clientes.AnyAsync(x => x.NumeroDocumento == numero && x.IdCliente != id))
            throw ReglaNegocioException.Duplicado("Ya existe un cliente con ese documento.");

        c.TipoDocumento = dto.TipoDocumento;
        c.NumeroDocumento = numero;
        c.Nombre = dto.Nombre.Trim();
        c.Direccion = dto.Direccion.Limpio();
        c.Telefono = dto.Telefono.Limpio();
    }

    private static ClienteDto Mapear(Cliente x) =>
        new(x.IdCliente, x.TipoDocumento, x.NumeroDocumento, x.Nombre, x.Direccion, x.Telefono, x.Activo);
}

[ApiController, Route("api/proveedores"), Authorize(Roles = Roles.AdminCompras)]
public class ProveedoresController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<ProveedorDto>> Listar([FromQuery] CatalogoQuery q) =>
        db.Proveedores.AsNoTracking()
            .Where(x => (q.Buscar == null || x.RazonSocial.Contains(q.Buscar) || x.Ruc.Contains(q.Buscar))
                        && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.RazonSocial)
            .Select(x => new ProveedorDto(x.IdProveedor, x.Ruc, x.RazonSocial, x.Telefono, x.Direccion, x.Activo))
            .PaginarAsync(q);

    [HttpPost]
    public async Task<ProveedorDto> Crear(ProveedorGuardarDto dto)
    {
        var p = new Proveedor();
        await Aplicar(p, dto, null);
        db.Proveedores.Add(p);
        await db.SaveChangesAsync();
        return new ProveedorDto(p.IdProveedor, p.Ruc, p.RazonSocial, p.Telefono, p.Direccion, p.Activo);
    }

    [HttpPut("{id}")]
    public async Task<ProveedorDto> Editar(int id, ProveedorGuardarDto dto)
    {
        var p = await db.Proveedores.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El proveedor no existe.");
        await Aplicar(p, dto, id);
        await db.SaveChangesAsync();
        return new ProveedorDto(p.IdProveedor, p.Ruc, p.RazonSocial, p.Telefono, p.Direccion, p.Activo);
    }

    [HttpPatch("{id}/estado")]
    public async Task<IActionResult> Estado(int id, EstadoDto dto)
    {
        var p = await db.Proveedores.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El proveedor no existe.");
        p.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task Aplicar(Proveedor p, ProveedorGuardarDto dto, int? id)
    {
        var ruc = dto.Ruc.Trim();
        if (!Documentos.RucValido(ruc))
            throw new ReglaNegocioException("El RUC no es válido (11 dígitos, prefijo 10/15/16/17/20 y dígito verificador).");
        if (await db.Proveedores.AnyAsync(x => x.Ruc == ruc && x.IdProveedor != id))
            throw ReglaNegocioException.Duplicado("Ya existe un proveedor con ese RUC.");

        p.Ruc = ruc;
        p.RazonSocial = dto.RazonSocial.Trim();
        p.Telefono = dto.Telefono.Limpio();
        p.Direccion = dto.Direccion.Limpio();
    }
}
