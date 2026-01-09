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

let pc = null; // placeholder for future WebRTC PeerConnection
let screenStream = null; // host capture stream
let targetViewerId = null; // placeholder for future targeted viewer ID

function createPeerConnection() {
  const peer = new RTCPeerConnection({
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  });

  peer.onicecandidate = (event) => {
    if (event.candidate && connection && roomCode && targetViewerId) {
      connection.invoke("RelayTo", roomCode, targetViewerId, "ReceiveIceCandidate", event.candidate).catch(console.error);

    }
  };

  return peer;
}




document.getElementById("createRoomBtn").addEventListener("click", async () => {
  const res = await fetch(`${apiBase}/rooms`, { method: "POST" });
  const data = await res.json();

  roomCode = data.roomCode;
  token = data.hostToken;
  role = "host";

  document.getElementById("hostInfo").textContent = `Room: ${roomCode} | Host token: ${token.slice(0, 8)}...`;

  log(`Created room ${roomCode} as HOST`);
});

document.getElementById("shareBtn").addEventListener("click", async () => {
  if (!connection) {
    log("Connect SignalR first.");
    return;
  }
  if (role !== "host") {
    log("Only the host can share.");
    return;
  }
  if (!targetViewerId) {
    log("No viewer connected yet. Open a second window and Join + Connect as viewer.");
    return;
  }

  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30 },
      audio: false
    });

    pc = createPeerConnection();

    // Add the screen track
    for (const track of screenStream.getTracks()) {
      pc.addTrack(track, screenStream);
    }

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    await connection.invoke("RelayTo", roomCode, targetViewerId, "ReceiveOffer", pc.localDescription);
    log(`Sent offer to ${targetViewerId}`);
  } catch (err) {
    console.error(err);
    log(`Share failed: ${err}`);
  }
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
    .withUrl(`${apiBase}/hubs/room`)
    .withAutomaticReconnect()
    .build();

  connection.on("ParticipantJoined", (connectionId, joinedRole) => {
    log(`Participant joined: ${connectionId} (${joinedRole})`);
    if (role === "host" && joinedRole === "viewer") {
      targetViewerId = connectionId; // for MVP: first viewer becomes target
      log(`Set target viewer: ${targetViewerId}`);
    }
  });

  connection.on("ReceiveOffer", async (fromConnectionId, sdp) => {
  log(`Received offer from ${fromConnectionId}`);
  targetViewerId = fromConnectionId;

  if (!pc) pc = createPeerConnection();

  pc.ontrack = (event) => {
    log("Received remote track");
    const video = document.getElementById("remoteVideo");
    video.srcObject = event.streams[0];
  };

  await pc.setRemoteDescription(new RTCSessionDescription(sdp));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  await connection.invoke("RelayTo", roomCode, fromConnectionId, "ReceiveAnswer", pc.localDescription);
    log("Sent answer");
  });

  connection.on("ReceiveAnswer", async (fromConnectionId, sdp) => {
    log(`Received answer from ${fromConnectionId}`);
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
  });

  connection.on("ReceiveIceCandidate", async (fromConnectionId, candidate) => {
    try {
      if (!pc) return;
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (e) {
      console.error("Error adding ICE candidate", e);
    }
  });



  await connection.start();
  log("SignalR connected.");

  await connection.invoke("JoinRoom", roomCode, token, role);
  log(`Joined SignalR group for room ${roomCode} (${role})`);
});
