-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "automod" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "automod_id" TEXT NOT NULL,

    CONSTRAINT "automod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warns" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "warns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "punishments" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "punishments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rolepanels" (
    "id" SERIAL NOT NULL,
    "channel_id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "emoji_to_roles" TEXT NOT NULL,

    CONSTRAINT "rolepanels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "migration_flags" (
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "migration_flags_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "automod_guild_id_automod_id_key" ON "automod"("guild_id", "automod_id");

-- CreateIndex
CREATE UNIQUE INDEX "warns_guild_id_user_id_key" ON "warns"("guild_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "punishments_guild_id_count_key" ON "punishments"("guild_id", "count");

-- CreateIndex
CREATE UNIQUE INDEX "rolepanels_channel_id_message_id_key" ON "rolepanels"("channel_id", "message_id");
