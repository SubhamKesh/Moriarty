import zlib from 'node:zlib';
import { AppError } from './http.js';

const FETCH_TIMEOUT_MS = 12_000;
const MAX_CONCURRENT_INSPECTIONS = 3;
const MAX_QUEUE_LENGTH = 15;
const MAX_PDF_OBJSTM_TO_INFLATE = 20;
const MAX_INFLATE_OUTPUT_BYTES = 2 * 1024 * 1024; // 2 MB cap per stream to prevent zip/flate bombs

let activeInspections = 0;
const waitQueue = [];

function acquireInspectionSlot() {
  if (activeInspections < MAX_CONCURRENT_INSPECTIONS) {
    activeInspections += 1;
    return Promise.resolve();
  }
  if (waitQueue.length >= MAX_QUEUE_LENGTH) {
    throw new AppError(
      'SERVER_BUSY',
      'Too many presentations are being verified right now. Please try again in a few seconds.',
      503
    );
  }
  return new Promise((resolve) => {
    waitQueue.push(resolve);
  });
}

function releaseInspectionSlot() {
  const next = waitQueue.shift();
  if (next) {
    next();
  } else {
    activeInspections = Math.max(0, activeInspections - 1);
  }
}

/**
 * Download a presentation file from Cloudinary with strict timeout and byte-size cap.
 */
async function fetchPresentationBuffer(fileUrl, maxBytes) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(fileUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError(
        'PPT_FETCH_FAILED',
        'Could not retrieve the uploaded presentation for page verification. Please try uploading again.',
        502
      );
    }

    const declaredLen = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
      controller.abort();
      throw new AppError(
        'FILE_TOO_LARGE',
        `Presentation exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
        400
      );
    }

    if (!response.body) {
      throw new AppError('PPT_FETCH_FAILED', 'Uploaded presentation response was empty.', 502);
    }

    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel errors
        }
        throw new AppError(
          'FILE_TOO_LARGE',
          `Presentation exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
          400
        );
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }

    if (totalBytes === 0) {
      throw new AppError('INVALID_FILE_TYPE', 'The uploaded presentation file is empty.', 400);
    }

    return {
      buffer: Buffer.concat(chunks, totalBytes),
      byteLength: totalBytes,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === 'AbortError') {
      throw new AppError(
        'PPT_VERIFY_TIMEOUT',
        'Presentation verification timed out. Please try submitting again.',
        504
      );
    }
    throw new AppError(
      'PPT_FETCH_FAILED',
      'Could not verify the uploaded presentation file. Please try again.',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Count slides in a .pptx (OOXML ZIP) by reading only the ZIP Central Directory.
 * Zero decompression, sub-millisecond, immune to zip bombs.
 */
export function countPptxSlides(buffer) {
  if (buffer.length < 22) return null;
  // ZIP local file header (PK\x03\x04) or empty archive (PK\x05\x06)
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) return null;

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (cdOffset + cdSize > buffer.length) return null;

  const slides = new Set();
  let pos = cdOffset;
  const end = cdOffset + cdSize;
  let hasPptStructure = false;

  while (pos + 46 <= end) {
    if (
      buffer[pos] !== 0x50 ||
      buffer[pos + 1] !== 0x4b ||
      buffer[pos + 2] !== 0x01 ||
      buffer[pos + 3] !== 0x02
    ) {
      break;
    }
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const nameStart = pos + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > end) break;

    const entryName = buffer.toString('utf8', nameStart, nameEnd);
    if (entryName.startsWith('ppt/')) hasPptStructure = true;
    if (/^ppt\/slides\/slide\d+\.xml$/i.test(entryName)) {
      slides.add(entryName.toLowerCase());
    }

    pos = nameEnd + extraLen + commentLen;
  }

  if (!hasPptStructure) return null;
  return slides.size;
}

/**
 * Extract /Type /Pages -> /Count values and leaf /Type /Page count from a PDF text slice.
 */
