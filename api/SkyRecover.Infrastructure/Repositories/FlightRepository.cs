using Microsoft.EntityFrameworkCore;
using SkyRecover.Core.Entities;
using SkyRecover.Core.Interfaces.Repositories;
using SkyRecover.Infrastructure.Data;

namespace SkyRecover.Infrastructure.Repositories;

public class FlightRepository(SkyRecoverDbContext db) : IFlightRepository
{
    public async Task<IReadOnlyList<Flight>> GetAllWithBookingsAsync(CancellationToken ct = default) =>
        await db.Flights
            .Include(f => f.Bookings)
            .OrderBy(f => f.ScheduledDeparture)
            .AsNoTracking()
            .ToListAsync(ct);

    public async Task<Flight?> GetByIdWithBookingsAsync(int id, CancellationToken ct = default) =>
        await db.Flights
            .Include(f => f.Bookings)
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == id, ct);

    public async Task<Flight?> GetByIdWithBookingsAndPassengersAsync(int id, CancellationToken ct = default) =>
        await db.Flights
            .Include(f => f.Bookings)
                .ThenInclude(b => b.Passenger)
            .FirstOrDefaultAsync(f => f.Id == id, ct);

    public async Task<bool> ExistsAsync(int id, CancellationToken ct = default) =>
        await db.Flights.AnyAsync(f => f.Id == id, ct);

    public async Task<IReadOnlyList<Booking>> GetPassengersByFlightIdAsync(int flightId, CancellationToken ct = default) =>
        await db.Bookings
            .Include(b => b.Passenger)
            .Where(b => b.FlightId == flightId)
            .OrderBy(b => b.SeatNumber)
            .AsNoTracking()
            .ToListAsync(ct);

    public async Task<IReadOnlyList<Flight>> GetAllForPlanningAsync(CancellationToken ct = default) =>
        await db.Flights.ToListAsync(ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
