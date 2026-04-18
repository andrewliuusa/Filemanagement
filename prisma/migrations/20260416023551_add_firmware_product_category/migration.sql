-- AlterTable
ALTER TABLE "Firmware" ADD COLUMN     "productCategory" TEXT;

-- CreateIndex
CREATE INDEX "Firmware_productCategory_idx" ON "Firmware"("productCategory");
