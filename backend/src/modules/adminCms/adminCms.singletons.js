import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  assertOptionalCloudinaryUrl,
  assertOptionalHttpUrl,
  logAdminAudit,
  parseJsonField,
} from './adminCms.helpers.js';

const VALID_PRIZE_MODES = new Set(['SINGLE_SUMMARY', 'SPLIT_RANKED']);

// --- 1. SITE SETTINGS ---

export async function handleGetSiteSettings(req, res) {
  const rows = await query(`SELECT * FROM site_settings WHERE id = 1 LIMIT 1`);
  if (!rows.length) throw new AppError('NOT_FOUND', 'Site settings not initialized.', 404);
  const r = rows[0];
  return sendOk(res, {
    name: r.name,
    tagline: r.tagline,
    startDate: r.start_date,
    venue: r.venue,
    aboutText: r.about_text,
    brochurePdfUrl: r.brochure_pdf_url,
    sopPdfUrl: r.sop_pdf_url,
    whatsappChannelUrl: r.whatsapp_channel_url,
    discordServerUrl: r.discord_server_url,
    ieeeLogoUrl: r.ieee_logo_url || null,
    gdgLogoUrl: r.gdg_logo_url || null,
    registrationOpen: Boolean(r.registration_open),
    registrationDeadline: r.registration_deadline,
    pptSubmissionOpen: Boolean(r.ppt_submission_open),
    pptSubmissionDeadline: r.ppt_submission_deadline,
    minTeamSize: r.min_team_size,
    maxTeamSize: r.max_team_size,
    contactEmail: r.contact_email,
    socials: parseJsonField(r.socials_json, []),
    collegeFollowHandles: parseJsonField(r.college_follow_handles_json, []),
    developers: parseJsonField(r.developers_json, []),
    prizeDisplayMode: r.prize_display_mode,
    prizeSummaryHeadline: r.prize_summary_headline,
    prizeSummarySubtext: r.prize_summary_subtext,
    version: r.version,
    updatedAt: r.updated_at,
  });
}

