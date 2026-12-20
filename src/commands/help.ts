import type { CommandContext, Commands } from "@nekodev123/botjs";
import { Colors } from "discord.js";

const commandName = "help";
const commandData: Commands = {
  name: "help",
  description: "コマンドの使い方を表示します。",
  options: [],
  allowSocialType: ["discord", "fluxer"]
}

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    if (context.interaction) {
        await context.interaction.editReply({
            embeds: [
                {
                    title: "🐈ぬこぬこBotの使い方",
                    description: `コマンドはすべて\`/\`から始まります。`,
                    footer: {
                        text: `ぬこぬこ鯖 / ${context.interaction.client.guilds.cache.size}サーバー`
                    },
                    fields: [
                        {
                            name: "楽しいコマンド",
                            value: "`/omikuji` `/skin` `/fox` `/5000`"
                        },
                        {
                            name: "情報コマンド",
                            value: "`/user`"
                        },
                        {
                            name: "Bot関連",
                            value: "`/help`"
                        }
                    ],
                    color: Colors.Blue
                }
            ]
        })
    } else {
        await context.message.reply({
            embeds: [
                {
                    title: "🐈ぬこぬこBotの使い方",
                    description: `コマンドはすべて\`!.\`から始まります。`,
                    footer: {
                        text: `ぬこぬこ鯖 / ${context.message.client.guilds.cache.size}サーバー`
                    },
                    fields: [
                        {
                            name: "管理コマンド",
                            value: "`!.rp` `!.automod` `!.clear_warn` `!.button`"
                        },
                        {
                            name: "情報コマンド",
                            value: "`!.user`"
                        },
                        {
                            name: "楽しいコマンド",
                            value: "`!.omikuji` `!.skin` `!.fox` `!.5000`"
                        },
                        {
                            name: "Bot関連",
                            value: "`!.help`"
                        }
                    ],
                    color: Colors.Blue
                }
            ]
        })
    }
}

export default { commandName, commandData, execute };