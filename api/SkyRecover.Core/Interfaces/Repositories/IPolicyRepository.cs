using SkyRecover.Core.Entities;

namespace SkyRecover.Core.Interfaces.Repositories;

public interface IPolicyRepository
{
    Task<IReadOnlyList<PolicyDocument>> GetAllWithClausesAsync(CancellationToken ct = default);
    Task<PolicyDocument?> GetByIdWithClausesAsync(int id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string code, string version, CancellationToken ct = default);
    Task<IReadOnlyList<PolicyDocument>> GetCurrentByCodeAsync(string code, CancellationToken ct = default);
    Task<IReadOnlyList<PolicyClause>> GetCurrentClausesAsync(CancellationToken ct = default);
    Task AddAsync(PolicyDocument document, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
