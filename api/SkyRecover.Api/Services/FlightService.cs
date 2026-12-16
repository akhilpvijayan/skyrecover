using Microsoft.AspNetCore.SignalR;
using SkyRecover.Api.Contracts;
using SkyRecover.Api.Hubs;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Interfaces;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Core.Services;

namespace SkyRecover.Api.Services;

public interface IFlightService
{
    Task<IReadOnlyList<FlightDto>> GetFlightsAsync(CancellationToken ct = default);
    Task<ServiceResult<FlightDto>> GetFlightAsync(int id, CancellationToken ct = default);
    Task<ServiceResult<IReadOnlyList<PassengerBookingDto>>> GetFlightPassengersAsync(int id, CancellationToken ct = default);
    Task<ServiceResult<CancelFlightResponse>> CancelFlightAsync(int id, string? reason, CancellationToken ct = default);
}

public class FlightService(
    IFlightRepository flightRepository,
    IProposalRepository proposalRepository,
    IAuditLogRepository auditLogRepository,
    RecoveryPlanner planner,
    IPolicySearch policySearch,
    IProposalExplainer explainer,
    IHubContext<RecoveryHub> hub) : IFlightService
{
    public async Task<IReadOnlyList<FlightDto>> GetFlightsAsync(CancellationToken ct = default)
    {
        var flights = await flightRepository.GetAllWithBookingsAsync(ct);
        return flights.Select(MapFlight).ToList();
    }

    public async Task<ServiceResult<FlightDto>> GetFlightAsync(int id, CancellationToken ct = default)
    {
        var flight = await flightRepository.GetByIdWithBookingsAsync(id, ct);
        return flight is null
            ? ServiceResult<FlightDto>.NotFound("Flight not found", $"Flight with id {id} was not found.")
            : ServiceResult<FlightDto>.Ok(MapFlight(flight));
    }

    public async Task<ServiceResult<IReadOnlyList<PassengerBookingDto>>> GetFlightPassengersAsync(int id, CancellationToken ct = default)
    {
        if (!await flightRepository.ExistsAsync(id, ct))
        {
            return ServiceResult<IReadOnlyList<PassengerBookingDto>>.NotFound("Flight not found", $"Flight with id {id} was not found.");
        }

        var bookings = await flightRepository.GetPassengersByFlightIdAsync(id, ct);
        var result = bookings.Select(b => new PassengerBookingDto(
            b.Id,
            b.BookingReference,
            b.SeatNumber,
            b.OnwardConnectionMinutes,
            b.OnwardFlightNumber,
            b.PassengerId,
            b.Passenger!.FullName,
            b.Passenger.Email,
            b.Passenger.Phone,
            b.Passenger.Language,
            b.Passenger.LoyaltyTier,
            b.Passenger.NeedsAssistance,
            b.Passenger.UnaccompaniedMinor)).ToList();

        return ServiceResult<IReadOnlyList<PassengerBookingDto>>.Ok(result);
    }

    public async Task<ServiceResult<CancelFlightResponse>> CancelFlightAsync(int id, string? reason, CancellationToken ct = default)
    {
        var flight = await flightRepository.GetByIdWithBookingsAndPassengersAsync(id, ct);
        if (flight is null)
        {
            return ServiceResult<CancelFlightResponse>.NotFound("Flight not found", $"Flight with id {id} was not found.");
        }

        var existingDisruption = await proposalRepository.GetDisruptionByFlightIdWithProposalsAsync(id, ct);
        if (flight.Status == FlightStatus.Cancelled && existingDisruption is not null)
        {
            return ServiceResult<CancelFlightResponse>.Ok(new CancelFlightResponse(
                existingDisruption.Id,
                flight.Id,
                flight.FlightNumber,
                existingDisruption.Reason,
                existingDisruption.Status,
                existingDisruption.DisruptedAt,
                AlreadyCancelled: true,
                existingDisruption.Proposals
                    .OrderByDescending(p => p.PriorityScore)
                    .ThenBy(p => p.BookingId)
                    .Select(p => ProposalService.MapProposal(p, flight))
                    .ToList()));
        }

        var normalizedReason = string.IsNullOrWhiteSpace(reason)
            ? "Operational disruption — flight cancelled"
            : reason.Trim();

        flight.Status = FlightStatus.Cancelled;

        var disruption = new Disruption
        {
            FlightId = flight.Id,
            Flight = flight,
            Reason = normalizedReason,
            DisruptedAt = DateTimeOffset.UtcNow,
            Status = DisruptionStatus.InProgress
        };
        await proposalRepository.AddDisruptionAsync(disruption, ct);

        var allFlights = await flightRepository.GetAllForPlanningAsync(ct);
        var proposals = planner.GenerateProposals(flight, flight.Bookings.ToList(), allFlights, disruption);

        foreach (var proposal in proposals)
        {
            if (proposal.NewFlight is not null)
            {
                proposal.NewFlight.BookedSeats++;
            }

            var clauses = await policySearch.SearchAsync(BuildPolicyQuery(proposal), 4, ct);
            var explained = await explainer.ExplainAsync(proposal, clauses, ct);
            proposal.Explanation = explained.Explanation;
            proposal.PassengerMessage = explained.PassengerMessage;
        }

        await proposalRepository.AddProposalsAsync(proposals, ct);
        await auditLogRepository.AddAsync(new AuditLog
        {
            EntityType = nameof(Flight),
            EntityId = flight.Id,
            Action = "CancelFlight",
            Details = $"Cancelled {flight.FlightNumber}: {normalizedReason}. Generated {proposals.Count} recovery proposals.",
            Timestamp = DateTimeOffset.UtcNow
        }, ct);

        await flightRepository.SaveChangesAsync(ct);

        var response = new CancelFlightResponse(
            disruption.Id,
            flight.Id,
            flight.FlightNumber,
            disruption.Reason,
            disruption.Status,
            disruption.DisruptedAt,
            AlreadyCancelled: false,
            proposals.Select(p => ProposalService.MapProposal(p, flight)).ToList());

        await hub.Clients.All.SendAsync("FlightCancelled", response, ct);

        return ServiceResult<CancelFlightResponse>.Ok(response);
    }

    private static string BuildPolicyQuery(RecoveryProposal proposal)
    {
        var terms = new List<string> { "rebooking", "priority" };
        if (proposal.Booking?.Passenger?.UnaccompaniedMinor == true) terms.Add("unaccompanied minor");
        if (proposal.Booking?.Passenger?.NeedsAssistance == true) terms.Add("assistance");
        if (proposal.MealProvided) terms.Add("meal");
        if (proposal.HotelProvided) terms.Add("hotel");
        if (proposal.Status == ProposalStatus.ManualHandling) terms.Add("manual handling");
        return string.Join(" ", terms);
    }

    private static FlightDto MapFlight(Flight f) => new(
        f.Id,
        f.FlightNumber,
        f.Origin,
        f.Destination,
        f.ScheduledDeparture,
        f.ScheduledArrival,
        f.SeatCapacity,
        f.BookedSeats,
        f.AvailableSeats,
        f.Status,
        f.Bookings.Count);
}
