using Microsoft.EntityFrameworkCore;
using SkyRecover.Core.Entities;

namespace SkyRecover.Infrastructure.Data;

public class SkyRecoverDbContext(DbContextOptions<SkyRecoverDbContext> options) : DbContext(options)
{
    public DbSet<Flight> Flights => Set<Flight>();
    public DbSet<Passenger> Passengers => Set<Passenger>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<Disruption> Disruptions => Set<Disruption>();
    public DbSet<RecoveryProposal> RecoveryProposals => Set<RecoveryProposal>();
    public DbSet<PolicyDocument> PolicyDocuments => Set<PolicyDocument>();
    public DbSet<PolicyClause> PolicyClauses => Set<PolicyClause>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<ClauseEmbedding> ClauseEmbeddings => Set<ClauseEmbedding>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Flight>(e =>
        {
            e.HasIndex(x => x.FlightNumber).IsUnique();
            e.Property(x => x.FlightNumber).HasMaxLength(16).IsRequired();
            e.Property(x => x.Origin).HasMaxLength(8).IsRequired();
            e.Property(x => x.Destination).HasMaxLength(8).IsRequired();
            e.Ignore(x => x.AvailableSeats);
        });

        modelBuilder.Entity<Passenger>(e =>
        {
            e.Property(x => x.FullName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Email).HasMaxLength(160).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(40).IsRequired();
            e.Property(x => x.Language).HasMaxLength(10).IsRequired();
        });

        modelBuilder.Entity<Booking>(e =>
        {
            e.HasIndex(x => x.BookingReference).IsUnique();
            e.Property(x => x.BookingReference).HasMaxLength(16).IsRequired();
            e.Property(x => x.SeatNumber).HasMaxLength(8).IsRequired();
            e.Property(x => x.OnwardFlightNumber).HasMaxLength(16);

            e.HasOne(x => x.Flight)
                .WithMany(f => f.Bookings)
                .HasForeignKey(x => x.FlightId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Passenger)
                .WithMany(p => p.Bookings)
                .HasForeignKey(x => x.PassengerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Disruption>(e =>
        {
            e.Property(x => x.Reason).HasMaxLength(500).IsRequired();
            e.HasOne(x => x.Flight)
                .WithMany(f => f.Disruptions)
                .HasForeignKey(x => x.FlightId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RecoveryProposal>(e =>
        {
            e.Property(x => x.PriorityLabel).HasMaxLength(32).IsRequired();
            e.Property(x => x.Explanation).HasMaxLength(2000).IsRequired();
            e.Property(x => x.PassengerMessage).HasMaxLength(2000).IsRequired();

            e.HasOne(x => x.Disruption)
                .WithMany(d => d.Proposals)
                .HasForeignKey(x => x.DisruptionId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Booking)
                .WithMany()
                .HasForeignKey(x => x.BookingId)
                .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(x => x.NewFlight)
                .WithMany()
                .HasForeignKey(x => x.NewFlightId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<PolicyDocument>(e =>
        {
            e.HasIndex(x => new { x.Code, x.Version }).IsUnique();
            e.Property(x => x.Code).HasMaxLength(32).IsRequired();
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();
            e.Property(x => x.Version).HasMaxLength(20).IsRequired();
        });

        modelBuilder.Entity<PolicyClause>(e =>
        {
            e.HasIndex(x => new { x.PolicyDocumentId, x.Code }).IsUnique();
            e.Property(x => x.Code).HasMaxLength(32).IsRequired();
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();

            e.HasOne(x => x.PolicyDocument)
                .WithMany(d => d.Clauses)
                .HasForeignKey(x => x.PolicyDocumentId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AuditLog>(e =>
        {
            e.Property(x => x.EntityType).HasMaxLength(64).IsRequired();
            e.Property(x => x.Action).HasMaxLength(64).IsRequired();
            e.Property(x => x.Details).HasMaxLength(2000).IsRequired();
        });



        modelBuilder.HasPostgresExtension("vector");
        modelBuilder.Entity<ClauseEmbedding>(e =>
        {
            e.HasKey(x => x.ClauseId);
            e.Property(x => x.Embedding).HasColumnType("vector(768)");
        });
    }
}
