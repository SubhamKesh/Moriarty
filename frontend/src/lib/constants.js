export const ROLES = {
  USER: "USER",
  JUDGE: "JUDGE",
  ADMIN: "ADMIN",
  SUPER_ADMIN: "SUPER_ADMIN",
};

export const ROLE_DASHBOARD_ROUTES = {
  USER: "/dashboard",
  JUDGE: "/judge/dashboard",
  ADMIN: "/admin/dashboard",
  SUPER_ADMIN: "/superadmin/dashboard",
};

export const TRACKS = [
  { id: "HARDWARE", label: "Hardware", defaultFee: 99 },
  { id: "SOFTWARE", label: "Software", defaultFee: 49 },
];

export const DEFAULT_FEES = {
  HARDWARE: 99,
  SOFTWARE: 49,
};

export const SPONSOR_TIERS = [
  { key: "GOLD", label: "Gold Sponsors" },
  { key: "SILVER", label: "Silver Sponsors" },
  { key: "BRONZE", label: "Bronze Sponsors" },
  { key: "COMMUNITY_PARTNER", label: "Community Partners" },
];

export const TEAM_STAGES = [
  { key: "ONBOARDING", label: "Onboarding & Team Setup", route: null },
  { key: "REGISTERED", label: "Team Locked (Free)", route: null },
  { key: "FIRST_ROUND", label: "First Round (PPT Judging)", route: "/submit-ppt" },
  { key: "SECOND_ROUND_SELECTED", label: "Round 2 (Online Eval)", route: "/round-2" },
  { key: "OFFLINE_ROUND_SELECTED", label: "Offline Round & Payment", route: "/offline-round" },
  { key: "FINAL_RESULTS", label: "Final Results & Leaderboard", route: "/final-results" },
];

export const NOTICE_TYPES = [
  { key: "ALL", label: "All Notices" },
  { key: "GENERAL", label: "General" },
  { key: "PROBLEM_STATEMENT", label: "Problem Statements" },
  { key: "RESULT", label: "Results" },
];

export const MODULAR_ADMIN_SECTIONS = [
  { key: "registrations", label: "Registrations & Payments", short: "Registrations" },
  { key: "inquiries", label: "Contact Inquiries", short: "Inquiries" },
  { key: "organisers", label: "Organisers Info", short: "Organisers" },
  { key: "notices", label: "Notices & Problem Statements", short: "Notices" },
  { key: "themes", label: "Hackathon Themes", short: "Themes" },
  { key: "prizes", label: "Prize Pool", short: "Prizes" },
  { key: "timeline", label: "Event Timeline", short: "Timeline" },
  { key: "gallery", label: "Event Photo & Video Gallery", short: "Gallery" },
  { key: "sponsors", label: "Sponsors & Community Partners", short: "Sponsors" },
  { key: "faqs", label: "FAQs & Categories", short: "FAQs" },
  { key: "terms", label: "Terms & Conditions", short: "Terms" },
  { key: "how_to_reach", label: "How to Reach College", short: "How to Reach" },
  { key: "developers", label: "Meet the Developers", short: "Developers" },
  { key: "site_settings", label: "Site Settings & PDFs", short: "Site Settings" },
];

export const SUPER_ADMIN_SECTIONS = [
  { key: "general_dashboard", label: "General Dashboard", short: "Overview" },
  { key: "staff_management", label: "Staff & Role Management", short: "Staff & Roles" },
  { key: "payment_settings", label: "Payment & UPI Settings", short: "Payment Settings" },
  { key: "user_profiles", label: "User Details & Payment Status", short: "User Details" },
  { key: "contact_panel", label: "Contact Panel", short: "Contact Panel" },
  { key: "referral_dashboard", label: "Referral Dashboard", short: "Referrals" },
  { key: "judge_control", label: "Judge Docs, Scores & Rounds", short: "Judging & Rounds" },
  { key: "swags", label: "Swags", short: "Swags" },
  { key: "collaborators", label: "Collaborators", short: "Collaborators" },
  { key: "round_results_control", label: "Rounds & Final Results", short: "Rounds & Results" },
  { key: "landing_order", label: "Landing Page Order", short: "Page Order" },
  { key: "sections_audit", label: "Landing Sections & Audit Logs", short: "Sections & Audit" },
  { key: "maintenance_mode", label: "Maintenance Mode", short: "Maintenance" },
];

export const UPLOAD_LIMITS = {
  MAX_QR_BYTES: 1 * 1024 * 1024, // 1 MB lossless PNG
  MAX_PPT_BYTES: 15 * 1024 * 1024, // 15 MB
  MAX_PPT_PAGES: 6,
  MAX_IMAGE_BYTES: 10 * 1024 * 1024,
  MAX_PDF_BYTES: 20 * 1024 * 1024,
};
