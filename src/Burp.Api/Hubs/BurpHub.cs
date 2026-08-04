using Microsoft.AspNetCore.SignalR;

namespace Burp.Api.Hubs;

/// <summary>
/// Real-time pentru petrecere. Fiecare client se abonează la grupul petrecerii sale (după cod),
/// iar endpoint-urile REST dau broadcast pe grup după fiecare scriere.
/// </summary>
public class BurpHub : Hub
{
    public static string GroupFor(string partyCode) => $"party:{partyCode.ToUpperInvariant()}";

    public Task JoinParty(string partyCode) =>
        Groups.AddToGroupAsync(Context.ConnectionId, GroupFor(partyCode));

    public Task LeaveParty(string partyCode) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupFor(partyCode));
}

/// <summary>Numele evenimentelor trimise clienților. Payload-ul e mereu un obiect mic; clientul re-fetch-uiește.</summary>
public static class BurpEvents
{
    public const string PartyChanged = "partyChanged";       // participanți / setări
    public const string DrinksChanged = "drinksChanged";     // catalogul de băuturi
    public const string BallotsChanged = "ballotsChanged";   // cineva a votat -> re-fetch ranking
    public const string LogsChanged = "logsChanged";         // cineva a băut -> re-fetch leaderboard
}

public static class HubExtensions
{
    public static Task BroadcastAsync(
        this IHubContext<BurpHub> hub, string partyCode, string eventName, object? payload = null) =>
        hub.Clients.Group(BurpHub.GroupFor(partyCode)).SendAsync(eventName, payload ?? new { });
}
