import type { Client as FluxerClient, MessageReactionPayload } from "@fluxerjs/core";
import { prisma } from "../lib/db.js";

function parseEmojiToRoles(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw ?? "{}");
    if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
  } catch {}
  return {};
}

function emojiKeyFromPayload(payload: MessageReactionPayload): string {
  const e: any = (payload as any).emoji ?? (payload as any).reaction?.emoji;
  if (!e) return "";
  // Match source behavior: unicode -> name/char, custom -> id
  if (e.id) return String(e.id);
  if (e.name) return String(e.name);
  return "";
}

export function registerFluxerRolePanel(client: FluxerClient) {
  client.on("messageReactionAdd", async (payload: MessageReactionPayload) => {
    try {
      const selfId = (client as any).user?.id;
      if (selfId && payload.userId === selfId) return;

      const channelId = String(payload.channelId);
      const messageId = String(payload.messageId);
      const panel = await prisma.rolePanel.findUnique({
        where: { channelId_messageId: { channelId, messageId } },
      });
      if (!panel) return;

      const key = emojiKeyFromPayload(payload);
      if (!key) return;

      const map = parseEmojiToRoles(panel.emojiToRoles);
      const roleId = map[key];
      if (!roleId) return;

      const guildId =
        (payload as any).message?.guildId ??
        (payload as any).message?.guild?.id ??
        (payload as any).member?.guild?.id ??
        (payload as any).guildId ??
        null;
      const guild =
        (payload as any).message?.guild ??
        (payload as any).member?.guild ??
        (guildId ? (client as any).guilds?.get?.(String(guildId)) : null) ??
        (guildId ? (client as any).guilds?.cache?.get?.(String(guildId)) : null);
      if (!guild) return;

      const member =
        (payload as any).member ??
        (await guild.members?.fetch?.(String(payload.userId)).catch(() => null));
      if (!member) return;

      const roles = (member as any).roles;
      const hasRole =
        roles?.cache?.has?.(String(roleId)) ??
        (typeof roles?.has === "function" ? roles.has(String(roleId)) : false) ??
        false;

      if (hasRole) {
        if (typeof roles?.remove === "function") await roles.remove(String(roleId));
        else if (typeof member.removeRole === "function") await member.removeRole(String(roleId));
      } else {
        if (typeof roles?.add === "function") await roles.add(String(roleId));
        else if (typeof member.addRole === "function") await member.addRole(String(roleId));
      }

      // remove the user's reaction (source behavior)
      try {
        const message =
          (payload as any).message ??
          (await (payload as any).reaction?.fetchMessage?.().catch(() => null));
        if (message && typeof message.removeReaction === "function") {
          // use the same emoji identifier we matched on; fall back to name
          const emojiForRemove = (payload as any).emoji?.id
            ? String((payload as any).emoji.id)
            : String((payload as any).emoji?.name ?? key);
          await message.removeReaction(emojiForRemove, String(payload.userId));
        }
      } catch (e) {
        console.error("[rp] failed to remove user reaction:", e);
      }
    } catch (err) {
      console.error("[rp] messageReactionAdd handler error:", err);
    }
  });
}

