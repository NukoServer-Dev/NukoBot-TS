import type { CommandContext, Commands } from "@nekodev123/botjs";
import { prisma } from "../lib/db.js";

const commandName = "rp";

const commandData: Commands = {
  name: "rp",
  description: "ロールパネル（Fluxer）",
  options: [],
  allowSocialType: ["fluxer"],
};

function usageText() {
  return (
    "使用方法:\n" +
    "`!.rp create <title> <emoji> <role_id>`\n" +
    "`!.rp add <message_id> <emoji> <role_id>`\n" +
    "`!.rp remove <message_id> <role_id>`"
  );
}

async function reply(context: CommandContext, content: string) {
  const msg: any = context.message;
  if (msg?.reply) return msg.reply(content);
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

async function hasManageRoles(context: CommandContext): Promise<boolean> {
  const guild = getGuild(context);
  const member = getMember(context);
  if (!guild) return false;
  if (member?.permissions?.has) {
    return member.permissions.has(1n << 28n) || member.permissions.has("ManageRoles");
  }
  const msg: any = context.message;
  const userId = msg?.author?.id ? String(msg.author.id) : null;
  if (!userId || !guild?.members?.fetch) return false;
  try {
    const m = await guild.members.fetch(userId);
    return m?.permissions?.has?.(1n << 28n) || m?.permissions?.has?.("ManageRoles") || false;
  } catch {
    return false;
  }
}

function parseEmojiToRoles(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw ?? "{}");
    if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
  } catch {}
  return {};
}

async function fetchMessageFromChannel(channel: any, messageId: string) {
  if (channel?.messages?.fetch) return channel.messages.fetch(String(messageId));
  if (typeof channel?.fetchMessage === "function") return channel.fetchMessage(String(messageId));
  return null;
}

async function execute(context: CommandContext, args: string[]) {
  if (context.socialType !== "fluxer") return;
  const msg: any = context.message;
  const guildId = getGuildId(context);
  const channel = msg?.channel;
  if (!guildId || !channel) {
    await reply(context, "このコマンドはサーバー内で使用してください。");
    return;
  }

  if (!(await hasManageRoles(context))) {
    await reply(context, "このコマンドを実行する権限がありません。（Manage Roles が必要）");
    return;
  }

  const sub = args[0];
  if (!sub) {
    await reply(context, usageText());
    return;
  }

  if (sub === "create") {
    const title = args[1];
    const emoji = args[2];
    const roleId = args[3];
    if (!title || !emoji || !roleId) {
      await reply(context, "使用方法: `!.rp create <title> <emoji> <role_id>`");
      return;
    }
    try {
      const sent = await channel.send({
        embeds: [{ title, description: `${emoji} <@&${roleId}>` }],
      });
      if (sent?.react) {
        await sent.react(emoji);
      }
      await channel.send({
        embeds: [
          {
            title: "💡ヒント",
            description: `ロールをさらに追加する際は、\n\`!.rp add ${sent.id} <emoji> <role_id>\`\nで追加できます。`,
          },
        ],
      });

      await prisma.rolePanel.create({
        data: {
          channelId: String(channel.id ?? msg.channelId),
          messageId: String(sent.id),
          emojiToRoles: JSON.stringify({ [emoji]: String(roleId) }),
        },
      });
    } catch (e) {
      console.error("[rp create] error:", e);
      await reply(context, "エラー！");
    }
    return;
  }

  if (sub === "add") {
    const messageId = args[1];
    const emoji = args[2];
    const roleId = args[3];
    if (!messageId || !emoji || !roleId) {
      await reply(context, "使用方法: `!.rp add <message_id> <emoji> <role_id>`");
      return;
    }
    const channelId = String(channel.id ?? msg.channelId);
    const panel = await prisma.rolePanel.findUnique({
      where: { channelId_messageId: { channelId, messageId: String(messageId) } },
    });
    if (!panel) {
      await reply(context, "不明なロールパネルです。\n`!.rp create`コマンドで作成してください。");
      return;
    }

    try {
      const target = await fetchMessageFromChannel(channel, String(messageId));
      if (!target) {
        await reply(context, "メッセージが見つかりません。");
        return;
      }
      const currentEmbed = (target.embeds?.[0] ?? {}) as any;
      const prevDesc = String(currentEmbed.description ?? "");
      const newDesc = prevDesc ? `${prevDesc}\n${emoji} <@&${roleId}>` : `${emoji} <@&${roleId}>`;
      await target.edit({
        embeds: [{ title: currentEmbed.title ?? "Role Panel", description: newDesc }],
      });
      if (target.react) await target.react(emoji);

      const map = parseEmojiToRoles(panel.emojiToRoles);
      map[emoji] = String(roleId);
      await prisma.rolePanel.update({
        where: { channelId_messageId: { channelId, messageId: String(messageId) } },
        data: { emojiToRoles: JSON.stringify(map) },
      });
      await reply(context, "追加しました。");
    } catch (e) {
      console.error("[rp add] error:", e);
      await reply(context, "エラー！");
    }
    return;
  }

  if (sub === "remove") {
    const messageId = args[1];
    const roleId = args[2];
    if (!messageId || !roleId) {
      await reply(context, "使用方法: `!.rp remove <message_id> <role_id>`");
      return;
    }
    const channelId = String(channel.id ?? msg.channelId);
    const panel = await prisma.rolePanel.findUnique({
      where: { channelId_messageId: { channelId, messageId: String(messageId) } },
    });
    if (!panel) {
      await reply(context, "不明なロールパネルです。\n`!.rp create`コマンドで作成してください。");
      return;
    }

    const map = parseEmojiToRoles(panel.emojiToRoles);
    let emoji = "";
    for (const [k, v] of Object.entries(map)) {
      if (String(v) === String(roleId)) {
        emoji = k;
        break;
      }
    }
    if (!emoji) {
      await reply(context, "不明なロールです。");
      return;
    }

    try {
      const target = await fetchMessageFromChannel(channel, String(messageId));
      if (target) {
        const currentEmbed = (target.embeds?.[0] ?? {}) as any;
        const desc = String(currentEmbed.description ?? "");
        const newDesc = desc
          .split("\n")
          .filter((line: string) => !line.includes(`<@&${roleId}>`))
          .join("\n");
        await target.edit({
          embeds: [{ title: currentEmbed.title ?? "Role Panel", description: newDesc }],
        });
        try {
          if (typeof (target as any).removeReaction === "function") {
            await (target as any).removeReaction(emoji);
          }
        } catch {}
      }

      delete map[emoji];
      await prisma.rolePanel.update({
        where: { channelId_messageId: { channelId, messageId: String(messageId) } },
        data: { emojiToRoles: JSON.stringify(map) },
      });
      await reply(context, "削除しました。");
    } catch (e) {
      console.error("[rp remove] error:", e);
      await reply(context, "エラー！");
    }
    return;
  }

  await reply(context, usageText());
}

export default { commandName, commandData, execute };
