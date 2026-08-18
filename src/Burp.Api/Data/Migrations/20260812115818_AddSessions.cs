using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Burp.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SessionId",
                table: "DrinkLogs",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Sessions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    PartyId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                    StartedAt = table.Column<long>(type: "INTEGER", nullable: false),
                    EndedAt = table.Column<long>(type: "INTEGER", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Sessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Sessions_Parties_PartyId",
                        column: x => x.PartyId,
                        principalTable: "Parties",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DrinkLogs_SessionId",
                table: "DrinkLogs",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_Sessions_PartyId_StartedAt",
                table: "Sessions",
                columns: new[] { "PartyId", "StartedAt" });

            migrationBuilder.AddForeignKey(
                name: "FK_DrinkLogs_Sessions_SessionId",
                table: "DrinkLogs",
                column: "SessionId",
                principalTable: "Sessions",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            // Consumațiile de dinainte de a exista serile ar rămâne altfel în afara oricărei
            // seri, deci și în afara retrospectivei. Le adunăm pe toate într-o primă seară,
            // deschisă, care începe la prima consumație a petrecerii.
            migrationBuilder.Sql(
                """
                INSERT INTO Sessions (Id, PartyId, Name, StartedAt, EndedAt)
                SELECT
                    upper(
                        substr(hex(randomblob(4)), 1, 8) || '-' ||
                        substr(hex(randomblob(2)), 1, 4) || '-' ||
                        substr(hex(randomblob(2)), 1, 4) || '-' ||
                        substr(hex(randomblob(2)), 1, 4) || '-' ||
                        substr(hex(randomblob(6)), 1, 12)),
                    p.Id,
                    'Seara 1',
                    MIN(l.LoggedAt),
                    NULL
                FROM Parties p
                JOIN Participants pa ON pa.PartyId = p.Id
                JOIN DrinkLogs l ON l.ParticipantId = pa.Id
                GROUP BY p.Id;
                """);

            migrationBuilder.Sql(
                """
                UPDATE DrinkLogs
                SET SessionId = (
                    SELECT s.Id
                    FROM Sessions s
                    JOIN Participants pa ON pa.PartyId = s.PartyId
                    WHERE pa.Id = DrinkLogs.ParticipantId
                    LIMIT 1)
                WHERE SessionId IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DrinkLogs_Sessions_SessionId",
                table: "DrinkLogs");

            migrationBuilder.DropTable(
                name: "Sessions");

            migrationBuilder.DropIndex(
                name: "IX_DrinkLogs_SessionId",
                table: "DrinkLogs");

            migrationBuilder.DropColumn(
                name: "SessionId",
                table: "DrinkLogs");
        }
    }
}
