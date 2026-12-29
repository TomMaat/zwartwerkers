require('dotenv').config();
const http = require('http');
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');

// ============================================================
// 1. CONFIGURATIE
// ============================================================
const PORT = process.env.PORT || 3000;
const TOKEN = process.env.DISCORD_TOKEN;

console.log('🔑 Token aanwezig:', !!TOKEN);
console.log('🔑 Token lengte:', TOKEN?.length || 0);
console.log('🔑 Token prefix:', TOKEN ? TOKEN.slice(0, 10) + '...' : 'GEEN');

if (!TOKEN) {
  console.error('❌ DISCORD_TOKEN ontbreekt! Stel deze in bij Render → Environment.');
  process.exit(1);
}

// ============================================================
// 2. DISCORD CLIENT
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
// 3. HTTP HEALTH CHECK (alleen 200 als bot écht ready is)
// ============================================================
const server = http.createServer((req, res) => {
  if (client.isReady()) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`Bot online als ${client.user.tag}`);
  } else {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('Bot is NIET verbonden met Discord');
  }
});

server.listen(PORT, () => {
  console.log(`🌐 HTTP server luistert op poort ${PORT}`);
});

// ============================================================
// 4. DIAGNOSTISCHE EVENT LISTENERS
// ============================================================
client.on('error', (err) => {
  console.error('❌ Discord client error:', err.message);
  console.error('   Code:', err.code);
});

client.on('warn', (warn) => {
  console.warn('⚠️ Discord client warn:', warn);
});

client.on('shardError', (err) => {
  console.error('❌ Shard error:', err.message);
});

client.on('shardDisconnect', (event, id) => {
  console.warn(`⚠️ Shard ${id} disconnected. Code: ${event.code}, Reason: ${event.reason || 'onbekend'}`);
});

client.on('shardReconnecting', (id) => {
  console.log(`🔄 Shard ${id} opnieuw aan het verbinden...`);
});

client.on('shardResume', (id, replayed) => {
  console.log(`✅ Shard ${id} hervat. Replayed events: ${replayed}`);
});

// ============================================================
// 5. READY EVENT
// ============================================================
client.once('ready', () => {
  console.log('========================================');
  console.log(`✅ Bot is online als ${client.user.tag}`);
  console.log(`🆔 Bot ID: ${client.user.id}`);
  console.log(`📡 Status: .gg/zwartwerkers`);
  console.log(`🏠 Servers: ${client.guilds.cache.size}`);
  console.log('========================================');

  client.user.setPresence({
    activities: [
      {
        name: '.gg/zwartwerkers',
        type: ActivityType.Playing,
      },
    ],
    status: 'online',
  });
});

// ============================================================
// 6. COMMANDS
// ============================================================
client.on('messageCreate', (message) => {
  if (message.author.bot) return;

  if (message.content === '!ping') {
    message.reply(`🏓 Pong! Latency: ${client.ws.ping}ms`);
  }

  if (message.content === '!status') {
    message.reply(`📡 Status: **.gg/zwartwerkers**\n🟢 Online: ${client.isReady() ? 'ja' : 'nee'}\n🏓 Ping: ${client.ws.ping}ms`);
  }
});

// ============================================================
// 7. LOGIN MET UITGEBREIDE FOUTAFHANDELING
// ============================================================
console.log('🔐 Bezig met inloggen bij Discord...');

client.login(TOKEN)
  .then(() => {
    console.log('✅ login() resolved — wacht op ready event...');
  })
  .catch((err) => {
    console.error('========================================');
    console.error('❌ LOGIN MISLUKT');
    console.error('   Bericht:', err.message);
    console.error('   Code:', err.code);
    console.error('========================================');

    if (err.message?.includes('invalid token')) {
      console.error('💡 Oplossing: Reset je token in Discord Developer Portal en zet de nieuwe in Render Environment.');
    } else if (err.message?.includes('disallowed intents')) {
      console.error('💡 Oplossing: Zet "Message Content Intent" AAN in Discord Developer Portal → Bot → Privileged Gateway Intents.');
    } else if (err.message?.includes('rate limit') || err.code === 429) {
      console.error('💡 Oplossing: Cloudflare blokkeert mogelijk je IP. Wacht even en probeer opnieuw.');
    }

    // Niet direct afsluiten — laat Render herstarten via 503 health check
    console.error('⚠️ Proces blijft draaien, maar bot is NIET online.');
  });

// ============================================================
// 8. PROCES-FOUTAFHANDELING
// ============================================================
process.on('unhandledRejection', (err) => {
  console.error('⚠️ Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught exception:', err);
});

// ============================================================
// 9. PERIODIEKE STATUS LOG (elke 5 min)
// ============================================================
setInterval(() => {
  if (client.isReady()) {
    console.log(`💓 Heartbeat OK — online als ${client.user.tag}, ping ${client.ws.ping}ms`);
  } else {
    console.warn('💔 Heartbeat — bot is NIET verbonden met Discord!');
  }
}, 5 * 60 * 1000);
