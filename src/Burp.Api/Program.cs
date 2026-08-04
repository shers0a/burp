using System.Text.Json.Serialization;
using Burp.Api.Data;
using Burp.Api.Endpoints;
using Burp.Api.Hubs;
using Burp.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Render/Fly/Railway injectează PORT. Local rămâne pe portul din launchSettings.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } port)
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// BURP_DB_PATH permite montarea bazei pe un volum persistent (Fly volume / Render disk).
var dbPath = Environment.GetEnvironmentVariable("BURP_DB_PATH") ?? "burp.db";
if (Path.GetDirectoryName(Path.GetFullPath(dbPath)) is { Length: > 0 } dir)
    Directory.CreateDirectory(dir);

builder.Services.AddDbContext<BurpDbContext>(o => o.UseSqlite($"Data Source={dbPath}"));
builder.Services.AddScoped<RankingService>();
builder.Services.AddSignalR();

builder.Services.ConfigureHttpJsonOptions(o =>
{
    // Enum-urile ca string ("Beer" în loc de 0) — mult mai ușor de citit din frontend.
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// Doar pentru dev, când Vite rulează separat pe alt port fără proxy.
builder.Services.AddCors(o => o.AddPolicy("dev", p =>
    p.SetIsOriginAllowed(_ => true).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<BurpDbContext>();
    db.Database.Migrate();
}

if (app.Environment.IsDevelopment())
    app.UseCors("dev");

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok(new { status = "ok", at = DateTimeOffset.UtcNow }));
app.MapPartyEndpoints();
app.MapHub<BurpHub>("/hub");

// SPA fallback: orice rută care nu e /api, /hub sau fișier static ajunge la index.html.
app.MapFallbackToFile("index.html");

app.Run();
