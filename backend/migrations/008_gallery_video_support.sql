-- Migration 008: Add YouTube video post support to gallery_items
-- Idempotent & compatible with mysql2 multipleStatements (no DELIMITER required)

-- 1. Make image_url nullable so YouTube videos can use YouTube's default thumbnail
ALTER TABLE gallery_items
  MODIFY COLUMN image_url VARCHAR(512) NULL;

-- 2. Add media_type column if missing
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    "ALTER TABLE gallery_items ADD COLUMN media_type ENUM('PHOTO', 'VIDEO') NOT NULL DEFAULT 'PHOTO' AFTER id",
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'gallery_items'
    AND COLUMN_NAME = 'media_type'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Add youtube_url column if missing
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE gallery_items ADD COLUMN youtube_url VARCHAR(512) NULL AFTER image_url',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'gallery_items'
    AND COLUMN_NAME = 'youtube_url'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Add thumbnail_url column if missing
SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE gallery_items ADD COLUMN thumbnail_url VARCHAR(512) NULL AFTER youtube_url',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'gallery_items'
    AND COLUMN_NAME = 'thumbnail_url'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
