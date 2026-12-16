using SkyRecover.Core.Entities;
using SkyRecover.Core.Interfaces;
using SkyRecover.Core.Interfaces.Repositories;

namespace SkyRecover.Infrastructure.Services;

public class KeywordPolicySearch(IPolicyRepository policyRepository) : IPolicySearch
{
    public async Task<IReadOnlyList<PolicyClause>> SearchAsync(
        string query,
        int maxResults = 5,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(query) || maxResults <= 0)
        {
            return [];
        }

        var terms = query
            .Split([' ', ',', '.', ';', ':', '-', '/'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(t => t.Length >= 2)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (terms.Length == 0)
        {
            return [];
        }

        var clauses = await policyRepository.GetCurrentClausesAsync(cancellationToken);

        return clauses
            .Select(c => new
            {
                Clause = c,
                Score = terms.Sum(term =>
                    (c.Code.Contains(term, StringComparison.OrdinalIgnoreCase) ? 3 : 0) +
                    (c.Title.Contains(term, StringComparison.OrdinalIgnoreCase) ? 2 : 0) +
                    (c.Text.Contains(term, StringComparison.OrdinalIgnoreCase) ? 1 : 0))
            })
            .Where(x => x.Score > 0)
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Clause.Code)
            .Take(maxResults)
            .Select(x => x.Clause)
            .ToList();
    }
}
