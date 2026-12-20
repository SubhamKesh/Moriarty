-- Add modular IEEE & GDG chapter logo URLs to site_settings
ALTER TABLE site_settings
  ADD COLUMN ieee_logo_url VARCHAR(512) NULL AFTER discord_server_url,
  ADD COLUMN gdg_logo_url VARCHAR(512) NULL AFTER ieee_logo_url;
