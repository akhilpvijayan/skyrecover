using System.ComponentModel.DataAnnotations;
using SkyRecover.Core.Enums;

namespace SkyRecover.Api.Contracts;

public record FlightDto(
    int Id,
    string FlightNumber,
    string Origin,
    string Destination,
    DateTimeOffset ScheduledDeparture,
    DateTimeOffset ScheduledArrival,
    int SeatCapacity,
    int BookedSeats,
    int AvailableSeats,
    FlightStatus Status,
    int PassengerCount);

public record PassengerBookingDto(
    int BookingId,
    string BookingReference,
    string SeatNumber,
    int? OnwardConnectionMinutes,
    string? OnwardFlightNumber,
    int PassengerId,
    string FullName,
    string Email,
    string Phone,
    string Language,
    LoyaltyTier LoyaltyTier,
    bool NeedsAssistance,
    bool UnaccompaniedMinor);

public record CancelFlightRequest(
    [StringLength(500)] string? Reason);

public record CancelFlightResponse(
    int DisruptionId,
    int FlightId,
    string FlightNumber,
    string Reason,
    DisruptionStatus Status,
    DateTimeOffset DisruptedAt,
    bool AlreadyCancelled,
    IReadOnlyList<RecoveryProposalDto> Proposals);

public record RecoveryProposalDto(
    int Id,
    int DisruptionId,
    int OriginalFlightId,
    string OriginalFlightNumber,
    int BookingId,
    string BookingReference,
    string PassengerName,
    string Language,
    LoyaltyTier LoyaltyTier,
    bool NeedsAssistance,
    bool UnaccompaniedMinor,
    int? OnwardConnectionMinutes,
    int? NewFlightId,
    string? NewFlightNumber,
    DateTimeOffset? NewDeparture,
    bool HotelProvided,
    bool MealProvided,
    int PriorityScore,
    string PriorityLabel,
    IReadOnlyList<string> Reasons,
    string Explanation,
    string PassengerMessage,
    ProposalStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ReviewedAt);

public record ApproveAllRequest(
    int? FlightId,
    int? DisruptionId);

public record ApproveAllResponse(
    int ApprovedCount,
    IReadOnlyList<RecoveryProposalDto> Proposals);

public record PolicyDocumentSummaryDto(
    int Id,
    string Code,
    string Title,
    string Version,
    DateOnly EffectiveDate,
    bool IsCurrent,
    int ClauseCount);

public record PolicyClauseDto(
    int Id,
    int PolicyDocumentId,
    string DocumentCode,
    string DocumentTitle,
    string DocumentVersion,
    string Code,
    string Title,
    string Text);

public record PolicyDocumentDetailDto(
    int Id,
    string Code,
    string Title,
    string Version,
    DateOnly EffectiveDate,
    bool IsCurrent,
    string Text,
    IReadOnlyList<PolicyClauseDto> Clauses);

public record CreatePolicyClauseRequest(
    [Required, StringLength(32)] string Code,
    [Required, StringLength(200)] string Title,
    [Required, StringLength(2000)] string Text);

public record CreatePolicyDocumentRequest(
    [Required, StringLength(32)] string Code,
    [Required, StringLength(200)] string Title,
    [Required, StringLength(20)] string Version,
    DateOnly EffectiveDate,
    bool IsCurrent,
    [Required, StringLength(4000)] string Text,
    [MinLength(1)] IReadOnlyList<CreatePolicyClauseRequest> Clauses);
