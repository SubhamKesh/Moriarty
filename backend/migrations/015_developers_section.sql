-- 015_developers_section.sql
-- Adds the modular 'developers' admin section for "Meet the Developers" management.

INSERT INTO site_sections (section_key, display_name, is_visible, sort_order)
VALUES ('developers', 'Meet the Developers', 1, 14)
ON DUPLICATE KEY UPDATE
  display_name = VALUES(display_name);
