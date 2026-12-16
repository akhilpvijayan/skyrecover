using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;
using SkyRecover.Core.Services;

namespace SkyRecover.Tests;

public class PriorityCalculatorTests
{
    [Fact]
    public void UnaccompaniedMinor_OutranksNeedsAssistanceAndTightConnectionAndPlatinum()
    {
        var um = new Passenger { UnaccompaniedMinor = true, LoyaltyTier = LoyaltyTier.Standard };
        var umBooking = new Booking { Passenger = um, OnwardConnectionMinutes = null };

        var vipAssist = new Passenger { NeedsAssistance = true, LoyaltyTier = LoyaltyTier.Platinum };
        var vipBooking = new Booking { Passenger = vipAssist, OnwardConnectionMinutes = 40 };

        var umResult = PriorityCalculator.Calculate(um, umBooking);
        var vipResult = PriorityCalculator.Calculate(vipAssist, vipBooking);

        Assert.True(umResult.Score > vipResult.Score);
        Assert.Equal("Critical", umResult.Label);
    }

    [Fact]
    public void NeedsAssistance_OutranksTightConnectionAndPlatinum()
    {
        var assist = new Passenger { NeedsAssistance = true, LoyaltyTier = LoyaltyTier.Standard };
        var assistBooking = new Booking { Passenger = assist };

        var tightPlatinum = new Passenger { LoyaltyTier = LoyaltyTier.Platinum };
        var tightBooking = new Booking { Passenger = tightPlatinum, OnwardConnectionMinutes = 45 };

        var assistResult = PriorityCalculator.Calculate(assist, assistBooking);
        var tightResult = PriorityCalculator.Calculate(tightPlatinum, tightBooking);

        Assert.True(assistResult.Score > tightResult.Score);
        Assert.Equal("High", assistResult.Label);
    }

    [Fact]
    public void TightConnection_AppliesAtOrBelow90Minutes_AndNotAbove()
    {
        var passenger = new Passenger { LoyaltyTier = LoyaltyTier.Standard };

        var atThreshold = PriorityCalculator.Calculate(passenger, new Booking { OnwardConnectionMinutes = 90 });
        var aboveThreshold = PriorityCalculator.Calculate(passenger, new Booking { OnwardConnectionMinutes = 91 });

        Assert.Equal(250, atThreshold.Score);
        Assert.Equal("Medium", atThreshold.Label);
        Assert.Equal(0, aboveThreshold.Score);
        Assert.Equal("Standard", aboveThreshold.Label);
    }

    [Fact]
    public void LoyaltyTiers_OrderCorrectly()
    {
        var booking = new Booking();

        var platinum = PriorityCalculator.Calculate(new Passenger { LoyaltyTier = LoyaltyTier.Platinum }, booking);
        var gold = PriorityCalculator.Calculate(new Passenger { LoyaltyTier = LoyaltyTier.Gold }, booking);
        var silver = PriorityCalculator.Calculate(new Passenger { LoyaltyTier = LoyaltyTier.Silver }, booking);
        var standard = PriorityCalculator.Calculate(new Passenger { LoyaltyTier = LoyaltyTier.Standard }, booking);

        Assert.True(platinum.Score > gold.Score);
        Assert.True(gold.Score > silver.Score);
        Assert.True(silver.Score > standard.Score);
    }
}
