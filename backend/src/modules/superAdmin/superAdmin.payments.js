import { query, withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import { signCloudinaryUpload } from '../../core/cloudinarySign.js';
import {
  assertOptionalCloudinaryUrl,
  logAdminAudit,
  parseJsonField,
  parsePositiveInt,
} from '../adminCms/adminCms.helpers.js';

const VALID_TRACKS = new Set(['HARDWARE', 'SOFTWARE']);
const SUPERADMIN_UPLOAD_PURPOSES = new Set(['payment_qr', 'judge_reference']);

export async function handleSuperAdminUploadSign(req, res) {
  const { purpose, mimeType, fileSizeBytes } = await readJsonBody(req);
  if (!SUPERADMIN_UPLOAD_PURPOSES.has(purpose)) {
    throw new AppError('FORBIDDEN_PURPOSE', 'Use /api/v1/admin/uploads/sign for CMS uploads.', 400);
  }
  const signed = signCloudinaryUpload({ purpose, mimeType, fileSizeBytes });

  const baseUrl = (
    process.env.CLOUDINARY_PUBLIC_BASE_URL || `https://res.cloudinary.com/${signed.cloudName}/`
  ).replace(/\/+$/, '');
  const fullPublicId = `${signed.params.folder}/${signed.params.public_id}`;
  const placeholderUrl = `${baseUrl}/${signed.resourceType}/upload/${fullPublicId}`;

  await query(
    `INSERT INTO media_assets (id, purpose, cloudinary_public_id, public_url, resource_type, mime_type, file_size_bytes, status, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [
      signed.assetId,
      purpose,
      fullPublicId,
      placeholderUrl,
      signed.resourceType,
      String(mimeType || '').trim().toLowerCase(),
      Math.floor(Number(fileSizeBytes)),
      req.user.id,
    ]
  );

  return sendOk(res, signed);
}

export async function handleGetPaymentSettings(req, res) {
  const rows = await query(`SELECT * FROM payment_settings WHERE id = 1 LIMIT 1`);
  if (!rows.length) throw new AppError('NOT_FOUND', 'Payment settings not initialized.', 404);
  const r = rows[0];
  return sendOk(res, {
    isPaymentRequired: Boolean(r.is_payment_required),
    portalEnabled: Boolean(r.is_payment_required),
    hardwareFeePerPersonInr: r.hardware_fee_per_person_inr,
    hardwareFee: r.hardware_fee_per_person_inr,
    softwareFeePerPersonInr: r.software_fee_per_person_inr,
    softwareFee: r.software_fee_per_person_inr,
    upiId: r.upi_id || '',
    payeeName: r.payee_name || 'Moriarty Hackathon',
    confirmationEtaText: r.confirmation_eta_text,
    confirmationEta: r.confirmation_eta_text,
    instructionsText: r.instructions_text,
    refundPolicyNote: r.refund_policy_note,
    extraConfig: parseJsonField(r.extra_config_json, {}),
    version: r.version,
    updatedAt: r.updated_at,
  });
}

export async function handleUpdatePaymentSettings(req, res) {
  const b = await readJsonBody(req);

  const upiId = b.upiId !== undefined ? String(b.upiId || '').trim() : undefined;
  if (upiId && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/.test(upiId)) {
    throw new AppError('VALIDATION_ERROR', 'Invalid UPI ID format (expected e.g. name@bank).', 400);
  }

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(`SELECT * FROM payment_settings WHERE id = 1 FOR UPDATE`);
    if (!rows.length) throw new AppError('NOT_FOUND', 'Payment settings not initialized.', 404);
    const prev = rows[0];

    if (b.version !== undefined && prev.version !== b.version) {
      throw new AppError('VERSION_CONFLICT', 'Payment settings changed. Refresh and retry.', 409);
    }

    const rawHw = b.hardwareFeePerPersonInr ?? b.hardwareFee;
    const rawSw = b.softwareFeePerPersonInr ?? b.softwareFee;
    const hwFee = Number.isInteger(Number(rawHw)) && Number(rawHw) >= 0 ? Number(rawHw) : prev.hardware_fee_per_person_inr;
    const swFee = Number.isInteger(Number(rawSw)) && Number(rawSw) >= 0 ? Number(rawSw) : prev.software_fee_per_person_inr;
    const isReq = b.isPaymentRequired ?? b.portalEnabled;
    const eta = b.confirmationEtaText ?? b.confirmationEta;
    const nextUpiId = upiId !== undefined ? (upiId || null) : prev.upi_id;
    const nextPayeeName = b.payeeName !== undefined ? (String(b.payeeName || '').trim() || 'Moriarty Hackathon') : prev.payee_name;

    await conn.execute(
      `UPDATE payment_settings
       SET is_payment_required = ?, hardware_fee_per_person_inr = ?, software_fee_per_person_inr = ?,
           upi_id = ?, payee_name = ?,
           confirmation_eta_text = ?, instructions_text = ?, refund_policy_note = ?,
           extra_config_json = ?, version = version + 1, updated_by = ?
       WHERE id = 1`,
      [
        isReq !== undefined ? (isReq ? 1 : 0) : prev.is_payment_required,
        hwFee,
        swFee,
        nextUpiId,
        nextPayeeName,
        typeof eta === 'string' && eta.trim() ? eta.trim() : prev.confirmation_eta_text,
        typeof b.instructionsText === 'string' ? b.instructionsText : prev.instructions_text,
        b.refundPolicyNote !== undefined ? b.refundPolicyNote : prev.refund_policy_note,
        b.extraConfig !== undefined ? JSON.stringify(b.extraConfig) : JSON.stringify(parseJsonField(prev.extra_config_json, {})),
        req.user.id,
      ]
    );

    const nextVersion = prev.version + 1;
    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'UPDATE_PAYMENT_SETTINGS',
      entityId: 1,
      beforeSnapshot: { hwFee: prev.hardware_fee_per_person_inr, swFee: prev.software_fee_per_person_inr, upiId: prev.upi_id },
      afterSnapshot: { hwFee, swFee, upiId: nextUpiId, version: nextVersion },
    });

    return { version: nextVersion, upiId: nextUpiId, payeeName: nextPayeeName };
  });

  return sendOk(res, updated);
}

export async function handleListPaymentQrs(req, res) {
  const rows = await query(
    `SELECT * FROM payment_qr_codes ORDER BY track ASC, team_size ASC, id ASC`
  );
  return sendOk(res, rows);
}

export async function handleCreatePaymentQr(req, res) {
  const b = await readJsonBody(req);
  const track = typeof b.track === 'string' ? b.track.trim().toUpperCase() : '';
  const teamSize = parsePositiveInt(b.teamSize, 'teamSize');
  const fixedAmountInr = parsePositiveInt(b.fixedAmountInr, 'fixedAmountInr');
  const qrImageUrl = assertOptionalCloudinaryUrl(b.qrImageUrl, 'qrImageUrl');

  if (!VALID_TRACKS.has(track)) throw new AppError('VALIDATION_ERROR', 'track must be HARDWARE or SOFTWARE.', 400);
  if (teamSize < 1 || teamSize > 5) throw new AppError('VALIDATION_ERROR', 'teamSize must be between 1 and 5.', 400);
  if (!b.label?.trim() || !qrImageUrl) throw new AppError('VALIDATION_ERROR', 'label and qrImageUrl are required.', 400);

  const id = await withTransaction(async (conn) => {
    const [r] = await conn.execute(
      `INSERT INTO payment_qr_codes (track, team_size, label, fixed_amount_inr, upi_id, payee_name, qr_image_url, qr_asset_id, is_active, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        track, teamSize, b.label.trim(), fixedAmountInr,
        b.upiId?.trim() || null, b.payeeName?.trim() || null,
        qrImageUrl, b.qrAssetId || null, b.isActive === false ? 0 : 1, req.user.id,
      ]
    );
    await logAdminAudit(conn, req, {
      sectionKey: 'registrations',
      action: 'CREATE_PAYMENT_QR',
      entityId: r.insertId,
      afterSnapshot: { track, teamSize, fixedAmountInr },
    });
    return r.insertId;
  });

  return sendOk(res, { id }, null, 201);
}

