const { ActivityType } = require("discord.js");
const config = require("../config");

const allowedStatuses = new Set([
  "online",
  "idle",
  "dnd",
  "invisible"
]);

function handleReady(client) {
  console.log("[Discord] Connected successfully.");
  console.log(`[Discord] Logged in as ${client.user.tag}`);
  console.log(`[Discord] Bot ID: ${client.user.id}`);

  const status = allowedStatuses.has(config.status)
    ? config.status
    : "online";

  let showWatching = true;

  function updatePresence() {
    const guilds = [...client.guilds.cache.values()];
    const serverCount = guilds.length;
    const totalUsers = guilds.reduce(
      (total, guild) => total + (guild.memberCount || 0),
      0
    );

    const activity = showWatching
      ? {
          name: `${totalUsers} users // ${serverCount} servers`,
          type: ActivityType.Watching
        }
      : {
          name: "Custom Status",
          type: ActivityType.Custom,
          state: config.statusText
        };

    client.user.setPresence({
      status,
      activities: [activity]
    });

    showWatching = !showWatching;
  }

  updatePresence();
  setInterval(updatePresence, 5000);

  console.log("[Discord] Rotating status every 5 seconds.");
  console.log("[Discord] Ready to receive messages and commands.");
}

module.exports = handleReady;
