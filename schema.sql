-- Taj-Froid mobile relay schema (Turso / libsql)
-- Timestamps as integers (unix seconds), ids as UUID text.

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  device_token_hash TEXT NOT NULL,
  name TEXT,
  paired_at INTEGER NOT NULL,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  device_id TEXT,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);

-- Auth runs on every relay request; point lookups keep latency flat as the
-- number of paired devices and agent tokens grows.
CREATE INDEX IF NOT EXISTS idx_devices_token_hash ON devices(device_token_hash);
CREATE INDEX IF NOT EXISTS idx_agent_tokens_token_hash ON agent_tokens(token_hash);

-- Short-lived pairing codes created by the desktop agent and consumed once by
-- the phone. A code is useless after expires_at or after used_at is set.
CREATE TABLE IF NOT EXISTS pairing_sessions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  device_id TEXT,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog (
  sku TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  purchase_price TEXT NOT NULL DEFAULT '0',
  sale_price TEXT NOT NULL,
  -- NULL = never pinned; '' = explicitly cleared; non-empty decimal = pin.
  pinned_price TEXT NULL,
  vat_rate TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  category TEXT,
  brand TEXT,
  no_sku INTEGER NOT NULL DEFAULT 0,
  display_sku TEXT,
  sku_warning TEXT,
  is_return INTEGER NOT NULL DEFAULT 0,
  return_qty INTEGER NOT NULL DEFAULT 0,
  sealed_qty INTEGER NOT NULL DEFAULT 0,
  return_label TEXT,
  price_status TEXT NOT NULL DEFAULT 'NO_PRICE',
  -- Lowest market price seen online; NULL when no source has been recorded.
  market_price TEXT,
  market_price_url TEXT
);

-- HLC + Field-level CRDT sync log & field clocks
CREATE TABLE IF NOT EXISTS sync_ops (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  op_id TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op_kind TEXT NOT NULL, -- 'field_set' | 'stock_delta'
  field TEXT,
  value_json TEXT,
  delta_int INTEGER DEFAULT 0,
  hlc TEXT NOT NULL,
  base_hlc TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_field_clocks (
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  field TEXT NOT NULL,
  hlc TEXT NOT NULL,
  device_id TEXT NOT NULL,
  value_json TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (entity, entity_id, field)
);

CREATE INDEX IF NOT EXISTS idx_sync_ops_entity ON sync_ops(entity, entity_id);
CREATE INDEX IF NOT EXISTS idx_sync_ops_hlc ON sync_ops(hlc);

CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  device_id TEXT NOT NULL REFERENCES devices(id),
  captured_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'uploaded',
  blob_key TEXT,
  size_bytes INTEGER,
  sha256 TEXT,
  ciphertext_b64 TEXT,
  content_type TEXT,
  purchase_reference TEXT,
  message TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  terminal_at INTEGER
);

CREATE TABLE IF NOT EXISTS scan_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scan_id TEXT NOT NULL REFERENCES scans(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  at INTEGER NOT NULL,
  note TEXT
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Brands
CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  party_type TEXT NOT NULL DEFAULT 'enterprise',
  company_name TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  ice_number TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  party_type TEXT NOT NULL DEFAULT 'enterprise',
  company_name TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  ice_number TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);


-- Invoices
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  state TEXT NOT NULL DEFAULT 'Draft',
  total_amount TEXT NOT NULL DEFAULT '0',
  channel TEXT NOT NULL DEFAULT 'store',
  due_date INTEGER,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Invoice items
