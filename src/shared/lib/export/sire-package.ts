import JSZip from 'jszip';

// SIRE only accepts a .zip containing the .txt, both with the official name.
export async function packSireZip(txtContent: string, baseName: string): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(`${baseName}.txt`, txtContent);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
