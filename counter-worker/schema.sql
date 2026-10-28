CREATE TABLE IF NOT EXISTS counters (
    name TEXT PRIMARY KEY,
    value INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO counters (name, value) VALUES ('total', 0), ('unique', 0);

-- Salted hashes only; no IP addresses or user agents are stored
CREATE TABLE IF NOT EXISTS visitors (
    hash TEXT PRIMARY KEY
);
