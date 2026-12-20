import type { CommandContext, Commands } from "@nekodev123/botjs";
import { Colors } from "discord.js";

const commandName = "5000";
const commandData: Commands = {
  name: "5000",
  description: "5000兆円ほしい!",
  allowSocialType: ["discord", "fluxer"],
  options: [
    {
        name: "up",
        description: "上の部分を入力",
        type: "string",
        required: true
    },
    {
        name: "down",
        description: "下の部分を入力",
        type: "string",
        required: true
    }
  ],
}

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    const up = context.options.up
    if (typeof up != "string") {
        return;
    }

    const down = context.options.down
    if (typeof down != "string") {
        return;
    }

    const url = `https://gsapi.cbrx.io/image?top=${encodeURIComponent(up)}&bottom=${encodeURIComponent(down)}&type=png`

    if (context.interaction) {    
        await context.interaction.editReply({
            embeds: [
                {
                    color: Colors.Green,
                    image: {
                        url: url
                    },
                    description: `by 5000兆円API`,
                    title: "5000兆円ほしい！"
                }
            ]
        })
    } else {
        await context.message.reply({
            embeds: [
                {
                    image: {
                        url: url
                    },
                    color: Colors.Green,
                    description: `by 5000兆円API`,
                    title: "5000兆円ほしい！"
                }
            ]
        })
    }
}

export default { commandName, commandData, execute };