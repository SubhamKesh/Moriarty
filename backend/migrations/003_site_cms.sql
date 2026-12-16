-- Migration 003: Site Sections, Site Settings, Themes, Notices, Timeline & Prizes
-- Owner: Subham (Phase 1)
-- Compatible with Sourat's 001_auth_rbac.sql and 002_teams_payments_judging.sql

CREATE TABLE IF NOT EXISTS site_sections (
  section_key VARCHAR(40) PRIMARY KEY,
  display_name VARCHAR(80) NOT NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sections_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  name VARCHAR(120) NOT NULL,
  tagline VARCHAR(255) NOT NULL,
  start_date VARCHAR(40) NOT NULL,
  venue VARCHAR(200) NOT NULL,
  about_text TEXT NOT NULL,
  brochure_pdf_url VARCHAR(512) NULL,        -- Shown at top/Hero and Footer
  sop_pdf_url VARCHAR(512) NULL,             -- Shown at top/Hero and Footer
  whatsapp_channel_url VARCHAR(512) NULL,    -- Shown during registration with checkbox
  registration_open TINYINT(1) NOT NULL DEFAULT 1,
  registration_deadline TIMESTAMP NULL,
  ppt_submission_open TINYINT(1) NOT NULL DEFAULT 0,
  ppt_submission_deadline TIMESTAMP NULL,
  min_team_size TINYINT UNSIGNED NOT NULL DEFAULT 1,
  max_team_size TINYINT UNSIGNED NOT NULL DEFAULT 5,
  contact_email VARCHAR(255) NOT NULL,       -- NO phone number stored/shown publicly
  socials_json JSON NOT NULL,                -- [{ "platform": "instagram"|"linkedin"|"github"|"youtube"|"x", "href": "https://..." }]
  college_follow_handles_json JSON NOT NULL, -- Registration Step 3 hyperlinked handles
  developers_json JSON NOT NULL,             -- Footer "Meet the Developer" [{ "name": "...", "role": "...", "url": "..." }]
  prize_display_mode ENUM('SINGLE_SUMMARY', 'SPLIT_RANKED') NOT NULL DEFAULT 'SINGLE_SUMMARY',
  prize_summary_headline VARCHAR(120) NOT NULL DEFAULT '₹1 Lakh+',
  prize_summary_subtext VARCHAR(255) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS themes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  track ENUM('HARDWARE', 'SOFTWARE', 'BOTH') NOT NULL DEFAULT 'BOTH',
  title VARCHAR(120) NOT NULL,
  subtitle VARCHAR(160) NOT NULL,
  ref_code VARCHAR(24) NOT NULL,
  scene_key ENUM('ai', 'cyber', 'chain', 'robot', 'fin', 'earth') NOT NULL DEFAULT 'ai',
  photo_url VARCHAR(512) NULL,               -- Cloudinary WebP URL
  description TEXT NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  notice_type ENUM('GENERAL', 'PROBLEM_STATEMENT', 'RESULT') NOT NULL DEFAULT 'GENERAL',
  theme_id BIGINT UNSIGNED NULL,             -- Populated for Problem Statements announced under a theme
  title VARCHAR(200) NOT NULL,
  body_text TEXT NOT NULL,
  external_doc_url VARCHAR(512) NULL,        -- Google Doc / Sheet link for full sponsor-dependent problem statement
  external_doc_label VARCHAR(120) NULL,
  priority ENUM('NORMAL', 'IMPORTANT', 'URGENT') NOT NULL DEFAULT 'NORMAL',
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  attachment_url VARCHAR(512) NULL,          -- Optional Cloudinary PDF/image
  attachment_label VARCHAR(120) NULL,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notices_public (is_published, is_pinned, published_at),
  INDEX idx_notices_type_theme (notice_type, theme_id),
  CONSTRAINT fk_notices_theme FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE SET NULL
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
  rank_position TINYINT UNSIGNED NOT NULL,   -- Used when site_settings.prize_display_mode = 'SPLIT_RANKED'
  title VARCHAR(120) NOT NULL,
  amount VARCHAR(60) NOT NULL,
  tagline VARCHAR(255) NULL,
  rotate_deg DECIMAL(4, 2) NOT NULL DEFAULT 0.00,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_prizes_rank (rank_position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed the 13 modular section keys (idempotent)
INSERT IGNORE INTO site_sections (section_key, display_name, is_visible, sort_order) VALUES
  ('registrations', 'Registrations', 1, 1),
  ('inquiries', 'Contact Inquiries', 1, 2),
  ('notices', 'Notices & Problem Statements', 1, 3),
  ('themes', 'Hackathon Themes', 1, 4),
  ('prizes', 'Prize Pool', 1, 5),
  ('timeline', 'Event Timeline', 1, 6),
  ('gallery', 'Photo Gallery', 1, 7),
  ('sponsors', 'Sponsors', 1, 8),
  ('organisers', 'Organisers', 1, 9),
  ('how_to_reach', 'How to Reach', 1, 10),
  ('faqs', 'FAQs', 1, 11),
  ('terms', 'Terms & Conditions', 1, 12),
  ('site_settings', 'Site Settings', 1, 13);

-- Seed singleton site_settings row with default "₹1 Lakh+" summary mode (idempotent)
INSERT IGNORE INTO site_settings (
  id,
  name,
  tagline,
  start_date,
  venue,
  about_text,
  contact_email,
  socials_json,
  college_follow_handles_json,
  developers_json,
  prize_display_mode,
  prize_summary_headline,
  prize_summary_subtext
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