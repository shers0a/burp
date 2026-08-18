using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Burp.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddEliminationRate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "EliminationGramsPerHour",
                table: "Parties",
                type: "REAL",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EliminationGramsPerHour",
                table: "Parties");
        }
    }
}
