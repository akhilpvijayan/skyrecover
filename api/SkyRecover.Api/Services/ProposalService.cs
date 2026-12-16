using Microsoft.AspNetCore.SignalR;
using SkyRecover.Api.Contracts;
using SkyRecover.Api.Hubs;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Interfaces.Repositories;

namespace SkyRecover.Api.Services;

public interface IProposalService
{
    Task<IReadOnlyList<RecoveryProposalDto>> GetProposalsAsync(int? flightId, int? disruptionId, ProposalStatus? status, CancellationToken ct = default);
    Task<ServiceResult<RecoveryProposalDto>> ApproveAsync(int id, CancellationToken ct = default);
    Task<ServiceResult<RecoveryProposalDto>> RejectAsync(int id, CancellationToken ct = default);
    Task<ApproveAllResponse> ApproveAllAsync(int? flightId, int? disruptionId, CancellationToken ct = default);
}

public class ProposalService(
    IProposalRepository proposalRepository,
    IAuditLogRepository auditLogRepository,
    IHubContext<RecoveryHub> hub) : IProposalService
{
    public async Task<IReadOnlyList<RecoveryProposalDto>> GetProposalsAsync(
        int? flightId,
        int? disruptionId,
        ProposalStatus? status,
        CancellationToken ct = default)
    {
        var items = await proposalRepository.GetProposalsAsync(flightId, disruptionId, status, ct);
        return items.Select(p => MapProposal(p, p.Disruption!.Flight!)).ToList();
    }

    public async Task<ServiceResult<RecoveryProposalDto>> ApproveAsync(int id, CancellationToken ct = default)
    {
        var proposal = await proposalRepository.GetByIdWithDetailsAsync(id, ct);
        if (proposal is null)
        {
            return ServiceResult<RecoveryProposalDto>.NotFound("Proposal not found", $"Proposal with id {id} was not found.");
        }

        if (proposal.Status == ProposalStatus.ManualHandling)
        {
            return ServiceResult<RecoveryProposalDto>.Conflict(
                "Cannot auto-approve manual handling proposal",
                "This proposal has no assigned seat and requires manual agent handling.");
        }

        if (proposal.Status == ProposalStatus.Rejected)
        {
            return ServiceResult<RecoveryProposalDto>.Conflict(
                "Proposal already rejected",
                "A rejected proposal cannot be approved.");
        }

        proposal.Status = ProposalStatus.Approved;
        proposal.ReviewedAt = DateTimeOffset.UtcNow;

        await auditLogRepository.AddAsync(new AuditLog
        {
            EntityType = nameof(RecoveryProposal),
            EntityId = proposal.Id,
            Action = "ApproveProposal",
            Details = $"Approved proposal {proposal.Id} for booking {proposal.Booking?.BookingReference} onto {proposal.NewFlight?.FlightNumber}.",
            Timestamp = DateTimeOffset.UtcNow
        }, ct);

        await UpdateDisruptionStatusAsync(proposal.DisruptionId, ct);
        await proposalRepository.SaveChangesAsync(ct);

        var dto = MapProposal(proposal, proposal.Disruption!.Flight!);
        await hub.Clients.All.SendAsync("ProposalUpdated", dto, ct);

        return ServiceResult<RecoveryProposalDto>.Ok(dto);
    }

    public async Task<ServiceResult<RecoveryProposalDto>> RejectAsync(int id, CancellationToken ct = default)
    {
        var proposal = await proposalRepository.GetByIdWithDetailsAsync(id, ct);
        if (proposal is null)
        {
            return ServiceResult<RecoveryProposalDto>.NotFound("Proposal not found", $"Proposal with id {id} was not found.");
        }

        if (proposal.Status == ProposalStatus.Rejected)
        {
            return ServiceResult<RecoveryProposalDto>.Ok(MapProposal(proposal, proposal.Disruption!.Flight!));
        }

        if (proposal.NewFlight is not null && proposal.NewFlight.BookedSeats > 0)
        {
            proposal.NewFlight.BookedSeats--;
        }

        proposal.Status = ProposalStatus.Rejected;
        proposal.ReviewedAt = DateTimeOffset.UtcNow;

        await auditLogRepository.AddAsync(new AuditLog
        {
            EntityType = nameof(RecoveryProposal),
            EntityId = proposal.Id,
            Action = "RejectProposal",
            Details = $"Rejected proposal {proposal.Id} for booking {proposal.Booking?.BookingReference}; released seat on {proposal.NewFlight?.FlightNumber ?? "N/A"}.",
            Timestamp = DateTimeOffset.UtcNow
        }, ct);

        await UpdateDisruptionStatusAsync(proposal.DisruptionId, ct);
        await proposalRepository.SaveChangesAsync(ct);

        var dto = MapProposal(proposal, proposal.Disruption!.Flight!);
        await hub.Clients.All.SendAsync("ProposalUpdated", dto, ct);

        return ServiceResult<RecoveryProposalDto>.Ok(dto);
    }

    public async Task<ApproveAllResponse> ApproveAllAsync(int? flightId, int? disruptionId, CancellationToken ct = default)
    {
        var pending = await proposalRepository.GetPendingWithDetailsAsync(flightId, disruptionId, ct);
        var now = DateTimeOffset.UtcNow;

        foreach (var proposal in pending)
        {
            proposal.Status = ProposalStatus.Approved;
            proposal.ReviewedAt = now;
        }

        if (pending.Count > 0)
        {
            await auditLogRepository.AddAsync(new AuditLog
            {
                EntityType = nameof(RecoveryProposal),
                EntityId = pending[0].DisruptionId,
                Action = "ApproveAllProposals",
                Details = $"Approved {pending.Count} pending proposals.",
                Timestamp = now
            }, ct);

            foreach (var dId in pending.Select(p => p.DisruptionId).Distinct())
            {
                await UpdateDisruptionStatusAsync(dId, ct);
            }

            await proposalRepository.SaveChangesAsync(ct);
        }

        var dtos = pending
            .OrderByDescending(p => p.PriorityScore)
            .ThenBy(p => p.BookingId)
            .Select(p => MapProposal(p, p.Disruption!.Flight!))
            .ToList();

        var response = new ApproveAllResponse(dtos.Count, dtos);
        if (dtos.Count > 0)
        {
            await hub.Clients.All.SendAsync("ProposalsApprovedAll", response, ct);
        }

        return response;
    }

    private async Task UpdateDisruptionStatusAsync(int disruptionId, CancellationToken ct)
    {
        var disruption = await proposalRepository.GetDisruptionByIdAsync(disruptionId, ct);
        if (disruption is null) return;

        var hasOpenWork = await proposalRepository.HasOpenProposalsAsync(disruptionId, ct);
        disruption.Status = hasOpenWork ? DisruptionStatus.InProgress : DisruptionStatus.Resolved;
    }

    internal static RecoveryProposalDto MapProposal(RecoveryProposal p, Flight originalFlight)
    {
        var booking = p.Booking!;
        var passenger = booking.Passenger!;
        return new RecoveryProposalDto(
            p.Id,
            p.DisruptionId,
            originalFlight.Id,
            originalFlight.FlightNumber,
            booking.Id,
            booking.BookingReference,
            passenger.FullName,
            passenger.Language,
            passenger.LoyaltyTier,
            passenger.NeedsAssistance,
            passenger.UnaccompaniedMinor,
            booking.OnwardConnectionMinutes,
            p.NewFlightId,
            p.NewFlight?.FlightNumber,
            p.NewFlight?.ScheduledDeparture,
            p.HotelProvided,
            p.MealProvided,
            p.PriorityScore,
            p.PriorityLabel,
            p.Reasons,
            p.Explanation,
            p.PassengerMessage,
            p.Status,
            p.CreatedAt,
            p.ReviewedAt);
    }
}
