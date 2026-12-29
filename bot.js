require('dotenv').config();
const http = require('http');
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');

// ============================================================
// 1. HTTP SERVER (voor Render Web Service keep-alive)
// ============================================================
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Bot is alive');
});

server.listen(PORT, () => {
  console.log(`🌐 HTTP server luistert op poort ${PORT}`);
});

// ============================================================
// 2. DISCORD BOT — presence direct in ClientOptions
// ============================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  presence: {
    status: 'online',
    activities: [
      {
        name: '.gg/zwartwerkers',
        type: ActivityType.Playing,
      },
    ],
  },
});

// ============================================================
// 3. EVENTS
// ============================================================
client.once('ready', () => {
  console.log(`✅ Bot is online als ${client.user.tag}`);
  console.log(`🆔 Bot ID: ${client.user.id}`);

  // Vangnet: zet presence nogmaals (in geval Discord het initiële presence negeert)
  client.user.setPresence({
    activities: [
      {
        name: '.gg/zwartwerkers',
        type: ActivityType.Playing,
      },
    ],
    status: 'online',
  });

  console.log('📡 Status ingesteld op: .gg/zwartwerkers');
});

client.on('messageCreate', (message) => {
  if (message.author.bot) return;

  if (message.content === '!ping') {
    message.reply(`🏓 Pong! Latency: ${client.ws.ping}ms`);
  }

  if (message.content === '!status') {
    message.reply('📡 Status: **.gg/zwartwerkers**');
  }
});

// ============================================================
// 4. DIAGNOSTIEK + LOGIN
// ============================================================
console.log('🔑 Token aanwezig:', !!process.env.DISCORD_TOKEN);
console.log('🔑 Token lengte:', process.env.DISCORD_TOKEN?.length || 0);

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ DISCORD_TOKEN ontbreekt! Stel deze in bij Render → Environment.');
  process.exit(1);
}

client
  .login(process.env.DISCORD_TOKEN)
  .then(() => {
    console.log('✅ login() resolved — wacht op ready event...');
  })
  .catch((err) => {
    console.error('❌ login() mislukt:', err.message);
    console.error('❌ Foutcode:', err.code);
    process.exit(1);
  });

// ============================================================
// 5. FOUTAFHANDELING
// ============================================================
process.on('unhandledRejection', (err) => {
  console.error('⚠️ Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught exception:', err);
});
