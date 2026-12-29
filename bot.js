require('dotenv').config();
const http = require('http');
const https = require('https');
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
// 3. HTTP HEALTH CHECK (503 als bot niet verbonden is)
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
// 4. TEST: is Discord API bereikbaar vanaf dit IP?
// ============================================================
function testDiscordReachability() {
  return new Promise((resolve) => {
    const req = https.get(
      'https://discord.com/api/v10/gateway',
      { timeout: 10000 },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          console.log(`🌐 Discord API test — status: ${res.statusCode}`);
          if (res.statusCode === 429 || res.statusCode === 403) {
            console.error('❌ Discord API blokkeert dit IP (Cloudflare 429/403).');
            console.error('   Response (eerste 200 chars):', data.slice(0, 200));
          } else if (res.statusCode === 200) {
            console.log('✅ Discord API is bereikbaar vanaf dit IP.');
          } else {
            console.warn(`⚠️ Onverwachte status: ${res.statusCode}`);
            console.warn('   Response:', data.slice(0, 200));
          }
          resolve({ status: res.statusCode, data: data.slice(0, 500) });
        });
      }
    );
    req.on('error', (err) => {
      console.error('❌ Netwerkfout bij testen Discord API:', err.message);
      resolve({ status: 0, error: err.message });
    });
    req.on('timeout', () => {
      console.error('❌ Timeout bij testen Discord API.');
      req.destroy();
      resolve({ status: 0, error: 'timeout' });
    });
  });
}

// ============================================================
// 5. DIAGNOSTISCHE EVENT LISTENERS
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
// 6. READY EVENT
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
// 7. COMMANDS
// ============================================================
client.on('messageCreate', (message) => {
  if (message.author.bot) return;

  if (message.content === '!ping') {
    message.reply(`🏓 Pong! Latency: ${client.ws.ping}ms`);
  }

  if (message.content === '!status') {
    message.reply(
      `📡 Status: **.gg/zwartwerkers**\n🟢 Online: ${client.isReady() ? 'ja' : 'nee'}\n🏓 Ping: ${client.ws.ping}ms`
    );
  }
});

// ============================================================
// 8. STARTVOLGORDE: eerst testen, dan pas inloggen
// ============================================================
(async () => {
  console.log('🔍 Stap 1: Discord API bereikbaarheid testen...');
  const testResult = await testDiscordReachability();

  if (testResult.status === 429 || testResult.status === 403) {
    console.error('🛑 Discord API blokkeert dit IP. Bot kan niet inloggen.');
    console.error('   Dit is een platform/Cloudflare-probleem, geen codefout.');
    console.error('   Oplossing: wacht 15-30 min of gebruik een andere host.');
    // Niet crashen — laat Render herstarten via 503 health check
    return;
  }

  console.log('🔐 Stap 2: Bezig met inloggen bij Discord...');

  try {
    await client.login(TOKEN);
    console.log('✅ login() resolved — wacht op ready event...');
  } catch (err) {
    console.error('========================================');
    console.error('❌ LOGIN MISLUKT');
    console.error('   Bericht:', err.message);
    console.error('   Code:', err.code);
    console.error('   Stack:', err.stack?.split('\n').slice(0, 3).join('\n'));
    console.error('========================================');

    const msg = err.message?.toLowerCase() || '';
    if (msg.includes('invalid token') || msg.includes('token')) {
      console.error('💡 Token klopt niet.');
      console.error('   → Reset token in Discord Developer Portal → Bot → Reset Token');
      console.error('   → Plak nieuwe token in Render → Environment → DISCORD_TOKEN');
      console.error('   → Save Changes (Render herdeployt automatisch)');
    } else if (msg.includes('disallowed intents')) {
      console.error('💡 Message Content Intent staat uit.');
      console.error('   → Developer Portal → Bot → Privileged Gateway Intents');
      console.error('   → Zet "Message Content Intent" AAN → Save Changes');
    } else if (msg.includes('1015') || msg.includes('rate limit') || err.code === 429) {
      console.error('💡 Cloudflare blokkeert Render\'s uitgaande IP.');
      console.error('   → Dit kan niet met code worden opgelost.');
      console.error('   → Wacht 15-30 minuten en probeer opnieuw.');
      console.error('   → Of overweeg een andere host (Oracle Cloud / betaalde Render).');
    } else {
      console.error('💡 Onbekende fout. Controleer de bovenstaande bericht en code.');
    }
  }
})();

// ============================================================
// 9. PROCES-FOUTAFHANDELING
// ============================================================
process.on('unhandledRejection', (err) => {
  console.error('⚠️ Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught exception:', err);
});

// ============================================================
// 10. PERIODIEKE STATUS LOG (elke 5 min)
// ============================================================
setInterval(() => {
  if (client.isReady()) {
    console.log(`💓 Heartbeat OK — online als ${client.user.tag}, ping ${client.ws.ping}ms`);
  } else {
    console.warn('💔 Heartbeat — bot is NIET verbonden met Discord!');
  }
}, 5 * 60 * 1000);
