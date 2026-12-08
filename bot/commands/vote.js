const { makeVoteMessage } = require("./links");

async function execute(message) {
  return message.reply(makeVoteMessage());
}

module.exports = {
  name: "vote",
  description: "Get the link to vote for Annie AI.",
  execute
};
