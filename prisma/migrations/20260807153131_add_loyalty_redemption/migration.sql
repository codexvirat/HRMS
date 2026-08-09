-- CreateTable
CREATE TABLE "loyalty_redemptions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "posOrderId" TEXT NOT NULL,
    "pointsRedeemed" INTEGER NOT NULL,
    "amountDiscounted" DECIMAL(10,2) NOT NULL,
    "redeemedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_redemptions_posOrderId_key" ON "loyalty_redemptions"("posOrderId");

-- CreateIndex
CREATE INDEX "loyalty_redemptions_organizationId_idx" ON "loyalty_redemptions"("organizationId");

-- CreateIndex
CREATE INDEX "loyalty_redemptions_customerId_idx" ON "loyalty_redemptions"("customerId");

-- AddForeignKey
ALTER TABLE "loyalty_redemptions" ADD CONSTRAINT "loyalty_redemptions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemptions" ADD CONSTRAINT "loyalty_redemptions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemptions" ADD CONSTRAINT "loyalty_redemptions_posOrderId_fkey" FOREIGN KEY ("posOrderId") REFERENCES "pos_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
