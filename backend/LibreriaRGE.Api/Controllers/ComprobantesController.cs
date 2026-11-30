using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LibreriaRGE.Api.Controllers;

[ApiController, Route("api/ventas"), Authorize]
public class VentasController(VentaService ventas) : ControllerBase
{
    // El vendedor solo ve sus propias ventas; el administrador ve todas.
    private int? SoloUsuario => User.IsInRole(Roles.Admin) ? null : User.IdUsuario();

    [HttpGet, Authorize(Roles = Roles.AdminVendedor)]
    public Task<PagedResult<VentaResumenDto>> Listar([FromQuery] ComprobanteQuery q) =>
        ventas.ListarAsync(q, SoloUsuario);

    [HttpGet("{id}"), Authorize(Roles = Roles.AdminVendedor)]
    public Task<VentaDetalleDto> Obtener(int id) => ventas.ObtenerAsync(id, SoloUsuario);

    [HttpPost, Authorize(Roles = Roles.AdminVendedor)]
    public async Task<IActionResult> Registrar(VentaCrearDto dto)
    {
        var id = await ventas.RegistrarAsync(dto, User.IdUsuario());
        return CreatedAtAction(nameof(Obtener), new { id }, await ventas.ObtenerAsync(id, null));
    }

    [HttpPost("{id}/anular"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Anular(int id, AnularDto dto)
    {
        await ventas.AnularAsync(id, dto.Motivo, User.IdUsuario());
        return NoContent();
    }
}

[ApiController, Route("api/compras"), Authorize]
public class ComprasController(CompraService compras) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.AdminCompras)]
    public Task<PagedResult<CompraResumenDto>> Listar([FromQuery] ComprobanteQuery q) => compras.ListarAsync(q);

    [HttpGet("{id}"), Authorize(Roles = Roles.AdminCompras)]
    public Task<CompraDetalleDto> Obtener(int id) => compras.ObtenerAsync(id);

    [HttpPost, Authorize(Roles = Roles.AdminCompras)]
    public async Task<IActionResult> Registrar(CompraCrearDto dto)
    {
        var id = await compras.RegistrarAsync(dto, User.IdUsuario());
        return CreatedAtAction(nameof(Obtener), new { id }, await compras.ObtenerAsync(id));
    }

    [HttpPost("{id}/anular"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Anular(int id, AnularDto dto)
    {
        await compras.AnularAsync(id, dto.Motivo, User.IdUsuario());
        return NoContent();
    }
}
