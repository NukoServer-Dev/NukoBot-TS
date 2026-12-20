import type { CommandContext, Commands } from "@nekodev123/botjs";
import { prisma } from "../lib/db.js";
import { PermissionFlags } from "@fluxerjs/core";

const commandName = "button";
const commandData: Commands = {
    name: "button",
    description: "リンクのボタンを作成します。",
    allowSocialType: ["fluxer"],
    options: [
        {
            name: "message_id",
            description: "ボタンを追加するメッセージのid",
            type: "string",
            required: false
        },
        {
            name: "emoji",
            description: "ボタンの絵文字",
            type: "string",
            required: false
        },
        {
            name: "link",
            description: "ボタンのリンク",
            type: "string",
            required: false
        }
    ]
}

function getAuthorId(context: CommandContext): string | null {
  const msg: any = context.message;
  return msg?.author?.id ? String(msg.author.id) : null;
}

function getGuildId(context: CommandContext): string | null {
  const msg: any = context.message;
  return msg?.guildId ? String(msg.guildId) : (msg?.guild?.id ? String(msg.guild.id) : null);
}

function getGuild(context: CommandContext): any {
  const msg: any = context.message;
  return msg?.guild ?? null;
}

function getMember(context: CommandContext): any {
  const msg: any = context.message;
  return msg?.member ?? null;
}

type WhitelistTargetType = "user" | "role" | "channel";

async function hasManageGuild(context: CommandContext): Promise<boolean> {
  const guild = getGuild(context);
  const member = getMember(context);
  if (!guild) return false;
  if (member?.permissions?.has) {
    // PermissionFlags.ManageGuild
    return member.permissions.has(1n << 5n) || member.permissions.has(PermissionFlags.ManageChannels);
  }
  // fallback: try fetching member
  const userId = getAuthorId(context);
  if (!userId || !guild?.members?.fetch) return false;
  try {
    const m = await guild.members.fetch(userId);
    return m?.permissions?.has?.(1n << 5n) || m?.permissions?.has?.(PermissionFlags.ManageChannels) || false;
  } catch {
    return false;
  }
}

async function execute(context: CommandContext) {
    if (context.socialType !== "fluxer") return;

    const guildId = getGuildId(context);
    if (!guildId) {
        await context.message.reply("このコマンドはサーバー内で使用してください。");
        return;
    }

    if (!(await hasManageGuild(context))) {
        await context.message.reply("このコマンドを実行する権限がありません。\n（チャンネルの管理権限 が必要）");
        return;
    }

    if (!context.options.message_id || !context.options.emoji || !context.options.link) {
        await context.message.reply("ボタン作成コマンドの使い方: `!.button <message_id> <emoji> <link>`\n> `<message_id>`にボタンを追加する\n> メッセージidを指定してください。")
        return;
    }

    if (typeof context.options.message_id != "string") return;

    try {
        const message = await context.message.channel?.messages.fetch(encodeURIComponent(context.options.message_id));
        if (!message) {
            await context.message.reply("ボタンを追加するメッセージが見つかりません。")
            return;
        }

        try {
            await message.react(context.options.emoji as string)

            await prisma.linkButton.create({
                data: {
                    channelId: context.message.channelId,
                    messageId: message.id,
                    link: context.options.link as string,
                    emoji: context.options.emoji as string
                }
            })

            await context.message.reply("リンクボタンを追加しました。")
        } catch {}
    } catch {
        await context.message.reply("ボタンを追加するメッセージが見つかりません。")
        return;
    }
}

export default { commandName, commandData, execute };