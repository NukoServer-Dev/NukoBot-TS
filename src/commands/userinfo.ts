import type { CommandContext, Commands } from "@nekodev123/botjs";
import { Colors, EmbedBuilder } from "discord.js";

const commandName = "user";
const commandData: Commands = {
  name: "user",
  description: "ユーザー情報を表示します。",
  options: [
    {
        name: "user",
        description: "ユーザーを入力",
        type: "user",
        required: false
    }
  ],
  allowSocialType: ["discord", "fluxer"]
}

async function execute(context: CommandContext) {
    if (context.interaction) {
        await context.interaction.deferReply();
    }

    if (typeof context.options.user == "string") return;
    if (typeof context.options.user == "boolean") return;

    let user = context.options.user
    if (!user) {
        if (context.interaction) {
            const member = context.interaction.member
            if (member) {
                user = member.user
            }
        } else {
            const member = context.message.member
            if (member) {
                user = member.user
            }
        }
    }

    if (!user || typeof user === "number") return;

    if (context.interaction) {
        const userData = await context.interaction.client.users.fetch(user.id)

        let userEmbeds = [
            {
                color: Colors.Green,
                title: userData.username + "の情報を表示しました。",
                thumbnail: {
                    url: userData.displayAvatarURL()
                },
                fields: [
                    {
                        name: "ユーザー名",
                        value: userData.username
                    },
                    {
                        name: "ユーザーid",
                        value: userData.id
                    },
                    {
                        name: "ユーザータイプ",
                        value: userData.bot ? "Bot" : "ユーザー"
                    },
                    {
                        name: "アカウント作成日",
                        value: `${userData.createdAt}`
                    },
                ]
            }
        ]

        await context.interaction.editReply({
            embeds: userEmbeds
        })
    } else {
        const userData = await context.message.client.users.fetch(user.id)

        let userEmbeds = [
            new EmbedBuilder({
                color: Colors.Green,
                title: userData.username + "の情報を表示しました。",
                description: `${userData.id}の情報を表示しています。`,
                thumbnail: {
                    url: userData.displayAvatarURL()
                },
                fields: [
                    {
                        name: "ユーザー名",
                        value: userData.globalName ?? userData.username
                    },
                    {
                        name: "ユーザーid",
                        value: userData.id
                    },
                    {
                        name: "ユーザータイプ",
                        value: userData.bot ? "Bot" : "ユーザー"
                    },
                    {
                        name: "アカウント作成日",
                        value: `${userData.createdAt}`,
                    },
                ]
            })
        ]

        if (context.message.guildId) {
            const memberData = await context.message.guild?.members.fetch(user.id)

            const roles = memberData
                ? [...memberData.roles.cache.values()].map((role) => `${role}`)
                : []

            userEmbeds.push(new EmbedBuilder({
                color: Colors.Green,
                title: "メンバーの情報も表示しています。",
                description: `このサーバーに${userData.username}が参加しているため表示しています。`,
                thumbnail: {
                    url: userData.displayAvatarURL()
                },
                fields: [
                    {
                        name: "ロール一覧",
                        value: roles.join(" "),
                        inline: false
                    },
                ]
            }))
        }

        await context.message.reply({
            embeds: userEmbeds.map((embed) => embed.toJSON()) as never,
            allowedMentions: {
                parse: []
            }
        })
    }
}

export default { commandName, commandData, execute };