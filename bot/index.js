const {
  Client,
  GatewayIntentBits,
  Partials,
  Events
} = require("discord.js");

const config = require("./config");
const handleReady = require("./events/ready");
const attachMessageCreate = require("./events/messageCreate");
const attachCommandCreate = require("./events/commandCreate");
const { attachInteractionCreate } = require("./events/interactionCreate");
const {
  attachSlashCommands,
  deploySlashCommands
} = require("./events/slashCommands");

async function startBot() {
  if (!config.token) {
    console.warn("Discord bot not started: DISCORD_BOT_TOKEN is missing.");
    return null;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
  });

  client.once(Events.ClientReady, async () => {
    handleReady(client);

    try {
      await deploySlashCommands(client);
    } catch (error) {
      console.error("[Discord] Slash command deployment failed:", error.message);
      console.error("[Discord] Check that the bot has the applications.commands scope.");
    }
  });

  attachMessageCreate(client);
  attachCommandCreate(client);
  attachInteractionCreate(client);
  attachSlashCommands(client);

  await client.login(config.token);
  return client;
}

module.exports = { startBot };
