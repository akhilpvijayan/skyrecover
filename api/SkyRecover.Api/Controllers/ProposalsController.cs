using Microsoft.AspNetCore.Mvc;
using SkyRecover.Api.Contracts;
using SkyRecover.Api.Services;
using SkyRecover.Core.Enums;

namespace SkyRecover.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProposalsController(IProposalService proposalService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<RecoveryProposalDto>>> GetProposals(
        [FromQuery] int? flightId,
        [FromQuery] int? disruptionId,
        [FromQuery] ProposalStatus? status,
        CancellationToken ct) =>
        Ok(await proposalService.GetProposalsAsync(flightId, disruptionId, status, ct));

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<RecoveryProposalDto>> Approve(int id, CancellationToken ct)
    {
        var result = await proposalService.ApproveAsync(id, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpPost("{id:int}/reject")]
    public async Task<ActionResult<RecoveryProposalDto>> Reject(int id, CancellationToken ct)
    {
        var result = await proposalService.RejectAsync(id, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpPost("approve-all")]
    public async Task<ActionResult<ApproveAllResponse>> ApproveAll(
        [FromBody] ApproveAllRequest? request,
        CancellationToken ct) =>
        Ok(await proposalService.ApproveAllAsync(request?.FlightId, request?.DisruptionId, ct));
}
