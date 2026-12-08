const fs = require("node:fs");
const path = require("node:path");

const dataDirectory = path.join(__dirname, "..", "data");
const profilesPath = path.join(dataDirectory, "profiles.json");

function loadProfiles() {
  try {
    const data = JSON.parse(fs.readFileSync(profilesPath, "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

let profiles = loadProfiles();

function saveProfiles() {
  fs.mkdirSync(dataDirectory, { recursive: true });

  const temporaryPath = `${profilesPath}.tmp`;

  fs.writeFileSync(
    temporaryPath,
    JSON.stringify(profiles, null, 2),
    { mode: 0o600 }
  );

  fs.renameSync(temporaryPath, profilesPath);
}

function getProfile(userId) {
  return profiles[userId] || null;
}

function saveProfile(userId, profile) {
  profiles[userId] = {
    name: profile.name,
    gender: profile.gender,
    completed: true,
    updatedAt: new Date().toISOString()
  };

  saveProfiles();
  return profiles[userId];
}

module.exports = {
  getProfile,
  saveProfile
};
