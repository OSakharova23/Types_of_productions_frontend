export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) throw new Error('Invalid embedding dimensions');
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; }
  if (!aa || !bb) throw new Error('Zero embedding');
  return Math.max(-1, Math.min(1, dot / Math.sqrt(aa * bb)));
}
