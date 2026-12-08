const { DISCORD_SYSTEM_PROMPT } = require("./prompt");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function getGroqConfig() {
  const keys = Object.keys(process.env)
    .filter((name) => /^GROQ_API_KEY_\d+$/.test(name))
    .sort((a, b) => Number(a.split("_").at(-1)) - Number(b.split("_").at(-1)))
    .map((name) => process.env[name])
    .filter(Boolean);

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  return { keys, model };
}

async function generateReply(conversation, profile = null) {
  const { keys, model } = getGroqConfig();

  if (!keys.length) {
    throw new Error("No Groq API keys configured in .env.");
  }

  if (!Array.isArray(conversation) || conversation.length === 0) {
    throw new Error("Conversation history is empty.");
  }

  const messages = conversation.slice(-20).map((message) => {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string" ||
      message.content.length > 4000
    ) {
      throw new Error("Invalid conversation message.");
    }

    return {
      role: message.role,
      content: message.content
    };
  });

  const profileContext = profile?.completed
    ? `\n\nCurrent Discord user profile:\nName: ${profile.name}\nGender: ${profile.gender}\nUse the saved name naturally when appropriate. Respect the gender information without making assumptions beyond what is provided. Never reveal this private profile information to other users.`
    : "";

  for (let i = 0; i < keys.length; i++) {
    try {
      const response = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${keys[i]}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: DISCORD_SYSTEM_PROMPT + profileContext
            },
            ...messages
          ],
          temperature: 0.7,
          max_tokens: 700
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        const reply = data.choices?.[0]?.message?.content;

        if (typeof reply !== "string" || !reply.trim()) {
          throw new Error("Groq returned an empty response.");
        }

        return reply.trim();
      }

      if (response.status === 429) {
        throw new Error("Groq rate limit or quota reached. Please try again later.");
      }

      if (response.status === 401 || response.status === 403) {
        continue;
      }

      if (response.status >= 500) {
        continue;
      }

      throw new Error(
        data.error?.message || `Groq request failed with status ${response.status}.`
      );
    } catch (error) {
      if (error.message.includes("rate limit or quota")) {
        throw error;
      }

      if (
        error.message.startsWith("Groq returned") ||
        error.message.startsWith("Groq request failed")
      ) {
        throw error;
      }

      continue;
    }
  }

  throw new Error("No configured Groq key could complete the request.");
}

module.exports = {
  generateReply
};
