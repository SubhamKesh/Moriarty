import { sendNewInquiryNotificationEmail } from '../../core/emailService.js';
import { getInquiryNotificationRecipients } from '../adminCms/adminCms.operations.js';
import { query } from '../../core/db.js';
import { AppError } from '../../core/http.js';
import { formatMaintenancePublic, getMaintenanceState } from '../../core/maintenanceService.js';
import { getOrSetCache } from '../../core/cache.js';
import { getSiteLimits } from '../userPortal/userPortalService.js';
import { DEFAULT_SPONSOR_TIERS, getSponsorTiers } from '../superAdmin/superAdmin.sponsorTiers.js';

const PUBLIC_CMS_TTL_MS = 60_000;
const PUBLIC_TERMS_TTL_MS = 120_000;

const SPONSOR_TIERS = ['GOLD', 'SILVER', 'BRONZE', 'COMMUNITY_PARTNER'];

/**
 * Safely parses MySQL JSON columns (mysql2 may return an object/array or a JSON string).
 */
function parseJsonField(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * Maps a raw `notices` row to the public API shape.
 */
function mapNotice(row) {
  return {
    id: row.id,
    noticeType: row.notice_type,
    themeId: row.theme_id,
    title: row.title,
    bodyText: row.body_text,
    externalDocUrl: row.external_doc_url,
    externalDocLabel: row.external_doc_label,
    priority: row.priority,
    isPinned: Boolean(row.is_pinned),
    attachmentUrl: row.attachment_url,
    attachmentLabel: row.attachment_label,
    publishedAt: row.published_at,
    expiresAt: row.expires_at,
  };
}

/**
 * GET /api/v1/public/bootstrap
 * Fetches all visible CMS data in parallel. Zero phone numbers are selected or returned.
 */
export async function getPublicBootstrap() {
  return getOrSetCache('public:bootstrap', PUBLIC_CMS_TTL_MS, loadPublicBootstrap);
}

async function loadPublicBootstrap() {
  const [
    sectionRows,
    settingsRows,
    noticeRows,
    themeRows,
    timelineRows,
    prizeRows,
  ] = await Promise.all([
    query(
      `SELECT section_key, display_name, is_visible, sort_order
       FROM site_sections
       ORDER BY sort_order ASC, section_key ASC`
    ),
    query(
      `SELECT name, tagline, start_date, venue, about_text,
              brochure_pdf_url, sop_pdf_url, whatsapp_channel_url, discord_server_url, ieee_logo_url, gdg_logo_url,
              registration_open, registration_deadline,
              ppt_submission_open, ppt_submission_deadline,
              min_team_size, max_team_size, contact_email,
              socials_json, college_follow_handles_json, developers_json,
              prize_display_mode, prize_summary_headline, prize_summary_subtext, version
       FROM site_settings
       WHERE id = 1
       LIMIT 1`
    ),
    query(
      `SELECT id, notice_type, theme_id, title, body_text,
              external_doc_url, external_doc_label, priority, is_pinned,
              attachment_url, attachment_label, published_at, expires_at
       FROM notices
       WHERE is_published = 1
         AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP())
       ORDER BY is_pinned DESC, published_at DESC, id DESC`
    ),
    query(
      `SELECT id, track, title, subtitle, ref_code, scene_key, photo_url, description, sort_order
       FROM themes
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`
    ),
    query(
      `SELECT id, title, date_label, description, kind, exhibit_label, image_url, is_placeholder, sort_order
       FROM timeline_items
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`
    ),
    query(
      `SELECT id, rank_position, title, amount, tagline, rotate_deg
       FROM prizes
       WHERE is_visible = 1
       ORDER BY rank_position ASC`
    ),
  ]);

  const [
    organiserRows,
    sponsorRows,
    galleryRows,
    howToReachRows,
    maintenanceState,
    swagRows,
    collaboratorRows,
    sponsorTiers,
  ] = await Promise.all([
    query(
      `SELECT id, name, role, team_group, photo_url, bio,
              linkedin_url, instagram_url, email, sort_order
       FROM organisers
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`
    ),
    query(
      `SELECT id, tier, name, logo_url, website_url, sort_order
       FROM sponsors
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`
    ),
    query(
      `SELECT id, media_type, title, caption, image_url, youtube_url, thumbnail_url, sort_order
       FROM gallery_items
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`
    ),
    query(
      `SELECT college_name, address_line, google_maps_url, embed_map_url,
              latitude, longitude, campus_map_image_url,
              landmarks_json, routes_json, helpline_note, version
       FROM how_to_reach
       WHERE id = 1
       LIMIT 1`
    ),
    getMaintenanceState(),
    query(
      `SELECT id, name, category, description, image_url, sort_order
       FROM swags
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id DESC`
    ).catch(() => []),
    query(
      `SELECT id, name, role_label, logo_url, website_url, description, sort_order
       FROM collaborators
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id DESC`
    ).catch(() => []),
    getSponsorTiers().catch(() => DEFAULT_SPONSOR_TIERS),
  ]);

  const rawSettings = settingsRows[0] || null;
  const siteSettings = rawSettings
    ? {
        name: rawSettings.name,
        tagline: rawSettings.tagline,
        startDate: rawSettings.start_date,
        venue: rawSettings.venue,
        aboutText: rawSettings.about_text,
        brochurePdfUrl: rawSettings.brochure_pdf_url,
        sopPdfUrl: rawSettings.sop_pdf_url,
        whatsappChannelUrl: rawSettings.whatsapp_channel_url,
        discordServerUrl: rawSettings.discord_server_url,
        ieeeLogoUrl: rawSettings.ieee_logo_url || null,
        gdgLogoUrl: rawSettings.gdg_logo_url || null,
        registrationOpen: Boolean(rawSettings.registration_open),
        registrationDeadline: rawSettings.registration_deadline,
        pptSubmissionOpen: Boolean(rawSettings.ppt_submission_open),
        pptSubmissionDeadline: rawSettings.ppt_submission_deadline,
        minTeamSize: rawSettings.min_team_size,
        maxTeamSize: rawSettings.max_team_size,
        contactEmail: rawSettings.contact_email,
        socials: parseJsonField(rawSettings.socials_json, []),
        collegeFollowHandles: parseJsonField(rawSettings.college_follow_handles_json, []),
        developers: parseJsonField(rawSettings.developers_json, []),
        prizeDisplayMode: rawSettings.prize_display_mode,
        prizeSummaryHeadline: rawSettings.prize_summary_headline,
        prizeSummarySubtext: rawSettings.prize_summary_subtext,
        version: rawSettings.version,
      }
    : null;

  // Group sponsors cleanly into all configured sponsor tiers
  const sponsors = {};
  for (const t of sponsorTiers) {
    if (t?.key) sponsors[t.key] = [];
  }

  for (const row of sponsorRows) {
    const tierKey = String(row.tier || 'COMMUNITY_PARTNER').trim().toUpperCase();
    if (tierKey) {
      if (!Array.isArray(sponsors[tierKey])) sponsors[tierKey] = [];
      sponsors[tierKey].push({
        id: row.id,
        tier: row.tier,
        name: row.name,
        logoUrl: row.logo_url,
        websiteUrl: row.website_url,
        sortOrder: row.sort_order,
      });
    }
  }

  const rawHowToReach = howToReachRows[0] || null;
  const howToReach = rawHowToReach
    ? {
        collegeName: rawHowToReach.college_name,
        addressLine: rawHowToReach.address_line,
        googleMapsUrl: rawHowToReach.google_maps_url,
        embedMapUrl: rawHowToReach.embed_map_url,
        latitude: rawHowToReach.latitude,
        longitude: rawHowToReach.longitude,
        campusMapImageUrl: rawHowToReach.campus_map_image_url,
        landmarks: parseJsonField(rawHowToReach.landmarks_json, []),
        routes: parseJsonField(rawHowToReach.routes_json, []),
        helplineNote: rawHowToReach.helpline_note,
        version: rawHowToReach.version,
      }
    : null;

  return {
    sections: sectionRows.map((row) => ({
      sectionKey: row.section_key,
      displayName: row.display_name,
      isVisible: Boolean(row.is_visible),
      sortOrder: row.sort_order,
    })),
    siteSettings,
    maintenance: formatMaintenancePublic(maintenanceState),
    notices: noticeRows.map(mapNotice),
    themes: themeRows.map((row) => ({
      id: row.id,
      track: row.track,
      title: row.title,
      subtitle: row.subtitle,
      refCode: row.ref_code,
      sceneKey: row.scene_key,
      photoUrl: row.photo_url,
      description: row.description,
      sortOrder: row.sort_order,
    })),
    timeline: timelineRows.map((row) => ({
      id: row.id,
      title: row.title,
      dateLabel: row.date_label,
      description: row.description,
      kind: row.kind,
      exhibitLabel: row.exhibit_label,
      imageUrl: row.image_url,
      isPlaceholder: Boolean(row.is_placeholder),
      sortOrder: row.sort_order,
    })),
    swags: swagRows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category || '',
      description: row.description || '',
      imageUrl: row.image_url,
      sortOrder: row.sort_order,
    })),
    collaborators: collaboratorRows.map((row) => ({
      id: row.id,
      name: row.name,
      roleLabel: row.role_label || 'Collaborator',
      logoUrl: row.logo_url || null,
      websiteUrl: row.website_url || null,
      description: row.description || '',
      sortOrder: row.sort_order,
    })),
    prizes: prizeRows.map((row) => ({
      id: row.id,
      rankPosition: row.rank_position,
      title: row.title,
      amount: row.amount,
      tagline: row.tagline,
      rotateDeg: row.rotate_deg,
    })),
    organisers: organiserRows.map((row) => ({
      id: row.id,
      name: row.name,
      role: row.role,
      teamGroup: row.team_group,
      photoUrl: row.photo_url,
      bio: row.bio,
      linkedinUrl: row.linkedin_url,
      instagramUrl: row.instagram_url,
      email: row.email,
      sortOrder: row.sort_order,
    })),
    sponsors,
    sponsorTiers,
    gallery: galleryRows.map((row) => ({
      id: row.id,
      mediaType: row.media_type || (row.youtube_url ? 'VIDEO' : 'PHOTO'),
      title: row.title,
      caption: row.caption,
      imageUrl: row.image_url,
      youtubeUrl: row.youtube_url || null,
      thumbnailUrl: row.thumbnail_url || row.image_url || null,
      sortOrder: row.sort_order,
    })),
    howToReach,
  };
}

