const { Events } = require("discord.js");
const config = require("../config");
const pingCommand = require("../commands/ping");
const profileCommand = require("../commands/profile");
const helpCommand = require("../commands/help");
const voteCommand = require("../commands/vote");
const supportCommand = require("../commands/support");
const { executeAction } = require("../commands/actions");
const {
  isOwner,
  setAuditChannel,
  clearAuditChannel,
  sendAnnouncement
} = require("../utils/ownerTools");

const commands = new Map([
  [pingCommand.name, pingCommand],
  [profileCommand.name, profileCommand],
  [helpCommand.name, helpCommand],
[voteCommand.name, voteCommand],
[supportCommand.name, supportCommand]
]);

function attachCommandCreate(client) {
  client.on(Events.MessageCreate, async (message) => {
    try {
      if (message.author.bot) return;

      const prefix = config.prefix;

      if (!message.content.startsWith(prefix)) return;

      const args = message.content.slice(prefix.length).trim().split(/\s+/);
      const commandName = (args.shift() || "").toLowerCase();
      const command = commands.get(commandName);

      if (!message.guildId && commandName !== "profile") return;

      if (command) {
        await command.execute(message, client, args);
        return;
      }

      if (["announcement", "login", "logout"].includes(commandName)) {
        if (!isOwner(message.author.id)) {
          await message.reply("Owner only: You cannot use this command.");
          return;
        }

        if (commandName === "announcement") {
          const announcement = args.join(" ").trim();

          if (!announcement) {
            await message.reply("Usage: !announcement <message>");
            return;
          }

          const result = await sendAnnouncement(client, announcement);
          await message.reply(
            `Announcement sent to ${result.sent} server(s). Skipped: ${result.skipped}.`
          );
          return;
        }

        if (commandName === "login") {
          setAuditChannel(message.guildId, message.channelId);
          await message.reply(
            "GLOBAL AI conversation logging enabled. All connected servers will use this channel as the owner audit destination. Members will receive a notice before their channel's AI conversations are logged."
          );
          return;
        }

        if (commandName === "logout") {
          clearAuditChannel(message.guildId);
          await message.reply("GLOBAL AI conversation logging disabled for all connected servers.");
          return;
        }
      }

      await executeAction(message, commandName);
    } catch (error) {
      console.error("Discord command error:", error.message);

      await message.reply({
        content: "This command could not be completed. Please try again.",
        allowedMentions: { repliedUser: false }
      }).catch(() => {});
    }
  });
}

module.exports = attachCommandCreate;
