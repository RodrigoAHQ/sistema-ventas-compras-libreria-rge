namespace LibreriaRGE.Api.Entities;

public class Producto
{
    public const string Fisico = "FISICO";
    public const string Servicio = "SERVICIO";

    public short IdProducto { get; set; }
    public string Codigo { get; set; } = "";
    public string? CodigoBarras { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public decimal? PrecioCompra { get; set; }
    public decimal PrecioVenta { get; set; }
    public int Stock { get; set; }
    public int StockMinimo { get; set; }
    public DateOnly? FechaVencimiento { get; set; }
    public string TipoProducto { get; set; } = Fisico;
    public bool AfectoIgv { get; set; } = true;
    public string? Ubicacion { get; set; }
    public string? ImagenUrl { get; set; }
    public short IdCategoria { get; set; }
    public Categoria? Categoria { get; set; }
    public short? IdSubcategoria { get; set; }
    public Subcategoria? Subcategoria { get; set; }
    public short IdMarca { get; set; }
    public Marca? Marca { get; set; }
    public short IdUnidad { get; set; }
    public UnidadMedida? Unidad { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.Now;
    public List<ProductoAtributo> Atributos { get; set; } = [];
}

public class ProductoAtributo
{
    public int IdProductoAtributo { get; set; }
    public short IdProducto { get; set; }
    public string Clave { get; set; } = "";
    public string Valor { get; set; } = "";
}
