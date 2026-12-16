-- Migration 005: Contact Inquiries, Audit Logs & Media Assets Safety Table
-- Owner: Subham (Phase 1)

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
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Safety net: ensures media_assets exists for cleanup-media.js even if omitted in 001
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