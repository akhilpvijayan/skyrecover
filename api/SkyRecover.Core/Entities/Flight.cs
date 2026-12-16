using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Entities;

public class Flight
{
    public int Id { get; set; }
    public string FlightNumber { get; set; } = string.Empty;
    public string Origin { get; set; } = string.Empty;
    public string Destination { get; set; } = string.Empty;
    public DateTimeOffset ScheduledDeparture { get; set; }
    public DateTimeOffset ScheduledArrival { get; set; }
    public int SeatCapacity { get; set; }
    public int BookedSeats { get; set; }
    public FlightStatus Status { get; set; } = FlightStatus.Scheduled;

    public int AvailableSeats => Math.Max(0, SeatCapacity - BookedSeats);

    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
    public ICollection<Disruption> Disruptions { get; set; } = new List<Disruption>();
}
