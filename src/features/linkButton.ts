import type { Client as FluxerClient, MessageReactionPayload } from "@fluxerjs/core";
import { prisma } from "../lib/db.js";
import { Collection, Colors } from "discord.js";

const linkButtonCooldown = new Collection()

export function registerFluxerLinkButton(client: FluxerClient) {
  client.on("messageReactionAdd", async (payload: MessageReactionPayload) => {
    const selfId = (client as any).user?.id;
    if (selfId && payload.userId === selfId) return;

    const channelId = String(payload.channelId);
    const messageId = String(payload.messageId);
    const panel = await prisma.linkButton.findUnique({
      where: { channelId_messageId_emoji: { channelId, messageId, emoji: payload.emoji.name } },
    });
    if (!panel) return;

    if (panel.emoji !== payload.emoji.name) {
      return;
    }

    try {
      const message =
        (payload as any).message ??
        (await (payload as any).reaction?.fetchMessage?.().catch(() => null));
      if (message && typeof message.removeReaction === "function") {
        // use the same emoji identifier we matched on; fall back to name
        const emojiForRemove = (payload as any).emoji?.id
          ? String((payload as any).emoji.id)
          : String((payload as any).emoji?.name);
        await message.removeReaction(emojiForRemove, String(payload.userId));
      }
    } catch (e) {
      console.error("[rp] failed to remove user reaction:", e);
    }

    if (linkButtonCooldown.get(payload.userId)) {
      try {
        const warnMessage = await payload.channel?.send(`⚠️<@${payload.user.id}> クールダウン中です。\nあと10秒間お待ちください。`)
        setTimeout(async () => {
          await warnMessage?.delete()
        }, 5000)
      } catch { }
      return;
    }

    linkButtonCooldown.set(payload.userId, "1")

    setTimeout(() => {
      linkButtonCooldown.delete(payload.userId)
    }, 10000)

    await payload.user.send({
      content: `😀リアクションに紐付けられたURLを見つけました！\n紐付けられたメッセージ: https://fluxer.com/channels/${payload.member?.guild.id}/${channelId}/${messageId}`,
      embeds: [
        {
          description: `${panel.link}`,
          color: Colors.Green,
          footer: {
            text: "このURLはぬこBot公式のURLではありません。",
            icon_url: "https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/26a0.png" // 警告
          }
        }
      ]
    })
  })
}