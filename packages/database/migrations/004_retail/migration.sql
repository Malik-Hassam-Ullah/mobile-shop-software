-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "barcode" TEXT,
    "serial" BOOLEAN NOT NULL,
    "price" DECIMAL(18,2) NOT NULL,
    "reorder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_balances" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "qty" INTEGER NOT NULL,
    "value" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "inventory_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_units" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "state" TEXT NOT NULL,
    "cost" DECIMAL(18,2) NOT NULL,
    "received" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_identifiers" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "imei" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,

    CONSTRAINT "device_identifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_sessions" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "actor" UUID NOT NULL,
    "opened" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed" TIMESTAMPTZ(6),
    "opening" DECIMAL(18,2) NOT NULL,
    "expected" DECIMAL(18,2) NOT NULL,
    "actual" DECIMAL(18,2),

    CONSTRAINT "cash_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_documents" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "actor" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "created" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "day" DATE NOT NULL,
    "party" TEXT,
    "note" TEXT,
    "reference" TEXT,
    "destination" UUID,
    "original" UUID,
    "shift_id" UUID,
    "total" DECIMAL(18,2) NOT NULL,
    "cash" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "retail_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movement_lines" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "trade_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "device_id" UUID,
    "qty" INTEGER NOT NULL,
    "price" DECIMAL(18,2) NOT NULL,
    "cost" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "stock_movement_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "command_outbox" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "actor" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "result" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "created" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered" TIMESTAMPTZ(6),

    CONSTRAINT "command_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "branch_id" UUID NOT NULL,
    "series" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("branch_id","series")
);

-- CreateIndex
CREATE UNIQUE INDEX "products_org_id_id_key" ON "products"("org_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "products_org_id_sku_key" ON "products"("org_id", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "products_org_id_barcode_key" ON "products"("org_id", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_balances_branch_id_product_id_key" ON "inventory_balances"("branch_id", "product_id");

-- CreateIndex
CREATE INDEX "device_units_branch_id_product_id_state_idx" ON "device_units"("branch_id", "product_id", "state");

-- CreateIndex
CREATE UNIQUE INDEX "device_units_org_id_id_key" ON "device_units"("org_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "device_identifiers_org_id_imei_key" ON "device_identifiers"("org_id", "imei");

-- CreateIndex
CREATE UNIQUE INDEX "device_identifiers_device_id_slot_key" ON "device_identifiers"("device_id", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "cash_sessions_org_id_branch_id_id_key" ON "cash_sessions"("org_id", "branch_id", "id");

-- CreateIndex
CREATE INDEX "retail_documents_branch_id_created_idx" ON "retail_documents"("branch_id", "created");

-- CreateIndex
CREATE INDEX "retail_documents_original_idx" ON "retail_documents"("original");

-- CreateIndex
CREATE UNIQUE INDEX "retail_documents_org_id_id_key" ON "retail_documents"("org_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "retail_documents_org_id_number_key" ON "retail_documents"("org_id", "number");

-- CreateIndex
CREATE INDEX "stock_movement_lines_trade_id_idx" ON "stock_movement_lines"("trade_id");

-- CreateIndex
CREATE INDEX "stock_movement_lines_device_id_idx" ON "stock_movement_lines"("device_id");

-- AddForeignKey
ALTER TABLE "device_identifiers" ADD CONSTRAINT "device_identifiers_org_id_device_id_fkey" FOREIGN KEY ("org_id", "device_id") REFERENCES "device_units"("org_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "stock_movement_lines" ADD CONSTRAINT "stock_movement_lines_org_id_trade_id_fkey" FOREIGN KEY ("org_id", "trade_id") REFERENCES "retail_documents"("org_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;
