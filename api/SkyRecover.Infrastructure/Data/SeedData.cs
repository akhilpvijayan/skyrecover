using Microsoft.EntityFrameworkCore;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Enums;

namespace SkyRecover.Infrastructure.Data;

public static class SeedData
{
    public static async Task EnsureSeededAsync(SkyRecoverDbContext db, CancellationToken cancellationToken = default)
    {
        if (await db.Flights.AnyAsync(cancellationToken))
        {
            return;
        }

        await ResetAndSeedAsync(db, cancellationToken);
    }

    public static async Task ResetAndSeedAsync(SkyRecoverDbContext db, CancellationToken cancellationToken = default)
    {
        // Clear existing data in dependency order
        db.AuditLogs.RemoveRange(db.AuditLogs);
        db.RecoveryProposals.RemoveRange(db.RecoveryProposals);
        db.Disruptions.RemoveRange(db.Disruptions);
        db.Bookings.RemoveRange(db.Bookings);
        db.Passengers.RemoveRange(db.Passengers);
        db.Flights.RemoveRange(db.Flights);
        db.PolicyClauses.RemoveRange(db.PolicyClauses);
        db.PolicyDocuments.RemoveRange(db.PolicyDocuments);
        await db.SaveChangesAsync(cancellationToken);

        // Anchor to today 00:00 UTC + 4h (Dubai GST) so flights are always in the near future
        var dubaiOffset = TimeSpan.FromHours(4);
        var todayDubai = DateTimeOffset.UtcNow.ToOffset(dubaiOffset).Date.AddDays(1);
        var baseMorning = new DateTimeOffset(todayDubai, dubaiOffset).ToUniversalTime();

        var flights = new List<Flight>
        {
            new()
            {
                FlightNumber = "EK201",
                Origin = "DXB",
                Destination = "LHR",
                ScheduledDeparture = baseMorning.AddHours(8),
                ScheduledArrival = baseMorning.AddHours(15).AddMinutes(15),
                SeatCapacity = 12,
                BookedSeats = 12,
                Status = FlightStatus.Scheduled
            },
            new()
            {
                FlightNumber = "EK203",
                Origin = "DXB",
                Destination = "LHR",
                ScheduledDeparture = baseMorning.AddHours(10).AddMinutes(15), // +2h15m from EK201 (no meal, no hotel)
                ScheduledArrival = baseMorning.AddHours(17).AddMinutes(30),
                SeatCapacity = 10,
                BookedSeats = 7, // 3 seats available
                Status = FlightStatus.Scheduled
            },
            new()
            {
                FlightNumber = "EK205",
                Origin = "DXB",
                Destination = "LHR",
                ScheduledDeparture = baseMorning.AddHours(12).AddMinutes(30), // +4h30m from EK201 (meal, no hotel)
                ScheduledArrival = baseMorning.AddHours(19).AddMinutes(45),
                SeatCapacity = 10,
                BookedSeats = 6, // 4 seats available
                Status = FlightStatus.Scheduled
            },
            new()
            {
                FlightNumber = "EK207",
                Origin = "DXB",
                Destination = "LHR",
                ScheduledDeparture = baseMorning.AddHours(17), // +9h00m from EK201 (meal + hotel)
                ScheduledArrival = baseMorning.AddHours(24).AddMinutes(15),
                SeatCapacity = 10,
                BookedSeats = 7, // 3 seats available
                Status = FlightStatus.Scheduled
            },
            new()
            {
                FlightNumber = "EK301",
                Origin = "DXB",
                Destination = "CDG",
                ScheduledDeparture = baseMorning.AddHours(9),
                ScheduledArrival = baseMorning.AddHours(16),
                SeatCapacity = 8,
                BookedSeats = 4, // 4 seats available
                Status = FlightStatus.Scheduled
            },
            new()
            {
                FlightNumber = "EK303",
                Origin = "DXB",
                Destination = "CDG",
                ScheduledDeparture = baseMorning.AddHours(14).AddMinutes(30),
                ScheduledArrival = baseMorning.AddHours(21).AddMinutes(30),
                SeatCapacity = 8,
                BookedSeats = 4, // 4 seats available
                Status = FlightStatus.Scheduled
            }
        };

        db.Flights.AddRange(flights);
        await db.SaveChangesAsync(cancellationToken);

        var passengers = new List<Passenger>
        {
            // 12 passengers on EK201 (DXB -> LHR) showcasing every priority rule & edge case
            new() { FullName = "Leo Vance", Email = "leo.vance@example.com", Phone = "+971-50-1000001", Language = "en", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = true },
            new() { FullName = "Fatima Al-Mansoor", Email = "fatima.m@example.com", Phone = "+971-50-1000002", Language = "ar", LoyaltyTier = LoyaltyTier.Gold, NeedsAssistance = true, UnaccompaniedMinor = false },
            new() { FullName = "Arthur Pendelton", Email = "arthur.p@example.com", Phone = "+44-77-1000003", Language = "en", LoyaltyTier = LoyaltyTier.Platinum, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Priya Nair", Email = "priya.nair@example.com", Phone = "+91-98-1000004", Language = "hi", LoyaltyTier = LoyaltyTier.Silver, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Jean-Luc Moreau", Email = "jl.moreau@example.com", Phone = "+33-60-1000005", Language = "fr", LoyaltyTier = LoyaltyTier.Platinum, NeedsAssistance = true, UnaccompaniedMinor = false },
            new() { FullName = "Sofia Rodriguez", Email = "sofia.r@example.com", Phone = "+34-61-1000006", Language = "es", LoyaltyTier = LoyaltyTier.Gold, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Omar Hassan", Email = "omar.h@example.com", Phone = "+971-52-1000007", Language = "ar", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Clara Weber", Email = "clara.w@example.com", Phone = "+49-17-1000008", Language = "de", LoyaltyTier = LoyaltyTier.Silver, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Maya Chen", Email = "maya.chen@example.com", Phone = "+44-78-1000009", Language = "en", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = true, UnaccompaniedMinor = false },
            new() { FullName = "Tariq Al-Sayed", Email = "tariq.s@example.com", Phone = "+971-55-1000010", Language = "ar", LoyaltyTier = LoyaltyTier.Gold, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Hannah Abbott", Email = "hannah.a@example.com", Phone = "+44-79-1000011", Language = "en", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Rohan Kapoor", Email = "rohan.k@example.com", Phone = "+91-99-1000012", Language = "hi", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = false },

            // 8 passengers on other flights (total = 20)
            new() { FullName = "Amira Haddad", Email = "amira.h@example.com", Phone = "+971-50-2000013", Language = "ar", LoyaltyTier = LoyaltyTier.Platinum, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Lucas Bernard", Email = "lucas.b@example.com", Phone = "+33-61-2000014", Language = "fr", LoyaltyTier = LoyaltyTier.Gold, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Elena Rossi", Email = "elena.r@example.com", Phone = "+39-33-2000015", Language = "en", LoyaltyTier = LoyaltyTier.Silver, NeedsAssistance = true, UnaccompaniedMinor = false },
            new() { FullName = "Zayd Al-Farsi", Email = "zayd.f@example.com", Phone = "+971-56-2000016", Language = "ar", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = true },
            new() { FullName = "Chloe Martin", Email = "chloe.m@example.com", Phone = "+33-62-2000017", Language = "fr", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Liam O'Connor", Email = "liam.oc@example.com", Phone = "+353-87-2000018", Language = "en", LoyaltyTier = LoyaltyTier.Gold, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Nadia Petrova", Email = "nadia.p@example.com", Phone = "+49-15-2000019", Language = "de", LoyaltyTier = LoyaltyTier.Silver, NeedsAssistance = false, UnaccompaniedMinor = false },
            new() { FullName = "Carlos Mendez", Email = "carlos.m@example.com", Phone = "+34-62-2000020", Language = "es", LoyaltyTier = LoyaltyTier.Standard, NeedsAssistance = false, UnaccompaniedMinor = false }
        };

        db.Passengers.AddRange(passengers);
        await db.SaveChangesAsync(cancellationToken);

        var ek201 = flights[0];
        var ek203 = flights[1];
        var ek205 = flights[2];
        var ek207 = flights[3];
        var ek301 = flights[4];
        var ek303 = flights[5];

        var bookings = new List<Booking>
        {
            // EK201 (12 bookings)
            new() { BookingReference = "SR1001", FlightId = ek201.Id, PassengerId = passengers[0].Id, SeatNumber = "02A", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR1002", FlightId = ek201.Id, PassengerId = passengers[1].Id, SeatNumber = "03C", OnwardConnectionMinutes = 55, OnwardFlightNumber = "BA112" },
            new() { BookingReference = "SR1003", FlightId = ek201.Id, PassengerId = passengers[2].Id, SeatNumber = "01A", OnwardConnectionMinutes = 75, OnwardFlightNumber = "BA450" },
            new() { BookingReference = "SR1004", FlightId = ek201.Id, PassengerId = passengers[3].Id, SeatNumber = "14F", OnwardConnectionMinutes = 45, OnwardFlightNumber = "VS009" },
            new() { BookingReference = "SR1005", FlightId = ek201.Id, PassengerId = passengers[4].Id, SeatNumber = "01D", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR1006", FlightId = ek201.Id, PassengerId = passengers[5].Id, SeatNumber = "08B", OnwardConnectionMinutes = 180, OnwardFlightNumber = "IB316" },
            new() { BookingReference = "SR1007", FlightId = ek201.Id, PassengerId = passengers[6].Id, SeatNumber = "21C", OnwardConnectionMinutes = 60, OnwardFlightNumber = "EI155" },
            new() { BookingReference = "SR1008", FlightId = ek201.Id, PassengerId = passengers[7].Id, SeatNumber = "16A", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR1009", FlightId = ek201.Id, PassengerId = passengers[8].Id, SeatNumber = "11D", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR1010", FlightId = ek201.Id, PassengerId = passengers[9].Id, SeatNumber = "06F", OnwardConnectionMinutes = 240, OnwardFlightNumber = "AA101" },
            new() { BookingReference = "SR1011", FlightId = ek201.Id, PassengerId = passengers[10].Id, SeatNumber = "25E", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR1012", FlightId = ek201.Id, PassengerId = passengers[11].Id, SeatNumber = "27B", OnwardConnectionMinutes = null, OnwardFlightNumber = null },

            // Other flights (8 bookings)
            new() { BookingReference = "SR2001", FlightId = ek203.Id, PassengerId = passengers[12].Id, SeatNumber = "01B", OnwardConnectionMinutes = 120, OnwardFlightNumber = "BA204" },
            new() { BookingReference = "SR2002", FlightId = ek205.Id, PassengerId = passengers[13].Id, SeatNumber = "04A", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR2003", FlightId = ek207.Id, PassengerId = passengers[14].Id, SeatNumber = "12C", OnwardConnectionMinutes = 80, OnwardFlightNumber = "KL101" },
            new() { BookingReference = "SR3001", FlightId = ek301.Id, PassengerId = passengers[15].Id, SeatNumber = "02C", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR3002", FlightId = ek301.Id, PassengerId = passengers[16].Id, SeatNumber = "19A", OnwardConnectionMinutes = 50, OnwardFlightNumber = "AF118" },
            new() { BookingReference = "SR3003", FlightId = ek301.Id, PassengerId = passengers[17].Id, SeatNumber = "05D", OnwardConnectionMinutes = null, OnwardFlightNumber = null },
            new() { BookingReference = "SR3004", FlightId = ek303.Id, PassengerId = passengers[18].Id, SeatNumber = "09B", OnwardConnectionMinutes = 150, OnwardFlightNumber = "LH902" },
            new() { BookingReference = "SR3005", FlightId = ek303.Id, PassengerId = passengers[19].Id, SeatNumber = "22F", OnwardConnectionMinutes = null, OnwardFlightNumber = null }
        };

        db.Bookings.AddRange(bookings);
        await db.SaveChangesAsync(cancellationToken);

        var policies = BuildPolicies();
        db.PolicyDocuments.AddRange(policies);
        await db.SaveChangesAsync(cancellationToken);

        db.AuditLogs.Add(new AuditLog
        {
            EntityType = "System",
            EntityId = 0,
            Action = "SeedDemoData",
            Details = "Seeded 6 flights, 20 passengers, 20 bookings, and 6 policy documents (5 policy areas with version history).",
            Timestamp = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    private static List<PolicyDocument> BuildPolicies()
    {
        return
        [
            // 1a. Delays Policy v1.0 (OLD VERSION)
            new PolicyDocument
            {
                Code = "POL-DELAY",
                Title = "Flight Disruption & Rebooking Policy",
                Version = "1.0",
                EffectiveDate = new DateOnly(2024, 1, 1),
                IsCurrent = false,
                Text = "Superseded v1.0 policy governing rebooking priority, capacity limits, and manual escalation for cancelled flights departing Dubai.",
                Clauses =
                [
                    new() { Code = "DEL-101", Title = "Scope of Application", Text = "Applies to all scheduled SkyRecover flights departing Dubai International Airport (DXB)." },
                    new() { Code = "DEL-102", Title = "Unaccompanied Minor Priority", Text = "Unaccompanied minors receive highest rebooking priority and must not be placed on overnight flights without guardian approval." },
                    new() { Code = "DEL-103", Title = "Special Assistance Priority", Text = "Passengers requiring mobility or medical assistance are prioritized immediately after unaccompanied minors." },
                    new() { Code = "DEL-104", Title = "Tight Onward Connection", Text = "Passengers with onward connections under 90 minutes are prioritized ahead of standard point-to-point passengers." },
                    new() { Code = "DEL-105", Title = "Loyalty Tier Ordering", Text = "Within equal urgency tiers, Platinum, Gold, and Silver members are rebooked in descending tier order." },
                    new() { Code = "DEL-106", Title = "Strict Seat Capacity", Text = "Rebooking must never exceed the physical seat capacity of any alternative flight." },
                    new() { Code = "DEL-107", Title = "Manual Handling Fallback", Text = "If no seat is available on any alternative flight, the proposal must be marked for manual handling by an agent." },
                    new() { Code = "DEL-108", Title = "Legacy Audit Note (v1.0)", Text = "Agents must record a brief reason when overriding automated rebooking order." }
                ]
            },

            // 1b. Delays Policy v2.0 (CURRENT VERSION)
            new PolicyDocument
            {
                Code = "POL-DELAY",
                Title = "Flight Disruption & Rebooking Policy",
                Version = "2.0",
                EffectiveDate = new DateOnly(2026, 1, 1),
                IsCurrent = true,
                Text = "Current v2.0 policy governing rebooking priority, capacity limits, readable decision reasons, and manual escalation for cancelled flights.",
                Clauses =
                [
                    new() { Code = "DEL-201", Title = "Scope & Same-Route Rebooking", Text = "Applies to all cancelled SkyRecover flights from DXB. Passengers are rebooked onto the earliest available flight to the same destination." },
                    new() { Code = "DEL-202", Title = "Priority 1: Unaccompanied Minors", Text = "Unaccompanied minors receive top priority (+1000 score) to minimize airport wait time and ensure continuous supervision." },
                    new() { Code = "DEL-203", Title = "Priority 2: Passengers Needing Assistance", Text = "Passengers flagged as needing special assistance receive high priority (+500 score) for earliest accessible seating." },
                    new() { Code = "DEL-204", Title = "Priority 3: Tight Onward Connections", Text = "Passengers with an onward connection of 90 minutes or less receive urgency priority (+250 score) to protect downstream travel." },
                    new() { Code = "DEL-205", Title = "Priority 4: Loyalty Tier Recognition", Text = "Loyalty status adds priority weight (Platinum +120, Gold +80, Silver +40) after safety and connection needs." },
                    new() { Code = "DEL-206", Title = "Zero Overbooking Capacity Rule", Text = "Automated recovery must never exceed SeatCapacity on any target flight. Seats are held when proposed and released if rejected." },
                    new() { Code = "DEL-207", Title = "Manual Handling When Full", Text = "When all alternative flights on the route have zero available seats, the passenger proposal is marked ManualHandling for agent resolution." },
                    new() { Code = "DEL-208", Title = "Transparent Decision Reasons", Text = "Every recovery proposal must record clear, human-readable reasons explaining priority factors, flight selection, and care entitlements." }
                ]
            },

            // 2. Hotel Accommodation Policy
            new PolicyDocument
            {
                Code = "POL-HOTEL",
                Title = "Hotel Accommodation & Overnight Care Policy",
                Version = "1.0",
                EffectiveDate = new DateOnly(2025, 6, 1),
                IsCurrent = true,
                Text = "Defines hotel accommodation entitlements when a rebooked departure is delayed by 8 hours or more.",
                Clauses =
                [
                    new() { Code = "HTL-01", Title = "8-Hour Delay Threshold", Text = "A complimentary hotel room is provided when the rebooked flight departs 8 hours or more after the original scheduled departure." },
                    new() { Code = "HTL-02", Title = "Under 8-Hour Rule", Text = "Delays under 8 hours do not qualify for hotel accommodation unless explicitly authorized under special assistance exceptions." },
                    new() { Code = "HTL-03", Title = "Partner Airport Hotels", Text = "Vouchers are issued for approved DXB airport or Al Garhoud partner hotels within 15 minutes of Terminal 3." },
                    new() { Code = "HTL-04", Title = "Ground Transfer Inclusion", Text = "Hotel vouchers include complimentary round-trip shuttle or taxi transfer between DXB and the partner hotel." },
                    new() { Code = "HTL-05", Title = "Accessible Room Allocation", Text = "Passengers with NeedsAssistance flagged must be assigned wheelchair-accessible ground-floor or elevator-adjacent rooms." },
                    new() { Code = "HTL-06", Title = "Unaccompanied Minor Supervision", Text = "Unaccompanied minors requiring overnight stay must be placed in supervised airline care suites with dedicated staff." },
                    new() { Code = "HTL-07", Title = "Manual Handling Hotel Hold", Text = "Passengers marked for manual handling with expected waits of 8+ hours should be issued provisional hotel support by the agent." },
                    new() { Code = "HTL-08", Title = "Voucher Validity", Text = "Hotel vouchers cover one night room and tax; incidental charges remain the passenger's responsibility." }
                ]
            },

            // 3. Meal & Refreshment Policy
            new PolicyDocument
            {
                Code = "POL-MEAL",
                Title = "Meal & Refreshment Voucher Policy",
                Version = "1.0",
                EffectiveDate = new DateOnly(2025, 6, 1),
                IsCurrent = true,
                Text = "Defines meal and refreshment entitlements when a rebooked departure is delayed by 3 hours or more.",
                Clauses =
                [
                    new() { Code = "MEL-01", Title = "3-Hour Delay Threshold", Text = "A complimentary meal voucher is provided whenever the rebooked flight departs 3 hours or more after the original scheduled departure." },
                    new() { Code = "MEL-02", Title = "Under 3-Hour Refreshments", Text = "Delays under 3 hours do not trigger an automatic meal voucher; water and light snacks are available at the gate." },
                    new() { Code = "MEL-03", Title = "Combined Meal & Hotel", Text = "Passengers qualifying for a hotel (8+ hours) automatically also qualify for meal vouchers (3+ hours)." },
                    new() { Code = "MEL-04", Title = "Dietary & Cultural Options", Text = "Meal vouchers are redeemable at all DXB concourse outlets offering Halal, vegetarian, vegan, and allergen-free options." },
                    new() { Code = "MEL-05", Title = "Voucher Value Tiers", Text = "Standard meal vouchers cover up to AED 95 per passenger per meal window at participating terminal restaurants." },
                    new() { Code = "MEL-06", Title = "Multilingual Voucher Delivery", Text = "Digital meal vouchers and instructions should be communicated in the passenger's preferred language." },
                    new() { Code = "MEL-07", Title = "Special Assistance Delivery", Text = "For passengers with limited mobility, lounge staff may deliver meals directly to the boarding gate or assistance lounge." },
                    new() { Code = "MEL-08", Title = "Non-Cash Policy", Text = "Unused meal voucher balances cannot be exchanged for cash or onboard duty-free credit." }
                ]
            },

            // 4. Special Assistance Policy
            new PolicyDocument
            {
                Code = "POL-ASSIST",
                Title = "Special Assistance & Vulnerable Passenger Policy",
                Version = "1.0",
                EffectiveDate = new DateOnly(2025, 9, 1),
                IsCurrent = true,
                Text = "Standards for handling unaccompanied minors and passengers requiring medical or mobility assistance during disruptions.",
                Clauses =
                [
                    new() { Code = "AST-01", Title = "Unaccompanied Minor Escort", Text = "Unaccompanied minors must remain under continuous airline escort from gate cancellation through rebooked boarding." },
                    new() { Code = "AST-02", Title = "Guardian Notification", Text = "Designated pickup and drop-off guardians must be notified immediately of any flight number or arrival time change." },
                    new() { Code = "AST-03", Title = "Mobility & Wheelchair Continuity", Text = "Wheelchair and aisle-chair requests automatically transfer to the newly assigned flight booking." },
                    new() { Code = "AST-04", Title = "Medical Oxygen & Equipment", Text = "Passengers travelling with medical equipment must be verified against the replacement aircraft's cabin power capacity." },
                    new() { Code = "AST-05", Title = "Priority Lounge Access", Text = "Passengers needing assistance receive complimentary access to the DXB Special Assistance Lounge during any delay." },
                    new() { Code = "AST-06", Title = "Preferred Language Support", Text = "Customer communications must respect the passenger's recorded language preference whenever templates or agents are available." },
                    new() { Code = "AST-07", Title = "Tight Connection Escort", Text = "Passengers with assistance needs and tight connections receive buggy transfer upon arrival at the destination hub." },
                    new() { Code = "AST-08", Title = "Manual Escalation for Complex Care", Text = "If an assistance passenger cannot be accommodated on a direct replacement, an agent must arrange manual care." }
                ]
            },

            // 5. Baggage Handling Policy
            new PolicyDocument
            {
                Code = "POL-BAGGAGE",
                Title = "Disrupted Baggage & Re-tagging Policy",
                Version = "1.0",
                EffectiveDate = new DateOnly(2025, 4, 1),
                IsCurrent = true,
                Text = "Procedures for transferring checked baggage, handling overnight holds, and compensating delayed luggage.",
                Clauses =
                [
                    new() { Code = "BAG-01", Title = "Automatic Baggage Re-tagging", Text = "Checked bags of rebooked passengers are automatically re-tagged to the newly assigned flight at DXB." },
                    new() { Code = "BAG-02", Title = "Tight Connection Bag Priority", Text = "Bags belonging to passengers with onward connections under 90 minutes receive priority ramp transfer tags." },
                    new() { Code = "BAG-03", Title = "Overnight Delay Bag Access", Text = "Passengers delayed 8+ hours with hotel accommodation may request retrieval of essential checked baggage or receive an amenity kit." },
                    new() { Code = "BAG-04", Title = "Manual Handling Bag Hold", Text = "Baggage for passengers in ManualHandling status is held in secure transfer storage until a new flight is confirmed." },
                    new() { Code = "BAG-05", Title = "Cabin Bag Allowance Preservation", Text = "Original cabin baggage allowances are preserved on all replacement flights regardless of aircraft gauge." },
                    new() { Code = "BAG-06", Title = "Medical & Mobility Device Protection", Text = "Wheelchairs and assistive devices are prioritized for cabin or gate-check loading on the replacement flight." },
                    new() { Code = "BAG-07", Title = "Delayed Bag Essential Kit", Text = "If checked baggage misses the rebooked flight, an essential care kit and delivery courier are arranged at destination." },
                    new() { Code = "BAG-08", Title = "Baggage Tracking Notification", Text = "Passengers receive SMS or email confirmation once their baggage tag is linked to the new flight." }
                ]
            }
        ];
    }
}
