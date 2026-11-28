// Builds the demo claim in the browser, drawing simple receipt images so the PDF has attachments.

import type { Claim, CostItem } from '../types';
import { DEMO_RECEIPTS, demoClaimBase, type DemoReceipt } from './demoData';
import { hashBlob, newId, saveFile } from './files';
import { formatCents } from './money';
import { prettyDate } from './dates';

async function drawReceipt(r: DemoReceipt): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1000;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 800, 1000);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 34px Helvetica, Arial, sans-serif';
  ctx.fillText(r.vendor, 60, 100);
  ctx.font = '22px Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#555555';
  ctx.fillText('Vancouver, BC', 60, 140);
  ctx.fillText(`Date: ${prettyDate(r.date)}`, 60, 200);
  ctx.fillText("Bill to: Maya's Cafe", 60, 235);
  ctx.strokeStyle = '#cccccc';
  ctx.beginPath();
  ctx.moveTo(60, 270);
  ctx.lineTo(740, 270);
  ctx.stroke();
  ctx.fillStyle = '#111111';
  let y = 320;
  for (const [label, amount] of r.lines) {
    ctx.fillText(label, 60, y);
    ctx.textAlign = 'right';
    ctx.fillText(amount, 740, y);
    ctx.textAlign = 'left';
    y += 48;
  }
  ctx.beginPath();
  ctx.moveTo(60, y);
  ctx.lineTo(740, y);
  ctx.stroke();
  ctx.font = 'bold 30px Helvetica, Arial, sans-serif';
  ctx.fillText('TOTAL', 60, y + 60);
  ctx.textAlign = 'right';
  ctx.fillText(formatCents(r.amountCents), 740, y + 60);
  ctx.textAlign = 'left';
  ctx.font = '18px Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#888888';
  ctx.fillText('DEMO DOCUMENT - fictional business and amounts', 60, 940);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9));
}

export async function buildDemoClaim(): Promise<Claim> {
  const costs: CostItem[] = [];
  for (const r of DEMO_RECEIPTS) {
    const blob = await drawReceipt(r);
    const fileId = newId();
    await saveFile(fileId, { name: r.fileName, type: 'image/jpeg', blob });
    costs.push({
      id: newId(),
      vendor: r.vendor,
      date: r.date,
      amountCents: r.amountCents,
      category: r.category,
      confirmed: true,
      fileId,
      fileName: r.fileName,
      fileType: 'image/jpeg',
      fileHash: await hashBlob(blob),
      aiStatus: 'done',
      confidence: { vendor: 0.98, date: 0.97, amount: 0.99 },
    });
  }
  return { ...demoClaimBase(), costs };
}
