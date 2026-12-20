import type { CommandContext, Commands } from "@nekodev123/botjs";
import { AttachmentBuilder, Colors } from "discord.js";

const commandName = "fox";
const commandData: Commands = {
  name: "fox",
  description: "狐の画像を表示します。",
  allowSocialType: ["discord", "fluxer"]
}

type FoxAPI = {
  image: string;
  url: string;
};

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    const resp = await fetch("https://randomfox.ca/floof/");
    const json = (await resp.json()) as FoxAPI;

    const url = json["image"]

    if (context.interaction) {    
        await context.interaction.editReply({
            embeds: [
                {
                    color: Colors.Orange,
                    image: {
                        url: url
                    },
                    description: `by RandomFoxAPI`,
                    title: "狐の画像を表示しました。"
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
                    color: Colors.Orange,
                    description: `by RandomFoxAPI`,
                    title: "狐の画像を表示しました。"
                }
            ]
        })
    }
}

export default { commandName, commandData, execute };