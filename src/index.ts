import { BotJS } from "@nekodev123/botjs";
import { loadCommands } from "./loader.js";

import { ActivityType, Client as DiscordClient, GatewayIntentBits } from "discord.js"
import { Client as FluxerClient } from "@fluxerjs/core";

import { config } from "dotenv";
import { importFromSqliteIfNeeded, prisma } from "./lib/db.js";
import { registerFluxerAutoMod } from "./features/automod.js";
import { registerFluxerRolePanel } from "./features/rolePanel.js";
import { registerFluxerLinkButton } from "./features/linkButton.js";

config();

const botClient = new BotJS({
    allowSocialTypes: ["discord", "fluxer"],
    useSlashCommands: true,
    commandPrefix: process.env.DEBUG == "0" ? ["!.", "n!", "n?"] : ["--"]
})

loadCommands(botClient);

if (process.env.BOT_TYPE == "discord") {
    const discordClient = new DiscordClient({
        intents: [GatewayIntentBits.Guilds]
    })

    discordClient.on("clientReady", () => {
        console.log("Ready: Discord")
    
        setInterval(() => {
            discordClient.user?.setActivity({
                type: ActivityType.Custom,
                name: `/help | ${discordClient.guilds.cache.size}鯖`
            })
        }, 10000)
    })
    
    botClient.discordClient = discordClient

    if (process.env.DISCORD_TOKEN) {
        botClient.login(process.env.BOT_TYPE, process.env.DISCORD_TOKEN)
    } else {
        console.warn("DiscordのTokenが無効です。")
    }
} else if (process.env.BOT_TYPE == "fluxer") { // FluxerBot
    const fluxerClient = new FluxerClient({})

    registerFluxerAutoMod(fluxerClient);
    registerFluxerRolePanel(fluxerClient);
    registerFluxerLinkButton(fluxerClient);

    fluxerClient.on("ready", () => {
        console.log("Ready: Fluxer")

        setInterval(() => {
            fluxerClient.user?.setPresence({
                status: 'online',
                customStatus: { text: `!.help | ${fluxerClient.guilds.size}鯖` },
            });
        }, 10000)
    })

    botClient.fluxerClient = fluxerClient

    const startup = async () => {
        try {
            await importFromSqliteIfNeeded();
        } catch (e) {
            console.error("[db] SQLite import failed:", e);
        }

        if (process.env.FLUXER_TOKEN) {
            await botClient.login(process.env.BOT_TYPE as "fluxer", process.env.FLUXER_TOKEN)
        } else {
            console.warn("Fluxer token is missing (FLUXER_TOKEN).")
        }
    };

    void startup();
}
process.on("uncaughtException", (error) => {
    console.error("[Fatal] Uncaught Exception:", error);
});

process.on("warning", (warning) => {
    console.warn("[Warning]", warning);
});

process.on("exit", (code) => {
    console.log(`[Process] Exit code: ${code}`);
});
