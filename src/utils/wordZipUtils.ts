import type JSZip from 'jszip';

export const MAX_XML_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_UNCOMPRESSED_BYTES = 5 * 1024 * 1024;

function getReportedUncompressedSize(entry: JSZip.JSZipObject): number | null {
  const internal = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
  const size = internal?.uncompressedSize;
  return typeof size === 'number' && Number.isFinite(size) && size >= 0 ? size : null;
}

interface JSZipStream {
  on(event: 'data', listener: (chunk: Uint8Array) => void): this;
  on(event: 'error', listener: (err: unknown) => void): this;
  on(event: 'end', listener: () => void): this;
  pause(): this;
  resume(): this;
}

type StreamableZipEntry = JSZip.JSZipObject & {
  internalStream(type: 'uint8array'): JSZipStream;
};

/**
 * Streams a zip entry as bytes and aborts immediately if it exceeds `maxBytes`
 * (protects against zip-bombs and spoofed header sizes).
 */
export async function readZipEntryBytesLimited(
  entry: JSZip.JSZipObject,
  maxBytes: number,
  label: string,
): Promise<Uint8Array> {
  const reported = getReportedUncompressedSize(entry);
  if (reported !== null && reported > maxBytes) {
    throw new Error(`${label} quá lớn sau khi giải nén.`);
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  await new Promise<void>((resolve, reject) => {
    const stream = (entry as StreamableZipEntry).internalStream('uint8array');
    stream.on('data', (chunk: Uint8Array) => {
      total += chunk.byteLength;
      if (total > maxBytes) {
        stream.pause();
        reject(new Error(`${label} vượt quá giới hạn dung lượng sau khi giải nén.`));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve());
    stream.resume();
  });
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + step)));
  }
  return btoa(parts.join(''));
}

export function findZipEntryByPath(zip: JSZip, targetPath: string): JSZip.JSZipObject | null {
  const norm = (p: string) => p.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
  const wanted = norm(targetPath);
  const exact = zip.file(targetPath) ?? zip.file(targetPath.replace(/\//g, '\\'));
  if (exact) return exact;
  for (const entry of Object.values(zip.files)) {
    if (!entry.dir && norm(entry.name) === wanted) return entry;
  }
  return null;
}

export function parseXmlOrThrow(xmlText: string, label: string): Document {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error(`${label} bị lỗi định dạng XML, không thể đọc.`);
  }
  return doc;
}