function scanPdfTextForPageCounts(text) {
  let maxPagesCount = 0;
  let leafPageCount = 0;

  // Find /Type /Pages dictionaries and read their /Count within the enclosing dictionary
  const pagesTypeRe = /\/Type\s*\/Pages\b/g;
  let match;
  while ((match = pagesTypeRe.exec(text)) !== null) {
    const start = Math.max(0, match.index - 400);
    const end = Math.min(text.length, match.index + 600);
    const dictStart = text.lastIndexOf('<<', match.index);
    const dictEnd = text.indexOf('>>', match.index);
    const slice = text.slice(
      dictStart >= start ? dictStart : start,
      dictEnd !== -1 && dictEnd <= end ? dictEnd + 2 : end
    );
    const countMatch = /\/Count\s+(\d+)\b/.exec(slice);
    if (countMatch) {
      const n = Number(countMatch[1]);
      if (Number.isInteger(n) && n > maxPagesCount) {
        maxPagesCount = n;
      }
    }
  }

  // Count leaf /Type /Page objects (not /Pages)
  const leafRe = /\/Type\s*\/Page\b(?!s)/g;
  while (leafRe.exec(text) !== null) {
    leafPageCount += 1;
  }

  return { maxPagesCount, leafPageCount };
}

/**
 * Try resolving the latest /Root -> /Pages -> /Count directly (handles incremental updates).
 */
function resolvePdfRootPagesCount(text) {
  let lastRootRef = null;
  const rootRe = /\/Root\s+(\d+)\s+(\d+)\s+R\b/g;
  let m;
  while ((m = rootRe.exec(text)) !== null) {
    lastRootRef = `${m[1]} ${m[2]}`;
  }
  if (!lastRootRef) return null;

  const catalogRe = new RegExp(`(?:^|[\\r\\n\\s])${lastRootRef}\\s+obj\\b([\\s\\S]{0,1200}?)endobj`, 'g');
  let catalogBody = null;
  while ((m = catalogRe.exec(text)) !== null) {
    catalogBody = m[1];
  }
  if (!catalogBody) return null;

  const pagesRefMatch = /\/Pages\s+(\d+)\s+(\d+)\s+R\b/.exec(catalogBody);
  if (!pagesRefMatch) return null;

  const pagesRef = `${pagesRefMatch[1]} ${pagesRefMatch[2]}`;
  const pagesObjRe = new RegExp(`(?:^|[\\r\\n\\s])${pagesRef}\\s+obj\\b([\\s\\S]{0,2000}?)endobj`, 'g');
  let pagesBody = null;
  while ((m = pagesObjRe.exec(text)) !== null) {
    pagesBody = m[1];
  }
  if (!pagesBody) return null;

  const countMatch = /\/Count\s+(\d+)\b/.exec(pagesBody);
  if (!countMatch) return null;
  const count = Number(countMatch[1]);
  return Number.isInteger(count) && count > 0 ? count : null;
}

/**
 * Count pages in a .pdf buffer without heavy dependencies or regex backtracking.
 */
export function countPdfPages(buffer) {
  const headerSlice = buffer.toString('latin1', 0, Math.min(buffer.length, 1024));
  if (!headerSlice.includes('%PDF-')) return null;

  const text = buffer.toString('latin1');

  // 1. Exact root catalog -> /Pages -> /Count resolution
  const rootCount = resolvePdfRootPagesCount(text);
  if (rootCount && rootCount > 0) return rootCount;

  // 2. Scan uncompressed /Pages /Count and leaf /Page objects
  const rawScan = scanPdfTextForPageCounts(text);
  if (rawScan.maxPagesCount > 0) return rawScan.maxPagesCount;
  if (rawScan.leafPageCount > 0) return rawScan.leafPageCount;

  // 3. Fallback for PDF 1.5+ compressed object streams (ObjStm) with strict safety caps
  let inflatedCount = 0;
  let objStmMaxPages = 0;
  let objStmLeafPages = 0;
  const objStmRe = /\/Type\s*\/ObjStm\b/g;
  let m;

  while ((m = objStmRe.exec(text)) !== null && inflatedCount < MAX_PDF_OBJSTM_TO_INFLATE) {
    const streamMarkerIdx = text.indexOf('stream', m.index);
    if (streamMarkerIdx === -1 || streamMarkerIdx - m.index > 512) continue;
    let dataStart = streamMarkerIdx + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) dataStart += 1;

    const endStreamIdx = text.indexOf('endstream', dataStart);
    if (endStreamIdx === -1 || endStreamIdx <= dataStart) continue;

    inflatedCount += 1;
    try {
      const compressed = buffer.subarray(dataStart, endStreamIdx);
      const inflated = zlib.inflateSync(compressed, { maxOutputLength: MAX_INFLATE_OUTPUT_BYTES });
      const inflatedText = inflated.toString('latin1');
      const scan = scanPdfTextForPageCounts(inflatedText);
      if (scan.maxPagesCount > objStmMaxPages) objStmMaxPages = scan.maxPagesCount;
      objStmLeafPages += scan.leafPageCount;
    } catch {
      // Skip unreadable or non-Flate streams safely
    }
  }

  if (objStmMaxPages > 0) return objStmMaxPages;
  if (objStmLeafPages > 0) return objStmLeafPages;
  return null;
}

