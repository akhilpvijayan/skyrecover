using Microsoft.AspNetCore.SignalR;
using SkyRecover.Api.Hubs;
using SkyRecover.Infrastructure.Data;
using SkyRecover.Infrastructure.Services;

namespace SkyRecover.Api.Services;

public interface IDemoService
{
    Task ResetAsync(CancellationToken ct = default);
}

public class DemoService(
    SkyRecoverDbContext db,
    PolicyIndexer policyIndexer,
    IHubContext<RecoveryHub> hub) : IDemoService
{
    public async Task ResetAsync(CancellationToken ct = default)
    {
        await SeedData.ResetAndSeedAsync(db, ct);
        await policyIndexer.ReindexAsync(ct);
        await hub.Clients.All.SendAsync("DemoReset", ct);
    }
}
