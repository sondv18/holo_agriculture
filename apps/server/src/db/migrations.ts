// SPDX-License-Identifier: GPL-3.0-or-later
// Migration SQL viết tay, nhúng thẳng vào bundle. KHÔNG sửa migration đã phát hành; chỉ thêm migration mới.

export interface Migration {
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    name: '0001_init',
    sql: /* sql */ `
CREATE TABLE stores (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  tax_code TEXT,
  timezone TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE roles (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL);
CREATE TABLE permissions (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE);
CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id),
  permission_id TEXT NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  pin_hash TEXT,
  role_id TEXT NOT NULL REFERENCES roles(id),
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_login_at INTEGER
);
CREATE INDEX idx_users_store ON users(store_id);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  UNIQUE (store_id, code)
);

CREATE TABLE units (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  allow_decimal INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  UNIQUE (store_id, code)
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  search_text TEXT NOT NULL,
  category_id TEXT REFERENCES categories(id),
  track_inventory INTEGER NOT NULL DEFAULT 1,
  tax_rate_bp INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (store_id, sku)
);
CREATE INDEX idx_products_store_name ON products(store_id, name);
CREATE INDEX idx_products_category ON products(category_id);

CREATE VIRTUAL TABLE products_fts USING fts5(search_text, product_id UNINDEXED, tokenize = 'trigram');

CREATE TABLE product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_code TEXT NOT NULL,
  label TEXT,
  base_unit_id TEXT NOT NULL REFERENCES units(id),
  avg_cost_minor INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (product_id, variant_code)
);
CREATE INDEX idx_variants_product ON product_variants(product_id);

CREATE TABLE product_units (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  unit_id TEXT NOT NULL REFERENCES units(id),
  factor INTEGER NOT NULL CHECK (factor >= 1),
  is_base INTEGER NOT NULL DEFAULT 0,
  retail_price_minor INTEGER NOT NULL CHECK (retail_price_minor >= 0),
  wholesale_price_minor INTEGER CHECK (wholesale_price_minor >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (variant_id, unit_id)
);
CREATE INDEX idx_product_units_variant ON product_units(variant_id);

CREATE TABLE product_barcodes (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  product_unit_id TEXT NOT NULL REFERENCES product_units(id),
  barcode TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  is_internal INTEGER NOT NULL DEFAULT 0,
  UNIQUE (store_id, barcode)
);
CREATE INDEX idx_barcodes_unit ON product_barcodes(product_unit_id);

CREATE TABLE warehouses (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  UNIQUE (store_id, code)
);

CREATE TABLE suppliers (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  search_text TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  UNIQUE (store_id, code)
);

CREATE TABLE customer_groups (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  price_level TEXT NOT NULL CHECK (price_level IN ('retail','wholesale')),
  UNIQUE (store_id, code)
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  search_text TEXT NOT NULL,
  phone TEXT,
  phone_normalized TEXT,
  group_id TEXT REFERENCES customer_groups(id),
  credit_limit_minor INTEGER,
  debt_balance_minor INTEGER NOT NULL DEFAULT 0,
  tax_code TEXT,
  address TEXT,
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (store_id, code)
);
CREATE INDEX idx_customers_phone ON customers(store_id, phone_normalized);

CREATE TABLE shifts (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  cashier_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('open','closed')),
  opened_at INTEGER NOT NULL,
  opening_cash_minor INTEGER NOT NULL,
  closed_at INTEGER,
  expected_cash_minor INTEGER,
  counted_cash_minor INTEGER,
  diff_minor INTEGER,
  note TEXT
);
CREATE INDEX idx_shifts_status ON shifts(store_id, status);
CREATE UNIQUE INDEX uq_shifts_one_open ON shifts(store_id) WHERE status = 'open';

CREATE TABLE customer_ledger_entries (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('opening','sale_debt','debt_payment','void_reversal','adjust')),
  source_type TEXT,
  source_id TEXT,
  amount_minor INTEGER NOT NULL,
  shift_id TEXT REFERENCES shifts(id),
  note TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_ledger_customer ON customer_ledger_entries(customer_id, created_at);

CREATE TABLE debt_payments (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  doc_no TEXT NOT NULL,
  shift_id TEXT NOT NULL REFERENCES shifts(id),
  method TEXT NOT NULL CHECK (method IN ('cash','bank_transfer')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  paid_at INTEGER NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX idx_debt_payments_shift ON debt_payments(shift_id);

CREATE TABLE stock_receipts (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  supplier_id TEXT REFERENCES suppliers(id),
  receipt_no TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft','confirmed','cancelled')),
  received_at INTEGER NOT NULL,
  total_minor INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  confirmed_at INTEGER,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_receipts_status ON stock_receipts(store_id, status, created_at);

CREATE TABLE stock_receipt_items (
  id TEXT PRIMARY KEY,
  receipt_id TEXT NOT NULL REFERENCES stock_receipts(id),
  product_unit_id TEXT NOT NULL REFERENCES product_units(id),
  qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
  base_qty_milli INTEGER NOT NULL,
  unit_cost_minor INTEGER NOT NULL CHECK (unit_cost_minor >= 0),
  line_total_minor INTEGER NOT NULL
);
CREATE INDEX idx_receipt_items ON stock_receipt_items(receipt_id);

CREATE TABLE stock_counts (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  count_no TEXT,
  category_id TEXT REFERENCES categories(id),
  status TEXT NOT NULL CHECK (status IN ('draft','confirmed','cancelled')),
  note TEXT,
  started_at INTEGER NOT NULL,
  confirmed_at INTEGER,
  created_by TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE stock_count_items (
  id TEXT PRIMARY KEY,
  count_id TEXT NOT NULL REFERENCES stock_counts(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  counted_qty_milli INTEGER,
  system_qty_milli_at_confirm INTEGER,
  diff_qty_milli INTEGER,
  UNIQUE (count_id, variant_id)
);

CREATE TABLE stock_adjustments (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  adj_no TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL,
  confirmed_at INTEGER NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE stock_adjustment_items (
  id TEXT PRIMARY KEY,
  adjustment_id TEXT NOT NULL REFERENCES stock_adjustments(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  qty_delta_milli INTEGER NOT NULL,
  unit_cost_minor INTEGER NOT NULL
);

CREATE TABLE stock_balances (
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  qty_on_hand_milli INTEGER NOT NULL DEFAULT 0,
  avg_cost_minor INTEGER NOT NULL DEFAULT 0,
  last_movement_at INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (warehouse_id, variant_id)
);

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('receipt','sale','sale_void','count_adjust','adjust','supplier_return','disposal')),
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  qty_delta_milli INTEGER NOT NULL,
  unit_cost_minor INTEGER NOT NULL,
  balance_after_milli INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_movements_variant ON stock_movements(warehouse_id, variant_id, created_at);
CREATE INDEX idx_movements_source ON stock_movements(source_type, source_id);

CREATE TABLE draft_orders (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  cashier_id TEXT NOT NULL REFERENCES users(id),
  customer_id TEXT REFERENCES customers(id),
  label TEXT,
  status TEXT NOT NULL CHECK (status IN ('open','completed','cancelled')),
  note TEXT,
  order_discount_minor INTEGER NOT NULL DEFAULT 0,
  order_discount_approved_by TEXT REFERENCES users(id),
  client_ref TEXT UNIQUE,
  transfer_ref TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_drafts_status ON draft_orders(store_id, status, updated_at);

CREATE TABLE draft_order_items (
  id TEXT PRIMARY KEY,
  draft_order_id TEXT NOT NULL REFERENCES draft_orders(id),
  product_unit_id TEXT NOT NULL REFERENCES product_units(id),
  qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
  list_price_minor INTEGER NOT NULL,
  unit_price_minor INTEGER NOT NULL,
  price_source TEXT NOT NULL CHECK (price_source IN ('list','manual')),
  price_approved_by TEXT REFERENCES users(id),
  discount_minor INTEGER NOT NULL DEFAULT 0,
  discount_approved_by TEXT REFERENCES users(id),
  sort_order INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_draft_items ON draft_order_items(draft_order_id);

CREATE TABLE sales (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  draft_order_id TEXT NOT NULL UNIQUE REFERENCES draft_orders(id),
  invoice_no TEXT NOT NULL,
  business_date TEXT NOT NULL,
  shift_id TEXT NOT NULL REFERENCES shifts(id),
  cashier_id TEXT NOT NULL REFERENCES users(id),
  customer_id TEXT REFERENCES customers(id),
  customer_name_snapshot TEXT,
  gross_minor INTEGER NOT NULL,
  discount_minor INTEGER NOT NULL,
  total_minor INTEGER NOT NULL,
  paid_minor INTEGER NOT NULL,
  debt_minor INTEGER NOT NULL,
  change_minor INTEGER NOT NULL DEFAULT 0,
  cogs_minor INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed','voided')),
  note TEXT,
  sold_at INTEGER NOT NULL,
  voided_at INTEGER,
  voided_by TEXT REFERENCES users(id),
  void_reason TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  result_json TEXT NOT NULL,
  UNIQUE (store_id, invoice_no)
);
CREATE INDEX idx_sales_sold_at ON sales(store_id, sold_at);
CREATE INDEX idx_sales_shift ON sales(shift_id);
CREATE INDEX idx_sales_customer ON sales(customer_id, sold_at);

CREATE TABLE sale_items (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  product_unit_id TEXT NOT NULL REFERENCES product_units(id),
  sku_snapshot TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  unit_name_snapshot TEXT NOT NULL,
  factor_snapshot INTEGER NOT NULL,
  qty_milli INTEGER NOT NULL,
  base_qty_milli INTEGER NOT NULL,
  list_price_minor INTEGER NOT NULL,
  unit_price_minor INTEGER NOT NULL,
  gross_minor INTEGER NOT NULL,
  discount_minor INTEGER NOT NULL,
  allocated_order_discount_minor INTEGER NOT NULL,
  line_total_minor INTEGER NOT NULL,
  cost_price_minor INTEGER NOT NULL,
  cogs_minor INTEGER NOT NULL,
  sort_order INTEGER NOT NULL
);
CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX idx_sale_items_variant ON sale_items(variant_id);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  shift_id TEXT NOT NULL REFERENCES shifts(id),
  method TEXT NOT NULL CHECK (method IN ('cash','bank_transfer','card')),
  amount_minor INTEGER NOT NULL,
  tendered_minor INTEGER,
  change_minor INTEGER NOT NULL DEFAULT 0,
  reference TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('payment','void_refund')),
  paid_at INTEGER NOT NULL
);
CREATE INDEX idx_payments_sale ON payments(sale_id);
CREATE INDEX idx_payments_shift ON payments(shift_id);

-- Dự phòng cho trả hàng (sau MVP), chưa có API
CREATE TABLE refunds (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  reason TEXT,
  total_minor INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE refund_items (
  id TEXT PRIMARY KEY,
  refund_id TEXT NOT NULL REFERENCES refunds(id),
  sale_item_id TEXT NOT NULL REFERENCES sale_items(id),
  qty_milli INTEGER NOT NULL,
  amount_minor INTEGER NOT NULL
);

-- Dự phòng hóa đơn điện tử (sau MVP)
CREATE TABLE einvoices (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  lookup_code TEXT,
  request_json TEXT,
  response_json TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  issued_at INTEGER
);

CREATE TABLE invoice_sequences (
  store_id TEXT NOT NULL REFERENCES stores(id),
  doc_type TEXT NOT NULL,
  business_date TEXT NOT NULL,
  last_number INTEGER NOT NULL,
  PRIMARY KEY (store_id, doc_type, business_date)
);

CREATE TABLE settings (
  store_id TEXT NOT NULL REFERENCES stores(id),
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (store_id, key)
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  actor_id TEXT,
  approver_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata_json TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_audit_created ON audit_logs(store_id, created_at);

CREATE TABLE outbox_events (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  synced_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_outbox_pending ON outbox_events(synced_at, created_at);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`,
  },
  {
    // Vật tư nông nghiệp: thông tin hàng (loại, hoạt chất, nhóm độc, cây trồng / sâu bệnh), LÔ + HẠN DÙNG,
    // trả NCC, hủy hàng, kiểm kê theo lô (lõi lô dùng chung với dòng HOLO có lô, hạn dùng).
    // Bất biến: với hàng theo lô, tổng lot_balances của một mặt hàng = stock_balances (đối soát reconcileLots).
    name: '0002_lots',
    sql: /* sql */ `
ALTER TABLE products ADD COLUMN track_lots INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN product_kind TEXT NOT NULL DEFAULT 'supplies' CHECK (product_kind IN ('seed','fertilizer','pesticide','supplies','other'));
ALTER TABLE products ADD COLUMN active_ingredient TEXT;
ALTER TABLE products ADD COLUMN spec TEXT;
ALTER TABLE products ADD COLUMN toxicity_group TEXT CHECK (toxicity_group IN ('I','II','III','IV'));
ALTER TABLE products ADD COLUMN target_crops TEXT;
ALTER TABLE products ADD COLUMN target_pests TEXT;
ALTER TABLE products ADD COLUMN registration_no TEXT;
ALTER TABLE products ADD COLUMN manufacturer TEXT;
ALTER TABLE products ADD COLUMN storage_note TEXT;

-- Hạn dùng/ngày sản xuất là ngày lịch YYYY-MM-DD (không phải mốc thời gian).
CREATE TABLE lots (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  lot_no TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  mfg_date TEXT,
  supplier_id TEXT REFERENCES suppliers(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','quarantine','recalled')),
  status_reason TEXT,
  status_changed_by TEXT REFERENCES users(id),
  status_changed_at INTEGER,
  first_receipt_id TEXT REFERENCES stock_receipts(id),
  created_at INTEGER NOT NULL,
  UNIQUE (store_id, variant_id, lot_no)
);
CREATE INDEX idx_lots_variant ON lots(variant_id, expiry_date);
CREATE INDEX idx_lots_expiry ON lots(store_id, expiry_date);

CREATE TABLE lot_balances (
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  qty_on_hand_milli INTEGER NOT NULL DEFAULT 0 CHECK (qty_on_hand_milli >= 0),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (warehouse_id, lot_id)
);
CREATE INDEX idx_lot_balances_variant ON lot_balances(warehouse_id, variant_id);

CREATE TABLE lot_movements (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  stock_movement_id TEXT NOT NULL REFERENCES stock_movements(id),
  movement_type TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  qty_delta_milli INTEGER NOT NULL,
  balance_after_milli INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_lot_movements_lot ON lot_movements(lot_id, created_at);
CREATE INDEX idx_lot_movements_source ON lot_movements(source_type, source_id);

CREATE TABLE lot_status_events (
  id TEXT PRIMARY KEY,
  lot_id TEXT NOT NULL REFERENCES lots(id),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  actor_id TEXT NOT NULL REFERENCES users(id),
  approver_id TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_lot_status_events ON lot_status_events(lot_id, created_at);

ALTER TABLE stock_receipts ADD COLUMN supplier_invoice_no TEXT;
ALTER TABLE stock_receipts ADD COLUMN doc_checked_by TEXT REFERENCES users(id);
ALTER TABLE stock_receipts ADD COLUMN doc_checked_at INTEGER;
ALTER TABLE stock_receipt_items ADD COLUMN lot_no TEXT;
ALTER TABLE stock_receipt_items ADD COLUMN expiry_date TEXT;
ALTER TABLE stock_receipt_items ADD COLUMN mfg_date TEXT;
ALTER TABLE stock_receipt_items ADD COLUMN lot_id TEXT REFERENCES lots(id);

-- Lô đã xuất cho từng dòng bán (truy vết thu hồi, hoàn kho đúng lô khi hủy đơn)
CREATE TABLE sale_item_lots (
  id TEXT PRIMARY KEY,
  sale_item_id TEXT NOT NULL REFERENCES sale_items(id),
  sale_id TEXT NOT NULL REFERENCES sales(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  base_qty_milli INTEGER NOT NULL CHECK (base_qty_milli > 0),
  lot_no_snapshot TEXT NOT NULL,
  expiry_snapshot TEXT NOT NULL
);
CREATE INDEX idx_sale_item_lots_lot ON sale_item_lots(lot_id);
CREATE INDEX idx_sale_item_lots_sale ON sale_item_lots(sale_id);

-- Chứng từ xuất theo lô: trả nhà cung cấp, hủy hàng (biên bản)
CREATE TABLE lot_docs (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  doc_type TEXT NOT NULL CHECK (doc_type IN ('supplier_return','disposal')),
  doc_no TEXT NOT NULL,
  supplier_id TEXT REFERENCES suppliers(id),
  reason TEXT NOT NULL,
  method TEXT,
  witnesses TEXT,
  note TEXT,
  total_value_minor INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  approved_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  UNIQUE (store_id, doc_no)
);
CREATE TABLE lot_doc_items (
  id TEXT PRIMARY KEY,
  doc_id TEXT NOT NULL REFERENCES lot_docs(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
  unit_cost_minor INTEGER NOT NULL,
  value_minor INTEGER NOT NULL
);
CREATE INDEX idx_lot_doc_items_doc ON lot_doc_items(doc_id);
CREATE INDEX idx_lot_doc_items_lot ON lot_doc_items(lot_id);

ALTER TABLE stock_adjustment_items ADD COLUMN lot_id TEXT REFERENCES lots(id);

CREATE TABLE stock_count_lots (
  id TEXT PRIMARY KEY,
  count_id TEXT NOT NULL REFERENCES stock_counts(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  counted_qty_milli INTEGER,
  system_qty_milli_at_confirm INTEGER,
  diff_qty_milli INTEGER,
  UNIQUE (count_id, lot_id)
);
`,
  },
  {
    // Mùa vụ, công nợ nông hộ theo khoản (hạn trả cuối vụ, phí chậm trả, nông sản trừ nợ), công nợ đại lý cấp 1 / NCC.
    // Bất biến: customers.debt_balance_minor = Σ customer_ledger_entries; Σ dư khoản nợ mở (debt_items) = số dư nợ khi số dư ≥ 0.
    //           suppliers.payable_balance_minor = Σ supplier_ledger_entries.
    name: '0003_agriculture',
    sql: /* sql */ `
CREATE TABLE seasons (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  due_date TEXT,
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (store_id, code)
);

ALTER TABLE customers ADD COLUMN region TEXT;
ALTER TABLE customers ADD COLUMN farm_note TEXT;
ALTER TABLE draft_orders ADD COLUMN season_id TEXT REFERENCES seasons(id);
ALTER TABLE draft_orders ADD COLUMN debt_due_date TEXT;
ALTER TABLE sales ADD COLUMN season_id TEXT REFERENCES seasons(id);
ALTER TABLE sales ADD COLUMN region_snapshot TEXT;
CREATE INDEX idx_sales_season ON sales(season_id);

-- Khoản nợ: mỗi lần bán chịu / nợ đầu kỳ / phí chậm trả / điều chỉnh tăng là một khoản có hạn trả.
CREATE TABLE debt_items (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  kind TEXT NOT NULL CHECK (kind IN ('opening','sale','late_fee','adjust')),
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  season_id TEXT REFERENCES seasons(id),
  doc_no TEXT,
  original_minor INTEGER NOT NULL CHECK (original_minor > 0),
  paid_minor INTEGER NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
  due_date TEXT NOT NULL,
  fee_charged_until TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','settled','cancelled')),
  created_at INTEGER NOT NULL,
  CHECK (paid_minor <= original_minor)
);
CREATE INDEX idx_debt_items_customer ON debt_items(customer_id, status, due_date);
CREATE INDEX idx_debt_items_source ON debt_items(source_type, source_id);

-- Phân bổ tiền thu / nông sản / điều chỉnh giảm vào từng khoản nợ.
CREATE TABLE debt_allocations (
  id TEXT PRIMARY KEY,
  debt_item_id TEXT NOT NULL REFERENCES debt_items(id),
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_debt_alloc_item ON debt_allocations(debt_item_id);
CREATE INDEX idx_debt_alloc_source ON debt_allocations(source_type, source_id);

-- Nông sản trừ nợ: chỉ ghi nhận giá trị quy đổi, không nhập kho nông sản.
CREATE TABLE produce_offsets (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  doc_no TEXT NOT NULL,
  season_id TEXT REFERENCES seasons(id),
  produce_name TEXT NOT NULL,
  qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
  unit_name TEXT NOT NULL,
  unit_price_minor INTEGER NOT NULL CHECK (unit_price_minor > 0),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  UNIQUE (store_id, doc_no)
);
CREATE INDEX idx_produce_offsets_customer ON produce_offsets(customer_id, created_at);

-- Công nợ phải trả đại lý cấp 1 / nhà cung cấp.
ALTER TABLE suppliers ADD COLUMN payable_balance_minor INTEGER NOT NULL DEFAULT 0;
CREATE TABLE supplier_ledger_entries (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('opening','receipt','payment','return','adjust')),
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  doc_no TEXT,
  amount_minor INTEGER NOT NULL,
  note TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_supplier_ledger ON supplier_ledger_entries(supplier_id, created_at);
CREATE TABLE supplier_payments (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  doc_no TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash','bank_transfer')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  paid_at INTEGER NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  UNIQUE (store_id, doc_no)
);
`,
  },
];
