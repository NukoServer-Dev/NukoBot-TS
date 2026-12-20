import type { CommandContext, Commands } from "@nekodev123/botjs";
import { AttachmentBuilder, Colors } from "discord.js";

const commandName = "skin";
const commandData: Commands = {
  name: "skin",
  description: "Minecraftプレイヤーのスキンを表示します。",
  options: [
    {
        name: "mcid",
        description: "プレイヤーのid",
        type: "string",
        required: true
    }
  ],
  allowSocialType: ["discord", "fluxer"]
}

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    const mcid = context.options.mcid
    if (typeof mcid != "string") {
        return;
    }
    
    const url = `https://mc-heads.net/body/${encodeURIComponent(mcid)}/200`

    if (context.interaction) {    
        await context.interaction.editReply({
            embeds: [
                {
                    color: Colors.Green,
                    image: {
                        url: url
                    },
                    title: "スキンを表示しました。"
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
                    description: `${mcid}のスキンを表示しました。`,
                    title: "スキンを表示しました。"
                }
            ]
        })
    }
}

export default { commandName, commandData, execute };