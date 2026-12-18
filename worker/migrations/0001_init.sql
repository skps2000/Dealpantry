CREATE TABLE deals (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  url TEXT NOT NULL,
  mall TEXT NOT NULL,
  product TEXT NOT NULL,
  item_key TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER,
  shipping_kind TEXT NOT NULL,
  shipping_fee INTEGER NOT NULL,
  shipping_label TEXT NOT NULL,
  basis TEXT,
  amount REAL,
  unit_price REAL,
  unknown_reason TEXT,
  posted_at INTEGER NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX deals_posted ON deals (posted_at);
CREATE INDEX deals_item ON deals (item_key, basis, posted_at);

CREATE TABLE price_stats (
  item_key TEXT NOT NULL,
  basis TEXT NOT NULL,
  count INTEGER NOT NULL,
  p10 REAL NOT NULL,
  p25 REAL NOT NULL,
  median REAL NOT NULL,
  p75 REAL NOT NULL,
  PRIMARY KEY (item_key, basis)
);

-- 창고 품목과 구매·소비 기록. 기기가 원본이고 서버는 동기화용 사본이다.
CREATE TABLE records (
  uid TEXT NOT NULL,
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  seq INTEGER NOT NULL,
  PRIMARY KEY (uid, id)
);
CREATE INDEX records_seq ON records (uid, seq);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
