-- Migration 010: Steps 4-6 Round Progression Settings & Track-Scoped Final Top-20 Leaderboard
-- - Expands teams.stage_status ENUM for Step 5 (Offline Round)
-- - Creates round_progression_settings (per-track Round 2 eval links, YouTube demo video,
--   separate 1st/2nd/3rd place podium messages, and per-step "better luck next time" messages)
-- - Creates final_leaderboard (ranked independently per HARDWARE and SOFTWARE track)

ALTER TABLE teams
  MODIFY COLUMN stage_status ENUM(
    'ONBOARDING',
    'REGISTERED',
    'FIRST_ROUND',
    'SECOND_ROUND_SELECTED',
    'SECOND_ROUND_NOT_SELECTED',
    'OFFLINE_ROUND_SELECTED',
    'OFFLINE_ROUND_NOT_SELECTED'
  ) NOT NULL DEFAULT 'ONBOARDING';

CREATE TABLE IF NOT EXISTS round_progression_settings (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),

  -- Step 4: Round 2 (Online Evaluation)
  round2_selected_message TEXT NOT NULL,
  round2_eval_link_label VARCHAR(120) NOT NULL DEFAULT 'Join Online Evaluation',
  round2_hardware_eval_link_url VARCHAR(512) NULL,
  round2_software_eval_link_url VARCHAR(512) NULL,
  round2_demo_video_title VARCHAR(160) NOT NULL DEFAULT 'Round 2 Evaluation Walkthrough',
  round2_demo_video_url VARCHAR(512) NULL,
  round2_not_selected_message TEXT NOT NULL,

  -- Step 5: Offline Round (GCETTB Campus Finale)
  offline_selected_message TEXT NOT NULL,
  offline_not_selected_message TEXT NOT NULL,

  -- Step 6: Final Results & Track-Scoped Top 20 Leaderboard
  final_results_published TINYINT(1) NOT NULL DEFAULT 0,
  final_rank1_congrats_title VARCHAR(160) NOT NULL DEFAULT '1st Place — MORIARTY 2027 Champion!',
  final_rank1_congrats_message TEXT NOT NULL,
  final_rank2_congrats_title VARCHAR(160) NOT NULL DEFAULT '2nd Place — 1st Runner-Up!',
  final_rank2_congrats_message TEXT NOT NULL,
  final_rank3_congrats_title VARCHAR(160) NOT NULL DEFAULT '3rd Place — 2nd Runner-Up!',
  final_rank3_congrats_message TEXT NOT NULL,
  final_not_selected_message TEXT NOT NULL,

  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_round_prog_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO round_progression_settings (
  id,
  round2_selected_message,
  round2_eval_link_label,
  round2_hardware_eval_link_url,
  round2_software_eval_link_url,
  round2_demo_video_title,
  round2_demo_video_url,
  round2_not_selected_message,
  offline_selected_message,
  offline_not_selected_message,
  final_results_published,
  final_rank1_congrats_title,
  final_rank1_congrats_message,
  final_rank2_congrats_title,
  final_rank2_congrats_message,
  final_rank3_congrats_title,
  final_rank3_congrats_message,
  final_not_selected_message
) VALUES (
  1,
  'Congratulations, Detectives! Your Round 1 PPT submission stood out to our judging panel. You have officially cleared Round 1 and are shortlisted for Round 2 (Online Evaluation). Watch the demo video below and join your track''s evaluation link at your scheduled slot.',
  'Join Online Evaluation',
  NULL,
  NULL,
  'Round 2 Evaluation Demo & Briefing',
  NULL,
  'Thank you for competing in Round 1 of MORIARTY 2027. Although your team was not shortlisted for Round 2 this time, we truly appreciate the effort and creativity you brought to the case. Better luck next time, and keep building!',
  'You have officially qualified for the Grand Offline Round! Pack your prototypes and report in person at Government College of Engineering and Textile Technology, Berhampore (GCETTB). Tap "How to Reach College" below to plan your travel.',
  'Thank you for giving your best in the Round 2 Online Evaluation. Your team was not selected for the GCETTB Offline Round this season, but we are proud of your progress. Better luck next time!',
  0,
  '1st Place — MORIARTY 2027 Champion!',
  'Unbelievable deduction and execution! Your team claimed 1st Place in your track at MORIARTY 2027. Please coordinate with the organising committee for the Champion trophy, prize distribution, and official photos.',
  '2nd Place — 1st Runner-Up!',
  'Phenomenal work! Your team secured 2nd Place in your track at MORIARTY 2027. Stay in touch with the organising committee for your Runner-Up prize, certificates, and podium ceremony.',
  '3rd Place — 2nd Runner-Up!',
  'Brilliant finish! Your team earned 3rd Place on the MORIARTY 2027 podium in your track. Please check in with the organising committee for your prize, certificates, and closing ceremony details.',
  'Thank you for being part of MORIARTY 2027! While your team did not finish in the Top 3 podium spots this year, your dedication made this hackathon unforgettable. Check your track''s Top 20 leaderboard below—and better luck next time!'
);

CREATE TABLE IF NOT EXISTS final_leaderboard (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL UNIQUE,
  track ENUM('HARDWARE', 'SOFTWARE') NOT NULL,
  final_rank INT UNSIGNED NOT NULL,
  final_score DECIMAL(12, 2) NOT NULL,
  remarks VARCHAR(255) NULL,
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_final_lb_track_rank_score (track, final_rank ASC, final_score DESC),
  CONSTRAINT fk_final_lb_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_final_lb_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
