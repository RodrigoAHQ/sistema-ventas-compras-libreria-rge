using System.Security.Claims;
using System.Text;
using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Data;
using LibreriaRGE.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace LibreriaRGE.Api.Services;

public class AuthService(AppDbContext db, IConfiguration config)
{
    private const int MaxIntentos = 3;
    private const int MinutosBloqueo = 5;

    public async Task<LoginRespuestaDto> LoginAsync(LoginDto dto)
    {
        var u = await db.Usuarios.FirstOrDefaultAsync(x => x.NombreUsuario == dto.Usuario.Trim());
        if (u is null || !u.Activo)
            throw new ReglaNegocioException("Usuario o contraseña incorrectos.", 401);

        if (u.BloqueadoHasta > DateTime.Now)
        {
            var minutos = Math.Ceiling((u.BloqueadoHasta.Value - DateTime.Now).TotalMinutes);
            throw new ReglaNegocioException($"Cuenta bloqueada. Intente nuevamente en {minutos} minuto(s).", 401);
        }

        if (!ClaveCorrecta(dto.Clave, u.Clave))
        {
            u.IntentosFallidos++;
            string mensaje;
            if (u.IntentosFallidos >= MaxIntentos)
            {
                u.IntentosFallidos = 0;
                u.BloqueadoHasta = DateTime.Now.AddMinutes(MinutosBloqueo);
                mensaje = $"Demasiados intentos fallidos. Cuenta bloqueada por {MinutosBloqueo} minutos.";
            }
            else
            {
                mensaje = $"Usuario o contraseña incorrectos. Intento {u.IntentosFallidos}/{MaxIntentos}.";
            }
            await db.SaveChangesAsync();
            throw new ReglaNegocioException(mensaje, 401);
        }

        u.IntentosFallidos = 0;
        u.BloqueadoHasta = null;
        // Usuarios migrados del sistema anterior tienen la clave en texto plano:
        // se convierte a BCrypt en su primer ingreso correcto.
        if (!EsHash(u.Clave)) u.Clave = Hash(dto.Clave);
        await db.SaveChangesAsync();

        var horas = config.GetValue("Jwt:HorasExpiracion", 8);
        var expira = DateTime.UtcNow.AddHours(horas);
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = config["Jwt:Emisor"],
            Audience = config["Jwt:Audiencia"],
            Expires = expira,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Clave"]!)),
                SecurityAlgorithms.HmacSha256),
            Subject = new ClaimsIdentity(
            [
                new Claim("sub", u.IdUsuario.ToString()),
                new Claim("name", u.NombreUsuario),
                new Claim("role", u.Rol)
            ])
        });

        return new LoginRespuestaDto(token, expira,
            new UsuarioSesionDto(u.IdUsuario, u.NombreUsuario, u.NombreCompleto, u.Rol));
    }

    public async Task CambiarClaveAsync(int idUsuario, CambiarClaveDto dto)
    {
        var u = await db.Usuarios.FindAsync(idUsuario) ?? throw ReglaNegocioException.NoEncontrado("El usuario no existe.");
        if (!ClaveCorrecta(dto.ClaveActual, u.Clave))
            throw new ReglaNegocioException("La contraseña actual no es correcta.");
        u.Clave = Hash(dto.ClaveNueva);
        await db.SaveChangesAsync();
    }

    public static string Hash(string clave) => BCrypt.Net.BCrypt.HashPassword(clave, workFactor: 11);

    private static bool EsHash(string guardada) => guardada.StartsWith("$2");

    private static bool ClaveCorrecta(string clave, string guardada) =>
        EsHash(guardada) ? BCrypt.Net.BCrypt.Verify(clave, guardada) : clave == guardada;
}
