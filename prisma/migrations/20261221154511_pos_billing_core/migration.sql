-- AlterTable
ALTER TABLE "pos_menu_items" ADD COLUMN     "gstRatePercent" DECIMAL(5,2),
ADD COLUMN     "hsnSac" TEXT,
ADD COLUMN     "shortCode" TEXT;

-- AlterTable
ALTER TABLE "pos_order_items" ADD COLUMN     "addons" JSONB,
ADD COLUMN     "gstRatePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "variantName" TEXT;

-- AlterTable
ALTER TABLE "pos_orders" ADD COLUMN     "billNumber" TEXT,
ADD COLUMN     "billedAt" TIMESTAMP(3),
ADD COLUMN     "clientId" TEXT,
ADD COLUMN     "deviceId" TEXT,
ADD COLUMN     "roundOff" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "pos_menu_item_variants" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_menu_item_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_addon_groups" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_addon_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_addons" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_menu_item_addon_groups" (
    "menuItemId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,

    CONSTRAINT "pos_menu_item_addon_groups_pkey" PRIMARY KEY ("menuItemId","groupId")
);

-- CreateTable
CREATE TABLE "pos_billing_devices" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3),

    CONSTRAINT "pos_billing_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pos_menu_item_variants_organizationId_idx" ON "pos_menu_item_variants"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_menu_item_variants_menuItemId_name_key" ON "pos_menu_item_variants"("menuItemId", "name");

-- CreateIndex
CREATE INDEX "pos_addon_groups_organizationId_idx" ON "pos_addon_groups"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_addon_groups_organizationId_name_key" ON "pos_addon_groups"("organizationId", "name");

-- CreateIndex
CREATE INDEX "pos_addons_organizationId_idx" ON "pos_addons"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_addons_groupId_name_key" ON "pos_addons"("groupId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "pos_billing_devices_organizationId_code_key" ON "pos_billing_devices"("organizationId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "pos_menu_items_organizationId_shortCode_key" ON "pos_menu_items"("organizationId", "shortCode");

-- CreateIndex
CREATE UNIQUE INDEX "pos_orders_organizationId_billNumber_key" ON "pos_orders"("organizationId", "billNumber");

-- CreateIndex
CREATE UNIQUE INDEX "pos_orders_organizationId_clientId_key" ON "pos_orders"("organizationId", "clientId");

-- AddForeignKey
ALTER TABLE "pos_menu_item_variants" ADD CONSTRAINT "pos_menu_item_variants_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_menu_item_variants" ADD CONSTRAINT "pos_menu_item_variants_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "pos_menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_addon_groups" ADD CONSTRAINT "pos_addon_groups_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_addons" ADD CONSTRAINT "pos_addons_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_addons" ADD CONSTRAINT "pos_addons_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "pos_addon_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_menu_item_addon_groups" ADD CONSTRAINT "pos_menu_item_addon_groups_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "pos_menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_menu_item_addon_groups" ADD CONSTRAINT "pos_menu_item_addon_groups_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "pos_addon_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_billing_devices" ADD CONSTRAINT "pos_billing_devices_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "pos_billing_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

