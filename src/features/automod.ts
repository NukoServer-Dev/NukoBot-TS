import type { Client as FluxerClient } from "@fluxerjs/core";
import { prisma } from "../lib/db.js";
import { AUTOMODS, AUTOMOD_IDS } from "../commands/automod.js";

function getEnabledAutomods(guildId: string) {
  return prisma.autoModSetting.findMany({
    where: { guildId },
    select: { automodId: true },
  });
}

async function warn(guildId: string, userId: string): Promise<number> {
  const existing = await prisma.warn.findUnique({
    where: { guildId_userId: { guildId, userId } },
  });
  const count = (existing?.count ?? 0) + 1;
  await prisma.warn.upsert({
    where: { guildId_userId: { guildId, userId } },
    update: { count },
    create: { guildId, userId, count },
  });
  return count;
}

async function isWhitelisted(message: any, guildId: string): Promise<boolean> {
  const userId = message?.author?.id ? String(message.author.id) : null;
  const channelId = message?.channelId
    ? String(message.channelId)
    : (message?.channel?.id ? String(message.channel.id) : null);

  const roleIdsRaw =
    (message?.member?.roles?.cache && typeof message.member.roles.cache.keys === "function")
      ? Array.from(message.member.roles.cache.keys())
      : (Array.isArray(message?.member?.roles?.roleIds) ? message.member.roles.roleIds : []);
  const roleIds = roleIdsRaw.map((v: any) => String(v));

  const or: any[] = [];
  if (userId) or.push({ targetType: "user", targetId: userId });
  if (channelId) or.push({ targetType: "channel", targetId: channelId });
  for (const rid of roleIds) or.push({ targetType: "role", targetId: rid });
  if (or.length === 0) return false;

  const hit = await prisma.autoModWhitelist.findFirst({
    where: { guildId, OR: or },
    select: { id: true },
  });
  return !!hit;
}

async function executePunishmentMessage(message: any, action: string, memo: string, count: number) {
  if (action === "send_message") {
    const channel = message?.channel;
    const mention = message?.author?.toString?.() ?? `<@${message?.author?.id ?? "unknown"}>`;
    const content = `${mention}が${memo}ため、処罰されました。\n\nこれは${count}回目の警告です。`;
    if (channel?.send) {
      await channel.send({ content });
    }
  }
}

export function registerFluxerAutoMod(client: FluxerClient) {
  client.on("messageCreate", async (message: any) => {
    try {
      if (!message) return;
      if (message.author?.bot) return;
      // ignore own messages
      const selfId = (client as any).user?.id;
      if (selfId && message.author?.id === selfId) return;

      const guildId = message.guildId ?? message.guild?.id;
      if (!guildId) return;

      if (await isWhitelisted(message, String(guildId))) return;

      const enabled = await getEnabledAutomods(String(guildId));
      const enabledSet = new Set(enabled.map((r: any) => r.automodId));

      for (const automodId of AUTOMOD_IDS) {
        if (!enabledSet.has(automodId)) continue;
        const config = AUTOMODS[automodId];
        const content = String(message.content ?? "");
        const matched = config.patterns.some((p) => p.test(content));
        if (!matched) continue;

        if ((config as any).delete !== false) {
          try {
            if (typeof message.delete === "function") {
              await message.delete();
            }
          } catch (e) {
            console.error("[automod] failed to delete message:", e);
          }
        }

        const count = await warn(String(guildId), String(message.author.id));

        const punishment = await prisma.punishment.findUnique({
          where: { guildId_count: { guildId: String(guildId), count } },
        });
        if (punishment) {
          const memo = (config as any).punishment || (config as any).description || (config as any).name || automodId;
          await executePunishmentMessage(message, punishment.action, memo, count);
        }

        return;
      }
    } catch (err) {
      console.error("[automod] messageCreate handler error:", err);
    }
  });
}

