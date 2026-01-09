using Microsoft.AspNetCore.SignalR;
using WatchIt.Api.Models;
using WatchIt.Api.Services;

namespace WatchIt.Api.Hubs;

public sealed class RoomHub(InMemoryRoomStore store) : Hub
{
    public async Task JoinRoom(string roomCode, string token, string role)
    {
        roomCode = roomCode.Trim().ToUpperInvariant();
        role = role.Trim().ToLowerInvariant();

        if (!store.TryGetRoom(roomCode, out var room) || room is null) {
            throw new HubException("Room not found.");
        }

        if (role == "host") {
            var ok = store.TryRegisterHostConnection(roomCode, token, Context.ConnectionId);
            if (!ok) {
                throw new HubException("Invalid host token.");
            }
        } else if (role == "viewer")
        {
            // add this later. 
            // we don't validate viewer token against store here (you can add it next)

        } else {
            throw new HubException("Invalid role.");
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, roomCode);

        // notify others in room
        await Clients.OthersInGroup(roomCode).SendAsync("ParticipantJoined", Context.ConnectionId, role);
    }



    public async Task RelayTo(string roomCode, string targetConnectionId, string eventName, object payload) {
        roomCode = roomCode.Trim().ToUpperInvariant();

        if (!store.TryGetRoom(roomCode, out _))
            throw new HubException("Room not found.");

        if (string.IsNullOrWhiteSpace(targetConnectionId))
            throw new HubException("Missing targetConnectionId.");

        if (string.IsNullOrWhiteSpace(eventName))
            throw new HubException("Missing eventName.");

        await Clients.Client(targetConnectionId).SendAsync(eventName, Context.ConnectionId, payload);
    }
    // public async Task RelayTo(string roomCode, string targetConnectionId, string eventName, object payload)
    // {
    //     roomCode = roomCode.Trim().ToUpperInvariant();
    //     if (!store.TryGetRoom(roomCode, out var room) || room is null) {
    //         throw new HubException("Room not found.");
    //     }

    //     // We will use this to relay WebRTC messages later:
    //     // eventName = "ReceiveOffer" / "ReceiveAnswer" / "ReceiveIceCandidate"
    //     await Clients.Client(targetConnectionId).SendAsync(eventName, Context.ConnectionId, payload);
    // }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // For MVP we just broadcast disconnect globally; later track room membership.
        await base.OnDisconnectedAsync(exception);
    }
}