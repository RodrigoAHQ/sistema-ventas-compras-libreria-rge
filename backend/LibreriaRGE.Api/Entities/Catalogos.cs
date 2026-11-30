namespace LibreriaRGE.Api.Entities;

public class Categoria
{
    public short IdCategoria { get; set; }
    public string Nombre { get; set; } = "";
    public bool Activo { get; set; } = true;
}

public class Subcategoria
{
    public short IdSubcategoria { get; set; }
    public short IdCategoria { get; set; }
    public Categoria? Categoria { get; set; }
    public string Nombre { get; set; } = "";
    public bool Activo { get; set; } = true;
}

public class Marca
{
    public short IdMarca { get; set; }
    public string Nombre { get; set; } = "";
    public bool Activo { get; set; } = true;
}

public class UnidadMedida
{
    public short IdUnidad { get; set; }
    public string Nombre { get; set; } = "";
    public string Abreviatura { get; set; } = "";
    public bool Activo { get; set; } = true;
}

public class FormaPago
{
    public short IdFormaPago { get; set; }
    public string Descripcion { get; set; } = "";
    public bool Activo { get; set; } = true;
}

public class Configuracion
{
    public string Clave { get; set; } = "";
    public string Valor { get; set; } = "";
}

public class Serie
{
    public short IdSerie { get; set; }
    public string Ambito { get; set; } = "";          // VENTA | COMPRA
    public string TipoComprobante { get; set; } = ""; // B | F
    public string Codigo { get; set; } = "";          // columna "Serie": B001, F001...
    public int UltimoNumero { get; set; }
    public bool Activo { get; set; } = true;
}
