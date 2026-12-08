const {
  Events,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags
} = require("discord.js");

const { getProfile, saveProfile } = require("../utils/profileStore");
const config = require("../config");

const pendingNames = new Map();

function makeContainer(title, description) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${title}\n${description}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());
}

function sendWelcome(message) {
  const userId = message.author.id;

  const container = makeContainer(
    "Welcome to Annie AI!",
    "Before we start chatting, please complete your profile.\n\nClick the button below to enter your name."
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`annie_start:${userId}`)
        .setLabel("Enter Name")
        .setStyle(ButtonStyle.Primary)
    )
  );

  return message.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { repliedUser: false }
  });
}

function sendGenderQuestion(interaction, name) {
  const container = makeContainer(
    `Nice to meet you, ${name}!`,
    "Please select your gender to complete your profile."
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`annie_gender:${interaction.user.id}`)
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

function attachInteractionCreate(client) {
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (!interaction.isButton() && !interaction.isModalSubmit() && !interaction.isStringSelectMenu()) return;
      if (interaction.isButton()) {
        if (interaction.customId === "annie_owner_panel") {
          if (!config.ownerId || interaction.user.id !== config.ownerId) {
            return interaction.reply({
              content: "Bot owner see this panel.",
              flags: MessageFlags.Ephemeral
            });
          }

          const ownerPanel = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "# ♡ Annie AI — Owner Panel\\nOwner-only command reference."
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## 📢 Announcement\\n" +
                "`!announcement <message>`\\n" +
                "Send an announcement to each connected server's most recently used AI channel. Servers without a saved recent AI channel are skipped.\\n\\n" +
                "## 🔐 Audit Logging\\n" +
                "`!login` — Set the current channel as the global audit log destination and enable AI conversation logging.\\n" +
                "`!logout` — Disable global AI conversation audit logging.\\n\\n" +
                "-# These commands can only be used by the configured bot owner."
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent("-# Annie AI • Owner Panel")
            );

          return interaction.reply({
            components: [ownerPanel],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            allowedMentions: { parse: [] }
          });
        }

        if (interaction.customId === "annie_action_commands") {
          const container = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "# ♡ Annie AI — Action Commands\nAll available safe anime actions. Use an action with a user mention, for example: `!wave @user`."
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## Reactions (20)\n" +
                "`!angry` · `!blush` · `!bleh` · `!bored` · `!confused`\n" +
                "`!cry` · `!happy` · `!laugh` · `!nope` · `!pout`\n" +
                "`!shocked` · `!shrug` · `!smile` · `!smug` · `!stare`\n" +
                "`!teehee` · `!think` · `!tired` · `!scared` · `!surprised`"
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## Friendly Actions (14)\n" +
                "`!bonk` · `!clap` · `!facepalm` · `!feed`\n" +
                "`!handshake` · `!highfive` · `!hug` · `!nod`\n" +
                "`!pat` · `!salute` · `!thumbsup` · `!wag`\n" +
                "`!wave` · `!wink`"
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## Fun & Activities (13)\n" +
                "`!dance` · `!nya` · `!sip` · `!sleep` · `!spin`\n" +
                "`!yawn` · `!hi` · `!bye` · `!yay` · `!sorry`\n" +
                "`!carry` · `!eat` · `!run`"
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent("-# Annie AI • Action Commands")
            );

          return interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            allowedMentions: { parse: [] }
          });
        }

        if (!interaction.customId.startsWith("annie_start:")) return;

        const ownerId = interaction.customId.split(":")[1];

        if (interaction.user.id !== ownerId) {
          return interaction.reply({
            content: "This profile setup belongs to another user.",
            flags: MessageFlags.Ephemeral
          });
        }

        if (getProfile(ownerId)) {
          return interaction.reply({
            content: "Your profile is already complete!",
            flags: MessageFlags.Ephemeral
          });
        }

        const modal = new ModalBuilder()
          .setCustomId(`annie_name:${ownerId}`)
          .setTitle("Your Name");

        const nameInput = new TextInputBuilder()
          .setCustomId("name")
          .setLabel("Please enter your name")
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

      if (interaction.isModalSubmit()) {
        if (!interaction.customId.startsWith("annie_name:")) return;

        const ownerId = interaction.customId.split(":")[1];

        if (interaction.user.id !== ownerId) {
          return interaction.reply({
            content: "This profile setup belongs to another user.",
            flags: MessageFlags.Ephemeral
          });
        }

        if (getProfile(ownerId)) {
          return interaction.reply({
            content: "Your profile is already complete!",
            flags: MessageFlags.Ephemeral
          });
        }

        const name = interaction.fields.getTextInputValue("name").trim();

        if (!name || name.length > 32) {
          return interaction.reply({
            content: "Please enter a valid name (1–32 characters).",
            flags: MessageFlags.Ephemeral
          });
        }

        pendingNames.set(ownerId, name);
        return sendGenderQuestion(interaction, name);
      }

      if (interaction.isStringSelectMenu()) {
        if (!interaction.customId.startsWith("annie_gender:")) return;

        const ownerId = interaction.customId.split(":")[1];

        if (interaction.user.id !== ownerId) {
          return interaction.reply({
            content: "This profile setup belongs to another user.",
            flags: MessageFlags.Ephemeral
          });
        }

        if (getProfile(ownerId)) {
          return interaction.reply({
            content: "Your profile is already complete!",
            flags: MessageFlags.Ephemeral
          });
        }

        const name = pendingNames.get(ownerId);

        if (!name) {
          return interaction.reply({
            content: "Your name session expired. Please start onboarding again.",
            flags: MessageFlags.Ephemeral
          });
        }

        const gender = interaction.values[0];
        const allowed = [
          "male",
          "female",
          "other",
          "prefer_not_to_say"
        ];

        if (!allowed.includes(gender)) return;

        saveProfile(ownerId, { name, gender });
        pendingNames.delete(ownerId);

        const container = makeContainer(
          "Profile Completed!",
          `Welcome to Annie AI, **${name}**!\n\nYour profile has been saved. You can now chat with Annie.\n\n-# Annie AI • Setup Complete`
        );

        return interaction.update({
          components: [container],
          flags: MessageFlags.IsComponentsV2
        });
      }
    } catch (error) {
      console.error("[Discord] Onboarding interaction error:", error.message);

      const response = {
        content: "Something went wrong during profile setup. Please try again.",
        flags: MessageFlags.Ephemeral
      };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(response).catch(() => {});
      } else {
        await interaction.reply(response).catch(() => {});
      }
    }
  });
}

module.exports = {
  attachInteractionCreate,
  sendWelcome
};
