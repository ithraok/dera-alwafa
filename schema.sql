CREATE TABLE IF NOT EXISTS contributions (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
 grade TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('دعاء','شكر','وفاء')),
 message TEXT NOT NULL, approved INTEGER NOT NULL CHECK(approved IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS approved_seq ON contributions(approved,seq DESC);
