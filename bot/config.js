const config = {
  token: process.env.DISCORD_BOT_TOKEN || "",
  ownerId: process.env.DISCORD_OWNER_ID || "",
  prefix: "!",
  voteUrl: process.env.VOTE_URL || "",
  supportServerUrl: process.env.SUPPORT_SERVER_URL || "",
  statusText: process.env.BOT_STATUS_TEXT || "Prefix !",
  status: (process.env.BOT_STATUS || "online").toLowerCase()
};

module.exports = config;
