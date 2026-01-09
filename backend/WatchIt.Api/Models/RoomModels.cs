using System.Runtime.CompilerServices;

namespace WatchIt.Api.Models;

public sealed record CreateRoomResponse(string RoomCode, string HostToken);
public sealed record JoinRoomRequest(string DisplayName);
public sealed record JoinRoomResponse(string RoomCode, string ViewerToken);

public sealed class Room
{
    public required string RoomCode { get; init; }
    public required string HostToken { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;

    // when host connects via SignalR
    public string? HostConnectionId { get; set; }

    public Dictionary<string, string> Viewers { get; } = new();
}