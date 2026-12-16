using Microsoft.EntityFrameworkCore;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Infrastructure.Data;

namespace SkyRecover.Infrastructure.Repositories;

public class ProposalRepository(SkyRecoverDbContext db) : IProposalRepository
{
    public async Task<IReadOnlyList<RecoveryProposal>> GetProposalsAsync(
        int? flightId,
        int? disruptionId,
        ProposalStatus? status,
        CancellationToken ct = default)
    {
        var query = db.RecoveryProposals
            .Include(p => p.Disruption!)
                .ThenInclude(d => d.Flight!)
            .Include(p => p.Booking!)
                .ThenInclude(b => b.Passenger!)
            .Include(p => p.NewFlight)
            .AsNoTracking()
            .AsQueryable();

        if (flightId.HasValue)
            query = query.Where(p => p.Disruption!.FlightId == flightId.Value);

        if (disruptionId.HasValue)
            query = query.Where(p => p.DisruptionId == disruptionId.Value);

        if (status.HasValue)
            query = query.Where(p => p.Status == status.Value);

        return await query
            .OrderByDescending(p => p.PriorityScore)
            .ThenBy(p => p.BookingId)
            .ToListAsync(ct);
    }

    public async Task<RecoveryProposal?> GetByIdWithDetailsAsync(int id, CancellationToken ct = default) =>
        await db.RecoveryProposals
            .Include(p => p.Disruption!)
                .ThenInclude(d => d.Flight!)
            .Include(p => p.Booking!)
                .ThenInclude(b => b.Passenger!)
            .Include(p => p.NewFlight)
            .FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<IReadOnlyList<RecoveryProposal>> GetPendingWithDetailsAsync(
        int? flightId,
        int? disruptionId,
        CancellationToken ct = default)
    {
        var query = db.RecoveryProposals
            .Include(p => p.Disruption!)
                .ThenInclude(d => d.Flight!)
            .Include(p => p.Booking!)
                .ThenInclude(b => b.Passenger!)
            .Include(p => p.NewFlight)
            .Where(p => p.Status == ProposalStatus.Pending);

        if (flightId.HasValue)
            query = query.Where(p => p.Disruption!.FlightId == flightId.Value);

        if (disruptionId.HasValue)
            query = query.Where(p => p.DisruptionId == disruptionId.Value);

        return await query.ToListAsync(ct);
    }

    public async Task<Disruption?> GetDisruptionByFlightIdWithProposalsAsync(int flightId, CancellationToken ct = default) =>
        await db.Disruptions
            .Include(d => d.Proposals)
                .ThenInclude(p => p.Booking!)
                    .ThenInclude(b => b.Passenger)
            .Include(d => d.Proposals)
                .ThenInclude(p => p.NewFlight)
            .FirstOrDefaultAsync(d => d.FlightId == flightId, ct);

    public async Task<Disruption?> GetDisruptionByIdAsync(int disruptionId, CancellationToken ct = default) =>
        await db.Disruptions.FindAsync([disruptionId], ct);

    public async Task<bool> HasOpenProposalsAsync(int disruptionId, CancellationToken ct = default) =>
        await db.RecoveryProposals.AnyAsync(
            p => p.DisruptionId == disruptionId &&
                 (p.Status == ProposalStatus.Pending || p.Status == ProposalStatus.ManualHandling),
            ct);

    public async Task AddDisruptionAsync(Disruption disruption, CancellationToken ct = default) =>
        await db.Disruptions.AddAsync(disruption, ct);

    public async Task AddProposalsAsync(IEnumerable<RecoveryProposal> proposals, CancellationToken ct = default) =>
        await db.RecoveryProposals.AddRangeAsync(proposals, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
