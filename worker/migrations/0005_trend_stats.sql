-- 가격 위치 막대와 추이 그래프. trend는 [한국 날짜 번호, 그날 최저가] 목록(JSON)이다
ALTER TABLE price_history ADD COLUMN high REAL;
ALTER TABLE price_history ADD COLUMN trend TEXT;
UPDATE price_history SET
  high = (SELECT MAX(d.compare_price) FROM deals d WHERE d.compare_key = price_history.compare_key),
  trend = (
    SELECT json_group_array(json_array(day, price)) FROM (
      SELECT (d.posted_at + 32400000) / 86400000 AS day, ROUND(MIN(d.compare_price), 1) AS price
      FROM deals d WHERE d.compare_key = price_history.compare_key GROUP BY day ORDER BY day
    )
  );

-- 조회·댓글 수를 읽을 때마다 남긴다. "30분간 조회 +240"을 계산한다
CREATE TABLE deal_stats (
  deal_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  views INTEGER NOT NULL,
  comments INTEGER NOT NULL,
  PRIMARY KEY (deal_id, at)
) WITHOUT ROWID;
CREATE INDEX deal_stats_at ON deal_stats (at);
