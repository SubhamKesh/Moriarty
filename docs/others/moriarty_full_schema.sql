-- =============================================================================
-- Moriarty Hackathon Portal — Full Consolidated Database Schema
-- Consolidates Migrations 001 through 007 into a single phpMyAdmin-ready SQL file
-- Compatible with MySQL 8.0+ and MariaDB 10.6+ (InnoDB, utf8mb4_unicode_ci, UTC)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- 1. Migration Tracking
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Auth, RBAC, Sessions, OTPs, MFA & Media Assets
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('USER', 'JUDGE', 'ADMIN', 'SUPER_ADMIN') NOT NULL DEFAULT 'USER',
  full_name VARCHAR(120) NOT NULL DEFAULT '',
  phone VARCHAR(20) NULL,
  college_name VARCHAR(200) NULL,
  profile_image_url VARCHAR(512) NULL,
  profile_image_asset_id CHAR(36) NULL,
  selected_track ENUM('HARDWARE', 'SOFTWARE') NULL,
  team_id BIGINT UNSIGNED NULL,
  is_leader TINYINT(1) NOT NULL DEFAULT 0,
  socials_json JSON NULL,
  college_handles_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
  whatsapp_channel_joined TINYINT(1) NOT NULL DEFAULT 0,
  terms_version_accepted VARCHAR(32) NULL,
  onboarding_step ENUM('PROFILE_AND_TEAM', 'SOCIALS', 'COLLEGE_HANDLES', 'DASHBOARD') NOT NULL DEFAULT 'PROFILE_AND_TEAM',
  email_verified_at TIMESTAMP NULL,
  totp_secret_enc VARCHAR(255) NULL,
  totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
  totp_verified_at TIMESTAMP NULL,
  totp_last_used_step BIGINT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_active (role, is_active),
  INDEX idx_users_role_created_id (role, created_at, id),
  INDEX idx_users_team (team_id),
  INDEX idx_users_name (full_name),
  CONSTRAINT fk_users_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_mfa_challenges (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  challenge_token_hash CHAR(64) NOT NULL UNIQUE,
  mode ENUM('SETUP', 'VERIFY') NOT NULL,
  pending_secret_enc VARCHAR(255) NULL,
  attempt_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ip_address VARCHAR(45) NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mfa_user_expires (user_id, expires_at),
  INDEX idx_mfa_expires (expires_at),
  CONSTRAINT fk_mfa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  csrf_token CHAR(64) NOT NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_user (user_id),
  INDEX idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_otps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  purpose ENUM('EMAIL_VERIFY', 'PASSWORD_RESET') NOT NULL,
  otp_salt CHAR(16) NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  attempt_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_used TINYINT(1) NOT NULL DEFAULT 0,
  ip_address VARCHAR(45) NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_email_purpose (email, purpose, created_at),
  INDEX idx_otp_expires (expires_at),
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_sections (
  section_key VARCHAR(40) PRIMARY KEY,
  display_name VARCHAR(80) NOT NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sections_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_permissions (
  admin_id BIGINT UNSIGNED NOT NULL,
  section_key VARCHAR(40) NOT NULL,
  granted_by BIGINT UNSIGNED NULL,
  granted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id, section_key),
  CONSTRAINT fk_perm_admin FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_perm_section FOREIGN KEY (section_key) REFERENCES site_sections(section_key) ON DELETE CASCADE,
  CONSTRAINT fk_perm_granted_by FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_assets (
  id CHAR(36) PRIMARY KEY,
  purpose VARCHAR(40) NOT NULL,
  cloudinary_public_id VARCHAR(255) NOT NULL,
  public_url VARCHAR(512) NOT NULL,
  resource_type ENUM('image', 'raw', 'video') NOT NULL DEFAULT 'image',
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  status ENUM('PENDING', 'ATTACHED', 'DELETED') NOT NULL DEFAULT 'PENDING',
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_media_status_created (status, created_at),
  CONSTRAINT fk_media_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Payments, Teams, PPT Submissions & Judging
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  is_payment_required TINYINT(1) NOT NULL DEFAULT 1,
  hardware_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 100,
  software_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 49,
  upi_id VARCHAR(120) NULL,
  payee_name VARCHAR(120) NULL DEFAULT 'Moriarty Hackathon',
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
  label VARCHAR(80) NOT NULL,
  fixed_amount_inr INT UNSIGNED NOT NULL,
  upi_id VARCHAR(120) NULL,
  payee_name VARCHAR(120) NULL,
  qr_image_url VARCHAR(512) NOT NULL,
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
  INDEX idx_teams_created (created_at),
  CONSTRAINT fk_teams_leader FOREIGN KEY (leader_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_teams_qr FOREIGN KEY (assigned_qr_id) REFERENCES payment_qr_codes(id) ON DELETE SET NULL,
  CONSTRAINT fk_teams_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add users.team_id -> teams.id FK idempotently
SET @fk_users_team_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD CONSTRAINT fk_users_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND CONSTRAINT_NAME = 'fk_users_team'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
PREPARE stmt FROM @fk_users_team_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS ppt_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL UNIQUE,
  file_url VARCHAR(512) NOT NULL,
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
  resource_url VARCHAR(512) NOT NULL,
  resource_asset_id CHAR(36) NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_jref_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Site CMS (Settings, Themes, Notices, Timeline & Prizes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS site_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  name VARCHAR(120) NOT NULL,
  tagline VARCHAR(255) NOT NULL,
  start_date VARCHAR(40) NOT NULL,
  venue VARCHAR(200) NOT NULL,
  about_text TEXT NOT NULL,
  brochure_pdf_url VARCHAR(512) NULL,
  sop_pdf_url VARCHAR(512) NULL,
  whatsapp_channel_url VARCHAR(512) NULL,
  registration_open TINYINT(1) NOT NULL DEFAULT 1,
  registration_deadline TIMESTAMP NULL,
  ppt_submission_open TINYINT(1) NOT NULL DEFAULT 0,
  ppt_submission_deadline TIMESTAMP NULL,
  min_team_size TINYINT UNSIGNED NOT NULL DEFAULT 1,
  max_team_size TINYINT UNSIGNED NOT NULL DEFAULT 5,
  contact_email VARCHAR(255) NOT NULL,
  socials_json JSON NOT NULL,
  college_follow_handles_json JSON NOT NULL,
  developers_json JSON NOT NULL,
  prize_display_mode ENUM('SINGLE_SUMMARY', 'SPLIT_RANKED') NOT NULL DEFAULT 'SINGLE_SUMMARY',
  prize_summary_headline VARCHAR(120) NOT NULL DEFAULT '₹1 Lakh+',
  prize_summary_subtext VARCHAR(255) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_site_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS themes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  track ENUM('HARDWARE', 'SOFTWARE', 'BOTH') NOT NULL DEFAULT 'BOTH',
  title VARCHAR(120) NOT NULL,
  subtitle VARCHAR(160) NOT NULL,
  ref_code VARCHAR(24) NOT NULL,
  scene_key ENUM('ai', 'cyber', 'chain', 'robot', 'fin', 'earth') NOT NULL DEFAULT 'ai',
  photo_url VARCHAR(512) NULL,
  description TEXT NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  notice_type ENUM('GENERAL', 'PROBLEM_STATEMENT', 'RESULT') NOT NULL DEFAULT 'GENERAL',
  theme_id BIGINT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  body_text TEXT NOT NULL,
  external_doc_url VARCHAR(512) NULL,
  external_doc_label VARCHAR(120) NULL,
  priority ENUM('NORMAL', 'IMPORTANT', 'URGENT') NOT NULL DEFAULT 'NORMAL',
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  attachment_url VARCHAR(512) NULL,
  attachment_label VARCHAR(120) NULL,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notices_public (is_published, is_pinned, published_at),
  INDEX idx_notices_type_theme (notice_type, theme_id),
  CONSTRAINT fk_notices_theme FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE SET NULL,
  CONSTRAINT fk_notices_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_notices_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timeline_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(140) NOT NULL,
  date_label VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  kind ENUM('parchment', 'gazette', 'envelope', 'polaroid', 'telegram', 'certificate') NOT NULL DEFAULT 'parchment',
  exhibit_label VARCHAR(40) NULL,
  image_url VARCHAR(512) NULL,
  is_placeholder TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prizes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rank_position TINYINT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  amount VARCHAR(60) NOT NULL,
  tagline VARCHAR(255) NULL,
  rotate_deg DECIMAL(4, 2) NOT NULL DEFAULT 0.00,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_prizes_rank (rank_position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Community CMS (Organisers, Sponsors, Gallery, FAQs, Terms & How to Reach)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organisers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  team_group VARCHAR(80) NULL,
  photo_url VARCHAR(512) NULL,
  bio TEXT NULL,
  linkedin_url VARCHAR(512) NULL,
  instagram_url VARCHAR(512) NULL,
  email VARCHAR(255) NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sponsors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tier ENUM('GOLD', 'SILVER', 'BRONZE', 'COMMUNITY_PARTNER') NOT NULL,
  name VARCHAR(120) NOT NULL,
  logo_url VARCHAR(512) NULL,
  website_url VARCHAR(512) NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_sponsors_tier_order (tier, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gallery_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(140) NULL,
  caption VARCHAR(300) NULL,
  image_url VARCHAR(512) NOT NULL,
  image_asset_id CHAR(36) NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faq_categories (
  id VARCHAR(40) PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  title VARCHAR(120) NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faqs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id VARCHAR(40) NOT NULL,
  question VARCHAR(300) NOT NULL,
  answer TEXT NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_faqs_cat_order (category_id, sort_order),
  CONSTRAINT fk_faqs_category FOREIGN KEY (category_id) REFERENCES faq_categories(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS terms_documents (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  title VARCHAR(160) NOT NULL DEFAULT 'Terms and Conditions',
  doc_version VARCHAR(32) NOT NULL,
  effective_date DATE NOT NULL,
  body_text MEDIUMTEXT NOT NULL,
  require_acceptance_on_register TINYINT(1) NOT NULL DEFAULT 1,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_terms_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS how_to_reach (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  college_name VARCHAR(200) NOT NULL,
  address_line TEXT NOT NULL,
  google_maps_url VARCHAR(512) NOT NULL,
  embed_map_url VARCHAR(512) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  campus_map_image_url VARCHAR(512) NULL,
  landmarks_json JSON NOT NULL,
  routes_json JSON NOT NULL,
  helpline_note VARCHAR(255) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_how_to_reach_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Contact Inquiries & Audit Logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_inquiries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sender_name VARCHAR(120) NOT NULL,
  sender_email VARCHAR(255) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('NEW', 'READ', 'RESOLVED') NOT NULL DEFAULT 'NEW',
  handled_by BIGINT UNSIGNED NULL,
  internal_note VARCHAR(500) NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inquiries_status_created (status, created_at),
  CONSTRAINT fk_inquiry_handler FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED NULL,
  actor_email VARCHAR(255) NOT NULL,
  actor_role ENUM('USER', 'JUDGE', 'ADMIN', 'SUPER_ADMIN') NOT NULL,
  section_key VARCHAR(40) NOT NULL,
  action VARCHAR(40) NOT NULL,
  entity_id VARCHAR(64) NULL,
  before_snapshot JSON NULL,
  after_snapshot JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_section_created (section_key, created_at),
  INDEX idx_audit_actor (actor_id, created_at),
  INDEX idx_audit_created_id (created_at, id),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. Default Seed Data (Idempotent)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO site_sections (section_key, display_name, is_visible, sort_order) VALUES
  ('registrations', 'Registrations & Payments', 1, 1),
  ('inquiries', 'Contact Inquiries', 1, 2),
  ('organisers', 'Organisers', 1, 3),
  ('notices', 'Notices & Problem Statements', 1, 4),
  ('themes', 'Themes', 1, 5),
  ('prizes', 'Prizes', 1, 6),
  ('timeline', 'Timeline', 1, 7),
  ('gallery', 'Gallery', 1, 8),
  ('sponsors', 'Sponsors', 1, 9),
  ('faqs', 'FAQs', 1, 10),
  ('terms', 'Terms & Conditions', 1, 11),
  ('how_to_reach', 'How to Reach', 1, 12),
  ('site_settings', 'Site Settings', 1, 13);

INSERT IGNORE INTO site_settings (
  id, name, tagline, start_date, venue, about_text, contact_email,
  socials_json, college_follow_handles_json, developers_json,
  prize_display_mode, prize_summary_headline, prize_summary_subtext
) VALUES (
  1,
  'Moriarty Hackathon',
  'Crack the Case. Build the Future.',
  'TBA',
  'Campus Auditorium',
  'Moriarty Hackathon brings together builders across Hardware and Software tracks.',
  'support@example.com',
  '[]',
  '[]',
  '[]',
  'SINGLE_SUMMARY',
  '₹1 Lakh+',
  'Total Prize Pool across Hardware & Software tracks'
);

INSERT IGNORE INTO payment_settings (
  id, is_payment_required, hardware_fee_per_person_inr, software_fee_per_person_inr,
  upi_id, payee_name, confirmation_eta_text, instructions_text
) VALUES (
  1,
  1,
  100,
  49,
  NULL,
  'Moriarty Hackathon',
  'Confirmation expected within ~1 week. An email will be sent once verified.',
  'Scan the exact UPI QR code matching your track and team size, complete the payment, and upload your payment screenshot along with the unique UTR/transaction ID and payer bank account holder name.'
);

INSERT IGNORE INTO terms_documents (
  id, title, doc_version, effective_date, body_text, require_acceptance_on_register
) VALUES (
  1,
  'Terms and Conditions',
  '1.0',
  '2026-01-01',
  'Terms and Conditions will be updated by the organisers prior to registration opening.',
  1
);

INSERT IGNORE INTO how_to_reach (
  id, college_name, address_line, google_maps_url, landmarks_json, routes_json
) VALUES (
  1,
  'Host College Name',
  'Campus Address Line',
  'https://maps.google.com',
  '[]',
  '[]'
);

-- Mark migrations 001–007 as applied so `npm run migrate` stays in sync
INSERT IGNORE INTO schema_migrations (filename) VALUES
  ('001_auth_rbac.sql'),
  ('002_teams_payments_judging.sql'),
  ('003_site_cms.sql'),
  ('004_community_cms.sql'),
  ('005_inquiries_audit.sql'),
  ('006_payment_upi_settings.sql'),
  ('007_db_hardening.sql');

SET FOREIGN_KEY_CHECKS = 1;