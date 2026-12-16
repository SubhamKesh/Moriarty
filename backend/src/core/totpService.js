import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;

/**
 * Encode a Buffer into RFC 4648 Base32 (no padding).
 * @param {Buffer} buffer
 * @returns {string}
 */
export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

/**
 * Decode an RFC 4648 Base32 string into a Buffer.
 * @param {string} input
 * @returns {Buffer}
 */
export function base32Decode(input) {
  const cleaned = String(input || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) {
      throw new Error(`Invalid Base32 character: ${cleaned[i]}`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Generate a cryptographically secure Base32 TOTP secret (160 bits = 32 Base32 chars).
 * @param {number} [byteLength=20]
 * @returns {string}
 */
export function generateTotpSecret(byteLength = 20) {
  return base32Encode(crypto.randomBytes(byteLength));
}

/**
 * Compute current RFC 6238 time step.
 * @param {number} [timestampMs=Date.now()]
 * @param {number} [periodSec=TOTP_PERIOD_SECONDS]
 * @returns {number}
 */
export function getTotpTimeStep(timestampMs = Date.now(), periodSec = TOTP_PERIOD_SECONDS) {
  return Math.floor(timestampMs / 1000 / periodSec);
}

/**
 * Generate a 6-digit RFC 6238 HMAC-SHA1 TOTP code for a specific time step.
 * @param {string} base32Secret
 * @param {number} [step=getTotpTimeStep()]
 * @returns {string}
 */
export function generateTotpCode(base32Secret, step = getTotpTimeStep()) {
  const key = base32Decode(base32Secret);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));

  const hmac = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, '0');
}

/**
 * Verify a 6-digit TOTP code with ±1 step (±30s) clock skew tolerance
 * and strict replay protection via lastUsedStep.
 *
 * @param {string} base32Secret
 * @param {string} code
 * @param {{ lastUsedStep?: number | null, window?: number, timestampMs?: number }} [options]
 * @returns {{ valid: boolean, step?: number, reason?: 'INVALID_FORMAT' | 'REPLAY_DETECTED' | 'MISMATCH' }}
 */
export function verifyTotpCode(
  base32Secret,
  code,
  { lastUsedStep = null, window = 1, timestampMs = Date.now() } = {}
) {
  const normalized = String(code || '').trim();
  if (!/^\d{6}$/.test(normalized)) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const currentStep = getTotpTimeStep(timestampMs);
  const submittedBuf = Buffer.from(normalized, 'utf8');

  for (let delta = -window; delta <= window; delta += 1) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) continue;

    const expected = generateTotpCode(base32Secret, candidateStep);
    const expectedBuf = Buffer.from(expected, 'utf8');

    if (crypto.timingSafeEqual(submittedBuf, expectedBuf)) {
      if (lastUsedStep !== null && lastUsedStep !== undefined && candidateStep <= Number(lastUsedStep)) {
        return { valid: false, step: candidateStep, reason: 'REPLAY_DETECTED' };
      }
      return { valid: true, step: candidateStep };
    }
  }

  return { valid: false, reason: 'MISMATCH' };
}

