const fs = require("node:fs");
const path = require("node:path");

const settingsPath = path.join(__dirname, "..", "data", "autochat.json");

function loadChannels() {
  try {
    const data = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    return new Set(Array.isArray(data.channels) ? data.channels : []);
  } catch {
    return new Set();
  }
}

const autoChatChannels = loadChannels();

function saveChannels() {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(
    settingsPath,
    JSON.stringify({ channels: [...autoChatChannels] }, null, 2)
  );
}

function isAutoChatEnabled(channelId) {
  return autoChatChannels.has(channelId);
}

function setAutoChatEnabled(channelId, enabled) {
  if (enabled) {
    autoChatChannels.add(channelId);
  } else {
    autoChatChannels.delete(channelId);
  }

  saveChannels();
}

module.exports = {
  isAutoChatEnabled,
  setAutoChatEnabled
};
