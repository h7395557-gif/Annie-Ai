const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");

const { getProfile, saveProfile } = require("../utils/profileStore");

const genders = {
  male: "male",
  female: "female",
  other: "other",
  "prefer not to say": "prefer_not_to_say",
  prefer_not_to_say: "prefer_not_to_say",
  "he/him": "male",
  "she/her": "female",
  "they/them": "other"
};

function makeResponse(title, description) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${title}\n${description}`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("-# Annie AI • User Profile")
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  };
}

async function execute(message, client, args) {
  if (!args.length) {
    const profile = getProfile(message.author.id);

    if (!profile || !profile.completed) {
      return message.reply(makeResponse(
        "Profile Not Found",
        "Your profile is not complete yet. Send a message to Annie to start onboarding."
      ));
    }

    return message.reply(makeResponse(
      "Your Profile",
      `**Name:** ${profile.name}\n**Gender:** ${profile.gender.replaceAll("_", " ")}\n\nTo update your profile, use:\n\`!profile Your Name male\``
    ));
  }

  const raw = args.join(" ").trim();
  const lower = raw.toLowerCase();

  let name;
  let genderInput;

  if (lower.endsWith("prefer not to say")) {
    name = raw.slice(0, -"prefer not to say".length).trim();
    genderInput = "prefer not to say";
  } else {
    const values = raw.split(/\s+/);
    genderInput = values.pop().toLowerCase();
    name = values.join(" ").trim();
  }

  const gender = genders[genderInput];
  if (!gender || !name || name.length > 32) {
    return message.reply(makeResponse(
      "Invalid Profile Details",
      "Please use:\n`!profile Your Name male`\n\nGender options: `male`, `female`, `other`, `prefer not to say`."
    ));
  }

  saveProfile(message.author.id, { name, gender });

  return message.reply(makeResponse(
    "Profile Updated",
    `Your profile has been saved successfully!\n\n**Name:** ${name}\n**Gender:** ${gender.replaceAll("_", " ")}`
  ));
}

module.exports = {
  name: "profile",
  description: "View or update your Annie profile.",
  execute
};