export async function handleUpdateSiteSettings(req, res) {
  const body = await readJsonBody(req);

  if (body.phone !== undefined || body.contactPhone !== undefined) {
    throw new AppError('VALIDATION_ERROR', 'Phone numbers are not allowed in public site settings.', 400);
  }
  if (!Number.isInteger(body.version) || body.version < 1) {
    throw new AppError('VALIDATION_ERROR', 'Current version integer is required for optimistic locking.', 400);
  }
  if (body.prizeDisplayMode && !VALID_PRIZE_MODES.has(body.prizeDisplayMode)) {
    throw new AppError('VALIDATION_ERROR', 'prizeDisplayMode must be SINGLE_SUMMARY or SPLIT_RANKED.', 400);
  }

  const brochurePdfUrl = assertOptionalCloudinaryUrl(body.brochurePdfUrl, 'brochurePdfUrl');
  const sopPdfUrl = assertOptionalCloudinaryUrl(body.sopPdfUrl, 'sopPdfUrl');
  const whatsappChannelUrl = assertOptionalHttpUrl(body.whatsappChannelUrl, 'whatsappChannelUrl');
  const discordServerUrl = assertOptionalHttpUrl(body.discordServerUrl, 'discordServerUrl');

  const updated = await withTransaction(async (conn) => {
    const [existingRows] = await conn.execute(`SELECT * FROM site_settings WHERE id = 1 FOR UPDATE`);
    if (!existingRows.length) throw new AppError('NOT_FOUND', 'Site settings not initialized.', 404);
    const before = existingRows[0];

    if (before.version !== body.version) {
      throw new AppError('VERSION_CONFLICT', 'Site settings were updated by someone else. Refresh and retry.', 409);
    }

    const next = {
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : before.name,
      tagline: typeof body.tagline === 'string' && body.tagline.trim() ? body.tagline.trim() : before.tagline,
      start_date: typeof body.startDate === 'string' && body.startDate.trim() ? body.startDate.trim() : before.start_date,
      venue: typeof body.venue === 'string' && body.venue.trim() ? body.venue.trim() : before.venue,
      about_text: typeof body.aboutText === 'string' ? body.aboutText : before.about_text,
      brochure_pdf_url: body.brochurePdfUrl !== undefined ? brochurePdfUrl : before.brochure_pdf_url,
      sop_pdf_url: body.sopPdfUrl !== undefined ? sopPdfUrl : before.sop_pdf_url,
      whatsapp_channel_url: body.whatsappChannelUrl !== undefined ? whatsappChannelUrl : before.whatsapp_channel_url,
      discord_server_url: body.discordServerUrl !== undefined ? discordServerUrl : before.discord_server_url,
      registration_open: body.registrationOpen !== undefined ? (body.registrationOpen ? 1 : 0) : before.registration_open,
      registration_deadline: body.registrationDeadline !== undefined ? body.registrationDeadline : before.registration_deadline,
      ppt_submission_open: body.pptSubmissionOpen !== undefined ? (body.pptSubmissionOpen ? 1 : 0) : before.ppt_submission_open,
      ppt_submission_deadline: body.pptSubmissionDeadline !== undefined ? body.pptSubmissionDeadline : before.ppt_submission_deadline,
      min_team_size: Number.isInteger(body.minTeamSize) ? body.minTeamSize : before.min_team_size,
      max_team_size: Number.isInteger(body.maxTeamSize) ? body.maxTeamSize : before.max_team_size,
      contact_email: typeof body.contactEmail === 'string' && body.contactEmail.trim() ? body.contactEmail.trim() : before.contact_email,
      socials_json: Array.isArray(body.socials) ? JSON.stringify(body.socials) : JSON.stringify(parseJsonField(before.socials_json, [])),
      college_follow_handles_json: Array.isArray(body.collegeFollowHandles)
        ? JSON.stringify(body.collegeFollowHandles)
        : JSON.stringify(parseJsonField(before.college_follow_handles_json, [])),
      developers_json: Array.isArray(body.developers) ? JSON.stringify(body.developers) : JSON.stringify(parseJsonField(before.developers_json, [])),
      prize_display_mode: body.prizeDisplayMode || before.prize_display_mode,
      prize_summary_headline: typeof body.prizeSummaryHeadline === 'string' ? body.prizeSummaryHeadline.trim() : before.prize_summary_headline,
      prize_summary_subtext: body.prizeSummarySubtext !== undefined ? body.prizeSummarySubtext : before.prize_summary_subtext,
    };

    await conn.execute(
      `UPDATE site_settings
       SET name = ?, tagline = ?, start_date = ?, venue = ?, about_text = ?,
           brochure_pdf_url = ?, sop_pdf_url = ?, whatsapp_channel_url = ?, discord_server_url = ?,
           registration_open = ?, registration_deadline = ?,
           ppt_submission_open = ?, ppt_submission_deadline = ?,
           min_team_size = ?, max_team_size = ?, contact_email = ?,
           socials_json = ?, college_follow_handles_json = ?, developers_json = ?,
           prize_display_mode = ?, prize_summary_headline = ?, prize_summary_subtext = ?,
           version = version + 1, updated_by = ?
       WHERE id = 1`,
      [
        next.name, next.tagline, next.start_date, next.venue, next.about_text,
        next.brochure_pdf_url, next.sop_pdf_url, next.whatsapp_channel_url, next.discord_server_url,
        next.registration_open, next.registration_deadline,
        next.ppt_submission_open, next.ppt_submission_deadline,
        next.min_team_size, next.max_team_size, next.contact_email,
        next.socials_json, next.college_follow_handles_json, next.developers_json,
        next.prize_display_mode, next.prize_summary_headline, next.prize_summary_subtext,
        req.user.id,
      ]
    );

    const nextVersion = before.version + 1;
    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action: 'UPDATE',
      entityId: 1,
      beforeSnapshot: { version: before.version, name: before.name, prizeDisplayMode: before.prize_display_mode },
      afterSnapshot: { version: nextVersion, name: next.name, prizeDisplayMode: next.prize_display_mode },
    });

    return { version: nextVersion };
  });

  return sendOk(res, updated);
}

// --- 1B. MODULAR CHAPTER LOGOS (IEEE & GDG) ---

