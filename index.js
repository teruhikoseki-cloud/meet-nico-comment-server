const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: PORT });

// rooms: Map<roomId, Set<WebSocket>>
const rooms = new Map();

wss.on("connection", (ws) => {
  let currentRoom = null;

  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }

    // 入室
    if (msg.type === "join") {
      const roomId = msg.roomId;
      if (!roomId) return;

      currentRoom = roomId;
      if (!rooms.has(roomId)) rooms.set(roomId, new Set());
      rooms.get(roomId).add(ws);

      console.log(`[join] room=${roomId} members=${rooms.get(roomId).size}`);
      return;
    }

    // コメント送信
    if (msg.type === "comment") {
      if (!currentRoom || !rooms.has(currentRoom)) return;

      const payload = JSON.stringify({
        type: "comment",
        id: msg.id || (Math.random().toString(36).slice(2) + Date.now()),
        text: msg.text,
        color: msg.color || "#ffffff",
        size: msg.size || "medium",
        timestamp: Date.now(),
      });

      // 送信者を除いた全員にブロードキャスト（送信者はローカルで描画済み）
      for (const client of rooms.get(currentRoom)) {
        if (client !== ws && client.readyState === 1) {
          client.send(payload);
        }
      }

      console.log(`[comment] room=${currentRoom} text="${msg.text}"`);
    }
  });

  ws.on("close", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(ws);
      if (rooms.get(currentRoom).size === 0) {
        rooms.delete(currentRoom);
        console.log(`[room closed] room=${currentRoom}`);
      }
    }
  });

  ws.on("error", (err) => console.error("[ws error]", err.message));
});

console.log(`WebSocket server running on ws://localhost:${PORT}`);
