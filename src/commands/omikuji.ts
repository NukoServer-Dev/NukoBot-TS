import type { CommandContext, Commands } from "@nekodev123/botjs";
import { Colors } from "discord.js";

const commandName = "omikuji";
const commandData: Commands = {
  name: "omikuji",
  description: "おみくじを引きます。",
  options: [],
  allowSocialType: ["discord", "fluxer"]
}

const results = ['大吉', '中吉', '小吉', '末吉', '凶', '大凶']

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    const result = results[Math.floor(Math.random() * results.length)];

    if (context.interaction) {
        await context.interaction.editReply({
            embeds: [
                {
                    description: `🥠 ${result}`,
                    color: Colors.Blue
                }
            ]
        })
    } else {
        await context.message.reply({
            embeds: [
                {
                    description: `🥠 ${result}`,
                    color: Colors.Blue
                }
            ]
        })
    }
}

export default { commandName, commandData, execute };