using SkyRecover.Core.Entities;

namespace SkyRecover.Core.Interfaces.Repositories;

public interface IAuditLogRepository
{
    Task AddAsync(AuditLog log, CancellationToken ct = default);
}
