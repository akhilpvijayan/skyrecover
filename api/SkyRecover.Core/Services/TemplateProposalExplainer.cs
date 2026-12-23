using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Interfaces;

namespace SkyRecover.Core.Services;

public class TemplateProposalExplainer : IProposalExplainer
{
    public Task<ProposalExplanationResult> ExplainAsync(
        RecoveryProposal proposal,
        IReadOnlyList<PolicyClause> matchingClauses,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var passenger = proposal.Booking?.Passenger;
        var passengerName = passenger?.FullName ?? "Valued Passenger";
        var language = passenger?.Language?.ToLowerInvariant() ?? "en";
        var bookingRef = proposal.Booking?.BookingReference ?? $"#{proposal.BookingId}";

        var clauseCodes = matchingClauses
            .Select(c => c.Code)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        var clauseCodeList = clauseCodes.Count > 0 ? string.Join(", ", clauseCodes) : "None";

        string explanation;
        string message;

        if (proposal.Status == ProposalStatus.ManualHandling || proposal.NewFlight is null)
        {
            explanation =
                $"Manual handling required for {passengerName} ({bookingRef}), priority {proposal.PriorityScore} ({proposal.PriorityLabel}). " +
                $"{string.Join(" ", proposal.Reasons)} Applicable clauses: {clauseCodeList}.";

            message =
                $"{Greeting(language, passengerName)} Your flight has been disrupted and no automated seat is currently available for booking {bookingRef}. " +
                $"A SkyRecover specialist is prioritizing your rebooking and will contact you shortly.";
        }
        else
        {
            var newFlight = proposal.NewFlight;
            var careItems = new List<string>();
            if (proposal.MealProvided) careItems.Add("a complimentary meal voucher");
            if (proposal.HotelProvided) careItems.Add("overnight hotel accommodation with transfers");

            var careText = careItems.Count > 0
                ? $" We have also arranged {string.Join(" and ", careItems)}."
                : string.Empty;

            explanation =
                $"Proposed {newFlight.FlightNumber} ({newFlight.Origin}->{newFlight.Destination}, dep {newFlight.ScheduledDeparture:HH:mm} UTC) " +
                $"for {passengerName} ({bookingRef}), priority {proposal.PriorityScore} ({proposal.PriorityLabel}). " +
                $"{string.Join(" ", proposal.Reasons)} Applicable clauses: {clauseCodeList}.";

            message =
                $"{Greeting(language, passengerName)} For booking {bookingRef}, you have been rebooked onto flight {newFlight.FlightNumber} " +
                $"({newFlight.Origin} to {newFlight.Destination}) departing at {newFlight.ScheduledDeparture:dd MMM HH:mm zzz}.{careText}";
        }

        return Task.FromResult(new ProposalExplanationResult(explanation, message, clauseCodes));
    }

    private static string Greeting(string language, string name) => language switch
    {
        "ar" => $"مرحباً {name}،",
        "fr" => $"Bonjour {name},",
        "es" => $"Hola {name},",
        "de" => $"Guten Tag {name},",
        "hi" => $"नमस्ते {name},",
        _ => $"Dear {name},"
    };
}
