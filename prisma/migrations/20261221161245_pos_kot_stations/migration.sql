-- AlterTable
ALTER TABLE "pos_menu_categories" ADD COLUMN     "stationId" TEXT;

-- AlterTable
ALTER TABLE "pos_menu_items" ADD COLUMN     "stationId" TEXT;

-- CreateTable
CREATE TABLE "pos_stations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "printerId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_stations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pos_stations_organizationId_idx" ON "pos_stations"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_stations_organizationId_name_key" ON "pos_stations"("organizationId", "name");

-- AddForeignKey
ALTER TABLE "pos_menu_categories" ADD CONSTRAINT "pos_menu_categories_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "pos_stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_menu_items" ADD CONSTRAINT "pos_menu_items_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "pos_stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_stations" ADD CONSTRAINT "pos_stations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_stations" ADD CONSTRAINT "pos_stations_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "printer_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

