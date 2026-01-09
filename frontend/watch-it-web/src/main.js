import * as signalR from "@microsoft/signalr";

const apiBase = "http://localhost:5001"; // match backend URL
const logEl = document.getElementById("log");

function log(msg) {
  const p = document.createElement("p");
  p.textContent = msg;
  logEl.appendChild(p);
}

let roomCode = null;
let token = null;
let role = null;
let connection = null;

document.getElementById("createRoomBtn").addEventListener("click", async () => {
  const res = await fetch(`${apiBase}/rooms`, { method: "POST" });
  const data = await res.json();

  roomCode = data.roomCode;
  token = data.hostToken;
  role = "host";

  document.getElementById("hostInfo").textContent = `Room: ${roomCode} | Host token: ${token.slice(0, 8)}...`;

  log(`Created room ${roomCode} as HOST`);
});

document.getElementById("joinRoomBtn").addEventListener("click", async () => {
  const code = document.getElementById("roomCodeInput").value.trim();
  const name = document.getElementById("nameInput").value.trim() || "Viewer";

  const res = await fetch(`${apiBase}/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: name }),
  });

  if (!res.ok) {
    log("Join failed: room not found");
    return;
  }

  const data = await res.json();
  roomCode = data.roomCode;
  token = data.viewerToken;
  role = "viewer";

  document.getElementById("viewerInfo").textContent =
    `Joined room ${roomCode} | Viewer token: ${token.slice(0, 8)}...`;

  log(`Joined room ${roomCode} as VIEWER`);
});

document.getElementById("connectBtn").addEventListener("click", async () => {
  if (!roomCode || !token || !role) {
    log("Create or join a room first.");
    return;
  }

  connection = new signalR.HubConnectionBuilder()
    .withUrl(`${apiBase}/hubs/room`, { withCredentials: true })
    .withAutomaticReconnect()
    .build();

  connection.on("ParticipantJoined", (connectionId, joinedRole) => {
    log(`Participant joined: ${connectionId} (${joinedRole})`);
  });

  await connection.start();
  log("SignalR connected.");

  await connection.invoke("JoinRoom", roomCode, token, role);
  log(`Joined SignalR group for room ${roomCode} (${role})`);
});
