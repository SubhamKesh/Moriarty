import 'dotenv/config';
import nodemailer from 'nodemailer';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = (process.env.SMTP_HOST || '').trim();
  if (!host) return null;

  const port = Number(process.env.SMTP_PORT) || 587;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  return cachedTransporter;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmailHtml(title, bodyHtml) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0c0c0e;color:#f4f1ea;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#17120f;border:1px solid #3a3026;border-radius:6px;padding:24px;">
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d9c46a;">
        Moriarty Hackathon
      </p>
      <h2 style="margin:0 0 16px;font-size:20px;color:#f4f1ea;">${escapeHtml(title)}</h2>
      <div style="font-size:14px;line-height:1.6;color:#e9dfc4;">
        ${bodyHtml}
      </div>
      <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #2e261f;font-size:12px;color:#9a948a;">
        Need help? Reply directly to this email to reach our support team.
      </p>
    </div>
  </body>
</html>`;
}

/**
 * Low-level mail sender that always sets From (EMAIL_FROM) and Reply-To (EMAIL_REPLY_TO).
 * Never throws so callers can dispatch emails safely without blocking DB commits.
 *
 * @param {{ to: string, subject: string, text: string, html?: string }} options
 * @returns {Promise<{ sent: boolean, skipped?: boolean, messageId?: string, error?: string }>}
 */
export async function sendMail({ to, subject, text, html }) {
  const from = (process.env.EMAIL_FROM || 'Moriarty Hackathon <noreply@example.com>').trim();
  const replyTo = (process.env.EMAIL_REPLY_TO || 'support@example.com').trim();
  const transporter = getTransporter();

  if (!transporter) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        `[emailService] SMTP_HOST not set (dev fallback). To: ${to} | Reply-To: ${replyTo} | Subject: ${subject}\n${text}`
      );
    } else {
      console.warn(`[emailService] SMTP_HOST not configured; unable to email ${to}.`);
    }
    return { sent: false, skipped: true };
  }

  try {
    const info = await transporter.sendMail({
      from,
      replyTo,
      to,
      subject,
      text,
      html: html || wrapEmailHtml(subject, `<p>${escapeHtml(text)}</p>`),
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[emailService] Failed to send email to ${to}:`, err?.message || err);
    return { sent: false, error: err?.message || 'SMTP_SEND_FAILED' };
  }
}

/**
 * Send a 6-digit OTP email for EMAIL_VERIFY or PASSWORD_RESET.
 * @param {{ to: string, otp: string, purpose: 'EMAIL_VERIFY' | 'PASSWORD_RESET', expiresMinutes?: number }} params
 */
export async function sendOtpEmail({ to, otp, purpose, expiresMinutes = 10 }) {
  const isReset = purpose === 'PASSWORD_RESET';
  const subject = isReset
    ? 'Moriarty Hackathon — Password Reset OTP'
    : 'Moriarty Hackathon — Verify Your Email';

  const heading = isReset ? 'Password Reset Code' : 'Verify Your Email Address';
  const actionLine = isReset
    ? 'Use the 6-digit code below to reset your Moriarty Hackathon account password.'
    : 'Use the 6-digit code below to verify your email and begin onboarding.';

  const text = `${actionLine}\n\nYour OTP: ${otp}\n\nThis code expires in ${expiresMinutes} minutes. If you did not request this, you can safely ignore this email.`;
  const html = wrapEmailHtml(
    heading,
    `<p>${escapeHtml(actionLine)}</p>
     <div style="margin:20px 0;padding:16px;background:#0c0c0e;border:1px solid #d9c46a;border-radius:4px;text-align:center;font-size:28px;font-weight:bold;letter-spacing:8px;color:#f4f1ea;">
       ${escapeHtml(otp)}
     </div>
     <p style="font-size:13px;color:#9a948a;">This code expires in ${escapeHtml(expiresMinutes)} minutes. Never share this code with anyone.</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Notify a team when their payment is APPROVED or REJECTED.
 * @param {{ to: string, teamName: string, teamCode: string, status: 'APPROVED' | 'REJECTED', rejectionReason?: string | null }} params
 */
export async function sendPaymentStatusEmail({
  to,
  teamName,
  teamCode,
  status,
  rejectionReason = null,
}) {
  const approved = status === 'APPROVED';
  const subject = approved
    ? `Moriarty Hackathon — Payment Verified (${teamName})`
    : `Moriarty Hackathon — Payment Needs Attention (${teamName})`;

  const text = approved
    ? `Great news! Payment for team "${teamName}" (${teamCode}) has been verified and approved. Your team status is now REGISTERED and PPT submission will unlock once the submission window is open.`
    : `Payment for team "${teamName}" (${teamCode}) could not be verified.${rejectionReason ? ` Reason: ${rejectionReason}` : ''} Your team roster has been unlocked so your team leader can review details and resubmit payment proof from the dashboard.`;

  const html = wrapEmailHtml(
    approved ? 'Payment Approved — You Are Registered!' : 'Payment Verification Issue',
    approved
      ? `<p>Payment for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) has been verified.</p>
         <p>Your team stage is now <strong>REGISTERED</strong>. You can check your team dashboard for updates and PPT submission windows.</p>`
      : `<p>Payment for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) was not approved.</p>
         ${rejectionReason ? `<p><strong>Reason:</strong> ${escapeHtml(rejectionReason)}</p>` : ''}
         <p>Your team roster has been unlocked so your team leader can correct details and resubmit payment proof.</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Confirm receipt of a team's PPT submission (stage -> FIRST_ROUND).
 * @param {{ to: string, teamName: string, teamCode: string, originalFilename: string }} params
 */
