const socket = io("http://localhost:5000"); // Update if deploying to Render

let localStream;
let peerConnection;
let roomId = "";
const config = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

const chatBox = document.getElementById("chatBox");
const chatInput = document.getElementById("chatInput");

function joinRoom() {
  roomId = document.getElementById("roomId").value;
  socket.emit("join-room", roomId);

  navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(stream => {
    localStream = stream;
    document.getElementById("localVideo").srcObject = stream;

    peerConnection = new RTCPeerConnection(config);
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

    peerConnection.ontrack = (event) => {
      document.getElementById("remoteVideo").srcObject = event.streams[0];
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("signal", { roomId, data: { candidate: event.candidate } });
      }
    };

    peerConnection.createOffer().then(offer => {
      peerConnection.setLocalDescription(offer);
      socket.emit("signal", { roomId, data: { sdp: offer } });
    });
  });

  socket.on("signal", async ({ data }) => {
    if (data.sdp) {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.sdp));
      if (data.sdp.type === "offer") {
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        socket.emit("signal", { roomId, data: { sdp: answer } });
      }
    } else if (data.candidate) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (e) {
        console.error("Error adding received ice candidate", e);
      }
    }
  });

  socket.on("chat", ({ senderId, message }) => {
    addMessage("Peer", message);
  });
}

function sendChat() {
  const message = chatInput.value.trim();
  if (message) {
    socket.emit("chat", { roomId, message });
    addMessage("You", message);
    chatInput.value = "";
  }
}

function addMessage(sender, message) {
  const msg = document.createElement("p");
  msg.textContent = `${sender}: ${message}`;
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function toggleMic() {
  const audioTrack = localStream.getAudioTracks()[0];
  audioTrack.enabled = !audioTrack.enabled;
  alert(`Microphone ${audioTrack.enabled ? "unmuted" : "muted"}`);
}

function toggleCamera() {
  const videoTrack = localStream.getVideoTracks()[0];
  videoTrack.enabled = !videoTrack.enabled;
  alert(`Camera ${videoTrack.enabled ? "on" : "off"}`);
}
