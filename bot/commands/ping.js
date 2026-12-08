const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");

const { getEmoji } = require("../utils/emoji");

async function execute(message, client) {
  const responseTime = Math.max(
    0,
    Date.now() - message.createdTimestamp
  );

  const botLatency = Math.max(0, Math.round(client.ws.ping));

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${getEmoji("ping")} Pong!\nAnnie is online and responding normally.`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Bot Latency**\n\`${botLatency} ms\`\n\n**Response Time**\n\`${responseTime} ms\`\n\n-# Annie AI • Connection Status`
      )
    );

  await message.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { repliedUser: false }
  });
}

module.exports = {
  name: "ping",
  description: "Check Annie's connection and response latency.",
  execute
};
