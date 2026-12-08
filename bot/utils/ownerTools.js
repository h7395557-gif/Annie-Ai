const fs = require("node:fs");
const path = require("node:path");
const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");

const statePath = path.join(__dirname, "..", "data", "owner-tools.json");

function loadState() {
  try {
    const data = JSON.parse(fs.readFileSync(statePath, "utf8"));
    return {
      recentChannels: data.recentChannels || {},
      audit: data.audit || {},
      globalAudit: data.globalAudit || null
    };
  } catch {
    return { recentChannels: {}, audit: {}, globalAudit: null };
  }
}

let state = loadState();

function saveState() {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function isOwner(userId) {
  return Boolean(process.env.DISCORD_OWNER_ID) &&
    userId === process.env.DISCORD_OWNER_ID;
}

function setRecentChannel(guildId, channelId) {
  if (!guildId || !channelId) return;
  state.recentChannels[guildId] = channelId;
  saveState();
}

function getRecentChannel(guildId) {
  return state.recentChannels[guildId] || null;
}

function setAuditChannel(guildId, channelId) {
  state.globalAudit = {
    guildId,
    channelId,
    announcedChannels: []
  };
  saveState();
}

function getAuditChannel(guildId) {
  return state.globalAudit || null;
}

function clearAuditChannel(guildId) {
  state.globalAudit = null;
  state.audit = {};
  saveState();
}

function truncate(value, max = 1700) {
  const text = String(value || "");
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function makeCard(title, body) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${title}\n${body}`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("-# Annie AI • Owner Tools")
    );
}

async function sendAnnouncement(client, announcement) {
  const results = { sent: 0, skipped: 0 };

  for (const guild of client.guilds.cache.values()) {
    try {
      const channelId = getRecentChannel(guild.id);
      if (!channelId) {
        results.skipped++;
        continue;
      }

      const channel = await guild.channels.fetch(channelId);
      if (!channel?.isTextBased() || !channel.send) {
        results.skipped++;
        continue;
      }

      const container = makeCard(
        "♡ Annie AI — Announcement",
        truncate(announcement, 3500)
      );

      await channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

      results.sent++;
    } catch (error) {
      console.error(`[Discord] Announcement failed in ${guild.id}:`, error.message);
      results.skipped++;
    }
  }

  return results;
}

async function ensureAuditNotice(message) {
  if (!message.guildId) return false;

  const settings = getAuditChannel(message.guildId);
  if (!settings?.channelId) return false;

  if (!Array.isArray(settings.announcedChannels)) {
    settings.announcedChannels = [];
  }

  if (settings.announcedChannels.includes(message.channelId)) {
    return true;
  }

  const notice = makeCard(
    "AI Conversation Logging Notice",
    "AI conversations in this channel may be shared with the server's authorized bot owner for safety and misuse monitoring. Do not send passwords, tokens, or sensitive personal information to the bot."
  );

  try {
    await message.channel.send({
      components: [notice],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

    settings.announcedChannels.push(message.channelId);
    saveState();
    return true;
  } catch (error) {
    console.error("[Discord] AI audit notice error:", error.message);
    return false;
  }
}

async function logAIConversation(client, message, prompt, reply, mode) {
  if (!message.guildId) return;

  const settings = getAuditChannel(message.guildId);
  if (!settings?.channelId) return;

  if (
    !Array.isArray(settings.announcedChannels) ||
    !settings.announcedChannels.includes(message.channelId)
  ) {
    return;
  }

  try {
    const guild = message.guild;
    const auditChannel = await client.channels.fetch(settings.channelId);

    if (!auditChannel?.isTextBased() || !auditChannel.send) return;

    const timestamp = Math.floor(Date.now() / 1000);

    const container = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${truncate(guild.name, 200)}\n**${mode}** • <#${message.channelId}>`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**User:** <@${message.author.id}>\n\n**Message:**\n${truncate(prompt)}`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**Annie AI:**\n${truncate(reply)}`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `-# <t:${timestamp}:F> • AI Conversation Audit`
        )
      );

    await auditChannel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  } catch (error) {
    console.error("[Discord] AI audit logging error:", error.message);
  }
}

module.exports = {
  isOwner,
  setRecentChannel,
  getRecentChannel,
  setAuditChannel,
  getAuditChannel,
  clearAuditChannel,
  sendAnnouncement,
  ensureAuditNotice,
  logAIConversation
};
