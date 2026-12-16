using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Services;

namespace SkyRecover.Tests;

public class RecoveryPlannerTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 12, 17, 8, 0, 0, TimeSpan.FromHours(4));

    [Fact]
    public void GenerateProposals_NeverExceedsSeatCapacity_AndMarksOverflowAsManualHandling()
    {
        var cancelled = CreateFlight(1, "EK201", "DXB", "LHR", BaseTime, capacity: 4, booked: 4);
        var alt1 = CreateFlight(2, "EK203", "DXB", "LHR", BaseTime.AddHours(2), capacity: 5, booked: 4); // 1 seat
        var alt2 = CreateFlight(3, "EK205", "DXB", "LHR", BaseTime.AddHours(4), capacity: 5, booked: 4); // 1 seat
        var otherRoute = CreateFlight(4, "EK301", "DXB", "CDG", BaseTime.AddHours(1), capacity: 10, booked: 0);

        var bookings = new List<Booking>
        {
            CreateBooking(1, cancelled, new Passenger { Id = 1, FullName = "Standard Pax", LoyaltyTier = LoyaltyTier.Standard }),
            CreateBooking(2, cancelled, new Passenger { Id = 2, FullName = "Minor Pax", UnaccompaniedMinor = true }),
            CreateBooking(3, cancelled, new Passenger { Id = 3, FullName = "Gold Pax", LoyaltyTier = LoyaltyTier.Gold })
        };

        var disruption = new Disruption { Id = 10, FlightId = cancelled.Id, Reason = "Technical" };
        var planner = new RecoveryPlanner();

        var proposals = planner.GenerateProposals(cancelled, bookings, [cancelled, alt1, alt2, otherRoute], disruption, BaseTime);

        Assert.Equal(3, proposals.Count);

        // Highest priority (Minor) gets earliest flight (EK203)
        Assert.Equal(2, proposals[0].BookingId);
        Assert.Equal(alt1.Id, proposals[0].NewFlightId);
        Assert.Equal(ProposalStatus.Pending, proposals[0].Status);

        // Second priority (Gold) gets second flight (EK205)
        Assert.Equal(3, proposals[1].BookingId);
        Assert.Equal(alt2.Id, proposals[1].NewFlightId);
        Assert.Equal(ProposalStatus.Pending, proposals[1].Status);

        // Third priority (Standard) has no seat -> ManualHandling
        Assert.Equal(1, proposals[2].BookingId);
        Assert.Null(proposals[2].NewFlightId);
        Assert.Equal(ProposalStatus.ManualHandling, proposals[2].Status);
        Assert.False(proposals[2].MealProvided);
        Assert.False(proposals[2].HotelProvided);
    }

    [Theory]
    [InlineData(179, false, false)] // 2h 59m -> no meal, no hotel
    [InlineData(180, true, false)]  // 3h 00m -> meal, no hotel
    [InlineData(479, true, false)]  // 7h 59m -> meal, no hotel
    [InlineData(480, true, true)]   // 8h 00m -> meal + hotel
    public void GenerateProposals_AppliesMealAndHotelThresholdsAccurately(
        int delayMinutes,
        bool expectedMeal,
        bool expectedHotel)
    {
        var cancelled = CreateFlight(1, "EK201", "DXB", "LHR", BaseTime, capacity: 2, booked: 1);
        var alt = CreateFlight(2, "EK209", "DXB", "LHR", BaseTime.AddMinutes(delayMinutes), capacity: 5, booked: 0);
        var booking = CreateBooking(1, cancelled, new Passenger { Id = 1, FullName = "Test Pax" });
        var disruption = new Disruption { Id = 1, FlightId = cancelled.Id, Reason = "Weather" };

        var proposals = new RecoveryPlanner().GenerateProposals(cancelled, [booking], [cancelled, alt], disruption, BaseTime);

        var proposal = Assert.Single(proposals);
        Assert.Equal(expectedMeal, proposal.MealProvided);
        Assert.Equal(expectedHotel, proposal.HotelProvided);
        Assert.NotEmpty(proposal.Reasons);
    }

    [Fact]
    public void GenerateProposals_RecordsReadableReasonsForEveryProposal()
    {
        var cancelled = CreateFlight(1, "EK201", "DXB", "LHR", BaseTime, capacity: 2, booked: 2);
        var alt = CreateFlight(2, "EK207", "DXB", "LHR", BaseTime.AddHours(9), capacity: 2, booked: 1);

        var bookings = new List<Booking>
        {
            CreateBooking(1, cancelled, new Passenger { Id = 1, FullName = "Assist Pax", NeedsAssistance = true }),
            CreateBooking(2, cancelled, new Passenger { Id = 2, FullName = "Overflow Pax" })
        };

        var disruption = new Disruption { Id = 1, FlightId = cancelled.Id, Reason = "Crew" };
        var proposals = new RecoveryPlanner().GenerateProposals(cancelled, bookings, [cancelled, alt], disruption, BaseTime);

        Assert.All(proposals, p =>
        {
            Assert.NotEmpty(p.Reasons);
            Assert.All(p.Reasons, r => Assert.False(string.IsNullOrWhiteSpace(r)));
        });
    }

    private static Flight CreateFlight(int id, string number, string origin, string dest, DateTimeOffset dep, int capacity, int booked) =>
        new()
        {
            Id = id,
            FlightNumber = number,
            Origin = origin,
            Destination = dest,
            ScheduledDeparture = dep,
            ScheduledArrival = dep.AddHours(7),
            SeatCapacity = capacity,
            BookedSeats = booked,
            Status = FlightStatus.Scheduled
        };

    private static Booking CreateBooking(int id, Flight flight, Passenger passenger) =>
        new()
        {
            Id = id,
            BookingReference = $"SR{id:0000}",
            FlightId = flight.Id,
            Flight = flight,
            PassengerId = passenger.Id,
            Passenger = passenger,
            SeatNumber = "10A"
        };
}
