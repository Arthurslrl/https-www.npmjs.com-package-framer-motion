/** Réduit l'image avant l'envoi. PNG gardé pour les logos (transparence). */
export async function preparerImage(f: File, max = 1400, png = false): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('Choisis une image PNG, JPEG ou WebP.');
  const i = await createImageBitmap(f).catch(() => { throw new Error('Cette image est illisible.'); });
  const k = Math.min(1, max / Math.max(i.width, i.height));
  const t = document.createElement('canvas');
  t.width = Math.max(1, Math.round(i.width * k));
  t.height = Math.max(1, Math.round(i.height * k));
  t.getContext('2d')!.drawImage(i, 0, 0, t.width, t.height);
  return png ? t.toDataURL('image/png') : t.toDataURL('image/jpeg', 0.86);
}
