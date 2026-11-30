using System.ComponentModel.DataAnnotations;
using LibreriaRGE.Api.Common;

namespace LibreriaRGE.Api.Dtos;

// ============================== Ventas ==============================
public class ItemVentaDto
{
    [Range(1, short.MaxValue, ErrorMessage = "Producto inválido.")]
    public short IdProducto { get; set; }

    [Range(1, 9999, ErrorMessage = "La cantidad debe estar entre 1 y 9999.")]
    public int Cantidad { get; set; }
}

public class VentaCrearDto
{
    [Required, RegularExpression("^[BF]$", ErrorMessage = "El comprobante debe ser B (boleta) o F (factura).")]
    public string TipoComprobante { get; set; } = "B";

    public int? IdCliente { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la forma de pago.")]
    public short IdFormaPago { get; set; }

    [MinLength(1, ErrorMessage = "Debe agregar al menos un producto.")]
    public List<ItemVentaDto> Items { get; set; } = [];
}

public class ComprobanteQuery : PaginacionQuery
{
    public DateOnly? Desde { get; set; }
    public DateOnly? Hasta { get; set; }
    public string? TipoComprobante { get; set; }
    public string? Codigo { get; set; }
    /// <summary>Cliente (ventas) o proveedor (compras): nombre o documento.</summary>
    public string? Persona { get; set; }
    public short? IdFormaPago { get; set; }
    public string? Estado { get; set; }
}

public record VentaResumenDto(int IdVenta, string Codigo, string TipoComprobante, DateTime Fecha,
    string? Cliente, string? DocumentoCliente, string FormaPago, decimal Total, string Estado, string Usuario);

public record DetalleDto(short IdProducto, string CodigoProducto, string Producto, string Unidad,
    int Cantidad, decimal PrecioUnitario, decimal SubTotal);

public record VentaDetalleDto(int IdVenta, string Codigo, string TipoComprobante, DateTime Fecha,
    ClienteDto? Cliente, string FormaPago, decimal PorcentajeIgv, decimal Subtotal, decimal Igv, decimal Total,
    string Estado, string? MotivoAnulacion, string UsuarioCreacion, string? UsuarioAnulacion, DateTime? FechaAnulacion,
    List<DetalleDto> Detalles);

public class AnularDto
{
    [Required(ErrorMessage = "El motivo de anulación es obligatorio.")]
    [StringLength(200, MinimumLength = 5, ErrorMessage = "El motivo debe tener entre 5 y 200 caracteres.")]
    public string Motivo { get; set; } = "";
}

// ============================== Compras ==============================
public class ItemCompraDto
{
    [Range(1, short.MaxValue, ErrorMessage = "Producto inválido.")]
    public short IdProducto { get; set; }

    [Range(1, 99999, ErrorMessage = "La cantidad debe estar entre 1 y 99999.")]
    public int Cantidad { get; set; }

    [Range(0.01, 99999.99, ErrorMessage = "El precio de compra debe ser mayor a 0.")]
    public decimal PrecioUnitario { get; set; }
}

public class CompraCrearDto
{
    [Required, RegularExpression("^[BF]$", ErrorMessage = "El comprobante debe ser B (boleta) o F (factura).")]
    public string TipoComprobante { get; set; } = "B";

    public int? IdProveedor { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "Seleccione la forma de pago.")]
    public short IdFormaPago { get; set; }

    [StringLength(20, ErrorMessage = "El N.° de documento del proveedor admite hasta 20 caracteres.")]
    public string? NroDocumentoProveedor { get; set; }

    [MinLength(1, ErrorMessage = "Debe agregar al menos un producto.")]
    public List<ItemCompraDto> Items { get; set; } = [];
}

public record CompraResumenDto(int IdCompra, string Codigo, string TipoComprobante, DateTime Fecha,
    string? Proveedor, string? RucProveedor, string? NroDocumentoProveedor, string? FormaPago,
    decimal Total, string Estado, string Usuario);

public record CompraDetalleDto(int IdCompra, string Codigo, string TipoComprobante, DateTime Fecha,
    ProveedorDto? Proveedor, string? NroDocumentoProveedor, string? FormaPago,
    decimal PorcentajeIgv, decimal Subtotal, decimal Igv, decimal Total,
    string Estado, string? MotivoAnulacion, string UsuarioCreacion, string? UsuarioAnulacion, DateTime? FechaAnulacion,
    List<DetalleDto> Detalles);
