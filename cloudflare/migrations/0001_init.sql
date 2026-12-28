CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT '7A',
  description TEXT NOT NULL DEFAULT '',
  avatar_key TEXT,
  total_correct INTEGER NOT NULL DEFAULT 0,
  exams_completed INTEGER NOT NULL DEFAULT 0,
  activities_completed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS visitor_presence (
  visitor_id TEXT PRIMARY KEY,
  last_seen INTEGER NOT NULL,
  FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS visitor_presence_last_seen_idx
  ON visitor_presence(last_seen);

CREATE INDEX IF NOT EXISTS visitors_score_idx
  ON visitors(total_correct DESC, exams_completed DESC);
