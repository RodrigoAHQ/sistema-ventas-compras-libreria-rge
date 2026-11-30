using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Common;

/// <summary>Convierte cualquier excepción en una respuesta ProblemDetails con mensaje en español.</summary>
public class ManejadorErrores(ILogger<ManejadorErrores> log, IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        var sql = ex as SqlException ?? (ex as DbUpdateException)?.InnerException as SqlException;

        var (status, titulo) = ex switch
        {
            ReglaNegocioException r => (r.Status, r.Message),
            _ when sql?.Number is 2601 or 2627 => (409, "Ya existe un registro con ese valor (dato duplicado)."),
            _ when sql?.Number is 547 => (409, "Operación no permitida: los datos no cumplen las reglas o están relacionados con otros registros."),
            _ when sql?.Number is 1205 => (409, "El sistema está ocupado. Intente nuevamente."),
            _ => (500, "Ocurrió un error inesperado. Intente nuevamente.")
        };

        if (status == 500) log.LogError(ex, "Error no controlado");

        ctx.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = ctx,
            Exception = ex,
            ProblemDetails = { Status = status, Title = titulo }
        });
    }
}
