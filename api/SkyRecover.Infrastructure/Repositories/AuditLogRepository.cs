using SkyRecover.Core.Entities;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Infrastructure.Data;

namespace SkyRecover.Infrastructure.Repositories;

public class AuditLogRepository(SkyRecoverDbContext db) : IAuditLogRepository
{
    public async Task AddAsync(AuditLog log, CancellationToken ct = default) =>
        await db.AuditLogs.AddAsync(log, ct);
}
