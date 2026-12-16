using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;

namespace SkyRecover.Core.Services;

public static class PriorityCalculator
{
    public const int TightConnectionThresholdMinutes = 90;

    public record PriorityResult(int Score, string Label, IReadOnlyList<string> Factors);

    public static PriorityResult Calculate(Passenger passenger, Booking booking)
    {
        var score = 0;
        var factors = new List<string>();

        if (passenger.UnaccompaniedMinor)
        {
            score += 1000;
            factors.Add("Unaccompanied minor (+1000)");
        }

        if (passenger.NeedsAssistance)
        {
            score += 500;
            factors.Add("Needs special assistance (+500)");
        }

        if (booking.OnwardConnectionMinutes is int conn && conn <= TightConnectionThresholdMinutes)
        {
            score += 250;
            factors.Add($"Tight onward connection ({conn} min <= {TightConnectionThresholdMinutes} min) (+250)");
        }

        var loyaltyBonus = passenger.LoyaltyTier switch
        {
            LoyaltyTier.Platinum => 120,
            LoyaltyTier.Gold => 80,
            LoyaltyTier.Silver => 40,
            _ => 0
        };

        if (loyaltyBonus > 0)
        {
            score += loyaltyBonus;
            factors.Add($"{passenger.LoyaltyTier} loyalty tier (+{loyaltyBonus})");
        }

        var label = score switch
        {
            >= 1000 => "Critical",
            >= 500 => "High",
            >= 200 => "Medium",
            _ => "Standard"
        };

        if (factors.Count == 0)
        {
            factors.Add("Standard priority");
        }

        return new PriorityResult(score, label, factors);
    }
}

public class RecoveryPlanner
{
    public static readonly TimeSpan MealThreshold = TimeSpan.FromHours(3);
    public static readonly TimeSpan HotelThreshold = TimeSpan.FromHours(8);

    public IReadOnlyList<RecoveryProposal> GenerateProposals(
        Flight cancelledFlight,
        IReadOnlyList<Booking> affectedBookings,
        IReadOnlyList<Flight> allFlights,
        Disruption disruption,
        DateTimeOffset? now = null)
    {
        var timestamp = now ?? DateTimeOffset.UtcNow;

        var candidateFlights = allFlights
            .Where(f =>
                f.Id != cancelledFlight.Id &&
                f.Status == FlightStatus.Scheduled &&
                string.Equals(f.Origin, cancelledFlight.Origin, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(f.Destination, cancelledFlight.Destination, StringComparison.OrdinalIgnoreCase) &&
                f.ScheduledDeparture > cancelledFlight.ScheduledDeparture)
            .OrderBy(f => f.ScheduledDeparture)
            .ToList();

        var remainingSeats = candidateFlights.ToDictionary(f => f.Id, f => f.AvailableSeats);

        var prioritized = affectedBookings
            .Select(b =>
            {
                var passenger = b.Passenger ?? throw new InvalidOperationException($"Booking {b.BookingReference} is missing Passenger.");
                var priority = PriorityCalculator.Calculate(passenger, b);
                return (Booking: b, Passenger: passenger, Priority: priority);
            })
            .OrderByDescending(x => x.Priority.Score)
            .ThenBy(x => x.Booking.Id)
            .ToList();

        var proposals = new List<RecoveryProposal>(prioritized.Count);

        foreach (var item in prioritized)
        {
            var chosenFlight = candidateFlights.FirstOrDefault(f => remainingSeats[f.Id] > 0);
            var reasons = new List<string>
            {
                $"Priority {item.Priority.Score} ({item.Priority.Label}): {string.Join(", ", item.Priority.Factors)}."
            };

            if (chosenFlight is not null)
            {
                remainingSeats[chosenFlight.Id]--;
                var delay = chosenFlight.ScheduledDeparture - cancelledFlight.ScheduledDeparture;
                var meal = delay >= MealThreshold;
                var hotel = delay >= HotelThreshold;

                reasons.Add(
                    $"Rebooked onto {chosenFlight.FlightNumber} ({chosenFlight.Origin}->{chosenFlight.Destination}) departing {FormatDelay(delay)} after {cancelledFlight.FlightNumber}.");

                if (meal)
                {
                    reasons.Add($"Meal voucher included (delay {FormatDelay(delay)} >= 3h).");
                }
                else
                {
                    reasons.Add($"No meal voucher (delay {FormatDelay(delay)} < 3h).");
                }

                if (hotel)
                {
                    reasons.Add($"Hotel accommodation included (delay {FormatDelay(delay)} >= 8h).");
                }

                proposals.Add(new RecoveryProposal
                {
                    DisruptionId = disruption.Id,
                    Disruption = disruption,
                    BookingId = item.Booking.Id,
                    Booking = item.Booking,
                    NewFlightId = chosenFlight.Id,
                    NewFlight = chosenFlight,
                    HotelProvided = hotel,
                    MealProvided = meal,
                    PriorityScore = item.Priority.Score,
                    PriorityLabel = item.Priority.Label,
                    Reasons = reasons,
                    Status = ProposalStatus.Pending,
                    CreatedAt = timestamp
                });
            }
            else
            {
                reasons.Add(
                    $"No seats available on any alternative {cancelledFlight.Origin}->{cancelledFlight.Destination} flight; marked for manual handling.");

                proposals.Add(new RecoveryProposal
                {
                    DisruptionId = disruption.Id,
                    Disruption = disruption,
                    BookingId = item.Booking.Id,
                    Booking = item.Booking,
                    NewFlightId = null,
                    NewFlight = null,
                    HotelProvided = false,
                    MealProvided = false,
                    PriorityScore = item.Priority.Score,
                    PriorityLabel = item.Priority.Label,
                    Reasons = reasons,
                    Status = ProposalStatus.ManualHandling,
                    CreatedAt = timestamp
                });
            }
        }

        return proposals;
    }

    private static string FormatDelay(TimeSpan delay)
    {
        var totalHours = (int)delay.TotalHours;
        return delay.Minutes > 0
            ? $"+{totalHours}h {delay.Minutes}m"
            : $"+{totalHours}h";
    }
}
