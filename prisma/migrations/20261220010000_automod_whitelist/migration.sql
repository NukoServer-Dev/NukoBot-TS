-- CreateTable
CREATE TABLE "automod_whitelist" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,

    CONSTRAINT "automod_whitelist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "automod_whitelist_guild_id_idx" ON "automod_whitelist"("guild_id");

-- CreateIndex
CREATE UNIQUE INDEX "automod_whitelist_guild_id_target_type_target_id_key" ON "automod_whitelist"("guild_id", "target_type", "target_id");
