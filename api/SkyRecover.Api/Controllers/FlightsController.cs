using Microsoft.AspNetCore.Mvc;
using SkyRecover.Api.Contracts;
using SkyRecover.Api.Services;

namespace SkyRecover.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FlightsController(IFlightService flightService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<FlightDto>>> GetFlights(CancellationToken ct) =>
        Ok(await flightService.GetFlightsAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FlightDto>> GetFlight(int id, CancellationToken ct)
    {
        var result = await flightService.GetFlightAsync(id, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpGet("{id:int}/passengers")]
    public async Task<ActionResult<IReadOnlyList<PassengerBookingDto>>> GetFlightPassengers(int id, CancellationToken ct)
    {
        var result = await flightService.GetFlightPassengersAsync(id, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult<CancelFlightResponse>> CancelFlight(
        int id,
        [FromBody] CancelFlightRequest? request,
        CancellationToken ct)
    {
        var result = await flightService.CancelFlightAsync(id, request?.Reason, ct);
        return result.IsSuccess
            ? Ok(result.Value)
            : Problem(title: result.Error!.Title, detail: result.Error.Detail, statusCode: result.Error.StatusCode);
    }
}
