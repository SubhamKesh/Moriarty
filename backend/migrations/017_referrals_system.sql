-- Migration 017: Modular Referral System, Benefit Points, Anti-Abuse Guards & Leaderboard
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci, UTC timestamps)

-- 1. Extend users with referral identity, immutable attribution, canonical email, and ban controls
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS referral_code VARCHAR(24) NULL UNIQUE AFTER team_id,
  ADD COLUMN IF NOT EXISTS referred_by_user_id BIGINT UNSIGNED NULL AFTER referral_code,
  ADD COLUMN IF NOT EXISTS canonical_email VARCHAR(255) NULL AFTER email,
  ADD COLUMN IF NOT EXISTS is_referral_banned TINYINT(1) NOT NULL DEFAULT 0 AFTER is_active,
  ADD COLUMN IF NOT EXISTS referral_ban_reason VARCHAR(300) NULL AFTER is_referral_banned;

CREATE INDEX idx_users_referred_by ON users (referred_by_user_id);
CREATE INDEX idx_users_canonical_email ON users (canonical_email);

-- 2. Singleton modular referral settings editable from Super Admin Dashboard
CREATE TABLE IF NOT EXISTS referral_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_leaderboard_frozen TINYINT(1) NOT NULL DEFAULT 0,
  referrals_per_benefit_point TINYINT UNSIGNED NOT NULL DEFAULT 5,
  require_referrer_paid TINYINT(1) NOT NULL DEFAULT 1,
  block_same_team TINYINT(1) NOT NULL DEFAULT 1,
  flag_same_payer TINYINT(1) NOT NULL DEFAULT 1,
  block_duplicate_phone TINYINT(1) NOT NULL DEFAULT 1,
  block_email_alias_farming TINYINT(1) NOT NULL DEFAULT 1,
  leaderboard_limit TINYINT UNSIGNED NOT NULL DEFAULT 10,
  dashboard_subtitle VARCHAR(300) NOT NULL DEFAULT 'Every 5 successful referrals resets the Benefit Bar to 0 and awards +1 Benefit Point on the leaderboard.',
  share_message_template VARCHAR(500) NOT NULL DEFAULT 'Join me at Moriarty 2K27 Hackathon! Register using my referral link and let''s build something unforgettable: {referralUrl}',
  benefit_bar_info_text VARCHAR(500) NOT NULL DEFAULT 'The Benefit Bar keeps increasing with each successful referral. On touching 5, the bar resets to 0 and your Benefit Points increase by +1 point.',
  what_is_benefit_points_text TEXT NOT NULL,
  how_points_increase_text TEXT NOT NULL,
  what_happens_referral_text TEXT NOT NULL,
  guide_questions_json JSON NULL,
  top1_reward_text VARCHAR(255) NOT NULL DEFAULT 'Grand Ambassador Swag Kit, Certificate of Excellence & Stage Spotlight',
  top2_reward_text VARCHAR(255) NOT NULL DEFAULT 'Exclusive Moriarty Merch Pack & Runner-Up Certificate',
  top3_reward_text VARCHAR(255) NOT NULL DEFAULT 'Collector''s Goodie Box & Merit Certificate',
  basic_rules_text TEXT NOT NULL,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_refcfg_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO referral_settings (
  id,
  what_is_benefit_points_text,
  how_points_increase_text,
  what_happens_referral_text,
  guide_questions_json,
  basic_rules_text
) VALUES (
  1,
  'Benefit Points are your official referral score in Moriarty 2K27. They determine your standing on the Referral Leaderboard and unlock special event perks.',
  'Each verified referral fills 1 slot on your 5-step Benefit Bar. Once the bar hits 5/5, it resets to 0 and adds +1 Benefit Point — with no upper cap.',
  'Friends who sign up through your referral URL appear immediately under Invited Friends with their live registration stage. Once their payment is verified, the referral counts as successful.',
  JSON_ARRAY(
    JSON_OBJECT('id', 'q1', 'question', 'What Are Benefit Points?', 'answer', 'Benefit Points are your official referral score in Moriarty 2K27. They determine your standing on the Referral Leaderboard and unlock special event perks.'),
    JSON_OBJECT('id', 'q2', 'question', 'How Do Benefit Points Increase?', 'answer', 'Each verified referral fills 1 slot on your 5-step Benefit Bar. Once the bar hits 5/5, it resets to 0 and adds +1 Benefit Point — with no upper cap.'),
    JSON_OBJECT('id', 'q3', 'question', 'What Happens When You Refer Friends?', 'answer', 'Friends who sign up through your referral URL appear immediately under Invited Friends with their live registration stage. Once their payment is verified, the referral counts as successful.')
  ),
  'Self-referrals, same-team referrals, and duplicate accounts are disqualified. Only registrations with verified payment count toward the Benefit Bar. Ties in Benefit Points are broken by total successful referrals.'
) ON DUPLICATE KEY UPDATE id = id;

-- 3. Immutable 1-to-1 referral attribution ledger (UNIQUE referred_user_id prevents double-counting)
CREATE TABLE IF NOT EXISTS referrals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  referrer_user_id BIGINT UNSIGNED NOT NULL,
  referred_user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  referral_code_used VARCHAR(24) NOT NULL,
  status ENUM('PENDING', 'CREDITED', 'DISQUALIFIED') NOT NULL DEFAULT 'PENDING',
  disqualification_reason VARCHAR(120) NULL,
  fraud_flag VARCHAR(120) NULL,
  credited_team_id BIGINT UNSIGNED NULL,
  credited_at TIMESTAMP NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP NULL,
  admin_note VARCHAR(300) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_referrals_referrer_status (referrer_user_id, status),
  INDEX idx_referrals_fraud_flag (fraud_flag),
  CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ref_referred FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ref_team FOREIGN KEY (credited_team_id) REFERENCES teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_ref_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