function getEncryptionKey() {
  const hex = (process.env.TOTP_ENCRYPTION_KEY || '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('TOTP_ENCRYPTION_KEY must be a 64-character hex string (32 bytes for AES-256-GCM).');
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypt a Base32 TOTP secret using AES-256-GCM.
 * Format: v1:<ivHex>:<authTagHex>:<ciphertextHex>
 * @param {string} plainSecret
 * @returns {string}
 */
export function encryptTotpSecret(plainSecret) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainSecret, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

/**
 * Decrypt an AES-256-GCM encrypted TOTP secret.
 * @param {string} encryptedValue
 * @returns {string}
 */
export function decryptTotpSecret(encryptedValue) {
  const parts = String(encryptedValue || '').split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Malformed encrypted TOTP secret.');
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}

/**
 * Build an otpauth:// URI compatible with Google Authenticator, Authy, and 1Password.
 * @param {{ email: string, secret: string, issuer?: string }} params
 * @returns {string}
 */
export function buildOtpauthUri({ email, secret, issuer }) {
  const resolvedIssuer = (issuer || process.env.TOTP_ISSUER || 'MoriartyHackathon').trim();
  const label = `${encodeURIComponent(resolvedIssuer)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({
    secret,
    issuer: resolvedIssuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

// ============================================================================
// Pure-JS ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level L, Versions 1-10)
// Produces a scannable SVG data URI for <img src={qrSvg} /> with zero dependencies.
// ============================================================================

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j += 1) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

// Version specs for ECC Level L (versions 1..10):
// [totalCodewords, ecPerBlock, blocksG1, dataPerG1, blocksG2, dataPerG2, alignmentCenters]
const QR_VERSION_L = {
  1: [26, 7, 1, 19, 0, 0, []],
  2: [44, 10, 1, 34, 0, 0, [6, 18]],
  3: [70, 15, 1, 55, 0, 0, [6, 22]],
  4: [100, 20, 1, 80, 0, 0, [6, 26]],
  5: [134, 26, 1, 108, 0, 0, [6, 30]],
  6: [172, 18, 2, 68, 0, 0, [6, 34]],
  7: [196, 20, 2, 78, 0, 0, [6, 22, 38]],
  8: [242, 24, 2, 97, 0, 0, [6, 24, 42]],
  9: [292, 30, 2, 116, 0, 0, [6, 26, 46]],
  10: [346, 18, 2, 68, 2, 69, [6, 28, 50]],
};

function selectQrVersion(byteLen) {
  for (let v = 1; v <= 10; v += 1) {
    const [, , b1, d1, b2, d2] = QR_VERSION_L[v];
    const dataCapBytes = b1 * d1 + b2 * d2;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= dataCapBytes * 8) return v;
  }
  throw new Error('QR payload exceeds supported version 10 capacity.');
}

function encodeQrMatrix(text) {
  const bytes = Buffer.from(text, 'utf8');
  const version = selectQrVersion(bytes.length);
  const [, ecPerBlock, b1, d1, b2, d2, alignCenters] = QR_VERSION_L[version];
  const totalDataBytes = b1 * d1 + b2 * d2;
  const size = version * 4 + 17;

  // Build data bit stream (Byte mode = 0100)
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  // Terminator (up to 4 zero bits)
  const maxBits = totalDataBytes * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  // Convert to bytes and add pad codewords (0xEC, 0x11)
  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    dataCodewords.push(b);
  }
  let padToggle = 0;
  while (dataCodewords.length < totalDataBytes) {
    dataCodewords.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  // Split into blocks & compute Reed-Solomon EC codewords
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < b1; i += 1) {
    const block = dataCodewords.slice(offset, offset + d1);
    offset += d1;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, ecPerBlock));
  }
  for (let i = 0; i < b2; i += 1) {
    const block = dataCodewords.slice(offset, offset + d2);
    offset += d2;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, ecPerBlock));
  }

  // Interleave data and EC codewords
  const finalCodewords = [];
  const maxDataLen = Math.max(d1, d2);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalCodewords.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const blk of ecBlocks) {
      finalCodewords.push(blk[i]);
    }
  }

  // Initialize matrix & function-module map
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inInner));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns (skip only the 3 finder corners, not timing patterns)
  const lastAlign = alignCenters[alignCenters.length - 1];
  for (const r of alignCenters) {
    for (const c of alignCenters) {
      if (
        (r === 6 && c === 6) ||
        (r === 6 && c === lastAlign) ||
        (r === lastAlign && c === 6)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setFunc(8, size - 1 - i, false);
    setFunc(size - 1 - i, 8, false);
  }

  // Version info (versions 7..10)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const vBits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const bit = ((vBits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in zigzag columns (mask pattern 0: (r + c) % 2 === 0)
  const maskId = 0;
  let bitIndex = 0;
  const totalBits = finalCodewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIndex < totalBits) {
          bit = (finalCodewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
          bitIndex += 1;
        }
        const invert = (r + c) % 2 === 0 ? 1 : 0;
        modules[r][c] = bit ^ invert;
      }
    }
    upward = !upward;
  }

  // Write format info for ECC Level L (01) + mask 0 (000) -> data = 0b01000
  const formatData = (0b01 << 3) | maskId;
  let rem = formatData;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const formatBits = ((formatData << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i += 1) setFunc(8, i, ((formatBits >>> (14 - i)) & 1) === 1);
  setFunc(8, 7, ((formatBits >>> 8) & 1) === 1);
  setFunc(8, 8, ((formatBits >>> 7) & 1) === 1);
  setFunc(7, 8, ((formatBits >>> 6) & 1) === 1);
  for (let i = 9; i < 15; i += 1) setFunc(14 - i, 8, ((formatBits >>> (14 - i)) & 1) === 1);

  for (let i = 0; i < 7; i += 1) {
    setFunc(size - 1 - i, 8, ((formatBits >>> (14 - i)) & 1) === 1);
  }
  for (let i = 7; i < 15; i += 1) {
    setFunc(8, size - 15 + i, ((formatBits >>> (14 - i)) & 1) === 1);
  }

  return modules;
}

/**
 * Generate a scannable SVG data URI ("data:image/svg+xml;base64,...") for any text (e.g. otpauth:// URI).
 * Ready for direct use in <img src={qrSvg} /> on the frontend.
 * @param {string} text
 * @returns {string}
 */
export function generateQrDataUri(text) {
  const matrix = encodeQrMatrix(text);
  const size = matrix.length;
  const quietZone = 4;
  const total = size + quietZone * 2;

  let pathData = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c]) {
        pathData += `M${c + quietZone},${r + quietZone}h1v1h-1z`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${pathData}" fill="#000000"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}
