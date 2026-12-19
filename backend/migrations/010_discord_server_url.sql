-- Add modular Official Discord Server URL to site_settings (mirrors whatsapp_channel_url)
ALTER TABLE site_settings
  ADD COLUMN discord_server_url VARCHAR(512) NULL AFTER whatsapp_channel_url;
