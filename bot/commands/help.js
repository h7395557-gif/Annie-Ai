const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  MessageFlags
} = require("discord.js");

function makeHelpMessage() {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "# ♡ Annie AI — Help Center\nHere are all currently available commands and chat features."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Commands\n" +
        "`!help` — Show this help menu.\n" +
        "`!ping` — Check Annie's response.\n" +
        "`!profile` — View your saved profile.\n" +
        "`!profile Your Name male` — Update your profile.\n" +
        "`!autochat on` — Enable AutoChat in the current channel.\n" +
        "`!autochat off` — Disable AutoChat in the current channel.\n" +
"`!vote` — Vote for Annie AI.\n" +
"`!support` — Join the Annie AI support server."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Chat with Annie\n" +
        "• Send Annie a direct message.\n" +
        "• Mention Annie in a server channel.\n" +
        "• Reply to one of Annie's messages.\n" +
        "• Use AutoChat in an enabled channel.\n\n" +
        "## Getting Started\n" +
        "Complete the profile setup when Annie welcomes you. Your profile is saved for future sessions."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("annie_action_commands")
          .setLabel("See Action Commands")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId("annie_owner_panel")
          .setLabel("Owner Panel")
          .setStyle(ButtonStyle.Danger)
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("-# Annie AI • Help Center")
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

async function execute(message) {
  return message.reply(makeHelpMessage());
}

module.exports = {
  name: "help",
  description: "Show all available Annie commands.",
  execute,
  makeHelpMessage
};
