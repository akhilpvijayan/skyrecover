using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Services;

namespace SkyRecover.Tests;

public class TemplateProposalExplainerTests
{
    [Fact]
    public async Task ExplainAsync_RebookedWithCare_IncludesFlightMealHotelAndClauses()
    {
        var explainer = new TemplateProposalExplainer();
        var proposal = new RecoveryProposal
        {
            Id = 1,
            BookingId = 10,
            Booking = new Booking
            {
                Id = 10,
                BookingReference = "SR1002",
                Passenger = new Passenger { FullName = "Fatima Al-Mansoor", Language = "ar" }
            },
            NewFlight = new Flight
            {
                FlightNumber = "EK207",
                Origin = "DXB",
                Destination = "LHR",
                ScheduledDeparture = new DateTimeOffset(2026, 12, 17, 17, 0, 0, TimeSpan.FromHours(4))
            },
            MealProvided = true,
            HotelProvided = true,
            PriorityScore = 830,
            PriorityLabel = "High",
            Reasons = ["Priority 830 (High): Needs special assistance (+500)."],
            Status = ProposalStatus.Pending
        };

        var clauses = new List<PolicyClause>
        {
            new() { Code = "DEL-203", Title = "Special Assistance", Text = "..." },
            new() { Code = "HTL-01", Title = "8-Hour Hotel", Text = "..." }
        };

        var result = await explainer.ExplainAsync(proposal, clauses, CancellationToken.None);

        Assert.Contains("EK207", result.Explanation);
        Assert.Contains("DEL-203", result.Explanation);
        Assert.Contains("HTL-01", result.Explanation);
        Assert.Contains("EK207", result.PassengerMessage);
        Assert.Contains("meal voucher", result.PassengerMessage);
        Assert.Contains("hotel accommodation", result.PassengerMessage);
    }

    [Fact]
    public async Task ExplainAsync_ManualHandling_ExplainsEscalation()
    {
        var explainer = new TemplateProposalExplainer();
        var proposal = new RecoveryProposal
        {
            Id = 2,
            BookingId = 11,
            Booking = new Booking
            {
                Id = 11,
                BookingReference = "SR1012",
                Passenger = new Passenger { FullName = "Rohan Kapoor", Language = "en" }
            },
            NewFlight = null,
            PriorityScore = 0,
            PriorityLabel = "Standard",
            Reasons = ["No seats available on any alternative DXB->LHR flight."],
            Status = ProposalStatus.ManualHandling
        };

        var result = await explainer.ExplainAsync(proposal, [], CancellationToken.None);

        Assert.Contains("Manual handling", result.Explanation);
        Assert.Contains("SR1012", result.PassengerMessage);
        Assert.Contains("specialist", result.PassengerMessage);
    }
}
