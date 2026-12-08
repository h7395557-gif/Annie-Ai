const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  MessageFlags
} = require("discord.js");

const config = require("../config");

function makeLinkMessage(title, description, label, url, missingKey) {
  let parsed;

  try {
    parsed = new URL(url || "");
    if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("Invalid URL");
  } catch {
    return {
      content: `The link is not configured yet. Please set ${missingKey} in the .env file.`,
      allowedMentions: { parse: [] }
    };
  }

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${title}\n${description}`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel(label)
          .setStyle(ButtonStyle.Link)
          .setURL(parsed.toString())
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("-# Annie AI")
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

function makeVoteMessage() {
  return makeLinkMessage(
    "Vote for Annie AI!",
    "Enjoying Annie? Support the project by voting for Annie using the button below. Thank you for your support!",
    "🗳️ Vote Now",
    config.voteUrl,
    "VOTE_URL"
  );
}

function makeSupportMessage() {
  return makeLinkMessage(
    "Annie AI — Support Server",
    "Need help, want to share feedback, or have a question? Join the Annie AI support server using the button below.",
    "Join Support Server",
    config.supportServerUrl,
    "SUPPORT_SERVER_URL"
  );
}

module.exports = { makeVoteMessage, makeSupportMessage };