export async function handleGetChapterLogos(req, res) {
  const rows = await query(`SELECT ieee_logo_url, gdg_logo_url FROM site_settings WHERE id = 1 LIMIT 1`);
  const r = rows[0] || {};
  return sendOk(res, {
    ieeeLogoUrl: r.ieee_logo_url || null,
    gdgLogoUrl: r.gdg_logo_url || null,
  });
}

export async function handleUpdateChapterLogos(req, res) {
  const body = await readJsonBody(req);
  const ieeeLogoUrl =
    body.ieeeLogoUrl !== undefined
      ? assertOptionalHttpUrl(body.ieeeLogoUrl, 'ieeeLogoUrl')
      : undefined;
  const gdgLogoUrl =
    body.gdgLogoUrl !== undefined
      ? assertOptionalHttpUrl(body.gdgLogoUrl, 'gdgLogoUrl')
      : undefined;

  const updated = await withTransaction(async (conn) => {
    const [existingRows] = await conn.execute(
      `SELECT ieee_logo_url, gdg_logo_url FROM site_settings WHERE id = 1 FOR UPDATE`
    );
    if (!existingRows.length) throw new AppError('NOT_FOUND', 'Site settings not initialized.', 404);
    const before = existingRows[0];

    const nextIeee = ieeeLogoUrl !== undefined ? ieeeLogoUrl : before.ieee_logo_url;
    const nextGdg = gdgLogoUrl !== undefined ? gdgLogoUrl : before.gdg_logo_url;

    await conn.execute(
      `UPDATE site_settings
       SET ieee_logo_url = ?, gdg_logo_url = ?, updated_by = ?
       WHERE id = 1`,
      [nextIeee, nextGdg, req.user.id]
    );

    await logAdminAudit(conn, req, {
      sectionKey: 'organisers',
      action: 'UPDATE_CHAPTER_LOGOS',
      entityId: 1,
      beforeSnapshot: { ieeeLogoUrl: before.ieee_logo_url || null, gdgLogoUrl: before.gdg_logo_url || null },
      afterSnapshot: { ieeeLogoUrl: nextIeee || null, gdgLogoUrl: nextGdg || null },
    });

    return { ieeeLogoUrl: nextIeee || null, gdgLogoUrl: nextGdg || null };
  });

  return sendOk(res, updated);
}

// --- 2. HOW TO REACH ---

export async function handleGetHowToReach(req, res) {
  const rows = await query(`SELECT * FROM how_to_reach WHERE id = 1 LIMIT 1`);
  if (!rows.length) throw new AppError('NOT_FOUND', 'How to reach document not initialized.', 404);
  const r = rows[0];
  return sendOk(res, {
    collegeName: r.college_name,
    addressLine: r.address_line,
    googleMapsUrl: r.google_maps_url,
    embedMapUrl: r.embed_map_url,
    latitude: r.latitude,
    longitude: r.longitude,
    campusMapImageUrl: r.campus_map_image_url,
    landmarks: parseJsonField(r.landmarks_json, []),
    routes: parseJsonField(r.routes_json, []),
    helplineNote: r.helpline_note,
    version: r.version,
    updatedAt: r.updated_at,
  });
}

