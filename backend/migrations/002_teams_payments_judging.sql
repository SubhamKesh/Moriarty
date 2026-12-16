-- Migration 002: Payment Settings, Team-Size QR Pool, Teams, PPT Submissions & Judging
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci, UTC timestamps)

CREATE TABLE IF NOT EXISTS payment_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  is_payment_required TINYINT(1) NOT NULL DEFAULT 1,
  hardware_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 100, -- Editable placeholder
  software_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 49,  -- Editable placeholder
  confirmation_eta_text VARCHAR(200) NOT NULL DEFAULT 'Confirmation expected within ~1 week. An email will be sent once verified.',
  instructions_text TEXT NOT NULL,
  refund_policy_note VARCHAR(500) NULL,
  extra_config_json JSON NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_paycfg_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_qr_codes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  track ENUM('HARDWARE', 'SOFTWARE') NOT NULL,
  team_size TINYINT UNSIGNED NOT NULL CHECK (team_size BETWEEN 1 AND 5),
  label VARCHAR(80) NOT NULL,                -- e.g. "Software - Team of 3"
  fixed_amount_inr INT UNSIGNED NOT NULL,
  upi_id VARCHAR(120) NULL,
  payee_name VARCHAR(120) NULL,
  qr_image_url VARCHAR(512) NOT NULL,        -- Cloudinary lossless PNG URL
  qr_asset_id CHAR(36) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  usage_count INT UNSIGNED NOT NULL DEFAULT 0,
  last_assigned_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_qr_track_size_active (track, team_size, is_active, usage_count),
  CONSTRAINT fk_qr_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teams (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_code CHAR(8) NOT NULL UNIQUE,
  team_name VARCHAR(120) NOT NULL,
  track ENUM('HARDWARE', 'SOFTWARE') NOT NULL,
  leader_user_id BIGINT UNSIGNED NOT NULL,
  is_roster_locked TINYINT(1) NOT NULL DEFAULT 0,
  assigned_qr_id BIGINT UNSIGNED NULL,
  payment_status ENUM('UNPAID', 'PENDING_VERIFICATION', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'UNPAID',
  -- Dynamic Team-Status Dashboard lifecycle (solo or multi-member)
  stage_status ENUM('ONBOARDING', 'REGISTERED', 'FIRST_ROUND', 'SECOND_ROUND_SELECTED', 'SECOND_ROUND_NOT_SELECTED') NOT NULL DEFAULT 'ONBOARDING',
  idempotency_key VARCHAR(64) NULL UNIQUE,
  team_size_snapshot TINYINT UNSIGNED NULL,
  amount_expected_inr INT UNSIGNED NULL,
  utr_number VARCHAR(64) NULL,
  payer_account_holder_name VARCHAR(160) NULL,
  payment_proof_url VARCHAR(512) NULL,
  payment_proof_asset_id CHAR(36) NULL,
  extra_payment_fields_json JSON NULL,
  payment_submitted_at TIMESTAMP NULL,
  active_utr_guard VARCHAR(64) GENERATED ALWAYS AS (
    CASE WHEN payment_status IN ('PENDING_VERIFICATION', 'APPROVED') THEN UPPER(TRIM(utr_number)) ELSE NULL END
  ) STORED,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP NULL,
  rejection_reason VARCHAR(500) NULL,
  admin_notes VARCHAR(500) NULL,
  last_status_email_status ENUM('NOT_SENT', 'SENT', 'FAILED') NOT NULL DEFAULT 'NOT_SENT',
  last_status_email_sent_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_teams_active_utr (active_utr_guard),
  INDEX idx_teams_payment_status (payment_status, created_at),
  INDEX idx_teams_stage_status (stage_status, track),
  INDEX idx_teams_utr (utr_number),
  CONSTRAINT fk_teams_leader FOREIGN KEY (leader_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_teams_qr FOREIGN KEY (assigned_qr_id) REFERENCES payment_qr_codes(id) ON DELETE SET NULL,
  CONSTRAINT fk_teams_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE users
  ADD CONSTRAINT fk_users_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS ppt_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL UNIQUE,   -- One active PPT submission per team (replaceable while window is open)
  file_url VARCHAR(512) NOT NULL,            -- Cloudinary raw/PDF/PPT URL (NOT grouped by theme)
  file_asset_id CHAR(36) NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  declared_page_count TINYINT UNSIGNED NOT NULL CHECK (declared_page_count BETWEEN 1 AND 6),
  submitted_by BIGINT UNSIGNED NOT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ppt_submitted_at (submitted_at),
  CONSTRAINT fk_ppt_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_ppt_submitter FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS judge_scores (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  judge_user_id BIGINT UNSIGNED NOT NULL,
  -- Starts blank (no row until scored); allows ANY positive number with NO upper limit
  score DECIMAL(12, 2) NOT NULL CHECK (score > 0),
  remarks TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_judge_submission (submission_id, judge_user_id),
  INDEX idx_scores_judge (judge_user_id),
  CONSTRAINT fk_score_submission FOREIGN KEY (submission_id) REFERENCES ppt_submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_score_judge FOREIGN KEY (judge_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS judge_references (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  description TEXT NULL,
  resource_url VARCHAR(512) NOT NULL,        -- Cloudinary PDF or external rubric/guide link
  resource_asset_id CHAR(36) NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_jref_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
