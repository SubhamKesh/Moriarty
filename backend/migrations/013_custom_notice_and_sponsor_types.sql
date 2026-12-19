-- Allow modular custom notice types and custom sponsor tiers/types
ALTER TABLE notices
  MODIFY COLUMN notice_type VARCHAR(64) NOT NULL DEFAULT 'GENERAL';

ALTER TABLE sponsors
  MODIFY COLUMN tier VARCHAR(64) NOT NULL DEFAULT 'GOLD';
