-- AlterTable
ALTER TABLE "pos_orders" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledBy" TEXT;

-- CreateTable
CREATE TABLE "pos_shift_closes" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL,
    "openingCash" DECIMAL(10,2) NOT NULL,
    "countedCash" DECIMAL(10,2) NOT NULL,
    "expectedCash" DECIMAL(10,2) NOT NULL,
    "variance" DECIMAL(10,2) NOT NULL,
    "billCount" INTEGER NOT NULL,
    "cancelledCount" INTEGER NOT NULL,
    "grossSales" DECIMAL(12,2) NOT NULL,
    "discountTotal" DECIMAL(12,2) NOT NULL,
    "taxTotal" DECIMAL(12,2) NOT NULL,
    "paymentsByMethod" JSONB NOT NULL,
    "firstBillNumber" TEXT,
    "lastBillNumber" TEXT,
    "note" TEXT,
    "closedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_shift_closes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pos_shift_closes_organizationId_closedAt_idx" ON "pos_shift_closes"("organizationId", "closedAt");

-- CreateIndex
CREATE INDEX "pos_shift_closes_deviceId_closedAt_idx" ON "pos_shift_closes"("deviceId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "pos_shift_closes_organizationId_clientId_key" ON "pos_shift_closes"("organizationId", "clientId");

-- AddForeignKey
ALTER TABLE "pos_shift_closes" ADD CONSTRAINT "pos_shift_closes_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_shift_closes" ADD CONSTRAINT "pos_shift_closes_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "pos_billing_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

