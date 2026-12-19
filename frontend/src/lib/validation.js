const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^https?:\/\/.+\..+/i;
const HANDLE_OR_URL_RE = /^(https?:\/\/.+\..+|@[A-Za-z0-9._-]{2,})$/i;
const TEAM_CODE_RE = /^[A-Z0-9]{8}$/;
const UTR_RE = /^[A-Za-z0-9]{6,32}$/;

export function validateEmail(value) {
  const v = String(value || "").trim();
  if (!v) return "Email address is required.";
  if (!EMAIL_RE.test(v)) return "Enter a valid email address (e.g. name@example.com).";
  return "";
}

export function validatePassword(value, { requireStrength = false } = {}) {
  const v = String(value || "");
  if (!v) return "Password is required.";
  if (v.length < 8) return "Password must be at least 8 characters long.";
  if (requireStrength) {
    if (!/[A-Za-z]/.test(v)) return "Password must include at least one letter.";
    if (!/[0-9]/.test(v)) return "Password must include at least one number.";
  }
  return "";
}

export function validateConfirmPassword(password, confirm) {
  if (!confirm) return "Please confirm your password.";
  if (password !== confirm) return "Passwords do not match.";
  return "";
}

export function validateOtp(value, label = "OTP") {
  const v = String(value || "").trim();
  if (!v) return `${label} is required.`;
  if (!/^\d{6}$/.test(v)) return `${label} must be exactly 6 digits (numbers only).`;
  return "";
}

export function validateRequired(value, label, minLen = 1) {
  const v = String(value || "").trim();
  if (!v) return `${label} is required.`;
  if (v.length < minLen) return `${label} must be at least ${minLen} characters.`;
  return "";
}

export function validateOptionalSocial(value, label, { urlOnly = false } = {}) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (urlOnly) {
    if (!URL_RE.test(v)) return `${label} must be a valid URL starting with https://`;
  } else if (!HANDLE_OR_URL_RE.test(v)) {
    return `${label} must be a valid URL (https://...) or @handle.`;
  }
  return "";
}

export function validateTeamCode(value) {
  const v = String(value || "").trim().toUpperCase();
  if (!v) return "Team join code is required.";
  if (!TEAM_CODE_RE.test(v)) return "Team code must be exactly 8 letters/numbers (no spaces).";
  return "";
}

export function validateUtr(value) {
  const v = String(value || "").trim();
  if (!v) return "UTR / Transaction ID is required.";
  if (!UTR_RE.test(v)) return "UTR must be 6–32 letters or numbers with no spaces.";
  return "";
}

export function validatePositiveScore(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "Enter a score greater than 0.";
  const num = Number(raw);
  if (Number.isNaN(num) || num <= 0) return "Score must be a positive number greater than 0.";
  return "";
}

export function validateYearOfStudy(value) {
  const v = String(value ?? "").trim();
  if (!v) return "";
  if (!/^[1-5]$/.test(v)) return "Year of study must be between 1 and 5.";
  return "";
}
