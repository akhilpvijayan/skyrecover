using Microsoft.AspNetCore.Mvc;
using SkyRecover.Api.Services;

namespace SkyRecover.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DemoController(IDemoService demoService) : ControllerBase
{
    [HttpPost("reset")]
    public async Task<IActionResult> Reset(CancellationToken ct)
    {
        await demoService.ResetAsync(ct);
        return Ok(new { message = "Demo data reset successfully." });
    }
}
