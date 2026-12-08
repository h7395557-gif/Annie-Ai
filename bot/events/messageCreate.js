const {
  Events,
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");


const { generateReply } = require("../ai/chat");
const config = require("../config");
const { getEmoji } = require("../utils/emoji");
const { getProfile } = require("../utils/profileStore");
const { isAutoChatEnabled, setAutoChatEnabled } = require("../utils/autoChatStore");
const { sendWelcome } = require("./interactionCreate");
const {
  setRecentChannel,
  ensureAuditNotice,
  logAIConversation
} = require("../utils/ownerTools");

const conversations = new Map();
const onboardingPrompted = new Set();
const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 1900;

function splitMessage(text) {
  const chunks = [];

  while (text.length > MAX_MESSAGE_LENGTH) {
    let splitAt = text.lastIndexOf("\n", MAX_MESSAGE_LENGTH);

    if (splitAt < MAX_MESSAGE_LENGTH / 2) {
      splitAt = text.lastIndexOf(" ", MAX_MESSAGE_LENGTH);
    }

    if (splitAt < MAX_MESSAGE_LENGTH / 2) {
      splitAt = MAX_MESSAGE_LENGTH;
    }

    chunks.push(text.slice(0, splitAt));
    text = text.slice(splitAt).trimStart();
  }

  if (text.length) chunks.push(text);
  return chunks;
}

async function isReplyToBot(message, client) {
  if (!message.reference?.messageId) return false;

  try {
    const referencedMessage = await message.fetchReference();
    return referencedMessage.author.id === client.user.id;
  } catch {
    return false;
  }
}

function attachMessageCreate(client) {
  client.on(Events.MessageCreate, async (message) => {
    try {
      if (message.author.bot) return;

      const isDM = !message.guildId;
      const content = message.content.trim();
      const command = `${config.prefix}autochat`;

      if (!isDM && content.toLowerCase().startsWith(command.toLowerCase())) {
        const action = content.slice(command.length).trim().toLowerCase();

        if (!["on", "off"].includes(action)) {
          await message.reply({
            content: `Usage: \`${command} on\` or \`${command} off\``,
            allowedMentions: { repliedUser: false }
          });
          return;
        }

        const canManage = message.member?.permissions?.has(
          PermissionFlagsBits.ManageChannels
        );

        if (!canManage) {
          await message.reply({
            content: `${getEmoji("error")} You need the Manage Channels permission to change AutoChat.`,
            allowedMentions: { repliedUser: false }
          });
          return;
        }

        if (action === "on") {
          setAutoChatEnabled(message.channelId, true);
        } else {
          setAutoChatEnabled(message.channelId, false);
        }


        const container = new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# ${getEmoji("success")} AutoChat ${action.toUpperCase()}\nAutoChat is now **${action.toUpperCase()}** in this channel.`
            )
          )
          .addSeparatorComponents(new SeparatorBuilder())
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent("-# Annie AI • Channel Settings")
          );

        await message.reply({
          components: [container],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { repliedUser: false }
        });

        return;
      }

      if (content.startsWith(config.prefix)) return;

      const isMentioned = message.mentions.has(client.user);
      const isBotReply = await isReplyToBot(message, client);
      const isAutoChat = !isDM && isAutoChatEnabled(message.channelId);

      if (!isDM && !isMentioned && !isBotReply && !isAutoChat) return;

      const prompt = content
        .replace(new RegExp(`<@!?${client.user.id}>`, "g"), "")
        .trim();

      if (!prompt) return;

      const profile = getProfile(message.author.id);

      if (!profile || !profile.completed) {
        if (!onboardingPrompted.has(message.author.id)) {
          onboardingPrompted.add(message.author.id);
          await sendWelcome(message);
        }

        return;
      }

      onboardingPrompted.delete(message.author.id);

      if (!isDM) {
        await ensureAuditNotice(message);
      }

      const conversationKey = `${message.channelId}:${message.author.id}`;

      if (!conversations.has(conversationKey)) {
        conversations.set(conversationKey, []);
      }

      const history = conversations.get(conversationKey);

      history.push({
        role: "user",
        content: prompt
      });

      const recentHistory = history.slice(-MAX_HISTORY);

      await message.channel.sendTyping().catch(() => {});

      const reply = await generateReply(recentHistory, profile);

      history.push({
        role: "assistant",
        content: reply
      });

      conversations.set(
        conversationKey,
        history.slice(-MAX_HISTORY)
      );

      const chunks = splitMessage(reply);

      if (chunks.length) {
        await message.reply({
          content: chunks[0],
          allowedMentions: { repliedUser: false }
        });

        for (const chunk of chunks.slice(1)) {
          await message.channel.send({
            content: chunk,
            allowedMentions: { parse: [] }
          });
        }
      }

      if (!isDM) {
        const mode = isAutoChat
          ? "AutoChat"
          : isMentioned
            ? "Mention"
            : "Reply";

        setRecentChannel(message.guildId, message.channelId);
        await logAIConversation(client, message, prompt, reply, mode);
      }
    } catch (error) {
      console.error("Discord AI message error:", error.message);

      await message.reply({
        content: `${getEmoji("error")} Sorry, I could not process that message. Please try again later.`,
        allowedMentions: { repliedUser: false }
      }).catch(() => {});
    }
  });
}

module.exports = attachMessageCreate;
