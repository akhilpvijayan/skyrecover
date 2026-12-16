namespace SkyRecover.Core.Entities;

public class Booking
{
    public int Id { get; set; }
    public string BookingReference { get; set; } = string.Empty;
    public int FlightId { get; set; }
    public Flight? Flight { get; set; }
    public int PassengerId { get; set; }
    public Passenger? Passenger { get; set; }
    public string SeatNumber { get; set; } = string.Empty;
    public int? OnwardConnectionMinutes { get; set; }
    public string? OnwardFlightNumber { get; set; }
}
