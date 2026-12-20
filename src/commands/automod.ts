import type { CommandContext, Commands } from "@nekodev123/botjs";
import { prisma } from "../lib/db.js";
import { Colors } from "discord.js";

export const AUTOMODS = {
  invite: {
    name: "Fluxer招待リンク",
    description: "Fluxerの招待リンクを検出します。",
    patterns: [/fluxer\.gg\/.+/i],
    punishment: "招待リンクを送信した",
    delete: true,
  },
  discord_invite: {
    name: "Discord招待リンク",
    description: "Discordの招待リンクを検出します。",
    patterns: [/(discord\.(gg|com\/invite|app\.com\/invite)[/\\][\w-]+)/i],
    punishment: "Discord招待リンクを送信した",
    delete: true,
  },
} as const;

export type AutoModId = keyof typeof AUTOMODS;
export const AUTOMOD_IDS = Object.keys(AUTOMODS) as AutoModId[];
export const ACTION_IDS = ["none", "send_message"] as const;
export type ActionId = (typeof ACTION_IDS)[number];

const commandName = "automod";

const commandData: Commands = {
  name: "automod",
  description: "AutoMod設定（Fluxer）",
  options: [],
  allowSocialType: ["fluxer"],
};

function usageText() {
  return (
    "使用方法:\n" +
    "`!.automod settings`\n" +
    "`!.automod create <automod_id>`\n" +
    "`!.automod delete <automod_id>`\n" +
    "`!.automod punishment <count> <action>`\n" +
    "`!.automod punishments`\n" +
    "`!.automod whitelist list`\n" +
    "`!.automod whitelist add <user|role|channel> <id_or_mention>`\n" +
    "`!.automod whitelist remove <user|role|channel> <id_or_mention>`\n\n" +
    `AutoModのID一覧: ${AUTOMOD_IDS.join(", ")}`
  );
}

function invalidAutomodText() {
  return `不正なAutoModのIDです。\n使用可能なID一覧: ${AUTOMOD_IDS.join(", ")}`;
}

