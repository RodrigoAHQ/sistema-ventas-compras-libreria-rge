using LibreriaRGE.Api.Common;

namespace LibreriaRGE.Api.Tests;

/// <summary>Pruebas unitarias (sin base de datos) de las reglas de documentos e IGV.</summary>
public class ReglasTests
{
    [Theory]
    [InlineData("20999000011", true)]   // RUC sintético con dígito verificador correcto
    [InlineData("20999000012", false)]  // dígito verificador incorrecto
    [InlineData("30999000011", false)]  // prefijo no permitido
    [InlineData("2099900001", false)]   // 10 dígitos
    [InlineData("2099900001A", false)]  // no numérico
    public void Ruc_se_valida_con_digito_verificador(string ruc, bool esperado) =>
        Assert.Equal(esperado, Documentos.RucValido(ruc));

    [Theory]
    [InlineData("12345678", true)]
    [InlineData("1234567", false)]
    [InlineData("1234567A", false)]
    public void Dni_debe_tener_8_digitos(string dni, bool esperado) =>
        Assert.Equal(esperado, Documentos.DniValido(dni));

    [Fact]
    public void Igv_se_desglosa_del_precio_con_igv_incluido()
    {
        var (subtotal, igv, total) = Montos.Calcular([(16.50m, true), (0.20m, true)], 18m);

        Assert.Equal(16.70m, total);
        Assert.Equal(14.15m, subtotal);
        Assert.Equal(2.55m, igv);
        Assert.Equal(total, subtotal + igv);
    }

    [Fact]
    public void Items_no_afectos_no_generan_igv()
    {
        var (subtotal, igv, total) = Montos.Calcular([(10m, false), (11.80m, true)], 18m);

        Assert.Equal(21.80m, total);
        Assert.Equal(1.80m, igv);   // solo del ítem afecto: 11.80 = 10.00 + 1.80
        Assert.Equal(20.00m, subtotal);
    }

    [Fact]
    public void Igv_configurable_se_respeta()
    {
        var (_, igv, total) = Montos.Calcular([(110m, true)], 10m);
        Assert.Equal(110m, total);
        Assert.Equal(10m, igv);
    }
}
