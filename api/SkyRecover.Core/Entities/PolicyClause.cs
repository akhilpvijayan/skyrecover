namespace SkyRecover.Core.Entities;

public class PolicyClause
{
    public int Id { get; set; }
    public int PolicyDocumentId { get; set; }
    public PolicyDocument? PolicyDocument { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
}
