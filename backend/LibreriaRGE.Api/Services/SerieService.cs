using System.Data;
using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace LibreriaRGE.Api.Services;

/// <summary>
/// Genera el siguiente número de comprobante (B001-000001...) de forma atómica.
///
/// Por qué así: el UPDATE con UPDLOCK bloquea la fila de la serie hasta que termina
/// la transacción de la venta/compra. Si dos usuarios venden a la vez, el segundo
/// espera y recibe el número siguiente: nunca se repite. Como corre dentro de la
/// misma transacción, si la venta falla el número no se consume (no hay huecos).
/// Cuando la serie llega a 999999 se desactiva y se crea la siguiente (B002...).
/// </summary>
public class SerieService(AppDbContext db)
{
    private const string Sql = """
        DECLARE @r TABLE (Serie CHAR(4), Numero INT);

        WITH s AS (
            SELECT TOP (1) Serie, UltimoNumero
            FROM Serie WITH (UPDLOCK, ROWLOCK)
            WHERE Ambito = @ambito AND TipoComprobante = @tipo AND Activo = 1 AND UltimoNumero < 999999
            ORDER BY Serie)
        UPDATE s SET UltimoNumero = UltimoNumero + 1
        OUTPUT inserted.Serie, inserted.UltimoNumero INTO @r;

        IF NOT EXISTS (SELECT 1 FROM @r)
        BEGIN
            UPDATE Serie SET Activo = 0
            WHERE Ambito = @ambito AND TipoComprobante = @tipo AND UltimoNumero >= 999999;

            DECLARE @n INT = (SELECT ISNULL(MAX(CAST(SUBSTRING(Serie, 2, 3) AS INT)), 0) + 1
                              FROM Serie WITH (UPDLOCK, HOLDLOCK)
                              WHERE Ambito = @ambito AND TipoComprobante = @tipo);
            IF @n > 999
                THROW 50001, 'No hay más series disponibles.', 1;

            INSERT INTO Serie (Ambito, TipoComprobante, Serie, UltimoNumero, Activo)
            OUTPUT inserted.Serie, inserted.UltimoNumero INTO @r
            VALUES (@ambito, @tipo, @tipo + RIGHT('00' + CAST(@n AS VARCHAR(3)), 3), 1, 1);
        END

        SELECT Serie, Numero FROM @r;
        """;

    /// <param name="ambito">VENTA o COMPRA</param>
    /// <param name="tipo">B o F</param>
    public async Task<(string Serie, int Numero)> SiguienteAsync(string ambito, string tipo)
    {
        var tx = db.Database.CurrentTransaction
                 ?? throw new InvalidOperationException("SiguienteAsync debe llamarse dentro de una transacción.");

        var conexion = db.Database.GetDbConnection();
        await using var cmd = conexion.CreateCommand();
        cmd.Transaction = tx.GetDbTransaction();
        cmd.CommandText = Sql;
        cmd.Parameters.Add(new SqlParameter("@ambito", SqlDbType.NVarChar, 6) { Value = ambito });
        cmd.Parameters.Add(new SqlParameter("@tipo", SqlDbType.Char, 1) { Value = tipo });

        try
        {
            await using var reader = await cmd.ExecuteReaderAsync();
            await reader.ReadAsync();
            return (reader.GetString(0), reader.GetInt32(1));
        }
        catch (SqlException ex) when (ex.Number == 50001)
        {
            throw new ReglaNegocioException(ex.Message);
        }
    }
}
