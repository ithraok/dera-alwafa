CREATE TABLE IF NOT EXISTS public_stats (
 id INTEGER PRIMARY KEY CHECK(id=1), total INTEGER NOT NULL CHECK(total>=0),
 prayers INTEGER NOT NULL CHECK(prayers>=0), thanks INTEGER NOT NULL CHECK(thanks>=0),
 loyalty INTEGER NOT NULL CHECK(loyalty>=0), revision INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(total=prayers+thanks+loyalty)
);
CREATE TABLE IF NOT EXISTS contribution_receipts (
 id TEXT PRIMARY KEY, completed_shield INTEGER,
 FOREIGN KEY(id) REFERENCES contributions(id)
);
CREATE TRIGGER IF NOT EXISTS contribution_stats_insert AFTER INSERT ON contributions
WHEN NEW.approved=1 BEGIN
 UPDATE public_stats SET total=total+1,prayers=prayers+(NEW.kind='دعاء'),
 thanks=thanks+(NEW.kind='شكر'),loyalty=loyalty+(NEW.kind='وفاء'),
 revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1;
 INSERT INTO contribution_receipts(id,completed_shield)
 SELECT NEW.id,CASE WHEN total%120=0 THEN total/120 ELSE NULL END FROM public_stats WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS contribution_stats_update AFTER UPDATE OF approved,kind ON contributions
WHEN OLD.approved<>NEW.approved OR OLD.kind<>NEW.kind BEGIN
 UPDATE public_stats SET total=total+NEW.approved-OLD.approved,
 prayers=prayers+(NEW.approved=1 AND NEW.kind='دعاء')-(OLD.approved=1 AND OLD.kind='دعاء'),
 thanks=thanks+(NEW.approved=1 AND NEW.kind='شكر')-(OLD.approved=1 AND OLD.kind='شكر'),
 loyalty=loyalty+(NEW.approved=1 AND NEW.kind='وفاء')-(OLD.approved=1 AND OLD.kind='وفاء'),
 revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS contribution_stats_delete AFTER DELETE ON contributions
WHEN OLD.approved=1 BEGIN
 UPDATE public_stats SET total=total-1,prayers=prayers-(OLD.kind='دعاء'),
 thanks=thanks-(OLD.kind='شكر'),loyalty=loyalty-(OLD.kind='وفاء'),
 revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1;
END;

-- Initialize LAST: concurrent writes before this atomic SELECT are included; all later writes use triggers.
INSERT OR IGNORE INTO public_stats(id,total,prayers,thanks,loyalty)
 SELECT 1,COUNT(*),COALESCE(SUM(kind='دعاء'),0),COALESCE(SUM(kind='شكر'),0),COALESCE(SUM(kind='وفاء'),0)
 FROM contributions WHERE approved=1;
