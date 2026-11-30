using System.ComponentModel.DataAnnotations;

namespace LibreriaRGE.Api.Dtos;

public record ClienteDto(int IdCliente, string TipoDocumento, string NumeroDocumento, string Nombre,
    string? Direccion, string? Telefono, bool Activo);

public class ClienteGuardarDto
{
    [Required, RegularExpression("^(DNI|RUC)$", ErrorMessage = "El tipo de documento debe ser DNI o RUC.")]
    public string TipoDocumento { get; set; } = "DNI";

    [Required(ErrorMessage = "El número de documento es obligatorio.")]
    public string NumeroDocumento { get; set; } = "";

    [Required(ErrorMessage = "El nombre o razón social es obligatorio.")]
    [StringLength(150, MinimumLength = 3, ErrorMessage = "El nombre debe tener entre 3 y 150 caracteres.")]
    public string Nombre { get; set; } = "";

    [StringLength(200)]
    public string? Direccion { get; set; }

    [StringLength(20)]
    public string? Telefono { get; set; }
}

public record ProveedorDto(int IdProveedor, string Ruc, string RazonSocial, string? Telefono, string? Direccion, bool Activo);

public class ProveedorGuardarDto
{
    [Required(ErrorMessage = "El RUC es obligatorio.")]
    public string Ruc { get; set; } = "";

    [Required(ErrorMessage = "La razón social es obligatoria.")]
    [StringLength(150, MinimumLength = 3, ErrorMessage = "La razón social debe tener entre 3 y 150 caracteres.")]
    public string RazonSocial { get; set; } = "";

    [StringLength(20)]
    public string? Telefono { get; set; }

    [StringLength(200)]
    public string? Direccion { get; set; }
}
