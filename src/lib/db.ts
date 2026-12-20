import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set (required for Prisma PostgreSQL adapter).");
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.PRISMA_LOG === "1" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}


function tableExists(db: DatabaseSync, table: string): boolean {
  const row = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name = ? LIMIT 1",
    )
    .get(table) as { name?: string } | undefined;
  return !!row?.name;
}

function hasRows(db: DatabaseSync, table: string): boolean {
  if (!tableExists(db, table)) return false;
  const row = db.prepare(`SELECT 1 AS one FROM "${table}" LIMIT 1`).get() as
    | { one?: number }
    | undefined;
  return !!row?.one;
}

function resolveSqlitePath(): string | null {
  const candidates = [
    process.env.SQLITE_IMPORT_PATH,
    process.env.SQLITE_PATH,
    path.join(process.cwd(), "data", "data.db"),
    path.join(process.cwd(), "data.db"),
  ].filter((v): v is string => !!v && v.trim().length > 0);

  for (const p of candidates) {
    const resolved = path.resolve(p);
    if (fs.existsSync(resolved)) return resolved;
  }
  return null;
}

export async function importFromSqliteIfNeeded(): Promise<void> {
  const flagKey = "sqlite_import_v1";
  const already = await prisma.migrationFlag.findUnique({ where: { key: flagKey } });
  if (already) return;

  const sqlitePath = resolveSqlitePath();
  if (!sqlitePath) {
    await prisma.migrationFlag.create({ data: { key: flagKey } }).catch(() => {});
    console.log("[db] SQLite import skipped (no sqlite file found).");
    return;
  }

  console.log(`[db] Importing existing settings from SQLite: ${sqlitePath}`);
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  try {
    await prisma.$transaction(async (tx: any) => {
      if (tableExists(sqlite, "automod")) {
        const rows = sqlite
          .prepare("SELECT guild_id, automod_id FROM automod")
          .all() as Array<{ guild_id: string; automod_id: string }>;
        for (const row of rows) {
          if (!row.guild_id || !row.automod_id) continue;
          await tx.autoModSetting.upsert({
            where: {
              guildId_automodId: {
                guildId: String(row.guild_id),
                automodId: String(row.automod_id),
              },
            },
            update: {},
            create: {
              guildId: String(row.guild_id),
              automodId: String(row.automod_id),
            },
          });
        }
        console.log(`[db] Imported automod rows: ${rows.length}`);
      }

      if (tableExists(sqlite, "warns")) {
        const rows = sqlite
          .prepare("SELECT guild_id, user_id, count FROM warns")
          .all() as Array<{ guild_id: string; user_id: string; count: number }>;
        for (const row of rows) {
          if (!row.guild_id || !row.user_id) continue;
          await tx.warn.upsert({
            where: {
              guildId_userId: {
                guildId: String(row.guild_id),
                userId: String(row.user_id),
              },
            },
            update: { count: Number(row.count ?? 0) },
            create: {
              guildId: String(row.guild_id),
              userId: String(row.user_id),
              count: Number(row.count ?? 0),
            },
          });
        }
        console.log(`[db] Imported warns rows: ${rows.length}`);
      }

      if (tableExists(sqlite, "punishments")) {
        const rows = sqlite
          .prepare("SELECT guild_id, action, count FROM punishments")
          .all() as Array<{ guild_id: string; action: string; count: number }>;
        for (const row of rows) {
          if (!row.guild_id || row.count == null) continue;
          await tx.punishment.upsert({
            where: {
              guildId_count: {
                guildId: String(row.guild_id),
                count: Number(row.count),
              },
            },
            update: { action: String(row.action ?? "none") },
            create: {
              guildId: String(row.guild_id),
              action: String(row.action ?? "none"),
              count: Number(row.count),
            },
          });
        }
        console.log(`[db] Imported punishments rows: ${rows.length}`);
      }

      if (tableExists(sqlite, "rolepanels")) {
        const rows = sqlite
          .prepare("SELECT channel_id, message_id, emoji_to_roles FROM rolepanels")
          .all() as Array<{
            channel_id: string;
            message_id: string;
            emoji_to_roles: string;
          }>;
        for (const row of rows) {
          if (!row.channel_id || !row.message_id) continue;
          await tx.rolePanel.upsert({
            where: {
              channelId_messageId: {
                channelId: String(row.channel_id),
                messageId: String(row.message_id),
              },
            },
            update: { emojiToRoles: String(row.emoji_to_roles ?? "{}") },
            create: {
              channelId: String(row.channel_id),
              messageId: String(row.message_id),
              emojiToRoles: String(row.emoji_to_roles ?? "{}"),
            },
          });
        }
        console.log(`[db] Imported rolepanels rows: ${rows.length}`);
      }

      await tx.migrationFlag.create({ data: { key: flagKey } });
    });
  } finally {
    sqlite.close();
  }

  console.log("[db] SQLite import completed.");
}

