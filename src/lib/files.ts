// Receipts and letters live in the browser's IndexedDB (prototype). Swap for Supabase Storage later.

import { del, get, set } from 'idb-keyval';

export interface StoredFile {
  name: string;
  type: string;
  blob: Blob;
}

const key = (id: string) => `intuition-file:${id}`;

export async function saveFile(id: string, file: StoredFile): Promise<void> {
  await set(key(id), file);
}

export async function loadFile(id: string): Promise<StoredFile | undefined> {
  return get<StoredFile>(key(id));
}

export async function deleteFile(id: string): Promise<void> {
  await del(key(id));
}

export async function hashBlob(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Shrink photos so they store and upload quickly. PDFs are kept as they are. */
export async function compressImage(file: Blob, maxSide = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  return out ?? file;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < buffer.length; i += chunk) {
    binary += String.fromCharCode(...buffer.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function newId(): string {
  return crypto.randomUUID();
}
