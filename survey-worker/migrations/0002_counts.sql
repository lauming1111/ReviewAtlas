-- Migration number: 0002 	 page-open and failure counts, install context on answers
ALTER TABLE responses ADD COLUMN age TEXT;      -- 'd0', 'd1-7', 'd8-30', 'd31+', or NULL when unknown
ALTER TABLE responses ADD COLUMN used INTEGER;  -- 1 = a summary ever succeeded, 0 = never, NULL = unknown
CREATE TABLE daily_counts (
  day     TEXT NOT NULL,             -- UTC date, YYYY-MM-DD
  event   TEXT NOT NULL,             -- 'open', 'fail-400', 'fail-413', 'fail-500'
  version TEXT NOT NULL DEFAULT '',  -- '' when unknown
  age     TEXT NOT NULL DEFAULT '',  -- '' when unknown
  used    TEXT NOT NULL DEFAULT '',  -- '1', '0', or '' when unknown
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, version, age, used)
);
