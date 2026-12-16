using Microsoft.AspNetCore.Mvc;
using SkyRecover.Api.Contracts;
using SkyRecover.Api.Services;

namespace SkyRecover.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PoliciesController(IPolicyService policyService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PolicyDocumentSummaryDto>>> GetPolicies(CancellationToken ct) =>
        Ok(await policyService.GetPoliciesAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PolicyDocumentDetailDto>> GetPolicy(int id, CancellationToken ct)
    {
        var result = await policyService.GetPolicyAsync(id, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpPost]
    public async Task<ActionResult<PolicyDocumentDetailDto>> CreatePolicy(
        [FromBody] CreatePolicyDocumentRequest request,
        CancellationToken ct)
    {
        var result = await policyService.CreatePolicyAsync(request, ct);
        return result.IsSuccess
            ? CreatedAtAction(nameof(GetPolicy), new { id = result.Value!.Id }, result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpGet("search")]
    public async Task<ActionResult<IReadOnlyList<PolicyClauseDto>>> SearchClauses(
        [FromQuery] string q = "",
        [FromQuery] int maxResults = 8,
        CancellationToken ct = default) =>
        Ok(await policyService.SearchClausesAsync(q, maxResults, ct));
}
