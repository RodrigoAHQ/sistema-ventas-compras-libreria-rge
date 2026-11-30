using System.Globalization;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Services;

/// <summary>Lee y guarda los parámetros de la tabla Configuracion (IGV y datos de la librería).</summary>
public class ConfiguracionService(AppDbContext db)
{
    public async Task<decimal> ObtenerIgvAsync()
    {
        var valor = await db.Configuraciones.Where(c => c.Clave == "IGV").Select(c => c.Valor).FirstOrDefaultAsync();
        return decimal.TryParse(valor, NumberStyles.Number, CultureInfo.InvariantCulture, out var igv) ? igv : 18m;
    }

    public async Task<ConfiguracionDto> ObtenerAsync()
    {
        var c = await db.Configuraciones.AsNoTracking().ToDictionaryAsync(x => x.Clave, x => x.Valor);
        return new ConfiguracionDto
        {
            Igv = await ObtenerIgvAsync(),
            EmpresaNombre = c.GetValueOrDefault("EmpresaNombre", ""),
            EmpresaRuc = c.GetValueOrDefault("EmpresaRuc", ""),
            EmpresaDireccion = c.GetValueOrDefault("EmpresaDireccion", ""),
            EmpresaTelefono = c.GetValueOrDefault("EmpresaTelefono", "")
        };
    }

    public async Task GuardarAsync(ConfiguracionDto dto)
    {
        var valores = new Dictionary<string, string>
        {
            ["IGV"] = dto.Igv.ToString(CultureInfo.InvariantCulture),
            ["EmpresaNombre"] = dto.EmpresaNombre.Trim(),
            ["EmpresaRuc"] = dto.EmpresaRuc.Trim(),
            ["EmpresaDireccion"] = dto.EmpresaDireccion.Trim(),
            ["EmpresaTelefono"] = dto.EmpresaTelefono.Trim()
        };
        var existentes = await db.Configuraciones.ToDictionaryAsync(x => x.Clave);
        foreach (var (clave, valor) in valores)
        {
            if (existentes.TryGetValue(clave, out var fila)) fila.Valor = valor;
            else db.Configuraciones.Add(new Configuracion { Clave = clave, Valor = valor });
        }
        await db.SaveChangesAsync();
    }
}
