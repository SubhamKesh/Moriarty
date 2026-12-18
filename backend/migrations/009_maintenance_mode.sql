-- Migration 009: Modular Maintenance Mode controlled by SUPER_ADMIN
-- Singleton configuration row (id = 1) matching site_settings / how_to_reach pattern.

CREATE TABLE IF NOT EXISTS maintenance_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  title VARCHAR(160) NOT NULL DEFAULT 'Scheduled Maintenance',
  message_md TEXT NOT NULL,
  expected_end_at TIMESTAMP NULL,
  show_landing_banner TINYINT(1) NOT NULL DEFAULT 1,
  allow_public_subpages TINYINT(1) NOT NULL DEFAULT 1,
  contact_note VARCHAR(255) NULL,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_maintenance_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO maintenance_settings (
  id,
  is_enabled,
  title,
  message_md,
  expected_end_at,
  show_landing_banner,
  allow_public_subpages,
  contact_note
) VALUES (
  1,
  0,
  'Scheduled Maintenance',
  'The **Moriarty Portal** is currently undergoing scheduled maintenance.\n\n- Registrations, logins, and team dashboards are temporarily paused.\n- The main event landing page remains available for reference.\n\nPlease check back shortly.',
  NULL,
  1,
  1,
  NULL
);
