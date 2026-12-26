// @vitest-environment jsdom
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseRelsMap } from './wordXmlUtils';
import {
  bytesToBase64,
  findZipEntryByPath,
  parseXmlOrThrow,
  readZipEntryBytesLimited,
} from './wordZipUtils';

describe('wordZipUtils', () => {
  it('throws a Vietnamese error on malformed XML', () => {
    expect(() => parseXmlOrThrow('<root><broken>', 'File test')).toThrow(/XML/);
  });

  it('finds zip entries case-insensitively across slashes', async () => {
    const zip = new JSZip();
    zip.file('word\\Media\\Image1.PNG', new Uint8Array([1, 2, 3]));
    const found = findZipEntryByPath(zip, 'word/media/image1.png');
    expect(found).not.toBeNull();
    const bytes = await readZipEntryBytesLimited(found!, 16, 'Ảnh test');
    expect(Array.from(bytes)).toEqual([1, 2, 3]);
    expect(bytesToBase64(bytes)).toBe('AQID');
  });

  it('aborts reading entries exceeding the uncompressed byte limit', async () => {
    const zip = new JSZip();
    zip.file('word/document.xml', 'a'.repeat(1024));
    const loaded = await JSZip.loadAsync(await zip.generateAsync({ type: 'uint8array' }));
    const entry = findZipEntryByPath(loaded, 'word/document.xml')!;
    await expect(readZipEntryBytesLimited(entry, 128, 'Nội dung test')).rejects.toThrow(/quá lớn|giới hạn/);
  });

  it('normalizes valid relationship targets and skips parent path traversal', () => {
    const xml = `
      <Relationships>
        <Relationship Id="rId1" Target="../media/image1.png" />
        <Relationship Id="rId2" Target="media/../../secret.txt" />
      </Relationships>
    `;
    const map = parseRelsMap(xml);
    expect(map.get('rId1')).toBe('media/image1.png');
    expect(map.has('rId2')).toBe(false);
  });
});