/**
 * Reassemble the "PowerPoint Document" stream from an OLE2 (.ppt) compound binary file.
 */
function extractOle2PowerPointStream(buffer) {
  if (buffer.length < 512) return null;
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  for (let i = 0; i < 8; i += 1) {
    if (buffer[i] !== sig[i]) return null;
  }

  const sectorShift = buffer.readUInt16LE(30);
  const sectorSize = 1 << sectorShift;
  if (sectorSize !== 512 && sectorSize !== 4096) return null;

  const firstDirSector = buffer.readUInt32LE(48);
  const fatSectors = [];
  for (let i = 0; i < 109; i += 1) {
    const sec = buffer.readUInt32LE(76 + i * 4);
    if (sec < 0xfffffffc) fatSectors.push(sec);
  }
  if (!fatSectors.length) return null;

  const sectorOffset = (sec) => (sec + 1) * sectorSize;
  const fatEntriesPerSector = sectorSize / 4;
  const fat = new Int32Array(fatSectors.length * fatEntriesPerSector);
  for (let i = 0; i < fatSectors.length; i += 1) {
    const off = sectorOffset(fatSectors[i]);
    if (off + sectorSize > buffer.length) return null;
    for (let j = 0; j < fatEntriesPerSector; j += 1) {
      fat[i * fatEntriesPerSector + j] = buffer.readInt32LE(off + j * 4);
    }
  }

  const readChain = (startSector, maxBytes) => {
    const chunks = [];
    const visited = new Set();
    let cur = startSector;
    let total = 0;
    while (cur >= 0 && cur < fat.length && !visited.has(cur)) {
      visited.add(cur);
      const off = sectorOffset(cur);
      if (off + sectorSize > buffer.length) break;
      chunks.push(buffer.subarray(off, off + sectorSize));
      total += sectorSize;
      if (maxBytes && total >= maxBytes) break;
      cur = fat[cur];
    }
    const merged = Buffer.concat(chunks);
    return maxBytes ? merged.subarray(0, Math.min(maxBytes, merged.length)) : merged;
  };

  const dirStream = readChain(firstDirSector, 512 * 1024);
  for (let off = 0; off + 128 <= dirStream.length; off += 128) {
    const nameLen = dirStream.readUInt16LE(off + 64);
    if (nameLen < 2 || nameLen > 64) continue;
    const name = dirStream.toString('utf16le', off, off + nameLen - 2);
    if (name === 'PowerPoint Document') {
      const startSec = dirStream.readInt32LE(off + 116);
      const streamSize = dirStream.readUInt32LE(off + 120);
      if (streamSize === 0 || streamSize > buffer.length) return null;
      return readChain(startSec, streamSize);
    }
  }
  return null;
}

/**
 * Count slides in a legacy binary .ppt (OLE2) file.
 */
