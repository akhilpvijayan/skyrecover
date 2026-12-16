using SkyRecover.Core.Entities;

namespace SkyRecover.Core.Interfaces.Repositories;

public interface IFlightRepository
{
    Task<IReadOnlyList<Flight>> GetAllWithBookingsAsync(CancellationToken ct = default);
    Task<Flight?> GetByIdWithBookingsAsync(int id, CancellationToken ct = default);
    Task<Flight?> GetByIdWithBookingsAndPassengersAsync(int id, CancellationToken ct = default);
    Task<bool> ExistsAsync(int id, CancellationToken ct = default);
    Task<IReadOnlyList<Booking>> GetPassengersByFlightIdAsync(int flightId, CancellationToken ct = default);
    Task<IReadOnlyList<Flight>> GetAllForPlanningAsync(CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
