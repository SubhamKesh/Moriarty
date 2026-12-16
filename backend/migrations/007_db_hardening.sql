-- Migration 007: Database Hardening (Missing Foreign Keys & Performance Indexes)
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- Idempotent & compatible with mysql2 multipleStatements (no DELIMITER required)

-- ---------------------------------------------------------------------------
-- 1. Clean up any orphaned user references before adding foreign keys
-- ---------------------------------------------------------------------------
UPDATE site_settings
SET updated_by = NULL
WHERE updated_by IS NOT NULL
  AND updated_by NOT IN (SELECT id FROM users);

UPDATE terms_documents
SET updated_by = NULL
WHERE updated_by IS NOT NULL
  AND updated_by NOT IN (SELECT id FROM users);

UPDATE how_to_reach
SET updated_by = NULL
WHERE updated_by IS NOT NULL
  AND updated_by NOT IN (SELECT id FROM users);

UPDATE notices
SET created_by = NULL
WHERE created_by IS NOT NULL
  AND created_by NOT IN (SELECT id FROM users);

UPDATE notices
SET updated_by = NULL
WHERE updated_by IS NOT NULL
  AND updated_by NOT IN (SELECT id FROM users);

-- ---------------------------------------------------------------------------
-- 2. Add missing foreign keys (idempotent via INFORMATION_SCHEMA checks)
-- ---------------------------------------------------------------------------

-- site_settings.updated_by -> users(id)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE site_settings ADD CONSTRAINT fk_site_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'site_settings'
    AND CONSTRAINT_NAME = 'fk_site_settings_updated_by'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- terms_documents.updated_by -> users(id)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE terms_documents ADD CONSTRAINT fk_terms_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'terms_documents'
    AND CONSTRAINT_NAME = 'fk_terms_updated_by'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- how_to_reach.updated_by -> users(id)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE how_to_reach ADD CONSTRAINT fk_how_to_reach_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'how_to_reach'
    AND CONSTRAINT_NAME = 'fk_how_to_reach_updated_by'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- notices.created_by -> users(id)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE notices ADD CONSTRAINT fk_notices_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'notices'
    AND CONSTRAINT_NAME = 'fk_notices_created_by'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- notices.updated_by -> users(id)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE notices ADD CONSTRAINT fk_notices_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'notices'
    AND CONSTRAINT_NAME = 'fk_notices_updated_by'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 3. Add missing performance & cleanup indexes (idempotent)
-- ---------------------------------------------------------------------------

-- audit_logs: unfiltered pagination ORDER BY created_at DESC, id DESC
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE INDEX idx_audit_created_id ON audit_logs (created_at, id)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'audit_logs'
    AND INDEX_NAME = 'idx_audit_created_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- teams: default sort in registrations list and CSV export
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE INDEX idx_teams_created ON teams (created_at)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'teams'
    AND INDEX_NAME = 'idx_teams_created'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- users: SuperAdmin participant listing (WHERE role = 'USER' ORDER BY created_at DESC, id DESC)
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE INDEX idx_users_role_created_id ON users (role, created_at, id)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND INDEX_NAME = 'idx_users_role_created_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- email_otps: active OTP lookup & expired-row cleanup
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE INDEX idx_otp_expires ON email_otps (expires_at)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'email_otps'
    AND INDEX_NAME = 'idx_otp_expires'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- admin_mfa_challenges: expired-row cleanup
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE INDEX idx_mfa_expires ON admin_mfa_challenges (expires_at)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'admin_mfa_challenges'
    AND INDEX_NAME = 'idx_mfa_expires'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