export function countPptSlides(buffer) {
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (buffer.length < 512) return null;
  for (let i = 0; i < 8; i += 1) {
    if (buffer[i] !== sig[i]) return null;
  }

  const pptStream = extractOle2PowerPointStream(buffer) || buffer;

  // Primary: Walk top-level/container records looking for SlideListWithText (0x0FF0, inst=0)
  // and count RT_SlidePersistAtom (0x03F3, len=20) inside it.
  let bestSlideListCount = 0;
  for (let i = 0; i + 8 <= pptStream.length; i += 1) {
    // Look for SlideListWithText header: ver=0xF, inst=0 => 0x000F, recType=0x0FF0
    if (
      pptStream[i] === 0x0f &&
      pptStream[i + 1] === 0x00 &&
      pptStream[i + 2] === 0xf0 &&
      pptStream[i + 3] === 0x0f
    ) {
      const containerLen = pptStream.readUInt32LE(i + 4);
      if (containerLen === 0 || i + 8 + containerLen > pptStream.length) continue;

      let pos = i + 8;
      const end = pos + containerLen;
      let persistCount = 0;
      while (pos + 8 <= end) {
        const recType = pptStream.readUInt16LE(pos + 2);
        const recLen = pptStream.readUInt32LE(pos + 4);
        if (pos + 8 + recLen > end) break;
        if (recType === 0x03f3 && recLen === 20) {
          persistCount += 1;
        }
        pos += 8 + recLen;
      }
      if (persistCount > bestSlideListCount) {
        bestSlideListCount = persistCount;
      }
    }
  }
  if (bestSlideListCount > 0) return bestSlideListCount;

  // Fallback: Count RT_Slide containers (ver=0xF, inst=0 => 0x000F, recType=0x03EE)
  let slideRecords = 0;
  for (let i = 0; i + 8 <= pptStream.length; i += 1) {
    if (
      pptStream[i] === 0x0f &&
      pptStream[i + 1] === 0x00 &&
      pptStream[i + 2] === 0xee &&
      pptStream[i + 3] === 0x03
    ) {
      const recLen = pptStream.readUInt32LE(i + 4);
      if (recLen > 0 && i + 8 + recLen <= pptStream.length) {
        slideRecords += 1;
        i += 7;
      }
    }
  }
  return slideRecords > 0 ? slideRecords : null;
}

/**
 * Count pages/slides from a Buffer given filename/mimeType.
 */
export function countPresentationPagesFromBuffer(buffer, { fileName = '', mimeType = '' } = {}) {
  const lower = String(fileName || '').trim().toLowerCase();
  const mime = String(mimeType || '').trim().toLowerCase();

  if (lower.endsWith('.pptx') || mime.includes('presentationml')) {
    return countPptxSlides(buffer);
  }
  if (lower.endsWith('.pdf') || mime === 'application/pdf') {
    return countPdfPages(buffer);
  }
  if (lower.endsWith('.ppt') || mime === 'application/vnd.ms-powerpoint') {
    return countPptSlides(buffer);
  }
  return null;
}

/**
 * Fetch and verify presentation file size, format signature, and page/slide count.
 * Enforces concurrency limits and strict memory bounds so the server never lags or crashes.
 */
export async function inspectPresentationFromUrl({
  fileUrl,
  fileName,
  mimeType,
  maxBytes,
  maxPages,
}) {
  await acquireInspectionSlot();
  try {
    const { buffer, byteLength } = await fetchPresentationBuffer(fileUrl, maxBytes);
    const pageCount = countPresentationPagesFromBuffer(buffer, { fileName, mimeType });

    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new AppError(
        'UNREADABLE_PRESENTATION',
        'Could not detect the slide/page count from this file. Please upload a valid, unencrypted .pdf, .ppt, or .pptx presentation.',
        400
      );
    }

    if (pageCount > maxPages) {
      throw new AppError(
        'PAGE_LIMIT_EXCEEDED',
        `Your presentation has ${pageCount} pages/slides, which exceeds the maximum limit of ${maxPages} pages. Please reduce it to ${maxPages} pages or fewer and try again.`,
        400
      );
    }

    return {
      pageCount,
      actualFileSizeBytes: byteLength,
    };
  } finally {
    releaseInspectionSlot();
  }
}
