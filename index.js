
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from "@whiskeysockets/baileys";

import { Boom } from "@hapi/boom";
import readline from "readline";

const BOT_NAME = "PSYCHO-MD";
const PREFIX = "/";
const SESSION = "./session";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise(resolve => rl.question(question, resolve));
}

async function startBot() {
  const { state, saveCreds } =
    await useMultiFileAuthState(SESSION);

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    markOnlineOnConnect: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async update => {
    const { connection, lastDisconnect } = update;

    if (connection === "open") {
      console.log(`${BOT_NAME} connected successfully!`);
    }

    if (connection === "close") {
      const code = new Boom(lastDisconnect?.error)
        .output?.statusCode;

      if (code !== DisconnectReason.loggedOut) {
        console.log("Reconnecting...");
        startBot();
      } else {
        console.log("Session logged out. Re-link your device.");
      }
    }
  });

  if (!state.creds.registered) {
    const number = await ask(
      "Enter WhatsApp number with country code (digits only): "
    );

    const code = await sock.requestPairingCode(
      number.replace(/\D/g, "")
    );

    console.log("YOUR PAIRING CODE:", code);
    console.log("Enter this code in WhatsApp Linked Devices.");
    rl.close();
  }

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;
      if (!jid || jid === "status@broadcast") continue;

      const body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        "";

      if (!body.startsWith(PREFIX)) continue;

      const [command] = body.slice(1).trim().split(/\s+/);
      const cmd = command?.toLowerCase();

      try {
        if (cmd === "menu") {
          await sock.sendMessage(jid, {
            text:
`╭━━━〔 ${BOT_NAME} 〕━━━╮
┃
┃ 🤖 /menu
┃ ⚡ /ping
┃ ℹ️ /info
┃
╰━━━━━━━━━━━━━━━━━━╯
Powered by PSYCHO`
          });
        }

        else if (cmd === "ping") {
          await sock.sendMessage(jid, {
            text: "⚡ PSYCHO-MD is online!"
          });
        }

        else if (cmd === "info") {
          await sock.sendMessage(jid, {
            text:
              `${BOT_NAME}\n` +
              "WhatsApp Command Bot\n" +
              "Status: Active\n" +
              "Version: 1.0.0"
          });
        }

        else {
          await sock.sendMessage(jid, {
            text: "Unknown command. Type /menu"
          });
        }
      } catch (error) {
        console.error("Message error:", error);
      }
    }
  });
}

startBot().catch(console.error);
  
