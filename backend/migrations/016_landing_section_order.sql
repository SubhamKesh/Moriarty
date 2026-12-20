-- 016_landing_section_order.sql
-- Ensures all 14 modular landing page sections exist in site_sections with clean default order.

INSERT INTO site_sections (section_key, display_name, is_visible, sort_order) VALUES
  ('hero', 'Hero', 1, 1),
  ('about', 'About', 1, 2),
  ('themes', 'Themes', 1, 3),
  ('notices', 'Notices', 1, 4),
  ('timeline', 'Timeline', 1, 5),
  ('prizes', 'Prize Pool', 1, 6),
  ('swags', 'Swags', 1, 7),
  ('registration', 'Registration CTA', 1, 8),
  ('sponsors', 'Sponsors', 1, 9),
  ('collaborators', 'Collaborators', 1, 10),
  ('gallery', 'Gallery', 1, 11),
  ('organisers', 'Organisers', 1, 12),
  ('how_to_reach', 'How to Reach', 1, 13),
  ('contact', 'Contact', 1, 14)
ON DUPLICATE KEY UPDATE
  display_name = VALUES(display_name);
