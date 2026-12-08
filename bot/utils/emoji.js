const emojiIds = {
  home: "",
  back: "",
  next: "",
  previous: "",
  success: "",
  error: "",
  warning: "",
  info: "",
  loading: "",
  arrowRight: "",
  arrowLeft: "",
  settings: "",
  bot: "",
  chat: "",
  ping: "",
  online: "",
  offline: ""
};

const fallbackEmojis = {
  home: "🏠",
  back: "⬅️",
  next: "➡️",
  previous: "⬅️",
  success: "✅",
  error: "❌",
  warning: "⚠️",
  info: "ℹ️",
  loading: "⏳",
  arrowRight: "➡️",
  arrowLeft: "⬅️",
  settings: "⚙️",
  bot: "🤖",
  chat: "💬",
  ping: "📡",
  online: "🟢",
  offline: "🔴"
};

function getEmoji(name) {
  const id = emojiIds[name];

  if (id && /^\d+$/.test(id)) {
    return `<:${name}:${id}>`;
  }

  return fallbackEmojis[name] || "❔";
}

module.exports = {
  emojiIds,
  fallbackEmojis,
  getEmoji
};
