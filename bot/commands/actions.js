const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags
} = require("discord.js");

const API_BASE = "https://api.gifukai.com/v1";

const SAFE_ACTIONS = new Set([
  "angry", "blush", "bleh", "bonk", "bored", "clap",
  "confused", "cry", "dance", "facepalm", "feed",
  "happy", "handshake", "highfive", "hug", "laugh",
  "nod", "nope", "nya", "pat", "pout", "salute",
  "shocked", "shrug", "sip", "sleep", "smile",
  "smug", "spin", "stare", "teehee", "think",
  "thumbsup", "wag", "wave", "wink", "yawn",
  "hi", "bye", "yay", "sorry", "tired",
  "scared", "surprised", "carry", "eat", "run"
]);

function makeContainer(title, description, gifUrl = null, anime = null) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${title}\n${description}`
      )
    );

  if (gifUrl) {
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(gifUrl)
        )
      );
  }

  if (anime) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# Anime: ${anime}`)
    );
  }

  container
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("-# Annie AI • Anime GIFs")
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

async function executeAction(message, actionName) {
  const action = String(actionName || "").toLowerCase();
  const target = message.mentions.users.first();

  if (!target) {
    return message.reply({
      content: `Usage: \`!${action || "action"} @user\``,
      allowedMentions: { repliedUser: false }
    });
  }

  if (!SAFE_ACTIONS.has(action)) {
    return message.reply(
      makeContainer(
        "Action Not Available",
        "This anime action is not available. Try another action."
      )
    );
  }

  try {
    const response = await fetch(`${API_BASE}/${encodeURIComponent(action)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });

    if (response.status === 404) {
      return message.reply(
        makeContainer(
          "Action Not Available",
          "No GIF was found for this action. Try another one."
        )
      );
    }

    if (!response.ok) {
      throw new Error(`GIF API returned ${response.status}`);
    }

    const gif = await response.json();

    if (
      gif.action !== action ||
      !gif.url ||
      gif.content_type !== "image/gif" ||
      !gif.anime
    ) {
      throw new Error("Invalid GIF API response");
    }

    const mediaUrl = new URL(gif.url);

    if (
      mediaUrl.protocol !== "https:" ||
      mediaUrl.hostname !== "cdn.gifukai.com"
    ) {
      throw new Error("Unsupported GIF media host");
    }

    const mediaResponse = await fetch(mediaUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(10000)
    });

    const mediaType = mediaResponse.headers.get("content-type") || "";

    if (!mediaResponse.ok || !mediaType.toLowerCase().includes("image/gif")) {
      throw new Error("GIF media is not accessible");
    }

    const description =
      `**${message.author.username}** → <@${target.id}>`;

    const title =
      `Anime ${action.charAt(0).toUpperCase() + action.slice(1)}`;

    const container = makeContainer(
      title,
      description,
      mediaUrl.toString(),
      gif.anime
    );

    await message.reply({
      ...container,
      allowedMentions: {
        users: [target.id],
        repliedUser: false
      },
    });
  } catch (error) {
    console.error("[Discord] Gifukai action error:", error.message);

    await message.reply(
      makeContainer(
        "GIF Service Unavailable",
        "The anime GIF could not be loaded. Please try again later."
      )
    );
  }
}

module.exports = { executeAction };
