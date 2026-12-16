using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Entities;

public class Disruption
{
    public int Id { get; set; }
    public int FlightId { get; set; }
    public Flight? Flight { get; set; }
    public string Reason { get; set; } = string.Empty;
    public DateTimeOffset DisruptedAt { get; set; }
    public DisruptionStatus Status { get; set; } = DisruptionStatus.Open;

    public ICollection<RecoveryProposal> Proposals { get; set; } = new List<RecoveryProposal>();
}
