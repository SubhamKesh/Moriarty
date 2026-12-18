import { withTransaction } from '../../core/db.js';
import { AppError, readJsonBody, sendOk } from '../../core/http.js';
import {
  getMaintenanceState,
  invalidateMaintenanceCache,
} from '../../core/maintenanceService.js';
import { logAdminAudit } from '../adminCms/adminCms.helpers.js';

function parseOptionalUtcTimestamp(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(
      'VALIDATION_ERROR',
      'expectedEndAt must be a valid ISO-8601 date/time string or null.',
      400
    );
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

export async function handleGetMaintenance(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
  const state = await getMaintenanceState({ bypassCache: true });
  return sendOk(res, state);
}

export async function handleUpdateMaintenance(req, res) {
  const b = await readJsonBody(req);
  const current = await getMaintenanceState({ bypassCache: true });

  const isEnabled =
    b.isEnabled !== undefined
      ? Boolean(b.isEnabled)
      : b.is_enabled !== undefined
        ? Boolean(b.is_enabled)
        : current.isEnabled;

  const rawTitle = b.title !== undefined ? String(b.title).trim() : current.title;
  if (!rawTitle || rawTitle.length < 2 || rawTitle.length > 160) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Title must be between 2 and 160 characters.',
      400
    );
  }

  const rawMessage =
    b.messageMd !== undefined
      ? String(b.messageMd).trim()
      : b.message_md !== undefined
        ? String(b.message_md).trim()
        : current.messageMd;
  if (!rawMessage || rawMessage.length < 5 || rawMessage.length > 8000) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Maintenance message must be between 5 and 8000 characters.',
      400
    );
  }

  const expectedEndAtSql =
    b.expectedEndAt !== undefined
      ? parseOptionalUtcTimestamp(b.expectedEndAt)
      : b.expected_end_at !== undefined
        ? parseOptionalUtcTimestamp(b.expected_end_at)
        : current.expectedEndAt
          ? parseOptionalUtcTimestamp(current.expectedEndAt)
          : null;

  const showLandingBanner =
    b.showLandingBanner !== undefined
      ? Boolean(b.showLandingBanner)
      : b.show_landing_banner !== undefined
        ? Boolean(b.show_landing_banner)
        : current.showLandingBanner;

  const allowPublicSubpages =
    b.allowPublicSubpages !== undefined
      ? Boolean(b.allowPublicSubpages)
      : b.allow_public_subpages !== undefined
        ? Boolean(b.allow_public_subpages)
        : current.allowPublicSubpages;

  const rawContactNote =
    b.contactNote !== undefined
      ? b.contactNote
      : b.contact_note !== undefined
        ? b.contact_note
        : current.contactNote;
  const contactNote =
    rawContactNote === null || rawContactNote === undefined || String(rawContactNote).trim() === ''
      ? null
      : String(rawContactNote).trim();

  if (contactNote && contactNote.length > 255) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Contact note must be 255 characters or fewer.',
      400
    );
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO maintenance_settings (
         id, is_enabled, title, message_md, expected_end_at,
         show_landing_banner, allow_public_subpages, contact_note, updated_by
       ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         is_enabled = VALUES(is_enabled),
         title = VALUES(title),
         message_md = VALUES(message_md),
         expected_end_at = VALUES(expected_end_at),
         show_landing_banner = VALUES(show_landing_banner),
         allow_public_subpages = VALUES(allow_public_subpages),
         contact_note = VALUES(contact_note),
         updated_by = VALUES(updated_by)`,
      [
        isEnabled ? 1 : 0,
        rawTitle,
        rawMessage,
        expectedEndAtSql,
        showLandingBanner ? 1 : 0,
        allowPublicSubpages ? 1 : 0,
        contactNote,
        req.user.id,
      ]
    );

    const action =
      current.isEnabled !== isEnabled
        ? isEnabled
          ? 'MAINTENANCE_ENABLED'
          : 'MAINTENANCE_DISABLED'
        : 'MAINTENANCE_UPDATED';

    await logAdminAudit(conn, req, {
      sectionKey: 'site_settings',
      action,
      entityId: '1',
      beforeSnapshot: {
        isEnabled: current.isEnabled,
        title: current.title,
        expectedEndAt: current.expectedEndAt,
        showLandingBanner: current.showLandingBanner,
        allowPublicSubpages: current.allowPublicSubpages,
      },
      afterSnapshot: {
        isEnabled,
        title: rawTitle,
        expectedEndAt: expectedEndAtSql,
        showLandingBanner,
        allowPublicSubpages,
      },
    });
  });

  invalidateMaintenanceCache();
  const updated = await getMaintenanceState({ bypassCache: true });

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
  return sendOk(res, updated);
}
