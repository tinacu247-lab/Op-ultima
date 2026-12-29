/** Detecta pedidos como "simulá 2 años entrenando" para que el tiempo avance de verdad. */
export function monthsFromText(text: string): number {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const m = t.match(/^\s*(?:quiero\s+)?(?:simul\w*|pasan?|paso|avanz\w*|adelant\w*|salt\w*|entren\w*(?=.*\b(?:durante|por)\b))\D{0,60}?\b(\d{1,3}|un|una|dos|tres|cuatro|cinco)\s+(anos?|mes(?:es)?)\b/);
  if (!m) return 0;
  const words: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };
  const n = words[m[1]] ?? Number(m[1]);
  return Math.min(120, m[2].startsWith('a') ? n * 12 : n);
}
