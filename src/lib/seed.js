// Schema and sample data. Every business, person and price here is made up.

export const SCHEMA = `
CREATE TABLE tiers (tier TEXT PRIMARY KEY, discount_pct REAL NOT NULL);
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, tier TEXT NOT NULL REFERENCES tiers(tier),
  credit_limit REAL NOT NULL, terms_days INTEGER NOT NULL, approval_over REAL
);
CREATE TABLE locations (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), name TEXT NOT NULL, address TEXT);
CREATE TABLE users (id TEXT PRIMARY KEY, account_id TEXT, location_id TEXT, name TEXT NOT NULL, role TEXT NOT NULL);
CREATE TABLE products (
  sku TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, pack TEXT NOT NULL,
  list_price REAL NOT NULL, stock INTEGER NOT NULL, restock_note TEXT
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY, account_id TEXT NOT NULL, location_id TEXT NOT NULL, placed_by TEXT NOT NULL,
  placed_at TEXT NOT NULL, delivery_date TEXT NOT NULL, po_number TEXT, status TEXT NOT NULL,
  payment TEXT NOT NULL, total REAL NOT NULL, approved_by TEXT, note TEXT
);
CREATE TABLE order_lines (order_id INTEGER NOT NULL REFERENCES orders(id), sku TEXT NOT NULL REFERENCES products(sku), qty INTEGER NOT NULL, unit_price REAL NOT NULL);
CREATE TABLE invoices (
  id TEXT PRIMARY KEY, account_id TEXT NOT NULL, order_id INTEGER REFERENCES orders(id),
  issued_at TEXT NOT NULL, due_at TEXT NOT NULL, amount REAL NOT NULL, paid_at TEXT
);
CREATE TABLE standing_orders (id INTEGER PRIMARY KEY, account_id TEXT, location_id TEXT, name TEXT, weekday TEXT);
CREATE TABLE standing_lines (standing_id INTEGER, sku TEXT, qty INTEGER);
CREATE INDEX idx_orders_account ON orders(account_id, placed_at);
CREATE INDEX idx_lines_order ON order_lines(order_id);
CREATE INDEX idx_invoices_account ON invoices(account_id, paid_at);
`

export const TIERS = [['Standard', 0], ['Silver', 4], ['Gold', 8]]

export const ACCOUNTS = [
  ['acc-north', 'Northside Café Group', 'Gold', 7500, 30, 750],
  ['acc-fern', 'Little Fern Bakery', 'Silver', 2500, 30, null],
  ['acc-gallery', 'Gallery Café', 'Standard', 1500, 14, null],
  ['acc-ridge', 'Ridge Coworking', 'Silver', 3000, 30, 500],
  ['acc-bluebird', 'Bluebird Diner', 'Standard', 2000, 30, null]
]

export const LOCATIONS = [
  ['loc-harbour', 'acc-north', 'Harbour Street', '14 Harbour Street'],
  ['loc-mill', 'acc-north', 'Mill Lane', '3 Mill Lane'],
  ['loc-kiosk', 'acc-north', 'Station Kiosk', 'Central Station, platform 2'],
  ['loc-fern', 'acc-fern', 'Bakery', '77 Fern Road'],
  ['loc-gallery', 'acc-gallery', 'Gallery', '2 Museum Square'],
  ['loc-ridge', 'acc-ridge', 'Ridge Hub', '40 Ridge Avenue'],
  ['loc-bluebird', 'acc-bluebird', 'Diner', '9 Coast Road']
]

export const USERS = [
  ['u-jamie', 'acc-north', 'loc-harbour', 'Jamie Ortiz', 'buyer'],
  ['u-priya', 'acc-north', null, 'Priya Shah', 'owner'],
  ['u-dana', null, null, 'Dana Wells', 'desk']
]

