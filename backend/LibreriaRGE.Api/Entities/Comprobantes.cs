namespace LibreriaRGE.Api.Entities;

public static class EstadoComprobante
{
    public const string Emitido = "Emitido";
    public const string Anulado = "Anulado";
}

public class Venta
{
    public int IdVenta { get; set; }
    public string TipoComprobante { get; set; } = "";  // B | F
    public string Serie { get; set; } = "";
    public int Numero { get; set; }
    public string Codigo { get; set; } = "";           // calculado en BD: B001-000001
    public DateTime Fecha { get; set; }
    public int? IdCliente { get; set; }
    public Cliente? Cliente { get; set; }
    public short IdFormaPago { get; set; }
    public FormaPago? FormaPago { get; set; }
    public decimal PorcentajeIgv { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Igv { get; set; }
    public decimal Total { get; set; }
    public string Estado { get; set; } = EstadoComprobante.Emitido;
    public string? MotivoAnulacion { get; set; }
    public int IdUsuarioCreacion { get; set; }
    public Usuario? UsuarioCreacion { get; set; }
    public DateTime FechaCreacion { get; set; }
    public int? IdUsuarioAnulacion { get; set; }
    public Usuario? UsuarioAnulacion { get; set; }
    public DateTime? FechaAnulacion { get; set; }
    public List<DetalleVenta> Detalles { get; set; } = [];
}

public class DetalleVenta
{
    public int IdDetalleVenta { get; set; }
    public int IdVenta { get; set; }
    public short IdProducto { get; set; }
    public Producto? Producto { get; set; }
    public int Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal SubTotal { get; set; }
}

public class Compra
{
    public int IdCompra { get; set; }
    public string TipoComprobante { get; set; } = "";
    public string Serie { get; set; } = "";
    public int Numero { get; set; }
    public string Codigo { get; set; } = "";
    public string? NroDocumentoProveedor { get; set; }
    public DateTime Fecha { get; set; }
    public int? IdProveedor { get; set; }
    public Proveedor? Proveedor { get; set; }
    public short? IdFormaPago { get; set; }
    public FormaPago? FormaPago { get; set; }
    public decimal PorcentajeIgv { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Igv { get; set; }
    public decimal Total { get; set; }
    public string Estado { get; set; } = EstadoComprobante.Emitido;
    public string? MotivoAnulacion { get; set; }
    public int IdUsuarioCreacion { get; set; }
    public Usuario? UsuarioCreacion { get; set; }
    public DateTime FechaCreacion { get; set; }
    public int? IdUsuarioAnulacion { get; set; }
    public Usuario? UsuarioAnulacion { get; set; }
    public DateTime? FechaAnulacion { get; set; }
    public List<DetalleCompra> Detalles { get; set; } = [];
}

public class DetalleCompra
{
    public int IdDetalleCompra { get; set; }
    public int IdCompra { get; set; }
    public short IdProducto { get; set; }
    public Producto? Producto { get; set; }
    public int Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal SubTotal { get; set; }
}
