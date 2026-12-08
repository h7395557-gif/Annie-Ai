const {
  Events,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  ActionRowBuilder,
  MessageFlags
} = require("discord.js");

const config = require("../config");
const { getProfile, saveProfile } = require("../utils/profileStore");
const { setAutoChatEnabled } = require("../utils/autoChatStore");
const helpCommand = require("../commands/help");
const { makeVoteMessage, makeSupportMessage } = require("../commands/links");
const pendingProfileEdits = new Map();

const slashCommandData = [
  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show Annie's help center."),

  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check Annie's connection and response latency."),

  new SlashCommandBuilder()
    .setName("profile")
    .setDescription("View your saved Annie profile."),

  new SlashCommandBuilder()
    .setName("profile_edit")
    .setDescription("Update your profile name and gender."),

  new SlashCommandBuilder()
    .setName("autochat")
    .setDescription("Enable or disable AutoChat in this channel.")
    .addStringOption(option =>
      option
        .setName("action")
        .setDescription("Choose whether AutoChat should be on or off.")
        .setRequired(true)
        .addChoices(
          { name: "On", value: "on" },
          { name: "Off", value: "off" }
        )
    ),
  new SlashCommandBuilder()
    .setName("vote")
    .setDescription("Get the link to vote for Annie AI."),
  new SlashCommandBuilder()
    .setName("support")
    .setDescription("Get the Annie AI support server link.")
].map(command => command.toJSON());

async function deploySlashCommands(client) {
  const rest = new REST({ version: "10" }).setToken(config.token);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    { body: slashCommandData }
  );

  console.log("[Discord] Slash commands deployed successfully.");
}

function makeContainer(title, description) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${title}\n${description}`)
    )
    .addSeparatorComponents(new SeparatorBuilder());
}

function profileGender(gender) {
  return String(gender || "Not set").replaceAll("_", " ");
}

function attachSlashCommands(client) {
  client.on(Events.InteractionCreate, async interaction => {
    try {
      if (interaction.isChatInputCommand()) {
        if (interaction.commandName === "help") {
          return interaction.reply(helpCommand.makeHelpMessage());
        }

        if (interaction.commandName === "vote") {
          return interaction.reply(makeVoteMessage());
        }
        if (interaction.commandName === "support") {
          return interaction.reply(makeSupportMessage());
        }
        if (interaction.commandName === "ping") {
          const latency = Math.max(0, Math.round(client.ws.ping));
          const container = makeContainer(
            "Pong!",
            `Annie is online and responding normally.\n\n**Bot Latency**\n\`${latency} ms\`\n\n-# Annie AI • Connection Status`
          );

          return interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
          });
        }

        if (interaction.commandName === "profile") {
          const profile = getProfile(interaction.user.id);

          if (!profile || !profile.completed) {
            return interaction.reply({
              content: "Your profile is not complete yet. Send Annie a message to start profile setup.",
              flags: MessageFlags.Ephemeral
            });
          }

          const container = makeContainer(
            "Your Profile",
            `**Name:** ${profile.name}\n**Gender:** ${profileGender(profile.gender)}\n\nTo update your profile, use \`/profile_edit\`.`
          );

          return interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
          });
        }

        if (interaction.commandName === "profile_edit") {
          const modal = new ModalBuilder()
            .setCustomId("annie_slash_profile_edit_name")
            .setTitle("Edit Your Profile");

          const nameInput = new TextInputBuilder()
            .setCustomId("name")
            .setLabel("Your name")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder("Enter your name")
            .setMinLength(1)
            .setMaxLength(32)
            .setRequired(true);

          modal.addComponents(
            new ActionRowBuilder().addComponents(nameInput)
          );

          return interaction.showModal(modal);
        }

        if (interaction.commandName === "autochat") {
          if (!interaction.inGuild()) {
            return interaction.reply({
              content: "AutoChat can only be configured in a server channel.",
              flags: MessageFlags.Ephemeral
            });
          }

          if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
            return interaction.reply({
              content: "You need the Manage Channels permission to change AutoChat.",
              flags: MessageFlags.Ephemeral
            });
          }

          const action = interaction.options.getString("action", true);
          setAutoChatEnabled(interaction.channelId, action === "on");

          const container = makeContainer(
            `AutoChat ${action.toUpperCase()}`,
            `AutoChat is now **${action.toUpperCase()}** in <#${interaction.channelId}>.`
          );

          return interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
          });
        }
      }

      if (
        interaction.isModalSubmit() &&
        interaction.customId === "annie_slash_profile_edit_name"
      ) {
        const name = interaction.fields.getTextInputValue("name").trim();

        if (!name || name.length > 32) {
          return interaction.reply({
            content: "Please enter a valid name (1–32 characters).",
            flags: MessageFlags.Ephemeral
          });
        }

        pendingProfileEdits.set(interaction.user.id, name);

        const container = makeContainer(
          "Choose Your Gender",
          `Name: **${name}**\n\nSelect your gender below to save your profile.`
        );

        container.addActionRowComponents(
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`annie_slash_profile_gender:${interaction.user.id}`)
              .setPlaceholder("Select your gender")
              .addOptions(
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Other", value: "other" },
                { label: "Prefer not to say", value: "prefer_not_to_say" }
              )
          )
        );

        return interaction.reply({
          components: [container],
          flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
      }

      if (
        interaction.isStringSelectMenu() &&
        interaction.customId.startsWith("annie_slash_profile_gender:")
      ) {
        const userId = interaction.customId.split(":")[1];

        if (interaction.user.id !== userId) {
          return interaction.reply({
            content: "This profile editor belongs to another user.",
            flags: MessageFlags.Ephemeral
          });
        }

        const name = pendingProfileEdits.get(userId);

        if (!name) {
          return interaction.reply({
            content: "Your profile edit session expired. Please use `/profile_edit` again.",
            flags: MessageFlags.Ephemeral
          });
        }

        const gender = interaction.values[0];
        const allowed = ["male", "female", "other", "prefer_not_to_say"];

        if (!allowed.includes(gender)) {
          return interaction.reply({
            content: "Invalid gender selection.",
            flags: MessageFlags.Ephemeral
          });
        }

        saveProfile(userId, { name, gender });
        pendingProfileEdits.delete(userId);

        const container = makeContainer(
          "Profile Updated",
          `Your profile has been saved successfully!\n\n**Name:** ${name}\n**Gender:** ${profileGender(gender)}`
        );

        return interaction.update({
          components: [container],
          flags: MessageFlags.IsComponentsV2
        });
      }
    } catch (error) {
      console.error("[Discord] Slash command error:", error);

      const response = {
        content: "This command could not be completed. Please try again.",
        flags: MessageFlags.Ephemeral
      };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(response).catch(() => {});
      } else if (interaction.isRepliable()) {
        await interaction.reply(response).catch(() => {});
      }
    }
  });
}

module.exports = {
  attachSlashCommands,
  deploySlashCommands
};
