using System.ComponentModel.DataAnnotations;

namespace LibreriaRGE.Api.Dtos;

// ------------------------------ Auth ------------------------------
public class LoginDto
{
    [Required(ErrorMessage = "El usuario es obligatorio.")]
    public string Usuario { get; set; } = "";

    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    public string Clave { get; set; } = "";
}

public record UsuarioSesionDto(int IdUsuario, string NombreUsuario, string? NombreCompleto, string Rol);
public record LoginRespuestaDto(string Token, DateTime Expira, UsuarioSesionDto Usuario);

public class CambiarClaveDto
{
    [Required(ErrorMessage = "Ingrese la contraseña actual.")]
    public string ClaveActual { get; set; } = "";

    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "La nueva contraseña debe tener al menos 8 caracteres.")]
    public string ClaveNueva { get; set; } = "";
}

// ---------------------------- Usuarios ----------------------------
public record UsuarioDto(int IdUsuario, string NombreUsuario, string? NombreCompleto, string Rol, bool Activo, bool Bloqueado);

public class UsuarioCrearDto
{
    [Required(ErrorMessage = "El usuario es obligatorio.")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "El usuario debe tener entre 3 y 50 caracteres.")]
    [RegularExpression(@"^[a-zA-Z0-9._-]+$", ErrorMessage = "El usuario solo admite letras, números, punto, guion y guion bajo.")]
    public string NombreUsuario { get; set; } = "";

    [StringLength(100)]
    public string? NombreCompleto { get; set; }

    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    public string Clave { get; set; } = "";

    [Required(ErrorMessage = "El rol es obligatorio.")]
    public string Rol { get; set; } = "";
}

public class UsuarioEditarDto
{
    [StringLength(100)]
    public string? NombreCompleto { get; set; }

    [Required(ErrorMessage = "El rol es obligatorio.")]
    public string Rol { get; set; } = "";
}

public class RestablecerClaveDto
{
    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    public string Clave { get; set; } = "";
}

// ------------------------- Series y configuración -------------------------
public record SerieDto(short IdSerie, string Ambito, string TipoComprobante, string Serie, int UltimoNumero, string? UltimoCodigo, bool Activo);

public class SerieCrearDto
{
    [Required, RegularExpression("^(VENTA|COMPRA)$", ErrorMessage = "El ámbito debe ser VENTA o COMPRA.")]
    public string Ambito { get; set; } = "VENTA";

    [Required, RegularExpression("^[BF][0-9]{3}$", ErrorMessage = "La serie debe tener el formato B001 o F001.")]
    public string Serie { get; set; } = "";
}

public class ConfiguracionDto
{
    [Range(0, 100, ErrorMessage = "El IGV debe estar entre 0 y 100.")]
    public decimal Igv { get; set; }

    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(150)]
    public string EmpresaNombre { get; set; } = "";

    [Required(ErrorMessage = "El RUC de la empresa es obligatorio.")]
    public string EmpresaRuc { get; set; } = "";

    [StringLength(200)]
    public string EmpresaDireccion { get; set; } = "";

    [StringLength(20)]
    public string EmpresaTelefono { get; set; } = "";
}
