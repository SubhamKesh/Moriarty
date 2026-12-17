import { api } from "./apiClient";
import { UPLOAD_LIMITS } from "./constants";

export async function compressImageToWebP(file, quality = 0.82, maxDimension = 1920) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }

  const bitmap = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode image."));
        el.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  const srcWidth = bitmap.width;
  const srcHeight = bitmap.height;
  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === "function") bitmap.close();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("WebP compression failed in this browser."))),
      "image/webp",
      quality
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}

async function requestSignature({ scope = "user", purpose, fileName, contentType, sizeBytes }) {
  const payload = {
    purpose,
    fileName,
    mimeType: contentType,
    fileSizeBytes: sizeBytes,
  };
  const primary =
    scope === "superadmin"
      ? "/superadmin/uploads/sign"
      : scope === "admin"
      ? "/admin/uploads/sign"
      : "/user/uploads/sign";
  try {
    return await api.post(primary, payload);
  } catch (err) {
    if (err.status === 404) {
      return api.post("/media/sign-upload", payload);
    }
    throw err;
  }
}

function postToCloudinary(signData, file, onProgress) {
  const uploadUrl =
    signData.uploadUrl ||
    signData.upload_url ||
    `https://api.cloudinary.com/v1_1/${signData.cloudName || signData.cloud_name}/${signData.resourceType || signData.resource_type || "auto"}/upload`;

  const formData = new FormData();
  formData.append("file", file);

  const signedParams = signData.params || signData.uploadParams || {};
  const fields = {
    api_key: signData.apiKey || signData.api_key,
    timestamp: signData.timestamp ?? signedParams.timestamp,
    signature: signData.signature,
    folder: signData.folder ?? signedParams.folder,
    public_id: signData.publicId || signData.public_id || signedParams.public_id,
    upload_preset: signData.uploadPreset || signData.upload_preset || signedParams.upload_preset,
    format: signData.format ?? signedParams.format,
    quality: signData.quality ?? signedParams.quality,
    transformation: signData.transformation ?? signedParams.transformation,
    ...signedParams,
  };

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") {
      formData.append(key, String(value));
    }
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    if (typeof onProgress === "function") {
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
    }
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({
            url: parsed.secure_url || parsed.url,
            publicId: parsed.public_id,
            bytes: parsed.bytes,
            format: parsed.format,
            originalFilename: parsed.original_filename || file.name,
          });
        } else {
          reject(new Error(parsed?.error?.message || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error("Invalid upload response from Cloudinary."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading file to Cloudinary."));
    xhr.send(formData);
  });
}

export async function uploadImageWebP(file, { scope = "user", purpose = "profile_photo", onProgress } = {}) {
  if (!file) throw new Error("No image selected.");
  if (file.size > UPLOAD_LIMITS.MAX_IMAGE_BYTES) {
    throw new Error("Image must be 10 MB or smaller before compression.");
  }
  const webpFile = await compressImageToWebP(file, 0.82);
  const signData = await requestSignature({
    scope,
    purpose,
    fileName: webpFile.name,
    contentType: "image/webp",
    sizeBytes: webpFile.size,
  });
  return postToCloudinary(signData, webpFile, onProgress);
}

export async function uploadPaymentQrPng(file, { track, teamSize, onProgress } = {}) {
  if (!file) throw new Error("Please select a PNG QR code file.");
  if (file.type !== "image/png") {
    throw new Error("Payment QR codes must be lossless PNG files (image/png). Do not upload JPEG or WebP.");
  }
  if (file.size > UPLOAD_LIMITS.MAX_QR_BYTES) {
    throw new Error("Payment QR PNG must be 1 MB or smaller.");
  }
  const signData = await requestSignature({
    scope: "superadmin",
    purpose: "payment_qr",
    fileName: `${track}_${teamSize}_qr.png`,
    contentType: "image/png",
    sizeBytes: file.size,
  });
  return postToCloudinary(signData, file, onProgress);
}

export async function uploadPptFile(file, { declaredPageCount, onProgress } = {}) {
  if (!file) throw new Error("Please select a presentation file (.pdf, .ppt, or .pptx).");
  const lower = file.name.toLowerCase();
  const validExt = lower.endsWith(".pdf") || lower.endsWith(".ppt") || lower.endsWith(".pptx");
  if (!validExt) {
    throw new Error("Only .pdf, .ppt, or .pptx files are accepted for PPT submission.");
  }
  if (file.size > UPLOAD_LIMITS.MAX_PPT_BYTES) {
    throw new Error("PPT file exceeds the 15 MB maximum size limit.");
  }
  const pages = Number(declaredPageCount);
  if (!Number.isInteger(pages) || pages < 1 || pages > UPLOAD_LIMITS.MAX_PPT_PAGES) {
    throw new Error(`Declared page count must be a whole number between 1 and ${UPLOAD_LIMITS.MAX_PPT_PAGES}.`);
  }
  const signData = await requestSignature({
    scope: "user",
    purpose: "ppt_submission",
    fileName: file.name,
    contentType: file.type || "application/octet-stream",
    sizeBytes: file.size,
  });
  return postToCloudinary(signData, file, onProgress);
}

export async function uploadPdfDocument(file, { scope = "admin", purpose = "site_document", onProgress } = {}) {
  if (!file) throw new Error("Please select a PDF file.");
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) throw new Error("Only PDF (.pdf) documents are allowed.");
  if (file.size > UPLOAD_LIMITS.MAX_PDF_BYTES) {
    throw new Error("PDF exceeds the 20 MB maximum size limit.");
  }
  const signData = await requestSignature({
    scope,
    purpose,
    fileName: file.name,
    contentType: "application/pdf",
    sizeBytes: file.size,
  });
  return postToCloudinary(signData, file, onProgress);
}
