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

/**
 * Verify SMTP server connectivity and credentials.
 * Throws if SMTP_HOST is missing or verification fails.
 */
export async function verifySmtp() {
  const transporter = getTransporter();
  if (!transporter) {
    throw new Error('SMTP_HOST is not configured.');
  }
  await transporter.verify();
  return true;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function linkifyAndEscape(text) {
  const str = String(text ?? '');
  const urlRe = /https?:\/\/[^\s<>()]+/gi;
  let out = '';
  let lastIdx = 0;
  let match;
  while ((match = urlRe.exec(str)) !== null) {
    out += escapeHtml(str.slice(lastIdx, match.index));
    const raw = match[0];
    const cleanUrl = raw.replace(/[.,!?;:]+$/, '');
    const trailing = raw.slice(cleanUrl.length);
    const safeUrl = escapeHtml(cleanUrl);
    out += `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#d9c46a;text-decoration:underline;word-break:break-all;">${safeUrl}</a>${escapeHtml(trailing)}`;
    lastIdx = match.index + raw.length;
  }
  out += escapeHtml(str.slice(lastIdx));
  return out;
}

function formatMultilineHtml(text) {
  return linkifyAndEscape(text).replace(/\r?\n/g, '<br />');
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
export function getSmtpConfigSummary() {
  return {
    configured: Boolean((process.env.SMTP_HOST || '').trim()),
    from: (process.env.EMAIL_FROM || 'Moriarty Hackathon <noreply@example.com>').trim(),
    defaultReplyTo: (process.env.EMAIL_REPLY_TO || 'support@example.com').trim(),
  };
}

export function buildBrandedEmailHtml(title, messageText) {
  return wrapEmailHtml(title, `<p style="margin:0;">${formatMultilineHtml(messageText)}</p>`);
}

export async function sendMail({ to, subject, text, html, replyTo: replyToOverride }) {
  const from = (process.env.EMAIL_FROM || 'Moriarty Hackathon <noreply@example.com>').trim();
  const replyTo = (
    (typeof replyToOverride === 'string' && replyToOverride.trim()) ||
    process.env.EMAIL_REPLY_TO ||
    'support@example.com'
  ).trim();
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
    ? `Great news! Offline Round payment for team "${teamName}" (${teamCode}) has been verified and approved. Your team is officially confirmed and eligible for the Offline Round at GCETTB!`
    : `Offline Round payment for team "${teamName}" (${teamCode}) could not be verified.${rejectionReason ? ` Reason: ${rejectionReason}` : ''} Your team leader can review details and resubmit payment proof from the Offline Round payment page.`;

  const html = wrapEmailHtml(
    approved ? 'Payment Approved — Offline Round Seat Confirmed!' : 'Payment Verification Issue',
    approved
      ? `<p>Offline Round payment for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) has been verified.</p>
         <p>Your team is now <strong>officially eligible for the Grand Offline Round at GCETTB</strong>! Check your dashboard for reporting instructions and directions.</p>`
      : `<p>Payment for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) was not approved.</p>
         ${rejectionReason ? `<p><strong>Reason:</strong> ${escapeHtml(rejectionReason)}</p>` : ''}
         <p>Your team leader can review details and resubmit payment proof from the dashboard.</p>`
  );

  return sendMail({ to, subject, text, html });
}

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

export async function sendRoundStageEmail({
  to,
  teamName,
  teamCode,
  stageStatus,
  customMessage = null,
}) {
  let subject;
  let heading;
  let defaultBodyText;
  let defaultBodyHtml;

  switch (stageStatus) {
    case 'SECOND_ROUND_SELECTED':
      subject = `Moriarty Hackathon — Shortlisted for Round 2 (${teamName})`;
      heading = 'Shortlisted for Second Round!';
      defaultBodyText = `Congratulations! Team "${teamName}" (${teamCode}) has been selected for the Second Round (Online Evaluation) of Moriarty Hackathon. Log in to your dashboard for your track's evaluation join link and demo briefing.`;
      defaultBodyHtml = `<p>Congratulations! Team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) has been selected for the <strong>Second Round (Online Evaluation)</strong>.</p>
         <p>Log in to your team dashboard to view your track-specific evaluation link and demo video briefing.</p>`;
      break;

    case 'OFFLINE_ROUND_SELECTED':
      subject = `Moriarty Hackathon — Selected for Offline Round at GCETTB (${teamName})`;
      heading = 'Congratulations — Selected for Offline Round at GCETTB!';
      defaultBodyText = `Congratulations! Team "${teamName}" (${teamCode}) has qualified for the Offline Round at GCETTB. Please log in to your dashboard and complete the Offline Round payment to confirm your eligibility.`;
      defaultBodyHtml = `<p>Congratulations! Team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>) has qualified for the <strong>Offline Round at GCETTB</strong>!</p>
         <p>To confirm your eligibility for the offline finale, please log in to your team dashboard and have your team leader complete the Offline Round payment.</p>`;
      break;

    case 'OFFLINE_ROUND_NOT_SELECTED':
      subject = `Moriarty Hackathon — Round 2 Result Update (${teamName})`;
      heading = 'Round 2 Evaluation Result Update';
      defaultBodyText = `Thank you for competing in Round 2 of Moriarty Hackathon. Team "${teamName}" (${teamCode}) was not selected for the Offline Round this season. Better luck next time!`;
      defaultBodyHtml = `<p>Thank you for participating in Round 2 Online Evaluation for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
         <p>Your team was not selected to advance to the Offline Round this season. Better luck next time!</p>`;
      break;

    default:
      subject = `Moriarty Hackathon — Round 1 Result Update (${teamName})`;
      heading = 'First Round Result Update';
      defaultBodyText = `Thank you for participating in Moriarty Hackathon. After reviewing First Round submissions, team "${teamName}" (${teamCode}) was not selected for the Second Round. We appreciate your effort and hope to see you at future events.`;
      defaultBodyHtml = `<p>Thank you for submitting your project for team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
         <p>Your team was not selected to advance to the Second Round this time. Thank you for being part of Moriarty Hackathon.</p>`;
      break;
  }

  const trimmedCustom = typeof customMessage === 'string' && customMessage.trim() ? customMessage.trim() : null;

  const text = trimmedCustom
    ? `${heading}\n\nTeam: ${teamName} (${teamCode})\n\n${trimmedCustom}\n\nLog in to your Moriarty Hackathon dashboard for full details.`
    : defaultBodyText;

  const html = wrapEmailHtml(
    heading,
    trimmedCustom
      ? `<p>Team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>)</p>
         <div style="margin:16px 0;padding:14px 16px;background:#0c0c0e;border:1px solid #3a3026;border-radius:4px;color:#f4f1ea;">
           ${formatMultilineHtml(trimmedCustom)}
         </div>
         <p style="font-size:13px;color:#9a948a;">Log in to your Moriarty Hackathon dashboard for full details.</p>`
      : defaultBodyHtml
  );

  return sendMail({ to, subject, text, html });
}

export async function sendFinalResultEmail({
  to,
  teamName,
  teamCode,
  track,
  rank,
  score,
  customTitle = null,
  customMessage = null,
}) {
  const trackLabel = track === 'HARDWARE' ? 'Hardware Track' : 'Software Track';
  const isPodium = Number.isInteger(rank) && rank >= 1 && rank <= 3;
  const medalLabel = rank === 1 ? '1st Place' : rank === 2 ? '2nd Place' : rank === 3 ? '3rd Place' : `Rank #${rank}`;

  const heading =
    (typeof customTitle === 'string' && customTitle.trim()) ||
    (isPodium
      ? `Congratulations — ${medalLabel} (${trackLabel})!`
      : `Final Results Published — ${trackLabel}`);

  const subject = isPodium
    ? `Moriarty Hackathon — ${medalLabel} in ${trackLabel} (${teamName})`
    : `Moriarty Hackathon — Final Results Published (${teamName})`;

  const messageText =
    (typeof customMessage === 'string' && customMessage.trim()) ||
    `Final results for the ${trackLabel} are now live! Team "${teamName}" (${teamCode}) placed #${rank} with a final score of ${score}.`;

  const text = `${heading}\n\nTeam: ${teamName} (${teamCode})\nTrack: ${trackLabel}\nFinal Rank: #${rank}\nFinal Score: ${score}\n\n${messageText}\n\nLog in to your dashboard to view the full ${trackLabel} Top 20 leaderboard.`;

  const html = wrapEmailHtml(
    heading,
    `<p>Final results for the <strong>${escapeHtml(trackLabel)}</strong> are now live!</p>
     <div style="margin:16px 0;padding:14px 16px;background:#0c0c0e;border:1px solid ${isPodium ? '#d9c46a' : '#3a3026'};border-radius:4px;">
       <p style="margin:0 0 6px;"><strong>Team:</strong> ${escapeHtml(teamName)} (<code>${escapeHtml(teamCode)}</code>)</p>
       <p style="margin:0 0 6px;"><strong>Track:</strong> ${escapeHtml(trackLabel)}</p>
       <p style="margin:0 0 6px;"><strong>Final Rank:</strong> #${escapeHtml(rank)}</p>
       <p style="margin:0;"><strong>Final Score:</strong> ${escapeHtml(score)}</p>
     </div>
     <p>${formatMultilineHtml(messageText)}</p>
     <p style="font-size:13px;color:#9a948a;">Log in to your Moriarty Hackathon dashboard to view your ${escapeHtml(trackLabel)} Top 20 leaderboard.</p>`
  );

  return sendMail({ to, subject, text, html });
}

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
  const text = `${displayMember}${memberEmail ? ` (${memberEmail})` : ''} has joined your team "${teamName}" (${teamCode}). Your team now has ${memberCount} member(s). Remember that team changes are allowed only until the team is locked or your PPT is submitted.`;
  const html = wrapEmailHtml(
    'New Teammate Joined',
    `<p><strong>${escapeHtml(displayMember)}</strong>${memberEmail ? ` (${escapeHtml(memberEmail)})` : ''} has joined your team <strong>${escapeHtml(teamName)}</strong> (<code>${escapeHtml(teamCode)}</code>).</p>
     <p>Your team now has <strong>${escapeHtml(memberCount)}</strong> member(s).</p>
     <p style="font-size:13px;color:#9a948a;">Team members can join or leave freely until your team is locked or your First Round PPT is submitted.</p>`
  );

  return sendMail({ to, subject, text, html });
}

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

export async function sendPaymentUnlockedEmail({
  to,
  teamName,
  teamCode,
  reason = '',
  creditAmountInr = 0,
}) {
  const safeTeamName = String(teamName || 'Your Team').trim();
  const safeTeamCode = String(teamCode || '').trim();
  const safeReason = typeof reason === 'string' ? reason.trim() : '';
  const credit = Math.max(0, Math.floor(Number(creditAmountInr) || 0));
  const hasCredit = credit > 0;

  const subject = `Moriarty Hackathon — Team Roster & Payment Unlocked (${safeTeamName})`;

  const textLines = [
    `This is an acknowledgement that the organisers have unlocked the team roster and payment portal for "${safeTeamName}"${safeTeamCode ? ` (${safeTeamCode})` : ''}.`,
  ];
  if (safeReason) {
    textLines.push('', `Organiser Note: ${safeReason}`);
  }
  if (hasCredit) {
    textLines.push(
      '',
      `Previous Payment Credit Applied: ₹${credit}`,
      `A credit of ₹${credit} from your earlier payment has been applied to your team. If you add teammates, your dynamic UPI QR will automatically deduct ₹${credit} so you only pay the difference. If your updated team has the same or fewer members (₹0 payable), your team leader can re-submit directly without paying again.`
    );
  }
  textLines.push(
    '',
    'What to do next:',
    '1. Review or update your team members from the participant dashboard while your roster is unlocked.',
    `2. Once your final team is ready, your team leader must open the Payment page to complete ${hasCredit ? 'the updated balance payment (or ₹0 confirmation)' : 'payment'} and lock the roster again.`,
    '3. Your earlier payment proof has been safely archived for admin reference during re-verification.'
  );

  const reasonBlock = safeReason
    ? `<div style="margin:16px 0;padding:12px 14px;background:#0c0c0e;border:1px solid #3a3026;border-radius:4px;">
         <p style="margin:0 0 4px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#d9c46a;">Organiser Note</p>
         <p style="margin:0;font-size:13px;color:#f4f1ea;">${formatMultilineHtml(safeReason)}</p>
       </div>`
    : '';

  const creditBlock = hasCredit
    ? `<div style="margin:16px 0;padding:14px 16px;background:#0d1f16;border:1px solid #2e6b4e;border-radius:4px;color:#d1fae5;">
         <p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:#6ee7b7;">Previous Payment Credit Applied: ₹${escapeHtml(credit)}</p>
         <p style="margin:0;font-size:13px;line-height:1.55;color:#d1fae5;">
           A credit of <strong>₹${escapeHtml(credit)}</strong> from your earlier payment has been applied to your team.
           If you add teammates, your dynamic UPI QR will automatically deduct ₹${escapeHtml(credit)} so you only pay the difference.
           If your updated team has the same or fewer members (₹0 payable), your team leader can re-submit directly without paying again.
         </p>
       </div>`
    : '';

  const html = wrapEmailHtml(
    'Team Roster & Payment Unlocked',
    `<p style="margin:0 0 12px;">
       This is an acknowledgement that the organisers have unlocked the team roster and payment portal for
       <strong style="color:#f4f1ea;">${escapeHtml(safeTeamName)}</strong>${safeTeamCode ? ` (<code style="background:#0c0c0e;padding:2px 6px;border-radius:3px;color:#d9c46a;">${escapeHtml(safeTeamCode)}</code>)` : ''}.
     </p>
     ${reasonBlock}
     ${creditBlock}
     <p style="margin:14px 0 6px;font-weight:bold;color:#f4f1ea;">What to do next:</p>
     <ol style="margin:0 0 14px;padding-left:20px;color:#e9dfc4;">
       <li style="margin-bottom:6px;">Review or update your team members from the participant dashboard while your roster is unlocked.</li>
       <li style="margin-bottom:6px;">Once your final team is ready, your <strong style="color:#f4f1ea;">team leader</strong> must open the Payment page to complete ${hasCredit ? 'the updated balance payment (or ₹0 confirmation)' : 'payment'} and lock the roster again.</li>
       <li>Your earlier payment proof has been safely archived for admin reference during re-verification.</li>
     </ol>`
  );

  return sendMail({ to, subject, text: textLines.join('\n'), html });
}

export async function sendNewInquiryNotificationEmail({
  to,
  inquiryId,
  senderName,
  senderEmail,
  subject,
  message,
}) {
  const safeName = String(senderName || 'Visitor').trim();
  const safeEmail = String(senderEmail || '').trim();
  const safeSubject = String(subject || 'General Inquiry').trim();
  const safeMessage = String(message || '').trim();
  const gmailReplyUrl = safeEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(safeEmail)}&su=${encodeURIComponent(`Re: ${safeSubject}`)}&body=${encodeURIComponent(`Hi ${safeName},\n\nThank you for reaching out to MORIARTY 2K27.\n\n`)}`
    : '';

  const mailSubject = `Moriarty 2K27 — New Contact Inquiry #${inquiryId}: ${safeSubject}`;
  const text = [
    `You received a new Contact Form Inquiry (#${inquiryId}) on MORIARTY 2K27.`,
    '',
    `From: ${safeName} <${safeEmail}>`,
    `Subject: ${safeSubject}`,
    '',
    'Message:',
    safeMessage,
    '',
    gmailReplyUrl ? `Reply in Gmail: ${gmailReplyUrl}` : '',
  ]
    .filter((line) => line !== '')
    .join('\n');

  const html = wrapEmailHtml(
    `New Contact Form Inquiry (#${escapeHtml(String(inquiryId || ''))})`,
    `<p>You received a new inquiry from the <strong>MORIARTY 2K27</strong> contact form.</p>
     <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:13px;">
       <tr><td style="padding:6px 10px;border:1px solid #332629;color:#9a948a;width:110px;">Name</td><td style="padding:6px 10px;border:1px solid #332629;color:#f4f1ea;"><strong>${escapeHtml(safeName)}</strong></td></tr>
       <tr><td style="padding:6px 10px;border:1px solid #332629;color:#9a948a;">Email</td><td style="padding:6px 10px;border:1px solid #332629;color:#d9c46a;">${escapeHtml(safeEmail)}</td></tr>
       <tr><td style="padding:6px 10px;border:1px solid #332629;color:#9a948a;">Subject</td><td style="padding:6px 10px;border:1px solid #332629;color:#f4f1ea;">${escapeHtml(safeSubject)}</td></tr>
     </table>
     <div style="background:#140e10;border:1px solid #3a2b2f;border-radius:4px;padding:14px;white-space:pre-wrap;color:#f4f1ea;font-size:14px;line-height:1.6;">${escapeHtml(safeMessage)}</div>
     ${
       gmailReplyUrl
         ? `<p style="margin-top:18px;"><a href="${gmailReplyUrl}" style="display:inline-block;background:#c1121f;color:#f4f1ea;text-decoration:none;padding:10px 18px;border-radius:3px;font-weight:bold;font-size:13px;">Reply in Gmail</a></p>`
         : ''
     }`
  );

  return sendMail({ to, subject: mailSubject, text, html });
}
