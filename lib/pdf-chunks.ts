import { PDFDocument } from 'pdf-lib';

export interface PdfChunk {
  index: number;
  startPage: number; // 1-indexed inclusive
  endPage: number; // 1-indexed inclusive
  totalPages: number;
  blob: Blob;
  sizeBytes: number;
}

/**
 * Splits a PDF File in the browser into smaller PDF page chunks using pdf-lib.
 * Avoids sending large base64-encoded JSON payloads through serverless/Worker limits
 * and enables per-chunk progress, retry, and graceful failure recovery.
 */
export async function splitPdfIntoChunks(
  file: File,
  options: { pagesPerChunk?: number; maxChunkBytes?: number } = {},
): Promise<PdfChunk[]> {
  const pagesPerChunk = options.pagesPerChunk ?? 3;
  const maxChunkBytes = options.maxChunkBytes ?? 4 * 1024 * 1024; // 4 MiB conservative default

  const arrayBuffer = await file.arrayBuffer();
  const sourceDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: false });
  const totalPages = sourceDoc.getPageCount();

  if (totalPages === 0) {
    throw new Error('The selected PDF contains no pages.');
  }

  const chunks: PdfChunk[] = [];
  let currentStart = 0;

  while (currentStart < totalPages) {
    let chunkSize = Math.min(pagesPerChunk, totalPages - currentStart);
    let builtBytes: Uint8Array | null = null;

    // Shrink chunk size down to 1 page if needed to stay within maxChunkBytes
    while (chunkSize >= 1) {
      const subDoc = await PDFDocument.create();
      const pageIndices = Array.from({ length: chunkSize }, (_, offset) => currentStart + offset);
      const copiedPages = await subDoc.copyPages(sourceDoc, pageIndices);
      for (const page of copiedPages) {
        subDoc.addPage(page);
      }
      const bytes = await subDoc.save();
      if (bytes.byteLength <= maxChunkBytes || chunkSize === 1) {
        builtBytes = bytes;
        break;
      }
      chunkSize -= 1;
    }

    if (!builtBytes) {
      throw new Error(`Failed to build PDF chunk starting at page ${currentStart + 1}.`);
    }

    if (builtBytes.byteLength > maxChunkBytes) {
      throw new Error(
        `Page ${currentStart + 1} alone is ${(builtBytes.byteLength / 1024 / 1024).toFixed(2)} MB, exceeding the ${(maxChunkBytes / 1024 / 1024).toFixed(1)} MB upload chunk limit. Please compress or lower the PDF DPI and retry.`,
      );
    }

    const blob = new Blob([builtBytes.buffer.slice(builtBytes.byteOffset, builtBytes.byteOffset + builtBytes.byteLength) as ArrayBuffer], {
      type: 'application/pdf',
    });

    chunks.push({
      index: chunks.length,
      startPage: currentStart + 1,
      endPage: currentStart + chunkSize,
      totalPages,
      blob,
      sizeBytes: builtBytes.byteLength,
    });

    currentStart += chunkSize;
  }

  return chunks;
}
