using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Interfaces.Repositories;

public interface IProposalRepository
{
    Task<IReadOnlyList<RecoveryProposal>> GetProposalsAsync(
        int? flightId,
        int? disruptionId,
        ProposalStatus? status,
        CancellationToken ct = default);

    Task<RecoveryProposal?> GetByIdWithDetailsAsync(int id, CancellationToken ct = default);
    Task<IReadOnlyList<RecoveryProposal>> GetPendingWithDetailsAsync(int? flightId, int? disruptionId, CancellationToken ct = default);
    Task<Disruption?> GetDisruptionByFlightIdWithProposalsAsync(int flightId, CancellationToken ct = default);
    Task<Disruption?> GetDisruptionByIdAsync(int disruptionId, CancellationToken ct = default);
    Task<bool> HasOpenProposalsAsync(int disruptionId, CancellationToken ct = default);
    Task AddDisruptionAsync(Disruption disruption, CancellationToken ct = default);
    Task AddProposalsAsync(IEnumerable<RecoveryProposal> proposals, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
