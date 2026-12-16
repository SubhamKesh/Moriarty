/**
 * CLI Utility: Orphan & Replaced Cloudinary Media Cleanup
 * Owner: Subham (Phase 1)
 *
 * Usage:
 *   1. Sweep stale PENDING rows from `media_assets` (default: older than 24 hours):
 *        node scripts/cleanup-media.js
 *        node scripts/cleanup-media.js --hours=12 --dry-run
 *
 *   2. Destroy a single Cloudinary asset directly by public_id (no DB required):
 *        node scripts/cleanup-media.js --public-id=moriarty/gallery/abc-123 --resource-type=image
 */

import 'dotenv/config';
import mysql from 'mysql2/promise';
import { generateCloudinarySignature } from '../src/core/cloudinarySign.js';

function parseArgs(argv) {
  const args = {
    hours: 24,
    dryRun: false,
    publicId: null,
    resourceType: 'image',
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg.startsWith('--hours=')) {
      const parsed = Number(arg.slice('--hours='.length));
      if (Number.isFinite(parsed) && parsed >= 0) args.hours = parsed;
    } else if (arg.startsWith('--public-id=')) {
      args.publicId = arg.slice('--public-id='.length).trim();
    } else if (arg.startsWith('--resource-type=')) {
      const rt = arg.slice('--resource-type='.length).trim();
      if (['image', 'raw', 'video'].includes(rt)) args.resourceType = rt;
    }
  }

  return args;
}

/**
 * Calls Cloudinary's signed Destroy API via native fetch.
 */
async function destroyCloudinaryAsset(publicId, resourceType = 'image') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET in .env');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = generateCloudinarySignature(
    { public_id: publicId, timestamp },
    apiSecret
  );

  const form = new URLSearchParams({
    public_id: publicId,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const url = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  const payload = await res.json();
  if (!res.ok) {
    throw new Error(`Cloudinary destroy HTTP ${res.status}: ${JSON.stringify(payload)}`);
  }

  // Cloudinary returns { result: 'ok' } or { result: 'not found' }
  return payload;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));

  // Mode 1: Direct single-asset deletion
  if (args.publicId) {
    if (args.dryRun) {
      console.log(`[DRY RUN] Would destroy ${args.resourceType}:${args.publicId}`);
      return;
    }
    const result = await destroyCloudinaryAsset(args.publicId, args.resourceType);
    console.log(`Destroyed ${args.resourceType}:${args.publicId} ->`, result);
    return;
  }

  // Mode 2: Sweep stale PENDING rows from MySQL `media_assets`
  const sslFlag = String(process.env.DB_SSL || '').trim().toLowerCase();
  const ssl =
    sslFlag === 'true' || sslFlag === '1'
      ? {
          rejectUnauthorized:
            String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').trim().toLowerCase() !== 'false',
        }
      : undefined;

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'moriarty_app',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'moriarty_hackathon',
    timezone: 'Z',
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
    ...(ssl ? { ssl } : {}),
  });

  try {
    const safeHours = Math.max(0, Math.floor(args.hours));
    const [rows] = await conn.execute(
      `
      SELECT id, cloudinary_public_id, resource_type, created_at
      FROM media_assets
      WHERE status = 'PENDING'
        AND created_at < (UTC_TIMESTAMP() - INTERVAL ${safeHours} HOUR)
      ORDER BY created_at ASC
      LIMIT 200
      `
    );

    if (rows.length === 0) {
      console.log(`No stale PENDING media assets older than ${args.hours} hour(s).`);
      return;
    }

    console.log(`Found ${rows.length} stale PENDING asset(s) older than ${args.hours} hour(s).`);

    let deletedCount = 0;
    let failedCount = 0;

    for (const row of rows) {
      if (args.dryRun) {
        console.log(`[DRY RUN] Would delete id=${row.id} (${row.resource_type}:${row.cloudinary_public_id})`);
        continue;
      }

      try {
        const res = await destroyCloudinaryAsset(row.cloudinary_public_id, row.resource_type);
        if (res.result === 'ok' || res.result === 'not found') {
          await conn.execute(
            `UPDATE media_assets SET status = 'DELETED' WHERE id = ?`,
            [row.id]
          );
          deletedCount += 1;
          console.log(`Deleted id=${row.id} (${row.cloudinary_public_id}) -> ${res.result}`);
        } else {
          failedCount += 1;
          console.error(`Unexpected Cloudinary response for id=${row.id}:`, res);
        }
      } catch (err) {
        failedCount += 1;
        console.error(`Failed deleting id=${row.id} (${row.cloudinary_public_id}):`, err.message);
      }
    }

    if (!args.dryRun) {
      console.log(`Cleanup complete: ${deletedCount} deleted, ${failedCount} failed.`);
    }
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('cleanup-media failed:', err.message);
  process.exit(1);
});