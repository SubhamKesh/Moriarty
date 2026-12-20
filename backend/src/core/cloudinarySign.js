import crypto from 'node:crypto';
import { AppError } from './http.js';

const MB = 1024 * 1024;
const STANDARD_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Upload rules matching Section 4 of backend_contract.md.
 * - Photo purposes force WebP compression (format: 'webp', transformation with q_auto).
 * - payment_qr strictly enforces lossless PNG (no WebP compression).
 * - sponsor_logo preserves transparency (PNG, WebP, or SVG).
 * - PPTs and PDFs use resourceType 'raw'.
 */
export const UPLOAD_RULES = Object.freeze({
  profile_image: {
    folder: 'moriarty/profiles',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 2 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'c_limit,w_512,h_512,q_auto',
    }),
  },
  payment_proof: {
    folder: 'moriarty/payment-proofs',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 3 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'q_auto',
    }),
  },
  ppt_submission: {
    folder: 'moriarty/ppts',
    allowedMimes: [
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    maxBytes: 15 * MB,
    getResourceType: () => 'raw',
    getTransformParams: () => ({}),
  },
  payment_qr: {
    folder: 'moriarty/payment-qrs',
    allowedMimes: ['image/png'], // Strictly lossless PNG only
    maxBytes: 1 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'png', // Never WebP-compress payment QR codes
    }),
  },
  developer_photo: {
    folder: 'moriarty/developers',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 2 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'c_limit,w_600,h_600,q_auto',
    }),
  },
  organiser_photo: {
    folder: 'moriarty/organisers',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 2 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'c_limit,w_600,h_600,q_auto',
    }),
  },
  gallery_photo: {
    folder: 'moriarty/gallery',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 4 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'c_limit,w_1920,h_1920,q_auto',
    }),
  },
  theme_photo: {
    folder: 'moriarty/themes',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 3 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'q_auto',
    }),
  },
  timeline_image: {
    folder: 'moriarty/timeline',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 3 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'q_auto',
    }),
  },
  swag_image: {
    folder: 'moriarty/swags',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 3 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'c_limit,w_1200,h_1200,q_auto',
    }),
  },
  collaborator_logo: {
    folder: 'moriarty/collaborators',
    allowedMimes: ['image/png', 'image/webp', 'image/svg+xml', 'image/jpeg'],
    maxBytes: 2 * MB,
    getResourceType: () => 'image',
    getTransformParams: (mimeType) =>
      mimeType === 'image/svg+xml' ? {} : { transformation: 'q_auto' },
  },
  sponsor_logo: {
    folder: 'moriarty/sponsors',
    allowedMimes: ['image/png', 'image/webp', 'image/svg+xml'],
    maxBytes: 1 * MB,
    getResourceType: () => 'image',
    getTransformParams: (mimeType) =>
      mimeType === 'image/svg+xml' ? {} : { transformation: 'q_auto' },
  },
  campus_map: {
    folder: 'moriarty/venue',
    allowedMimes: STANDARD_IMAGE_MIMES,
    maxBytes: 4 * MB,
    getResourceType: () => 'image',
    getTransformParams: () => ({
      format: 'webp',
      transformation: 'q_auto',
    }),
  },
  site_document: {
    folder: 'moriarty/docs',
    allowedMimes: ['application/pdf'],
    maxBytes: 10 * MB,
    getResourceType: () => 'raw',
    getTransformParams: () => ({}),
  },
  notice_attachment: {
    folder: 'moriarty/notices',
    allowedMimes: ['application/pdf', ...STANDARD_IMAGE_MIMES],
    maxBytes: 5 * MB,
    getResourceType: (mimeType) => (mimeType === 'application/pdf' ? 'raw' : 'image'),
    getTransformParams: (mimeType) =>
      mimeType === 'application/pdf' ? {} : { format: 'webp', transformation: 'q_auto' },
  },
  judge_reference: {
    folder: 'moriarty/judge-refs',
    allowedMimes: ['application/pdf', 'image/webp', 'image/png'],
    maxBytes: 10 * MB,
    getResourceType: (mimeType) => (mimeType === 'application/pdf' ? 'raw' : 'image'),
    getTransformParams: (mimeType) =>
      mimeType === 'application/pdf' ? {} : { format: 'webp', transformation: 'q_auto' },
  },
});

/**
 * Computes Cloudinary's SHA-1 signature: SHA1(sorted_key=value_joined_by_& + apiSecret).
 * Ignores undefined/null/empty values automatically.
 */
export function generateCloudinarySignature(params, apiSecret = process.env.CLOUDINARY_API_SECRET) {
  if (!apiSecret) {
      throw new AppError(
        'CLOUDINARY_NOT_CONFIGURED',
        'Missing CLOUDINARY_API_SECRET environment variable',
        500
      );
    }

  const sortedQuery = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${sortedQuery}${apiSecret}`)
    .digest('hex');
}

/**
 * Validates file metadata against purpose rules and returns signed parameters
 * for a direct browser-to-Cloudinary upload.
 */
export function signCloudinaryUpload({ purpose, mimeType, fileSizeBytes }) {
  const rule = UPLOAD_RULES[purpose];
  if (!rule) {
      throw new AppError(
        'INVALID_UPLOAD_PURPOSE',
        `Unsupported upload purpose: ${purpose}`,
        400
      );
    }

  const normalizedMime = String(mimeType || '').trim().toLowerCase();
    if (!rule.allowedMimes.includes(normalizedMime)) {
      throw new AppError(
        'INVALID_FILE_TYPE',
        `Invalid file type "${mimeType}" for ${purpose}. Allowed: ${rule.allowedMimes.join(', ')}`,
        400
      );
    }

  const size = Number(fileSizeBytes);
  if (!Number.isFinite(size) || size <= 0 || size > rule.maxBytes) {
    const maxMb = Math.round((rule.maxBytes / (1024 * 1024)) * 10) / 10;
      throw new AppError(
        'FILE_TOO_LARGE',
        `File size must be between 1 byte and ${maxMb} MB for ${purpose}`,
        400
      );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
      throw new AppError(
        'CLOUDINARY_NOT_CONFIGURED',
        'Cloudinary environment variables are not configured',
        500
      );
    }

  const assetId = crypto.randomUUID();
  const timestamp = Math.floor(Date.now() / 1000);
  const resourceType = rule.getResourceType(normalizedMime);
  const transformParams = rule.getTransformParams(normalizedMime);

  // Every field in paramsToSign MUST be sent by the frontend in the FormData upload
  const paramsToSign = {
    folder: rule.folder,
    public_id: assetId,
    timestamp,
    ...transformParams,
  };

  const signature = generateCloudinarySignature(paramsToSign, apiSecret);
  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;

  return {
    assetId,
    uploadUrl,
    cloudName,
    apiKey,
    resourceType,
    signature,
    params: paramsToSign,
  };
}

/**
 * Verifies that a URL belongs to this project's Cloudinary base URL
 * so endpoints never accept arbitrary external URLs or data: URIs.
 */
export function isValidCloudinaryUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;

  const base = (process.env.CLOUDINARY_PUBLIC_BASE_URL || '').trim();
  if (!base) return false;

  try {
    const parsedUrl = new URL(url.trim());
    const parsedBase = new URL(base);

    if (parsedUrl.protocol !== 'https:') return false;
    if (parsedUrl.origin !== parsedBase.origin) return false;

    const normalizedBasePath = parsedBase.pathname.endsWith('/')
      ? parsedBase.pathname
      : `${parsedBase.pathname}/`;

    return parsedUrl.pathname.startsWith(normalizedBasePath);
  } catch {
    return false;
  }
}