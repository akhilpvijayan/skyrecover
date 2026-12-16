namespace SkyRecover.Core.Enums;

public enum FlightStatus
{
    Scheduled = 0,
    Cancelled = 1,
    Departed = 2
}

public enum LoyaltyTier
{
    Standard = 0,
    Silver = 1,
    Gold = 2,
    Platinum = 3
}

public enum DisruptionStatus
{
    Open = 0,
    InProgress = 1,
    Resolved = 2
}

public enum ProposalStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
    ManualHandling = 3
}
