-- CreateEnum
CREATE TYPE "ReservationSource" AS ENUM ('FRONT_DESK', 'WEBSITE', 'OTA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ChannelType" ADD VALUE 'AIOSELL';
ALTER TYPE "ChannelType" ADD VALUE 'MAKEMYTRIP';

-- AlterTable
ALTER TABLE "reservations" ADD COLUMN     "attentionReason" TEXT,
ADD COLUMN     "channelName" TEXT,
ADD COLUMN     "cmBookingId" TEXT,
ADD COLUMN     "externalBookingId" TEXT,
ADD COLUMN     "needsAttention" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "otaAmountAfterTax" DECIMAL(10,2),
ADD COLUMN     "otaAmountBeforeTax" DECIMAL(10,2),
ADD COLUMN     "otaTax" DECIMAL(10,2),
ADD COLUMN     "payAtHotel" BOOLEAN,
ADD COLUMN     "source" "ReservationSource" NOT NULL DEFAULT 'FRONT_DESK';

-- AlterTable
ALTER TABLE "room_types" ADD COLUMN     "cmRatePlanCode" TEXT,
ADD COLUMN     "cmRoomCode" TEXT;

-- CreateTable
CREATE TABLE "channel_webhook_events" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "channel_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_sync_logs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "request" JSONB NOT NULL,
    "response" JSONB,
    "success" BOOLEAN NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "channel_webhook_events_organizationId_externalId_idx" ON "channel_webhook_events"("organizationId", "externalId");

-- CreateIndex
CREATE INDEX "channel_webhook_events_organizationId_receivedAt_idx" ON "channel_webhook_events"("organizationId", "receivedAt");

-- CreateIndex
CREATE INDEX "channel_sync_logs_organizationId_createdAt_idx" ON "channel_sync_logs"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "reservations_organizationId_roomTypeId_checkInDate_checkOut_idx" ON "reservations"("organizationId", "roomTypeId", "checkInDate", "checkOutDate");

-- CreateIndex
CREATE UNIQUE INDEX "reservations_organizationId_externalBookingId_key" ON "reservations"("organizationId", "externalBookingId");

-- AddForeignKey
ALTER TABLE "channel_webhook_events" ADD CONSTRAINT "channel_webhook_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_sync_logs" ADD CONSTRAINT "channel_sync_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

