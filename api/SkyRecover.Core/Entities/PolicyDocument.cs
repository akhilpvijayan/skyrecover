namespace SkyRecover.Core.Entities;

public class PolicyDocument
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Version { get; set; } = "1.0";
    public DateOnly EffectiveDate { get; set; }
    public bool IsCurrent { get; set; } = true;
    public string Text { get; set; } = string.Empty;

    public ICollection<PolicyClause> Clauses { get; set; } = new List<PolicyClause>();
}
