using System.ComponentModel.DataAnnotations;

namespace LibreriaRGE.Api.Dtos;

// ---------- Salida ----------
public record CategoriaDto(short IdCategoria, string Nombre, bool Activo);
public record SubcategoriaDto(short IdSubcategoria, short IdCategoria, string Categoria, string Nombre, bool Activo);
public record MarcaDto(short IdMarca, string Nombre, bool Activo);
public record UnidadDto(short IdUnidad, string Nombre, string Abreviatura, bool Activo);
public record FormaPagoDto(short IdFormaPago, string Descripcion, bool Activo);

// ---------- Entrada ----------
public class NombreDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(60, MinimumLength = 2, ErrorMessage = "El nombre debe tener entre 2 y 60 caracteres.")]
    public string Nombre { get; set; } = "";
}

public class SubcategoriaGuardarDto : NombreDto
{
    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la categoría.")]
    public short IdCategoria { get; set; }
}

public class UnidadGuardarDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(30, MinimumLength = 2, ErrorMessage = "El nombre debe tener entre 2 y 30 caracteres.")]
    public string Nombre { get; set; } = "";

    [Required(ErrorMessage = "La abreviatura es obligatoria.")]
    [StringLength(10, ErrorMessage = "La abreviatura admite hasta 10 caracteres.")]
    public string Abreviatura { get; set; } = "";
}

public class FormaPagoGuardarDto
{
    [Required(ErrorMessage = "La descripción es obligatoria.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "La descripción debe tener entre 2 y 100 caracteres.")]
    public string Descripcion { get; set; } = "";
}