async function reply(context: CommandContext, content: string) {
  const msg: any = context.message;
  if (msg?.reply) return msg.reply(content);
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

function normalizeWhitelistType(v: string | undefined): WhitelistTargetType | null {
  const s = (v ?? "").toLowerCase();
  if (s === "user" || s === "member") return "user";
  if (s === "role") return "role";
  if (s === "channel") return "channel";
  return null;
}

function parseTargetId(v: string | undefined): string | null {
  if (!v) return null;
  const m = String(v).match(/(\d{5,})/);
  if (m?.[1]) return m[1];
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatWhitelistTarget(type: string, id: string): string {
  if (type === "user") return `user:<@${id}> (${id})`;
  if (type === "role") return `role:<@&${id}> (${id})`;
  if (type === "channel") return `channel:<#${id}> (${id})`;
  return `${type}:${id}`;
}

async function hasManageGuild(context: CommandContext): Promise<boolean> {
  const guild = getGuild(context);
  const member = getMember(context);
  if (!guild) return false;
  if (member?.permissions?.has) {
    // PermissionFlags.ManageGuild
    return member.permissions.has(1n << 5n) || member.permissions.has("ManageGuild");
  }
  // fallback: try fetching member
  const userId = getAuthorId(context);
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
  if (!guildId) {
    await reply(context, "このコマンドはサーバー内で使用してください。");
    return;
  }

  if (!(await hasManageGuild(context))) {
    await reply(context, "このコマンドを実行する権限がありません。\n（サーバーの管理権限 が必要）");
    return;
  }

  const sub = args[0];
  if (!sub) {
    await reply(context, usageText());
    return;
  }


  if (sub === "settings" || sub === "list" || sub === "status") {
    const enabledRows = await prisma.autoModSetting.findMany({
      where: { guildId },
      select: { automodId: true },
    });
    const enabled = new Set(enabledRows.map((r: any) => String(r.automodId)));

    const automodLines = AUTOMOD_IDS.map((id) => {
      const on = enabled.has(id);
      const mark = on ? "✅ ON" : "❌ OFF";
      const cfg = AUTOMODS[id];
      return `- ${mark} \`${id}\` : ${cfg.name}`;
    });

    const punishRows = await prisma.punishment.findMany({
      where: { guildId },
      orderBy: { count: "asc" },
    });
    const punishText =
      punishRows
        .filter((r: any) => r.action !== "none")
        .map((r: any) => `- ${r.count}回目: ${r.action}`)
        .join("\n") || "- 未設定";

    const wlRows = await prisma.autoModWhitelist.findMany({
      where: { guildId },
      orderBy: [{ targetType: "asc" }, { targetId: "asc" }],
    });
    const wlText =
      wlRows.length > 0
        ? wlRows.map((r: any) => `- ${formatWhitelistTarget(String(r.targetType), String(r.targetId))}`).join("\n")
        : "- 未設定";

    await reply(
      context,
      `**AutoMod設定**\n${automodLines.join("\n")}\n\n**警告時のアクション**\n${punishText}\n\n**ホワイトリスト（AutoMod対象外）**\n${wlText}`,
    );
    return;
  }
  if (sub === "whitelist" || sub === "wl") {
    const action = (args[1] ?? "list").toLowerCase();
    if (action === "list") {
      const wlRows = await prisma.autoModWhitelist.findMany({
        where: { guildId },
        orderBy: [{ targetType: "asc" }, { targetId: "asc" }],
      });
      const wlText =
        wlRows.length > 0
          ? wlRows.map((r: any) => `- ${formatWhitelistTarget(String(r.targetType), String(r.targetId))}`).join("\n")
          : "- 未設定";
      await context.message.reply({
        embeds: [
          {
            description: wlText,
            title: "AutoModホワイトリスト",
            color: Colors.Blue
          }
        ],
        allowedMentions: {
          parse: []
        }
      })
      return;
    }

    if (action === "add" || action === "remove" || action === "delete") {
      const targetType = normalizeWhitelistType(args[2]);
      const targetId = parseTargetId(args[3]);
      if (!targetType || !targetId) {
        await reply(context, "使用方法: `!.automod whitelist add|remove <user|role|channel> <id_or_mention>`");
        return;
      }

      if (action === "add") {
        await prisma.autoModWhitelist.upsert({
          where: { guildId_targetType_targetId: { guildId, targetType, targetId } },
          update: {},
          create: { guildId, targetType, targetId },
        });
        await reply(context, `ホワイトリストに追加しました: ${formatWhitelistTarget(targetType, targetId)}`);
        return;
      }

      const existing = await prisma.autoModWhitelist.findUnique({
        where: { guildId_targetType_targetId: { guildId, targetType, targetId } },
      });
      if (!existing) {
        await reply(context, "その項目はホワイトリストに登録されていません。");
        return;
      }
      await prisma.autoModWhitelist.delete({
        where: { guildId_targetType_targetId: { guildId, targetType, targetId } },
      });
      await reply(context, `ホワイトリストから削除しました: ${formatWhitelistTarget(targetType, targetId)}`);
      return;
    }

    await reply(context, "使用方法: `!.automod whitelist list|add|remove <user|role|channel> <id_or_mention>`");
    return;
  }

  if (sub === "create") {
    const automodId = args[1] as AutoModId | undefined;
    if (!automodId) return reply(context, "使用方法: `!.automod create <automod_id>`");
    if (!AUTOMOD_IDS.includes(automodId)) return reply(context, invalidAutomodText());

    const existing = await prisma.autoModSetting.findUnique({
      where: { guildId_automodId: { guildId, automodId } },
    });
    if (existing) {
      await reply(context, "そのAutoModはすでに有効です。");
      return;
    }
    await prisma.autoModSetting.create({ data: { guildId, automodId } });
    await reply(context, `「${automodId}」というAutoModを有効にしました。`);
    return;
  }

  if (sub === "delete") {
    const automodId = args[1] as AutoModId | undefined;
    if (!automodId) return reply(context, "使用方法: `!.automod delete <automod_id>`");
    if (!AUTOMOD_IDS.includes(automodId)) return reply(context, invalidAutomodText());

    const existing = await prisma.autoModSetting.findUnique({
      where: { guildId_automodId: { guildId, automodId } },
    });
    if (!existing) {
      await reply(context, "そのAutoModはすでに無効です。");
      return;
    }
    await prisma.autoModSetting.delete({
      where: { guildId_automodId: { guildId, automodId } },
    });
    await reply(context, `「${automodId}」というAutoModを無効にしました。`);
    return;
  }

  if (sub === "punishment") {
    const countRaw = args[1];
    const action = args[2] as ActionId | undefined;
    if (!countRaw || !action) {
      await reply(context, "使用方法: `!.automod punishment <count> <action>`");
      return;
    }
    const count = Number.parseInt(countRaw, 10);
    if (!Number.isFinite(count) || count < 1) {
      await reply(context, "不正な数字です。");
      return;
    }
    if (!ACTION_IDS.includes(action)) {
      await reply(context, `不正なアクションIDです。\n使用可能なID一覧: ${ACTION_IDS.join(", ")}`);
      return;
    }

    await prisma.punishment.upsert({
      where: { guildId_count: { guildId, count } },
      update: { action },
      create: { guildId, count, action },
    });
    await reply(context, `${count}回目の警告で、${action}を実行するようにしました。`);
    return;
  }

  if (sub === "punishments") {
    const rows = await prisma.punishment.findMany({
      where: { guildId },
      orderBy: { count: "asc" },
    });
    const text =
      rows
        .filter((r: any) => r.action !== "none")
        .map((r: any) => `${r.count}回目: ${r.action}`)
        .join("\n") || "設定されていません。";
    await reply(context, `**何回目の警告で何をするか**\n${text}`);
    return;
  }

  await reply(context, usageText());
}

export default { commandName, commandData, execute };
