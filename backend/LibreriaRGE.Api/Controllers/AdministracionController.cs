using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using LibreriaRGE.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Controllers;

[ApiController, Route("api/usuarios"), Authorize(Roles = Roles.Admin)]
public class UsuariosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<UsuarioDto>> Listar([FromQuery] CatalogoQuery q)
    {
        var ahora = DateTime.Now;
        return db.Usuarios.AsNoTracking()
            .Where(x => (q.Buscar == null || x.NombreUsuario.Contains(q.Buscar) || (x.NombreCompleto != null && x.NombreCompleto.Contains(q.Buscar)))
                        && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.NombreUsuario)
            .Select(x => new UsuarioDto(x.IdUsuario, x.NombreUsuario, x.NombreCompleto, x.Rol, x.Activo,
                x.BloqueadoHasta != null && x.BloqueadoHasta > ahora))
            .PaginarAsync(q);
    }

    [HttpPost]
    public async Task<IActionResult> Crear(UsuarioCrearDto dto)
    {
        ValidarRol(dto.Rol);
        var nombre = dto.NombreUsuario.Trim();
        if (await db.Usuarios.AnyAsync(x => x.NombreUsuario == nombre))
            throw ReglaNegocioException.Duplicado("Ya existe un usuario con ese nombre.");

        var u = new Usuario
        {
            NombreUsuario = nombre,
            NombreCompleto = dto.NombreCompleto.Limpio(),
            Clave = AuthService.Hash(dto.Clave),
            Rol = dto.Rol,
            FechaCreacion = DateTime.Now
        };
        db.Usuarios.Add(u);
        await db.SaveChangesAsync();
        return Ok(new { u.IdUsuario });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Editar(int id, UsuarioEditarDto dto)
    {
        ValidarRol(dto.Rol);
        var u = await db.Usuarios.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El usuario no existe.");
        if (id == User.IdUsuario() && dto.Rol != Roles.Admin)
            throw new ReglaNegocioException("No puede quitarse a sí mismo el rol de Administrador.");
        u.NombreCompleto = dto.NombreCompleto.Limpio();
        u.Rol = dto.Rol;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id}/estado")]
    public async Task<IActionResult> Estado(int id, EstadoDto dto)
    {
        if (id == User.IdUsuario() && !dto.Activo)
            throw new ReglaNegocioException("No puede desactivar su propio usuario.");
        var u = await db.Usuarios.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El usuario no existe.");
        u.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Asigna una nueva contraseña y desbloquea la cuenta.</summary>
    [HttpPost("{id}/restablecer-clave")]
    public async Task<IActionResult> RestablecerClave(int id, RestablecerClaveDto dto)
    {
        var u = await db.Usuarios.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("El usuario no existe.");
        u.Clave = AuthService.Hash(dto.Clave);
        u.IntentosFallidos = 0;
        u.BloqueadoHasta = null;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static void ValidarRol(string rol)
    {
        if (!Roles.Lista.Contains(rol))
            throw new ReglaNegocioException("Rol inválido. Use Administrador, Vendedor o Compras.");
    }
}

[ApiController, Route("api/series"), Authorize(Roles = Roles.Admin)]
public class SeriesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<List<SerieDto>> Listar() =>
        db.Series.AsNoTracking()
            .OrderByDescending(s => s.Ambito).ThenBy(s => s.Codigo)
            .Select(s => new SerieDto(s.IdSerie, s.Ambito, s.TipoComprobante, s.Codigo, s.UltimoNumero,
                s.UltimoNumero == 0 ? null : s.Codigo + "-" + s.UltimoNumero.ToString("D6"), s.Activo))
            .ToListAsync();

    [HttpPost]
    public async Task<IActionResult> Crear(SerieCrearDto dto)
    {
        var codigo = dto.Serie.ToUpperInvariant();
        if (await db.Series.AnyAsync(s => s.Ambito == dto.Ambito && s.Codigo == codigo))
            throw ReglaNegocioException.Duplicado($"La serie {codigo} ya existe para {dto.Ambito}.");

        var s = new Serie { Ambito = dto.Ambito, TipoComprobante = codigo[..1], Codigo = codigo };
        db.Series.Add(s);
        await db.SaveChangesAsync();
        return Ok(new { s.IdSerie });
    }

    [HttpPatch("{id}/estado")]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var s = await db.Series.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La serie no existe.");
        if (dto.Activo && s.UltimoNumero >= 999999)
            throw new ReglaNegocioException("La serie llegó a 999999 y no puede reactivarse.");
        s.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController, Route("api/configuracion"), Authorize]
public class ConfiguracionController(ConfiguracionService config) : ControllerBase
{
    /// <summary>IGV y datos de la librería (todos los roles lo usan para calcular e imprimir).</summary>
    [HttpGet]
    public Task<ConfiguracionDto> Obtener() => config.ObtenerAsync();

    [HttpPut, Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Guardar(ConfiguracionDto dto)
    {
        if (!Documentos.RucValido(dto.EmpresaRuc.Trim()))
            throw new ReglaNegocioException("El RUC de la empresa no es válido.");
        await config.GuardarAsync(dto);
        return NoContent();
    }
}
