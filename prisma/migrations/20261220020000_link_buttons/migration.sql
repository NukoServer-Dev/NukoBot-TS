-- CreateTable
CREATE TABLE "link_buttons" (
    "id" SERIAL NOT NULL,
    "channel_id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "link" TEXT NOT NULL,

    CONSTRAINT "link_buttons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "link_buttons_channel_id_message_id_emoji_key" ON "link_buttons"("channel_id", "message_id", "emoji");
