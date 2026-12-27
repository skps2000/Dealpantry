-- 추천 수는 RSS에도 있고, 판매처 링크·구매 수는 Apify actor가 상세를 읽었을 때만 온다
ALTER TABLE deals ADD COLUMN votes INTEGER;
ALTER TABLE deals ADD COLUMN purchases INTEGER;
ALTER TABLE deals ADD COLUMN buy_url TEXT;
ALTER TABLE deals ADD COLUMN ended INTEGER NOT NULL DEFAULT 0;