/**
 * GET /api/v1/public/faqs?page=1&limit=10&category=&q=
 */
export async function getPublicFaqs({ page, limit, category, search }) {
  const normSearch = String(search || '').trim().toLowerCase();
  const canCache = normSearch.length <= 64;
  if (!canCache) return loadPublicFaqs({ page, limit, category, search });
  const cacheKey = `public:faqs:${page}:${limit}:${category || 'ALL'}:${normSearch}`;
  return getOrSetCache(cacheKey, PUBLIC_CMS_TTL_MS, () => loadPublicFaqs({ page, limit, category, search }));
}

async function loadPublicFaqs({ page, limit, category, search }) {
  const offset = (page - 1) * limit;
  const whereClauses = ['f.is_visible = 1'];
  const params = [];

  if (category) {
    whereClauses.push('f.category_id = ?');
    params.push(category);
  }

  if (search) {
    whereClauses.push('(f.question LIKE ? OR f.answer LIKE ?)');
    const likeTerm = `%${search}%`;
    params.push(likeTerm, likeTerm);
  }

  const whereSql = whereClauses.join(' AND ');

  const safeLimit = Math.max(1, Math.floor(Number(limit) || 10));
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));

  const [countRows, itemRows, categoryRows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM faqs f WHERE ${whereSql}`, params),
    query(
      `SELECT f.id, f.category_id, c.label AS category_label, c.title AS category_title,
              f.question, f.answer, f.sort_order
       FROM faqs f
       INNER JOIN faq_categories c ON c.id = f.category_id
       WHERE ${whereSql}
       ORDER BY c.sort_order ASC, f.sort_order ASC, f.id ASC
       LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params
    ),
    query(
      `SELECT id, label, title, sort_order
       FROM faq_categories
       ORDER BY sort_order ASC, id ASC`
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    data: {
      categories: categoryRows.map((row) => ({
        id: row.id,
        label: row.label,
        title: row.title,
        sortOrder: row.sort_order,
      })),
      items: itemRows.map((row) => ({
        id: row.id,
        categoryId: row.category_id,
        categoryLabel: row.category_label,
        categoryTitle: row.category_title,
        question: row.question,
        answer: row.answer,
        sortOrder: row.sort_order,
      })),
    },
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

/**
 * GET /api/v1/public/terms
 */
export async function getPublicTerms() {
  return getOrSetCache('public:terms', PUBLIC_TERMS_TTL_MS, loadPublicTerms);
}

async function loadPublicTerms() {
  const rows = await query(
    `SELECT title, doc_version, effective_date, body_text,
            require_acceptance_on_register, version, updated_at
     FROM terms_documents
     WHERE id = 1
     LIMIT 1`
  );

  if (!rows.length) {
    throw new AppError('TERMS_NOT_FOUND', 'Terms and Conditions document is not configured.', 404);
  }

  const row = rows[0];
  return {
    title: row.title,
    docVersion: row.doc_version,
    effectiveDate: row.effective_date,
    bodyText: row.body_text,
    requireAcceptanceOnRegister: Boolean(row.require_acceptance_on_register),
    version: row.version,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/v1/public/notices?type=&themeId=
 */
export async function getPublicNotices({ type, themeId }) {
  const cacheKey = `public:notices:${type || 'ALL'}:${themeId ?? 'ALL'}`;
  return getOrSetCache(cacheKey, PUBLIC_CMS_TTL_MS, () => loadPublicNotices({ type, themeId }));
}

async function loadPublicNotices({ type, themeId }) {
  const whereClauses = [
    'is_published = 1',
    '(expires_at IS NULL OR expires_at > UTC_TIMESTAMP())',
  ];
  const params = [];

  if (type) {
    whereClauses.push('notice_type = ?');
    params.push(type);
  }

  if (themeId !== null) {
    whereClauses.push('theme_id = ?');
    params.push(themeId);
  }

  const rows = await query(
    `SELECT id, notice_type, theme_id, title, body_text,
            external_doc_url, external_doc_label, priority, is_pinned,
            attachment_url, attachment_label, published_at, expires_at
     FROM notices
     WHERE ${whereClauses.join(' AND ')}
     ORDER BY is_pinned DESC, published_at DESC, id DESC`,
    params
  );

  return rows.map(mapNotice);
}

async function sendInquiryToDiscordWebhook({ inquiryId, senderName, senderEmail, subject, message }) {
  const webhookUrl = String(process.env.DISCORD_INQUIRY_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return;
  if (!/^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\//i.test(webhookUrl)) {
    console.warn('[publicCms] DISCORD_INQUIRY_WEBHOOK_URL ignored: invalid Discord webhook URL.');
    return;
  }

  const isForum = String(process.env.DISCORD_INQUIRY_IS_FORUM || 'true').toLowerCase() !== 'false';
  const safeSubject = String(subject || 'Website Inquiry').trim();
  const threadName = `#${inquiryId} — ${safeSubject}`.slice(0, 100);
  const safeMessage = String(message || '—').trim().slice(0, 3500);
  const frontendBase = String(process.env.FRONTEND_URL || 'https://moriarty.gcettb.in').replace(/\/+$/, '');
  const adminLink = `${frontendBase}/superadmin/dashboard?tab=inquiries`;
  const safeName = String(senderName || 'there').trim();
  const safeEmail = String(senderEmail || '').trim();
  const gmailParams = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: safeEmail,
    su: `Re: [Moriarty 2K27 #${inquiryId}] ${safeSubject}`.slice(0, 180),
    body: `Hi ${safeName},\n\nThanks for reaching out to Moriarty 2K27.\n\n`,
  });
  const gmailReplyLink = safeEmail ? `https://mail.google.com/mail/?${gmailParams.toString()}` : null;
  const actionsValue = gmailReplyLink
    ? `[Reply in Gmail](${gmailReplyLink})  •  [Open Admin Inquiries](${adminLink})`
    : `[Open Admin Inquiries](${adminLink})`;

  const payload = {
    username: 'Moriarty Inquiries',
    allowed_mentions: { parse: [] },
    ...(isForum ? { thread_name: threadName } : {}),
    embeds: [
      {
        title: `New Ticket #${inquiryId}: ${safeSubject.slice(0, 200)}`,
        color: 0x9e1c20,
        description: safeMessage,
        fields: [
          { name: 'From', value: String(senderName || '—').slice(0, 256), inline: true },
          { name: 'Email', value: String(senderEmail || '—').slice(0, 256), inline: true },
          { name: 'Status', value: 'NEW', inline: true },
          { name: 'Quick Actions', value: actionsValue.slice(0, 1024), inline: false },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'Moriarty 2K27 • Website Inquiry' },
      },
    ],
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Discord webhook responded ${res.status}: ${errText.slice(0, 200)}`);
  }
}

/**
 * POST /api/v1/public/inquiries
 */
export async function createContactInquiry({ senderName, senderEmail, subject, message, ipAddress }) {
  const result = await query(
    `INSERT INTO contact_inquiries (sender_name, sender_email, subject, message, status, ip_address)
     VALUES (?, ?, ?, ?, 'NEW', ?)`,
    [senderName, senderEmail, subject, message, ipAddress]
  );

  // Non-blocking notification email to configured inquiry recipients
  Promise.resolve()
    .then(async () => {
      const { emails } = await getInquiryNotificationRecipients();
      if (!emails.length) return;
      await Promise.allSettled(
        emails.map((to) =>
          sendNewInquiryNotificationEmail({
            to,
            inquiryId: result.insertId,
            senderName,
            senderEmail,
            subject,
            message,
          })
        )
      );
    })
    .catch((err) => {
      console.error('[publicCms] Inquiry notification email failed:', err?.message || err);
    });

  // Non-blocking Discord Forum ticket post
  Promise.resolve()
    .then(() =>
      sendInquiryToDiscordWebhook({
        inquiryId: result.insertId,
        senderName,
        senderEmail,
        subject,
        message,
      })
    )
    .catch((err) => {
      console.error('[publicCms] Discord inquiry ticket failed:', err?.message || err);
    });

  return {
    id: result.insertId,
    status: 'NEW',
    message: 'Your inquiry has been submitted. Our team will get back to you soon.',
  };
}

/**
 * GET /api/v1/public/teams/lookup?code=XXXXXXXX
 */
export async function lookupTeamByCode(teamCode) {
  const [teamRows, siteLimits] = await Promise.all([
    query(
      `SELECT t.team_code, t.team_name, t.track, t.is_roster_locked,
              leader.full_name AS leader_name,
              (SELECT COUNT(*) FROM users m WHERE m.team_id = t.id) AS member_count
       FROM teams t
       INNER JOIN users leader ON leader.id = t.leader_user_id
       WHERE t.team_code = ?
       LIMIT 1`,
      [teamCode]
    ),
    getSiteLimits(),
  ]);

  if (!teamRows.length) {
    throw new AppError('TEAM_NOT_FOUND', 'No team found with that code.', 404);
  }

  const team = teamRows[0];
  const memberCount = Number(team.member_count || 0);
  const maxSize = Number(siteLimits?.maxTeamSize || 5);
  const isRosterLocked = Boolean(team.is_roster_locked);

  return {
    teamCode: team.team_code,
    teamName: team.team_name,
    track: team.track,
    leaderName: team.leader_name,
    memberCount,
    maxSize,
    isRosterLocked,
    isFull: memberCount >= maxSize,
  };
}
/**
 * GET /api/v1/public/gallery
 */
export async function getPublicGallery() {
  return getOrSetCache('public:gallery', PUBLIC_CMS_TTL_MS, loadPublicGallery);
}

async function loadPublicGallery() {
  const rows = await query(
    `SELECT id, media_type, title, caption, image_url, youtube_url, thumbnail_url, sort_order
     FROM gallery_items
     WHERE is_visible = 1
     ORDER BY sort_order ASC, id ASC`
  );
  return rows.map((row) => ({
    id: row.id,
    mediaType: row.media_type || (row.youtube_url ? 'VIDEO' : 'PHOTO'),
    title: row.title,
    caption: row.caption,
    imageUrl: row.image_url,
    youtubeUrl: row.youtube_url || null,
    thumbnailUrl: row.thumbnail_url || row.image_url || null,
    sortOrder: row.sort_order,
  }));
}
