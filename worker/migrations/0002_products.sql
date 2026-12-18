-- 우리가 직접 관리하는 상품. 앱 홈 맨 위에 보인다
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  mall TEXT NOT NULL,
  url TEXT NOT NULL CHECK (url LIKE 'https://%'),
  price INTEGER CHECK (price > 0),
  shipping TEXT,
  image_url TEXT CHECK (image_url LIKE 'https://%'),
  -- 작을수록 앞에 보인다
  sort INTEGER NOT NULL DEFAULT 0,
  -- 0이면 앱에서 숨긴다
  active INTEGER NOT NULL DEFAULT 1
);
