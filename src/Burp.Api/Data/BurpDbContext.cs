using Burp.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Burp.Api.Data;

public class BurpDbContext(DbContextOptions<BurpDbContext> options) : DbContext(options)
{
    public DbSet<Party> Parties => Set<Party>();
    public DbSet<Participant> Participants => Set<Participant>();
    public DbSet<Drink> Drinks => Set<Drink>();
    public DbSet<BallotEntry> BallotEntries => Set<BallotEntry>();
    public DbSet<DrinkLog> DrinkLogs => Set<DrinkLog>();

    /// <summary>
    /// SQLite refuză ORDER BY pe DateTimeOffset (offset-ul strică sortarea lexicală a textului).
    /// Toate momentele noastre sunt UTC, deci le ținem ca ticks — sortează corect direct în SQL.
    /// </summary>
    private static readonly ValueConverter<DateTimeOffset, long> UtcTicksConverter = new(
        v => v.UtcTicks,
        v => new DateTimeOffset(v, TimeSpan.Zero));

    private static readonly ValueConverter<DateTimeOffset?, long?> NullableUtcTicksConverter = new(
        v => v!.Value.UtcTicks,
        v => new DateTimeOffset(v!.Value, TimeSpan.Zero));

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Party>(e =>
        {
            e.HasIndex(p => p.Code).IsUnique();
            e.Property(p => p.Code).HasMaxLength(12);
            e.Property(p => p.Name).HasMaxLength(80);
        });

        b.Entity<Participant>(e =>
        {
            e.Property(p => p.Name).HasMaxLength(40);
            e.HasOne(p => p.Party).WithMany(p => p.Participants)
                .HasForeignKey(p => p.PartyId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(p => new { p.PartyId, p.Name }).IsUnique();
        });

        b.Entity<Drink>(e =>
        {
            e.Property(d => d.Name).HasMaxLength(60);
            e.HasOne(d => d.Party).WithMany(p => p.Drinks)
                .HasForeignKey(d => d.PartyId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(d => new { d.PartyId, d.Name }).IsUnique();
        });

        b.Entity<BallotEntry>(e =>
        {
            e.HasOne(x => x.Participant).WithMany(p => p.Ballot)
                .HasForeignKey(x => x.ParticipantId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Drink).WithMany()
                .HasForeignKey(x => x.DrinkId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.ParticipantId, x.DrinkId }).IsUnique();
        });

        b.Entity<DrinkLog>(e =>
        {
            e.HasOne(x => x.Participant).WithMany(p => p.Logs)
                .HasForeignKey(x => x.ParticipantId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Drink).WithMany()
                .HasForeignKey(x => x.DrinkId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.LoggedAt);
        });

        // La final, ca să prindă și proprietățile adăugate de configurările de mai sus.
        foreach (var entity in b.Model.GetEntityTypes())
        foreach (var prop in entity.GetProperties())
        {
            if (prop.ClrType == typeof(DateTimeOffset))
                prop.SetValueConverter(UtcTicksConverter);
            else if (prop.ClrType == typeof(DateTimeOffset?))
                prop.SetValueConverter(NullableUtcTicksConverter);
        }
    }
}
