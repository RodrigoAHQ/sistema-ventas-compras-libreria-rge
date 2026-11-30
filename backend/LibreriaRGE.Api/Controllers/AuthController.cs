using LibreriaRGE.Api.Common;
using LibreriaRGE.Api.Dtos;
using LibreriaRGE.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LibreriaRGE.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AuthService auth) : ControllerBase
{
    /// <summary>Inicia sesión y devuelve un JWT válido por 8 horas.</summary>
    [HttpPost("login"), AllowAnonymous]
    public Task<LoginRespuestaDto> Login(LoginDto dto) => auth.LoginAsync(dto);

    [HttpPost("cambiar-clave"), Authorize]
    public async Task<IActionResult> CambiarClave(CambiarClaveDto dto)
    {
        await auth.CambiarClaveAsync(User.IdUsuario(), dto);
        return NoContent();
    }
}
