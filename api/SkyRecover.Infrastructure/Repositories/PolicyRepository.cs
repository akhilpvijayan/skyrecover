using Microsoft.EntityFrameworkCore;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Infrastructure.Data;

namespace SkyRecover.Infrastructure.Repositories;

public class PolicyRepository(SkyRecoverDbContext db) : IPolicyRepository
{
    public async Task<IReadOnlyList<PolicyDocument>> GetAllWithClausesAsync(CancellationToken ct = default) =>
        await db.PolicyDocuments
            .Include(d => d.Clauses)
            .OrderBy(d => d.Code)
            .ThenByDescending(d => d.Version)
            .AsNoTracking()
            .ToListAsync(ct);

    public async Task<PolicyDocument?> GetByIdWithClausesAsync(int id, CancellationToken ct = default) =>
        await db.PolicyDocuments
            .Include(d => d.Clauses)
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == id, ct);

    public async Task<bool> ExistsAsync(string code, string version, CancellationToken ct = default) =>
        await db.PolicyDocuments.AnyAsync(d => d.Code == code && d.Version == version, ct);

    public async Task<IReadOnlyList<PolicyDocument>> GetCurrentByCodeAsync(string code, CancellationToken ct = default) =>
        await db.PolicyDocuments
            .Where(d => d.Code == code && d.IsCurrent)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<PolicyClause>> GetCurrentClausesAsync(CancellationToken ct = default) =>
        await db.PolicyClauses
            .Include(c => c.PolicyDocument)
            .Where(c => c.PolicyDocument != null && c.PolicyDocument.IsCurrent)
            .AsNoTracking()
            .ToListAsync(ct);

    public async Task AddAsync(PolicyDocument document, CancellationToken ct = default) =>
        await db.PolicyDocuments.AddAsync(document, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
