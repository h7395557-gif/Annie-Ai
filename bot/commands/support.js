const { makeSupportMessage } = require("./links");

async function execute(message) {
  return message.reply(makeSupportMessage());
}

module.exports = {
  name: "support",
  description: "Get the Annie AI support server link.",
  execute
};