CREATE TABLE IF NOT EXISTS invoice_items (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  product_sku TEXT NOT NULL,
  product_name TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price TEXT NOT NULL DEFAULT '0',
  vat_rate TEXT NOT NULL DEFAULT '20',
  unit_cost TEXT NOT NULL DEFAULT '0',
  warranty_months INTEGER NOT NULL DEFAULT 12,
  description_override TEXT,
  warranty_end_date INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  method TEXT NOT NULL DEFAULT 'Cash',
  amount TEXT NOT NULL DEFAULT '0',
  check_id TEXT,
  reference TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Purchases
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  state TEXT NOT NULL DEFAULT 'Draft',
  total_amount TEXT NOT NULL DEFAULT '0',
  purchase_date INTEGER,
  supplier_invoice_no TEXT,
  source_file_name TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases(id),
  product_sku TEXT NOT NULL,
  product_name TEXT,
  quantity INTEGER NOT NULL,
  unit_cost TEXT NOT NULL DEFAULT '0',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Checks (physical paper, incoming from customers / outgoing to suppliers)
CREATE TABLE IF NOT EXISTS checks (
  id TEXT PRIMARY KEY,
  check_number TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'Incoming',
  status TEXT NOT NULL DEFAULT 'Pending',
  amount TEXT NOT NULL,
  due_date INTEGER NOT NULL,
  bank TEXT,
  party_name TEXT NOT NULL,
  customer_id TEXT,
  supplier_id TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'Other',
  description TEXT NOT NULL,
  amount TEXT NOT NULL,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Immutable financial journal
CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  transaction_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  description TEXT NOT NULL,
  amount TEXT NOT NULL,
  is_reversed INTEGER NOT NULL DEFAULT 0,
  reversal_reference TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scans_status ON scans(status);
CREATE INDEX IF NOT EXISTS idx_scans_device ON scans(device_id);

-- Technician job cards (field service / SAV). Nullable columns are normal for
-- older snapshots and partially completed jobs; readers use COALESCE so a
-- missing address, GPS point or signature can never break a list/detail read.
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  job_number TEXT NOT NULL UNIQUE,
  customer_id TEXT,
  customer_name TEXT NOT NULL DEFAULT '',
  address TEXT,
  latitude REAL,
  longitude REAL,
  equipment_serial TEXT,
  equipment_label TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  assignee TEXT,
  sla_due_at INTEGER,
  opened_at INTEGER,
  resolution_notes TEXT,
  signature_data TEXT,
  signature_captured_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_checklist (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  label TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  photo_id TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_photos (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  checklist_id TEXT,
  data_url TEXT NOT NULL,
  content_type TEXT,
  captured_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_parts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  sku TEXT NOT NULL,
  name TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'van_depot',
  consumed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Client-generated ids for job PUTs: a replayed phone write is acknowledged,
-- never applied twice. Photos/parts use their client id as primary key.
CREATE TABLE IF NOT EXISTS job_mutations (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_sla ON jobs(status, sla_due_at);
CREATE INDEX IF NOT EXISTS idx_jobs_customer ON jobs(customer_id);
CREATE INDEX IF NOT EXISTS idx_job_checklist_job ON job_checklist(job_id, position);
CREATE INDEX IF NOT EXISTS idx_job_photos_job ON job_photos(job_id, checklist_id);
CREATE INDEX IF NOT EXISTS idx_job_parts_job ON job_parts(job_id, sku);

-- ---------------------------------------------------------------------------
-- Normalized catalog variables & i18n metadata (mirrors the D1/Drizzle/PC stores)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attributes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label_fr TEXT NOT NULL,
  label_en TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  unit_fr TEXT NOT NULL DEFAULT '',
  unit_en TEXT NOT NULL DEFAULT '',
  unit_ar TEXT NOT NULL DEFAULT '',
  value_type TEXT NOT NULL DEFAULT 'option',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_attributes_active ON attributes(is_active, sort_order);

CREATE TABLE IF NOT EXISTS attribute_options (
  id TEXT PRIMARY KEY,
  attribute_id TEXT NOT NULL REFERENCES attributes(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  label_fr TEXT NOT NULL,
  label_en TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  numeric_value REAL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (attribute_id, code)
);
CREATE INDEX IF NOT EXISTS idx_attribute_options_attr ON attribute_options(attribute_id, sort_order);

-- category_key is the category slug (web) or localized category name (mobile/PC).
CREATE TABLE IF NOT EXISTS category_attributes (
  category_key TEXT NOT NULL,
  attribute_id TEXT NOT NULL REFERENCES attributes(id) ON DELETE CASCADE,
  required INTEGER NOT NULL DEFAULT 0,
  filterable INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (category_key, attribute_id)
);
CREATE INDEX IF NOT EXISTS idx_category_attributes_attr ON category_attributes(attribute_id);

-- product_key is the SKU (catalog.sku on mobile).
CREATE TABLE IF NOT EXISTS product_attribute_values (
  product_key TEXT NOT NULL REFERENCES catalog(sku) ON DELETE CASCADE,
  attribute_id TEXT NOT NULL REFERENCES attributes(id) ON DELETE CASCADE,
  option_id TEXT REFERENCES attribute_options(id) ON DELETE SET NULL,
  value_text TEXT,
  value_number REAL,
  value_bool INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_key, attribute_id)
);
CREATE INDEX IF NOT EXISTS idx_product_attribute_values_attr ON product_attribute_values(attribute_id, option_id);

CREATE TABLE IF NOT EXISTS translation_state (
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'ar')),
  status TEXT NOT NULL DEFAULT 'auto' CHECK (status IN ('auto', 'pending', 'human_verified', 'needs_review')),
  source_hash TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (entity, entity_id, locale)
);
CREATE INDEX IF NOT EXISTS idx_translation_state_entity ON translation_state(entity, entity_id);