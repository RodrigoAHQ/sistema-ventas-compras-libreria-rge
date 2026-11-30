using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Common;

public static class Roles
{
    public const string Admin = "Administrador";
    public const string Vendedor = "Vendedor";
    public const string Compras = "Compras";

    public const string AdminVendedor = Admin + "," + Vendedor;
    public const string AdminCompras = Admin + "," + Compras;
    public const string Todos = Admin + "," + Vendedor + "," + Compras;

    public static readonly string[] Lista = [Admin, Vendedor, Compras];
}

/// <summary>Error de regla de negocio: se devuelve al cliente como ProblemDetails.</summary>
public class ReglaNegocioException(string mensaje, int status = StatusCodes.Status400BadRequest) : Exception(mensaje)
{
    public int Status { get; } = status;

    public static ReglaNegocioException NoEncontrado(string mensaje) => new(mensaje, StatusCodes.Status404NotFound);
    public static ReglaNegocioException Duplicado(string mensaje) => new(mensaje, StatusCodes.Status409Conflict);
}

public class PaginacionQuery
{
    [Range(1, int.MaxValue, ErrorMessage = "La página debe ser mayor a 0.")]
    public int Pagina { get; set; } = 1;

    [Range(1, 500, ErrorMessage = "El tamaño de página debe estar entre 1 y 500.")]
    public int Tamanio { get; set; } = 10;
}

/// <summary>Filtros comunes de los catálogos.</summary>
public class CatalogoQuery : PaginacionQuery
{
    public string? Buscar { get; set; }
    public bool? Activo { get; set; }
}

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Pagina, int Tamanio);

public record EstadoDto(bool Activo);

public static class Extensiones
{
    public static async Task<PagedResult<T>> PaginarAsync<T>(this IQueryable<T> query, PaginacionQuery p)
    {
        var total = await query.CountAsync();
        var items = await query.Skip((p.Pagina - 1) * p.Tamanio).Take(p.Tamanio).ToListAsync();
        return new PagedResult<T>(items, total, p.Pagina, p.Tamanio);
    }

    public static int IdUsuario(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue("sub") ?? throw new ReglaNegocioException("Sesión inválida.", 401));

    public static string? Limpio(this string? texto) =>
        string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
}

public static class Documentos
{
    public static bool DniValido(string? dni) =>
        dni is { Length: 8 } && dni.All(char.IsAsciiDigit);

    /// <summary>RUC peruano: 11 dígitos, prefijo 10/15/16/17/20 y dígito verificador (módulo 11).</summary>
    public static bool RucValido(string? ruc)
    {
        if (ruc is not { Length: 11 } || !ruc.All(char.IsAsciiDigit)) return false;
        if (ruc[..2] is not ("10" or "15" or "16" or "17" or "20")) return false;

        int[] pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
        var suma = 0;
        for (var i = 0; i < 10; i++) suma += (ruc[i] - '0') * pesos[i];
        var digito = 11 - suma % 11;
        if (digito == 10) digito = 0;
        if (digito == 11) digito = 1;
        return digito == ruc[10] - '0';
    }
}

public static class Montos
{
    /// <summary>
    /// Los precios incluyen IGV. Se desglosa el IGV solo de los ítems afectos.
    /// Devuelve (Subtotal sin IGV, IGV, Total).
    /// </summary>
    public static (decimal Subtotal, decimal Igv, decimal Total) Calcular(
        IEnumerable<(decimal SubTotal, bool AfectoIgv)> items, decimal porcentajeIgv)
    {
        var lista = items.ToList();
        var total = lista.Sum(i => i.SubTotal);
        var afecto = lista.Where(i => i.AfectoIgv).Sum(i => i.SubTotal);
        var baseAfecta = Math.Round(afecto / (1 + porcentajeIgv / 100m), 2);
        var igv = afecto - baseAfecta;
        return (total - igv, igv, total);
    }
}
