using SkyRecover.Core.Entities;

namespace SkyRecover.Core.Interfaces;

public record ProposalExplanationResult(
    string Explanation, string PassengerMessage, List<string>? ClauseCodes = null);

/// <summary>
/// Generates a human-readable internal explanation and passenger notification message for a recovery proposal.
/// Default implementation uses deterministic templates; replace with an LLM implementation later.
/// </summary>
public interface IProposalExplainer
{
    Task<ProposalExplanationResult> ExplainAsync(
        RecoveryProposal proposal,
        IReadOnlyList<PolicyClause> matchingClauses,
        CancellationToken cancellationToken = default);
}