export async function sendPptReceivedEmail({ to, teamName, teamCode, originalFilename }) {
  const subject = `Moriarty Hackathon — PPT Submission Received (${teamName})`;
  const text = `We received the presentation "${originalFilename}" for team "${teamName}" (${teamCode}). Your team is now in FIRST_ROUND evaluation.`;
  const html = wrapEmailHtml(
    'PPT Submission Received',
    `<p>We have received your presentation <strong>${escapeHtml(originalFilename)}</strong> for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
     <p>Your team stage is now <strong>FIRST_ROUND</strong>. Good luck!</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Notify a team when their round stage is updated (SECOND_ROUND_SELECTED / SECOND_ROUND_NOT_SELECTED).
 * @param {{ to: string, teamName: string, teamCode: string, stageStatus: string }} params
 */
export async function sendRoundStageEmail({ to, teamName, teamCode, stageStatus }) {
  const selected = stageStatus === 'SECOND_ROUND_SELECTED';
  const subject = selected
    ? `Moriarty Hackathon — Shortlisted for Round 2 (${teamName})`
    : `Moriarty Hackathon — Round 1 Result Update (${teamName})`;

  const text = selected
    ? `Congratulations! Team "${teamName}" (${teamCode}) has been selected for the Second Round of Moriarty Hackathon. Log in to your dashboard for next steps.`
    : `Thank you for participating in Moriarty Hackathon. After reviewing First Round submissions, team "${teamName}" (${teamCode}) was not selected for the Second Round. We appreciate your effort and hope to see you at future events.`;

  const html = wrapEmailHtml(
    selected ? 'Shortlisted for Second Round!' : 'First Round Result Update',
    selected
      ? `<p>Congratulations! Team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) has been selected for the <strong>Second Round</strong>.</p>
         <p>Check your team dashboard and notices board for reporting details.</p>`
      : `<p>Thank you for submitting your project for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
         <p>Your team was not selected to advance to the Second Round this time. Thank you for being part of Moriarty Hackathon.</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Notify existing team members when a new member joins the team.
 * @param {{ to: string, teamName: string, teamCode: string, memberName: string, memberEmail?: string, memberCount: number }} params
 */
export async function sendTeamMemberJoinedEmail({
  to,
  teamName,
  teamCode,
  memberName,
  memberEmail = '',
  memberCount,
}) {
  const displayMember = memberName || memberEmail || 'A participant';
  const subject = `Moriarty Hackathon — ${displayMember} joined ${teamName}`;
  const text = `${displayMember}${memberEmail ? ` (${memberEmail})` : ''} has joined your team "${teamName}" (${teamCode}). Your team now has ${memberCount} member(s). Remember that team changes are allowed only until payment is submitted.`;
  const html = wrapEmailHtml(
    'New Teammate Joined',
    `<p><strong>${escapeHtml(displayMember)}</strong>${memberEmail ? ` (${escapeHtml(memberEmail)})` : ''} has joined your team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
     <p>Your team now has <strong>${escapeHtml(memberCount)}</strong> member(s).</p>
     <p style="font-size:13px;color:#9a948a;">Team members can join or leave freely until payment is submitted.</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Notify remaining team members when a teammate leaves or is removed from the team.
 * @param {{ to: string, teamName: string, teamCode: string, memberName: string, memberEmail?: string, removedByLeader?: boolean, remainingCount: number }} params
 */
export async function sendTeamMemberLeftEmail({
  to,
  teamName,
  teamCode,
  memberName,
  memberEmail = '',
  removedByLeader = false,
  remainingCount,
}) {
  const displayMember = memberName || memberEmail || 'A teammate';
  const verb = removedByLeader ? 'was removed from' : 'has left';
  const subject = `Moriarty Hackathon — ${displayMember} left ${teamName}`;
  const text = `${displayMember}${memberEmail ? ` (${memberEmail})` : ''} ${verb} your team "${teamName}" (${teamCode}). Your team now has ${remainingCount} member(s). You can invite another teammate using your join code before submitting payment.`;
  const html = wrapEmailHtml(
    removedByLeader ? 'Team Member Removed' : 'Teammate Left Team',
    `<p><strong>${escapeHtml(displayMember)}</strong>${memberEmail ? ` (${escapeHtml(memberEmail)})` : ''} ${escapeHtml(verb)} team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
     <p>Your team now has <strong>${escapeHtml(remainingCount)}</strong> member(s).</p>
     <p style="font-size:13px;color:#9a948a;">You can invite another member using your team join code before submitting payment.</p>`
  );

  return sendMail({ to, subject, text, html });
}

/**
 * Notify all former team members when the team leader leaves and disbands (stashes) the team.
 * @param {{ to: string, teamName: string, teamCode: string, leaderName: string }} params
 */
export async function sendTeamDisbandedEmail({ to, teamName, teamCode, leaderName }) {
  const displayLeader = leaderName || 'The team leader';
  const subject = `Moriarty Hackathon — Team "${teamName}" Disbanded`;
  const text = `${displayLeader} has left team "${teamName}" (${teamCode}), so the team has been disbanded. Your account is still active — log in to your dashboard to join another team or create a new one before payment.`;
  const html = wrapEmailHtml(
    'Your Team Was Disbanded',
    `<p><strong>${escapeHtml(displayLeader)}</strong> has left team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
     <p>Because the team leader left before payment, the team has been disbanded and all members have been unassigned.</p>
     <p>Your profile is intact — log in to your dashboard to <strong>join another team</strong> with a join code or <strong>create a new team</strong>.</p>`
  );

  return sendMail({ to, subject, text, html });
}
