-- 목록에서 지난 최저가와 비교하려고 최저 단위가격을 함께 둔다
ALTER TABLE price_stats ADD COLUMN low REAL;
UPDATE price_stats SET low = (
  SELECT MIN(unit_price) FROM deals d
  WHERE d.item_key = price_stats.item_key AND d.basis = price_stats.basis AND d.unit_price IS NOT NULL
);
