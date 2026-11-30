using System.ComponentModel.DataAnnotations;
using LibreriaRGE.Api.Common;

namespace LibreriaRGE.Api.Dtos;

public class ProductoQuery : PaginacionQuery
{
    /// <summary>Busca en nombre, código (SKU) y código de barras.</summary>
    public string? Buscar { get; set; }
    public short? IdMarca { get; set; }
    public short? IdCategoria { get; set; }
    public short? IdSubcategoria { get; set; }
    public string? TipoProducto { get; set; }
    public bool? Activo { get; set; }
    public bool? StockBajo { get; set; }
}

public record ProductoDto(
    short IdProducto, string Codigo, string? CodigoBarras, string Nombre,
    string Marca, string Categoria, string? Subcategoria, string Unidad,
    decimal? PrecioCompra, decimal PrecioVenta, int Stock, int StockMinimo,
    string TipoProducto, bool AfectoIgv, bool Activo, bool StockBajo);

public record AtributoDto(
    [Required(ErrorMessage = "La clave del atributo es obligatoria.")]
    [StringLength(40)] string Clave,
    [Required(ErrorMessage = "El valor del atributo es obligatorio.")]
    [StringLength(150)] string Valor);

public record ProductoDetalleDto(
    short IdProducto, string Codigo, string? CodigoBarras, string Nombre, string? Descripcion,
    decimal? PrecioCompra, decimal PrecioVenta, int Stock, int StockMinimo, DateOnly? FechaVencimiento,
    string TipoProducto, bool AfectoIgv, string? Ubicacion, string? ImagenUrl,
    short IdCategoria, short? IdSubcategoria, short IdMarca, short IdUnidad,
    bool Activo, DateTime FechaRegistro, List<AtributoDto> Atributos);

public class ProductoGuardarDto
{
    [Required(ErrorMessage = "El código (SKU) es obligatorio.")]
    [StringLength(20, ErrorMessage = "El código admite hasta 20 caracteres.")]
    public string Codigo { get; set; } = "";

    [StringLength(30)]
    public string? CodigoBarras { get; set; }

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "El nombre debe tener entre 3 y 100 caracteres.")]
    public string Nombre { get; set; } = "";

    [StringLength(250)]
    public string? Descripcion { get; set; }

    [Range(0.01, 99999.99, ErrorMessage = "El precio de compra debe ser mayor a 0.")]
    public decimal? PrecioCompra { get; set; }

    [Range(0.01, 99999.99, ErrorMessage = "El precio de venta debe ser mayor a 0.")]
    public decimal PrecioVenta { get; set; }

    [Range(0, int.MaxValue, ErrorMessage = "El stock no puede ser negativo.")]
    public int Stock { get; set; }

    [Range(0, int.MaxValue, ErrorMessage = "El stock mínimo no puede ser negativo.")]
    public int StockMinimo { get; set; }

    public DateOnly? FechaVencimiento { get; set; }

    [Required, RegularExpression("^(FISICO|SERVICIO)$", ErrorMessage = "El tipo debe ser FISICO o SERVICIO.")]
    public string TipoProducto { get; set; } = "FISICO";

    public bool AfectoIgv { get; set; } = true;

    [StringLength(50)]
    public string? Ubicacion { get; set; }

    [StringLength(300)]
    public string? ImagenUrl { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la categoría.")]
    public short IdCategoria { get; set; }

    public short? IdSubcategoria { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la marca.")]
    public short IdMarca { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la unidad de medida.")]
    public short IdUnidad { get; set; }

    public List<AtributoDto> Atributos { get; set; } = [];
}
