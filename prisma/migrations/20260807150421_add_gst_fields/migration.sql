-- AlterTable
ALTER TABLE "guests" ADD COLUMN     "gstin" TEXT;

-- AlterTable
ALTER TABLE "invoice_line_items" ADD COLUMN     "gstRatePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "hsnSac" TEXT;
