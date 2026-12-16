using SkyRecover.Core.Entities;

namespace SkyRecover.Core.Interfaces;

/// <summary>
/// Searches policy clauses for a given query.
/// Default implementation uses keyword matching; replace with vector similarity search later.
/// </summary>
public interface IPolicySearch
{
    Task<IReadOnlyList<PolicyClause>> SearchAsync(
        string query,
        int maxResults = 5,
        CancellationToken cancellationToken = default);
}
