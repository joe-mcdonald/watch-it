using System.Collections.Concurrent;
using WatchIt.Api.Models;

namespace WatchIt.Api.Services;

public sealed class InMemoryRoomStore
{
    private readonly ConcurrentDictionary<string, Room> _rooms = new();

    public Room CreateRoom()
    {
        var code = GenerateCode();
        var hostToken = Guid.NewGuid().ToString("N");

        var room = new Room
        {
            RoomCode = code,
            HostToken = hostToken
        };

        if (!_rooms.TryAdd(code, room))
        {
            throw new InvalidOperationException("Failed to create room. Try again.");
        }

        return room;
    }

    public bool TryGetRoom(string roomCode, out Room? room) => _rooms.TryGetValue(Normalize(roomCode), out room);

    public bool TryJoin(string roomCode, string displayName, out JoinRoomResponse? response)
    {
        response = null;

        if (!_rooms.TryGetValue(Normalize(roomCode), out var room))
        {
            return false;
        }

        var viewerToken = Guid.NewGuid().ToString("N");
        room.Viewers[viewerToken] = string.IsNullOrWhiteSpace(displayName) ? "Viewer" : displayName.Trim();

        response = new JoinRoomResponse(room.RoomCode, viewerToken);
        return true;
    }

    public bool TryRegisterHostConnection(string roomCode, string hostToken, string connectionId)
    {
        if (!_rooms.TryGetValue(Normalize(roomCode), out var room))
        {
            return false;
        }

        if (!string.Equals(room.HostToken, hostToken, StringComparison.Ordinal))
        {
            return false;
        }

        room.HostConnectionId = connectionId;
        return true;
    }

    private static string Normalize(string roomCode) => roomCode.Trim().ToUpperInvariant();

    private static string GenerateCode()
    {
        var n = Random.Shared.Next(0, 1_000_000);
        return n.ToString("D6");
    }
}