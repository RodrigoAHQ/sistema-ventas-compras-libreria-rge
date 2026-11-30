namespace LibreriaRGE.Api.Entities;

public class Cliente
{
    public int IdCliente { get; set; }
    public string TipoDocumento { get; set; } = "DNI"; // DNI | RUC
    public string NumeroDocumento { get; set; } = "";
    public string Nombre { get; set; } = "";          // nombres o razón social
    public string? Direccion { get; set; }
    public string? Telefono { get; set; }
    public bool Activo { get; set; } = true;
}

public class Proveedor
{
    public int IdProveedor { get; set; }
    public string Ruc { get; set; } = "";
    public string RazonSocial { get; set; } = "";
    public string? Telefono { get; set; }
    public string? Direccion { get; set; }
    public bool Activo { get; set; } = true;
}

public class Usuario
{
    public int IdUsuario { get; set; }
    public string NombreUsuario { get; set; } = "";
    public string? NombreCompleto { get; set; }
    public string Clave { get; set; } = "";           // hash BCrypt
    public string Rol { get; set; } = "";
    public bool Activo { get; set; } = true;
    public int IntentosFallidos { get; set; }
    public DateTime? BloqueadoHasta { get; set; }
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
}
