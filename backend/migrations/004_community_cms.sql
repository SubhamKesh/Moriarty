-- Migration 004: Organisers, Sponsors, Gallery, FAQs, Terms & How to Reach
-- Owner: Subham (Phase 1)

CREATE TABLE IF NOT EXISTS organisers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  team_group VARCHAR(80) NULL,
  photo_url VARCHAR(512) NULL,               -- Cloudinary WebP URL
  bio TEXT NULL,                             -- Revealed on card click
  linkedin_url VARCHAR(512) NULL,            -- Revealed on card click
  instagram_url VARCHAR(512) NULL,           -- Revealed on card click
  email VARCHAR(255) NULL,                   -- Revealed on card click (NO phone number)
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sponsors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tier ENUM('GOLD', 'SILVER', 'BRONZE', 'COMMUNITY_PARTNER') NOT NULL,
  name VARCHAR(120) NOT NULL,
  logo_url VARCHAR(512) NULL,                -- Cloudinary WebP/PNG URL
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
  image_url VARCHAR(512) NOT NULL,           -- Cloudinary WebP URL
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
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default singleton rows so public endpoints work out of the box (idempotent)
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