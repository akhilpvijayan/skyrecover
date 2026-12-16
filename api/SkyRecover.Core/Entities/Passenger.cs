using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Entities;

public class Passenger
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Language { get; set; } = "en";
    public LoyaltyTier LoyaltyTier { get; set; } = LoyaltyTier.Standard;
    public bool NeedsAssistance { get; set; }
    public bool UnaccompaniedMinor { get; set; }

    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
}