export async function handleUpdateHowToReach(req, res) {
  const body = await readJsonBody(req);
  if (!Number.isInteger(body.version) || body.version < 1) {
    throw new AppError('VALIDATION_ERROR', 'Current version integer is required.', 400);
  }

  const campusMapImageUrl = assertOptionalCloudinaryUrl(body.campusMapImageUrl, 'campusMapImageUrl');
  const googleMapsUrl = body.googleMapsUrl !== undefined ? assertOptionalHttpUrl(body.googleMapsUrl, 'googleMapsUrl') : undefined;
  const embedMapUrl = body.embedMapUrl !== undefined ? assertOptionalHttpUrl(body.embedMapUrl, 'embedMapUrl') : undefined;

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM how_to_reach WHERE id = 1 FOR UPDATE`);
    if (!rows.length) throw new AppError('NOT_FOUND', 'How to reach document not initialized.', 404);
    const before = rows[0];

    if (before.version !== body.version) {
      throw new AppError('VERSION_CONFLICT', 'How to reach was updated by someone else. Refresh and retry.', 409);
    }

    await conn.execute(
      `UPDATE how_to_reach
       SET college_name = ?, address_line = ?, google_maps_url = ?, embed_map_url = ?,
           latitude = ?, longitude = ?, campus_map_image_url = ?,
           landmarks_json = ?, routes_json = ?, helpline_note = ?,
           version = version + 1, updated_by = ?
       WHERE id = 1`,
      [
        typeof body.collegeName === 'string' && body.collegeName.trim() ? body.collegeName.trim() : before.college_name,
        typeof body.addressLine === 'string' ? body.addressLine.trim() : before.address_line,
        googleMapsUrl ?? before.google_maps_url,
        embedMapUrl !== undefined ? embedMapUrl : before.embed_map_url,
        body.latitude !== undefined ? body.latitude : before.latitude,
        body.longitude !== undefined ? body.longitude : before.longitude,
        body.campusMapImageUrl !== undefined ? campusMapImageUrl : before.campus_map_image_url,
        Array.isArray(body.landmarks) ? JSON.stringify(body.landmarks) : JSON.stringify(parseJsonField(before.landmarks_json, [])),
        Array.isArray(body.routes) ? JSON.stringify(body.routes) : JSON.stringify(parseJsonField(before.routes_json, [])),
        body.helplineNote !== undefined ? body.helplineNote : before.helpline_note,
        req.user.id,
      ]
    );

    const nextVersion = before.version + 1;
    await logAdminAudit(conn, req, {
      sectionKey: 'how_to_reach',
      action: 'UPDATE',
      entityId: 1,
      beforeSnapshot: { version: before.version },
      afterSnapshot: { version: nextVersion },
    });

    return { version: nextVersion };
  });

  return sendOk(res, updated);
}

// --- 3. TERMS & CONDITIONS ---

export async function handleGetTerms(req, res) {
  const rows = await query(`SELECT * FROM terms_documents WHERE id = 1 LIMIT 1`);
  if (!rows.length) throw new AppError('NOT_FOUND', 'Terms document not initialized.', 404);
  const r = rows[0];
  return sendOk(res, {
    title: r.title,
    docVersion: r.doc_version,
    effectiveDate: r.effective_date,
    bodyText: r.body_text,
    requireAcceptanceOnRegister: Boolean(r.require_acceptance_on_register),
    version: r.version,
    updatedAt: r.updated_at,
  });
}

export async function handleUpdateTerms(req, res) {
  const body = await readJsonBody(req);
  if (!Number.isInteger(body.version) || body.version < 1) {
    throw new AppError('VALIDATION_ERROR', 'Current version integer is required.', 400);
  }

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM terms_documents WHERE id = 1 FOR UPDATE`);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Terms document not initialized.', 404);
    const before = rows[0];

    if (before.version !== body.version) {
      throw new AppError('VERSION_CONFLICT', 'Terms document was updated by someone else. Refresh and retry.', 409);
    }

    const nextDocVersion = typeof body.docVersion === 'string' && body.docVersion.trim() ? body.docVersion.trim() : before.doc_version;

    await conn.execute(
      `UPDATE terms_documents
       SET title = ?, doc_version = ?, effective_date = ?, body_text = ?,
           require_acceptance_on_register = ?, version = version + 1, updated_by = ?
       WHERE id = 1`,
      [
        typeof body.title === 'string' && body.title.trim() ? body.title.trim() : before.title,
        nextDocVersion,
        body.effectiveDate || before.effective_date,
        typeof body.bodyText === 'string' ? body.bodyText : before.body_text,
        body.requireAcceptanceOnRegister !== undefined ? (body.requireAcceptanceOnRegister ? 1 : 0) : before.require_acceptance_on_register,
        req.user.id,
      ]
    );

    const nextVersion = before.version + 1;
    await logAdminAudit(conn, req, {
      sectionKey: 'terms',
      action: 'UPDATE',
      entityId: 1,
      beforeSnapshot: { version: before.version, docVersion: before.doc_version },
      afterSnapshot: { version: nextVersion, docVersion: nextDocVersion },
    });

    return { version: nextVersion, docVersion: nextDocVersion };
  });

  return sendOk(res, updated);
}