export async function handleUpdatePaymentQr(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const b = await readJsonBody(req);
  const existing = await query(`SELECT * FROM payment_qr_codes WHERE id = ? LIMIT 1`, [id]);
  if (!existing.length) throw new AppError('NOT_FOUND', 'Payment QR not found.', 404);
  const prev = existing[0];

  const track = b.track ? b.track.trim().toUpperCase() : prev.track;
  const teamSize = b.teamSize !== undefined ? parsePositiveInt(b.teamSize, 'teamSize') : prev.team_size;
  if (!VALID_TRACKS.has(track)) throw new AppError('VALIDATION_ERROR', 'Invalid track.', 400);
  if (teamSize < 1 || teamSize > 5) throw new AppError('VALIDATION_ERROR', 'teamSize must be 1..5.', 400);

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE payment_qr_codes
       SET track = ?, team_size = ?, label = ?, fixed_amount_inr = ?,
           upi_id = ?, payee_name = ?, qr_image_url = ?, qr_asset_id = ?, is_active = ?
       WHERE id = ?`,
      [
        track,
        teamSize,
        b.label?.trim() || prev.label,
        b.fixedAmountInr !== undefined ? parsePositiveInt(b.fixedAmountInr, 'fixedAmountInr') : prev.fixed_amount_inr,
        b.upiId !== undefined ? (b.upiId?.trim() || null) : prev.upi_id,
        b.payeeName !== undefined ? (b.payeeName?.trim() || null) : prev.payee_name,
        b.qrImageUrl !== undefined ? assertOptionalCloudinaryUrl(b.qrImageUrl, 'qrImageUrl') : prev.qr_image_url,
        b.qrAssetId !== undefined ? b.qrAssetId : prev.qr_asset_id,
        b.isActive !== undefined ? (b.isActive ? 1 : 0) : prev.is_active,
        id,
      ]
    );
    await logAdminAudit(conn, req, { sectionKey: 'registrations', action: 'UPDATE_PAYMENT_QR', entityId: id });
  });

  return sendOk(res, { id });
}

export async function handleDeletePaymentQr(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const existing = await query(`SELECT * FROM payment_qr_codes WHERE id = ? LIMIT 1`, [id]);
  if (!existing.length) throw new AppError('NOT_FOUND', 'Payment QR not found.', 404);

  await withTransaction(async (conn) => {
    await conn.execute(`DELETE FROM payment_qr_codes WHERE id = ?`, [id]);
    await logAdminAudit(conn, req, { sectionKey: 'registrations', action: 'DELETE_PAYMENT_QR', entityId: id });
  });

  return sendOk(res, { deletedId: id });
}