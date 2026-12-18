-- 공산품은 같은 상품끼리 1개 가격으로, 신선식품은 품목과 원산지가 같은 것끼리 100g당 가격으로 비교한다
ALTER TABLE deals ADD COLUMN origin TEXT;
ALTER TABLE deals ADD COLUMN compare_kind TEXT;
ALTER TABLE deals ADD COLUMN compare_key TEXT;
ALTER TABLE deals ADD COLUMN compare_label TEXT;
ALTER TABLE deals ADD COLUMN compare_basis TEXT;
ALTER TABLE deals ADD COLUMN compare_price REAL;
ALTER TABLE deals ADD COLUMN compare_size TEXT;
CREATE INDEX deals_compare ON deals (compare_key, posted_at);

CREATE TABLE price_history (
  compare_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  low REAL NOT NULL,
  p25 REAL NOT NULL,
  median REAL NOT NULL
);
DROP TABLE price_stats;
