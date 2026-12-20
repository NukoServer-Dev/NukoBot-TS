import type { CommandContext, Commands } from "@nekodev123/botjs";
import { prisma } from "../lib/db.js";

const commandName = "clear_warn";

const commandData: Commands = {
  name: "clear_warn",
  description: "ユーザーの警告数をリセットします（Fluxer）",
  options: [
    {
      name: "user_id",
      description: "対象ユーザーID",
      type: "string",
      required: true,
    },
  ],
  allowSocialType: ["fluxer"],
};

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

async function hasManageGuild(context: CommandContext): Promise<boolean> {
  const guild = getGuild(context);
  const member = getMember(context);
  if (!guild) return false;
  if (member?.permissions?.has) {
    return member.permissions.has(1n << 5n) || member.permissions.has("ManageGuild");
  }
  const msg: any = context.message;
  const userId = msg?.author?.id ? String(msg.author.id) : null;
  if (!userId || !guild?.members?.fetch) return false;
  try {
    const m = await guild.members.fetch(userId);
    return m?.permissions?.has?.(1n << 5n) || m?.permissions?.has?.("ManageGuild") || false;
  } catch {
    return false;
  }
}

async function execute(context: CommandContext, args: string[]) {
  if (context.socialType !== "fluxer") return;
  const guildId = getGuildId(context);
  const guild = getGuild(context);
  if (!guildId || !guild) {
    await reply(context, "このコマンドはサーバー内で使用してください。");
    return;
  }
  if (!(await hasManageGuild(context))) {
    await reply(context, "このコマンドを実行する権限がありません。（Manage Guild が必要）");
    return;
  }

  const userId = args[0];
  if (!userId) {
    await reply(context, "使用方法: `!.clear_warn <user_id>`");
    return;
  }

  let displayName = userId;
  try {
    if (guild.members?.fetch) {
      const member = await guild.members.fetch(String(userId));
      displayName = member?.displayName ?? member?.user?.username ?? userId;
    }
  } catch {
    // keep id as display
  }

  await prisma.warn.upsert({
    where: { guildId_userId: { guildId, userId: String(userId) } },
    update: { count: 0 },
    create: { guildId, userId: String(userId), count: 0 },
  });

  await reply(context, `${displayName} の警告を削除しました。`);
}

export default { commandName, commandData, execute };
