-- AlterTable
ALTER TABLE "reservations" ADD COLUMN     "ratePlanCode" TEXT;

-- CreateTable
CREATE TABLE "room_type_rate_plans" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "roomTypeId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "adjustment" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_type_rate_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "room_type_rate_plans_roomTypeId_idx" ON "room_type_rate_plans"("roomTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "room_type_rate_plans_organizationId_code_key" ON "room_type_rate_plans"("organizationId", "code");

-- AddForeignKey
ALTER TABLE "room_type_rate_plans" ADD CONSTRAINT "room_type_rate_plans_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_type_rate_plans" ADD CONSTRAINT "room_type_rate_plans_roomTypeId_fkey" FOREIGN KEY ("roomTypeId") REFERENCES "room_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Carry each room type's existing single rate plan code over (adjustment 0)
-- before dropping the old column. gen_random_uuid() is built into PG 13+.
INSERT INTO "room_type_rate_plans" ("id", "organizationId", "roomTypeId", "code", "adjustment")
SELECT 'rp_' || replace(gen_random_uuid()::text, '-', ''), "organizationId", "id", "cmRatePlanCode", 0
FROM "room_types"
WHERE "cmRatePlanCode" IS NOT NULL AND btrim("cmRatePlanCode") <> ''
ON CONFLICT ("organizationId", "code") DO NOTHING;

-- AlterTable
ALTER TABLE "room_types" DROP COLUMN "cmRatePlanCode";
