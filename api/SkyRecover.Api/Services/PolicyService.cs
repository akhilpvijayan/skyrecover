using SkyRecover.Api.Contracts;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Interfaces;
using SkyRecover.Core.Interfaces.Repositories;

namespace SkyRecover.Api.Services;

public interface IPolicyService
{
    Task<IReadOnlyList<PolicyDocumentSummaryDto>> GetPoliciesAsync(CancellationToken ct = default);
    Task<ServiceResult<PolicyDocumentDetailDto>> GetPolicyAsync(int id, CancellationToken ct = default);
    Task<ServiceResult<PolicyDocumentDetailDto>> CreatePolicyAsync(CreatePolicyDocumentRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<PolicyClauseDto>> SearchClausesAsync(string query, int maxResults, CancellationToken ct = default);
}

public class PolicyService(
    IPolicyRepository policyRepository,
    IAuditLogRepository auditLogRepository,
    IPolicySearch policySearch) : IPolicyService
{
    public async Task<IReadOnlyList<PolicyDocumentSummaryDto>> GetPoliciesAsync(CancellationToken ct = default)
    {
        var docs = await policyRepository.GetAllWithClausesAsync(ct);
        return docs.Select(d => new PolicyDocumentSummaryDto(
            d.Id,
            d.Code,
            d.Title,
            d.Version,
            d.EffectiveDate,
            d.IsCurrent,
            d.Clauses.Count)).ToList();
    }

    public async Task<ServiceResult<PolicyDocumentDetailDto>> GetPolicyAsync(int id, CancellationToken ct = default)
    {
        var doc = await policyRepository.GetByIdWithClausesAsync(id, ct);
        return doc is null
            ? ServiceResult<PolicyDocumentDetailDto>.NotFound("Policy document not found", $"Policy document with id {id} was not found.")
            : ServiceResult<PolicyDocumentDetailDto>.Ok(MapDetail(doc));
    }

    public async Task<ServiceResult<PolicyDocumentDetailDto>> CreatePolicyAsync(CreatePolicyDocumentRequest request, CancellationToken ct = default)
    {
        if (await policyRepository.ExistsAsync(request.Code, request.Version, ct))
        {
            return ServiceResult<PolicyDocumentDetailDto>.Conflict(
                "Duplicate policy version",
                $"Policy '{request.Code}' version '{request.Version}' already exists.");
        }

        if (request.IsCurrent)
        {
            var previousCurrent = await policyRepository.GetCurrentByCodeAsync(request.Code, ct);
            foreach (var oldDoc in previousCurrent)
            {
                oldDoc.IsCurrent = false;
            }
        }

        var doc = new PolicyDocument
        {
            Code = request.Code.Trim(),
            Title = request.Title.Trim(),
            Version = request.Version.Trim(),
            EffectiveDate = request.EffectiveDate,
            IsCurrent = request.IsCurrent,
            Text = request.Text.Trim(),
            Clauses = request.Clauses.Select(c => new PolicyClause
            {
                Code = c.Code.Trim(),
                Title = c.Title.Trim(),
                Text = c.Text.Trim()
            }).ToList()
        };

        await policyRepository.AddAsync(doc, ct);
        await auditLogRepository.AddAsync(new AuditLog
        {
            EntityType = nameof(PolicyDocument),
            EntityId = 0,
            Action = "CreatePolicyDocument",
            Details = $"Added policy {doc.Code} v{doc.Version} with {doc.Clauses.Count} clauses.",
            Timestamp = DateTimeOffset.UtcNow
        }, ct);

        await policyRepository.SaveChangesAsync(ct);

        return ServiceResult<PolicyDocumentDetailDto>.Ok(MapDetail(doc));
    }

    public async Task<IReadOnlyList<PolicyClauseDto>> SearchClausesAsync(string query, int maxResults, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(query))
        {
            return [];
        }

        var clamped = Math.Clamp(maxResults, 1, 50);
        var clauses = await policySearch.SearchAsync(query, clamped, ct);

        return clauses.Select(c => new PolicyClauseDto(
            c.Id,
            c.PolicyDocumentId,
            c.PolicyDocument?.Code ?? string.Empty,
            c.PolicyDocument?.Title ?? string.Empty,
            c.PolicyDocument?.Version ?? string.Empty,
            c.Code,
            c.Title,
            c.Text)).ToList();
    }

    private static PolicyDocumentDetailDto MapDetail(PolicyDocument d) => new(
        d.Id,
        d.Code,
        d.Title,
        d.Version,
        d.EffectiveDate,
        d.IsCurrent,
        d.Text,
        d.Clauses.OrderBy(c => c.Code).Select(c => new PolicyClauseDto(
            c.Id,
            d.Id,
            d.Code,
            d.Title,
            d.Version,
            c.Code,
            c.Title,
            c.Text)).ToList());
}
