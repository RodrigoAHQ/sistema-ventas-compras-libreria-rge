using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Controllers;

// Catálogos: todos los roles pueden consultarlos (apoyo para vender/comprar);
// solo el Administrador crea, edita o activa/desactiva. "Eliminar" = desactivar.

[ApiController, Route("api/categorias"), Authorize]
public class CategoriasController(AppDbContext db) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<CategoriaDto>> Listar([FromQuery] CatalogoQuery q) =>
        db.Categorias.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Nombre.Contains(q.Buscar)) && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.Nombre)
            .Select(x => new CategoriaDto(x.IdCategoria, x.Nombre, x.Activo))
            .PaginarAsync(q);

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<CategoriaDto> Crear(NombreDto dto)
    {
        var nombre = dto.Nombre.Trim();
        if (await db.Categorias.AnyAsync(x => x.Nombre == nombre))
            throw ReglaNegocioException.Duplicado("Ya existe una categoría con ese nombre.");
        var e = new Categoria { Nombre = nombre };
        db.Categorias.Add(e);
        await db.SaveChangesAsync();
        return new CategoriaDto(e.IdCategoria, e.Nombre, e.Activo);
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<CategoriaDto> Editar(short id, NombreDto dto)
    {
        var e = await db.Categorias.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La categoría no existe.");
        var nombre = dto.Nombre.Trim();
        if (await db.Categorias.AnyAsync(x => x.Nombre == nombre && x.IdCategoria != id))
            throw ReglaNegocioException.Duplicado("Ya existe una categoría con ese nombre.");
        e.Nombre = nombre;
        await db.SaveChangesAsync();
        return new CategoriaDto(e.IdCategoria, e.Nombre, e.Activo);
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var e = await db.Categorias.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La categoría no existe.");
        e.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController, Route("api/subcategorias"), Authorize]
public class SubcategoriasController(AppDbContext db) : ControllerBase
{
    public class SubcategoriaQuery : CatalogoQuery
    {
        public short? IdCategoria { get; set; }
    }

    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<SubcategoriaDto>> Listar([FromQuery] SubcategoriaQuery q) =>
        db.Subcategorias.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Nombre.Contains(q.Buscar)) && (q.Activo == null || x.Activo == q.Activo)
                        && (q.IdCategoria == null || x.IdCategoria == q.IdCategoria))
            .OrderBy(x => x.Categoria!.Nombre).ThenBy(x => x.Nombre)
            .Select(x => new SubcategoriaDto(x.IdSubcategoria, x.IdCategoria, x.Categoria!.Nombre, x.Nombre, x.Activo))
            .PaginarAsync(q);

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Crear(SubcategoriaGuardarDto dto)
    {
        var e = new Subcategoria();
        await Guardar(e, dto, null);
        db.Subcategorias.Add(e);
        await db.SaveChangesAsync();
        return Ok(new { e.IdSubcategoria });
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Editar(short id, SubcategoriaGuardarDto dto)
    {
        var e = await db.Subcategorias.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La subcategoría no existe.");
        await Guardar(e, dto, id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var e = await db.Subcategorias.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La subcategoría no existe.");
        e.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task Guardar(Subcategoria e, SubcategoriaGuardarDto dto, short? id)
    {
        var nombre = dto.Nombre.Trim();
        if (!await db.Categorias.AnyAsync(c => c.IdCategoria == dto.IdCategoria))
            throw new ReglaNegocioException("La categoría seleccionada no existe.");
        if (await db.Subcategorias.AnyAsync(x => x.IdCategoria == dto.IdCategoria && x.Nombre == nombre && x.IdSubcategoria != id))
            throw ReglaNegocioException.Duplicado("Ya existe esa subcategoría en la categoría seleccionada.");
        e.IdCategoria = dto.IdCategoria;
        e.Nombre = nombre;
    }
}

[ApiController, Route("api/marcas"), Authorize]
public class MarcasController(AppDbContext db) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<MarcaDto>> Listar([FromQuery] CatalogoQuery q) =>
        db.Marcas.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Nombre.Contains(q.Buscar)) && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.Nombre)
            .Select(x => new MarcaDto(x.IdMarca, x.Nombre, x.Activo))
            .PaginarAsync(q);

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<MarcaDto> Crear(NombreDto dto)
    {
        var nombre = dto.Nombre.Trim();
        if (await db.Marcas.AnyAsync(x => x.Nombre == nombre))
            throw ReglaNegocioException.Duplicado("Ya existe una marca con ese nombre.");
        var e = new Marca { Nombre = nombre };
        db.Marcas.Add(e);
        await db.SaveChangesAsync();
        return new MarcaDto(e.IdMarca, e.Nombre, e.Activo);
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<MarcaDto> Editar(short id, NombreDto dto)
    {
        var e = await db.Marcas.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La marca no existe.");
        var nombre = dto.Nombre.Trim();
        if (await db.Marcas.AnyAsync(x => x.Nombre == nombre && x.IdMarca != id))
            throw ReglaNegocioException.Duplicado("Ya existe una marca con ese nombre.");
        e.Nombre = nombre;
        await db.SaveChangesAsync();
        return new MarcaDto(e.IdMarca, e.Nombre, e.Activo);
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var e = await db.Marcas.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La marca no existe.");
        e.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController, Route("api/unidades"), Authorize]
public class UnidadesController(AppDbContext db) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<UnidadDto>> Listar([FromQuery] CatalogoQuery q) =>
        db.Unidades.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Nombre.Contains(q.Buscar) || x.Abreviatura.Contains(q.Buscar))
                        && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.Nombre)
            .Select(x => new UnidadDto(x.IdUnidad, x.Nombre, x.Abreviatura, x.Activo))
            .PaginarAsync(q);

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<UnidadDto> Crear(UnidadGuardarDto dto)
    {
        var e = new UnidadMedida();
        await Guardar(e, dto, null);
        db.Unidades.Add(e);
        await db.SaveChangesAsync();
        return new UnidadDto(e.IdUnidad, e.Nombre, e.Abreviatura, e.Activo);
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<UnidadDto> Editar(short id, UnidadGuardarDto dto)
    {
        var e = await db.Unidades.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La unidad de medida no existe.");
        await Guardar(e, dto, id);
        await db.SaveChangesAsync();
        return new UnidadDto(e.IdUnidad, e.Nombre, e.Abreviatura, e.Activo);
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var e = await db.Unidades.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La unidad de medida no existe.");
        e.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task Guardar(UnidadMedida e, UnidadGuardarDto dto, short? id)
    {
        var nombre = dto.Nombre.Trim();
        var abrev = dto.Abreviatura.Trim().ToUpperInvariant();
        if (await db.Unidades.AnyAsync(x => (x.Nombre == nombre || x.Abreviatura == abrev) && x.IdUnidad != id))
            throw ReglaNegocioException.Duplicado("Ya existe una unidad con ese nombre o abreviatura.");
        e.Nombre = nombre;
        e.Abreviatura = abrev;
    }
}

[ApiController, Route("api/formas-pago"), Authorize]
public class FormasPagoController(AppDbContext db) : ControllerBase
{
    [HttpGet, Authorize(Roles = Roles.Todos)]
    public Task<PagedResult<FormaPagoDto>> Listar([FromQuery] CatalogoQuery q) =>
        db.FormasPago.AsNoTracking()
            .Where(x => (q.Buscar == null || x.Descripcion.Contains(q.Buscar)) && (q.Activo == null || x.Activo == q.Activo))
            .OrderBy(x => x.Descripcion)
            .Select(x => new FormaPagoDto(x.IdFormaPago, x.Descripcion, x.Activo))
            .PaginarAsync(q);

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<FormaPagoDto> Crear(FormaPagoGuardarDto dto)
    {
        var desc = dto.Descripcion.Trim();
        if (await db.FormasPago.AnyAsync(x => x.Descripcion == desc))
            throw ReglaNegocioException.Duplicado("Ya existe una forma de pago con esa descripción.");
        var e = new FormaPago { Descripcion = desc };
        db.FormasPago.Add(e);
        await db.SaveChangesAsync();
        return new FormaPagoDto(e.IdFormaPago, e.Descripcion, e.Activo);
    }

    [HttpPut("{id}"), Authorize(Roles = Roles.Admin)]
    public async Task<FormaPagoDto> Editar(short id, FormaPagoGuardarDto dto)
    {
        var e = await db.FormasPago.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La forma de pago no existe.");
        var desc = dto.Descripcion.Trim();
        if (await db.FormasPago.AnyAsync(x => x.Descripcion == desc && x.IdFormaPago != id))
            throw ReglaNegocioException.Duplicado("Ya existe una forma de pago con esa descripción.");
        e.Descripcion = desc;
        await db.SaveChangesAsync();
        return new FormaPagoDto(e.IdFormaPago, e.Descripcion, e.Activo);
    }

    [HttpPatch("{id}/estado"), Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Estado(short id, EstadoDto dto)
    {
        var e = await db.FormasPago.FindAsync(id) ?? throw ReglaNegocioException.NoEncontrado("La forma de pago no existe.");
        e.Activo = dto.Activo;
        await db.SaveChangesAsync();
        return NoContent();
    }
}
