-- Migration 001: Users (4 Roles + Mandatory Admin 2FA), Sessions, OTPs, RBAC & Media Assets
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci, UTC timestamps)

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('USER', 'JUDGE', 'ADMIN', 'SUPER_ADMIN') NOT NULL DEFAULT 'USER',
  full_name VARCHAR(120) NOT NULL DEFAULT '',
  phone VARCHAR(20) NULL,
  college_name VARCHAR(200) NULL,
  profile_image_url VARCHAR(512) NULL,       -- Cloudinary WebP URL
  profile_image_asset_id CHAR(36) NULL,
  selected_track ENUM('HARDWARE', 'SOFTWARE') NULL,
  team_id BIGINT UNSIGNED NULL,
  is_leader TINYINT(1) NOT NULL DEFAULT 0,
  socials_json JSON NULL,                    -- { "github", "linkedin", "instagram", "twitter", "portfolio" }
  college_handles_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
  whatsapp_channel_joined TINYINT(1) NOT NULL DEFAULT 0,
  terms_version_accepted VARCHAR(32) NULL,
  onboarding_step ENUM('PROFILE_AND_TEAM', 'SOCIALS', 'COLLEGE_HANDLES', 'DASHBOARD') NOT NULL DEFAULT 'PROFILE_AND_TEAM',
  email_verified_at TIMESTAMP NULL,
  -- Authenticator App 2FA (mandatory for ADMIN & SUPER_ADMIN)
  totp_secret_enc VARCHAR(255) NULL,         -- AES-256-GCM encrypted Base32 secret
  totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
  totp_verified_at TIMESTAMP NULL,
  totp_last_used_step BIGINT UNSIGNED NULL,  -- Replay protection
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_active (role, is_active),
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
  expires_at TIMESTAMP NOT NULL,             -- 5-minute TTL
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mfa_user_expires (user_id, expires_at),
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
  expires_at TIMESTAMP NOT NULL,             -- 10-minute TTL
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_email_purpose (email, purpose, created_at),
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

-- Seed the 13 modular site_sections keys (idempotent)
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