// sku, name, category, pack, list price, stock, restock note
export const PRODUCTS = [
  ['BEAN-HOUSE-1K', 'House espresso blend', 'Coffee', '1 kg bag', 21.5, 240, null],
  ['BEAN-DECAF-1K', 'Swiss water decaf', 'Coffee', '1 kg bag', 24.0, 60, null],
  ['BEAN-ETH-1K', 'Single origin Ethiopia', 'Coffee', '1 kg bag', 29.5, 35, null],
  ['BEAN-FILTER-1K', 'Filter roast Colombia', 'Coffee', '1 kg bag', 23.0, 80, null],
  ['MILK-OAT-6', 'Barista oat drink', 'Milk', '6 x 1 L', 13.2, 120, null],
  ['MILK-SOY-6', 'Barista soy drink', 'Milk', '6 x 1 L', 11.4, 40, null],
  ['MILK-ALM-6', 'Barista almond drink', 'Milk', '6 x 1 L', 15.6, 14, null],
  ['CUP-8-1000', '8 oz compostable cups', 'Cups and lids', 'case of 1,000', 58.0, 70, null],
  ['CUP-12-1000', '12 oz compostable cups', 'Cups and lids', 'case of 1,000', 69.0, 55, null],
  ['LID-8-1000', '8 oz sip lids', 'Cups and lids', 'case of 1,000', 27.0, 90, null],
  ['LID-12-1000', '12 oz sip lids', 'Cups and lids', 'case of 1,000', 29.0, 8, null],
  ['SLEEVE-1000', 'Kraft cup sleeves', 'Cups and lids', 'case of 1,000', 24.0, 0, 'Back in stock Thursday'],
  ['SYR-VAN-1L', 'Vanilla syrup', 'Syrups', '1 L bottle', 7.8, 150, null],
  ['SYR-CAR-1L', 'Caramel syrup', 'Syrups', '1 L bottle', 7.8, 130, null],
  ['SYR-HAZ-1L', 'Hazelnut syrup', 'Syrups', '1 L bottle', 7.8, 25, null],
  ['CHOC-1K', 'Hot chocolate powder', 'Tea and chocolate', '1 kg bag', 16.4, 45, null],
  ['TEA-EB-100', 'English breakfast tea', 'Tea and chocolate', '100 bags', 9.9, 70, null],
  ['CLN-TAB-100', 'Espresso machine cleaning tablets', 'Cleaning', 'tub of 100', 18.5, 64, null],
  ['CLN-MILK-1L', 'Milk system cleaner', 'Cleaning', '1 L bottle', 12.9, 40, null]
]

export const STANDING = { id: 1, account: 'acc-north', location: 'loc-harbour', name: 'Weekly milk and beans', weekday: 'Tuesday',
  lines: [['BEAN-HOUSE-1K', 6], ['MILK-OAT-6', 8], ['MILK-SOY-6', 2]] }

// Typical baskets used to generate six months of order history.
export const BASKETS = {
  'loc-harbour': [['BEAN-HOUSE-1K', 6], ['MILK-OAT-6', 8], ['MILK-SOY-6', 2], ['CUP-12-1000', 1], ['LID-12-1000', 1], ['SYR-VAN-1L', 2]],
  'loc-mill': [['BEAN-HOUSE-1K', 4], ['BEAN-DECAF-1K', 1], ['MILK-OAT-6', 5], ['CUP-8-1000', 1], ['LID-8-1000', 1], ['CHOC-1K', 1]],
  'loc-kiosk': [['BEAN-HOUSE-1K', 3], ['MILK-OAT-6', 3], ['CUP-8-1000', 1], ['CUP-12-1000', 1], ['LID-8-1000', 1], ['SYR-CAR-1L', 1]],
  'loc-fern': [['BEAN-FILTER-1K', 3], ['MILK-OAT-6', 2], ['TEA-EB-100', 2], ['CUP-8-1000', 1]],
  'loc-gallery': [['BEAN-ETH-1K', 2], ['BEAN-HOUSE-1K', 2], ['MILK-ALM-6', 2], ['CUP-8-1000', 1]],
  'loc-ridge': [['BEAN-HOUSE-1K', 5], ['MILK-OAT-6', 6], ['TEA-EB-100', 3], ['CLN-TAB-100', 1]],
  'loc-bluebird': [['BEAN-FILTER-1K', 4], ['CHOC-1K', 2], ['CUP-12-1000', 1], ['SYR-HAZ-1L', 2]]
}
