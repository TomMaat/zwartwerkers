require('dotenv').config();
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Status instellen wanneer de bot online komt
client.once('ready', () => {
  console.log(`✅ Bot is online als ${client.user.tag}`);

  // Activity type: 0 = Playing, 2 = Listening, 3 = Watching, 5 = Competing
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

// Simpel ping commando
client.on('messageCreate', (message) => {
  if (message.author.bot) return;

  if (message.content === '!ping') {
    message.reply(`🏓 Pong! Latency: ${client.ws.ping}ms`);
  }

  if (message.content === '!status') {
    message.reply('📡 Status: **.gg/zwartwerkers**');
  }
});

// Inloggen
client.login(process.env.DISCORD_TOKEN);
