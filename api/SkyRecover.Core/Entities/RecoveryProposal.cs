using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Entities;

public class RecoveryProposal
{
    public int Id { get; set; }
    public int DisruptionId { get; set; }
    public Disruption? Disruption { get; set; }
    public int BookingId { get; set; }
    public Booking? Booking { get; set; }
    public int? NewFlightId { get; set; }
    public Flight? NewFlight { get; set; }
    public bool HotelProvided { get; set; }
    public bool MealProvided { get; set; }
    public int PriorityScore { get; set; }
    public string PriorityLabel { get; set; } = "Standard";
    public List<string> Reasons { get; set; } = new();
    public string Explanation { get; set; } = string.Empty;
    public string PassengerMessage { get; set; } = string.Empty;
    public ProposalStatus Status { get; set; } = ProposalStatus.Pending;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
}
