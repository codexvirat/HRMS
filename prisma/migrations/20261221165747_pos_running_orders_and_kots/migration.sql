-- CreateEnum
CREATE TYPE "PosKotStatus" AS ENUM ('PENDING', 'PREPARING', 'READY', 'SERVED');

-- CreateTable
CREATE TABLE "pos_running_orders" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "deviceId" TEXT,
    "label" TEXT NOT NULL,
    "orderType" "PosOrderType" NOT NULL,
    "tableLabel" TEXT,
    "data" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pos_running_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_kots" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "deviceId" TEXT,
    "kotNumber" INTEGER NOT NULL,
    "stationId" TEXT,
    "stationName" TEXT NOT NULL,
    "orderLabel" TEXT NOT NULL,
    "orderType" "PosOrderType" NOT NULL,
    "tableLabel" TEXT,
    "billNumber" TEXT,
    "items" JSONB NOT NULL,
    "status" "PosKotStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pos_kots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pos_running_orders_organizationId_status_idx" ON "pos_running_orders"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pos_running_orders_organizationId_clientId_key" ON "pos_running_orders"("organizationId", "clientId");

-- CreateIndex
CREATE INDEX "pos_kots_organizationId_status_sentAt_idx" ON "pos_kots"("organizationId", "status", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "pos_kots_organizationId_clientId_key" ON "pos_kots"("organizationId", "clientId");

-- AddForeignKey
ALTER TABLE "pos_running_orders" ADD CONSTRAINT "pos_running_orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_kots" ADD CONSTRAINT "pos_kots_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

