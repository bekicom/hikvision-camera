process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import DigestFetch from "digest-fetch";
import https from "https";
import { WebSocketServer } from "ws";

const USERNAME = "admin";
const PASSWORD = "qwerty3322";
const IP = "192.168.0.106";
const url = `https://${IP}/ISAPI/Event/notification/alertStream`;

const client = new DigestFetch(USERNAME, PASSWORD, { algorithm: "MD5" });
const agent = new https.Agent({ rejectUnauthorized: false });

// ✅ WebSocket server yaratamiz (port 8081)
const wss = new WebSocketServer({ port: 8081 });
console.log("🌐 WebSocket server ishga tushdi: ws://localhost:8081");

// ✅ Frontendga xabar yuborish funksiyasi
function broadcastToClients(data) {
  const json = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(json);
    }
  });
}

client
  .fetch(url, { method: "GET", agent, headers: { Accept: "application/json" } })
  .then(async (res) => {
    console.log("🟢 Oqim boshlandi (alertStream)...");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("--MIME_boundary");

      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        const jsonStart = part.indexOf("{");
        const jsonEnd = part.lastIndexOf("}");

        if (jsonStart !== -1 && jsonEnd !== -1) {
          const jsonString = part.substring(jsonStart, jsonEnd + 1);

          try {
            const parsed = JSON.parse(jsonString);
            const dateTime = parsed.dateTime;
            const name = parsed.AccessControllerEvent?.name;

            if (name && dateTime) {
              const data = { name, dateTime };
              console.log(`📌 ${dateTime} - 👤 ${name}`);
              broadcastToClients(data); // ← WebSocket orqali yuboriladi
            }
          } catch (err) {
            console.error("❌ JSON parsing xatosi:", err.message);
          }
        }
      }

      buffer = parts[parts.length - 1];
    }
  })
  .catch((err) => {
    console.error("❌ So‘rov xatosi:", err);
  });
