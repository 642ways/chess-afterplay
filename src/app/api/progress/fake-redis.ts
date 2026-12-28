/** A stand-in for the database's HTTP address, for tests: the few commands route.ts uses, in memory. */
export function fakeRedis() {
  const hashes = new Map<string, { v: string; d: string }>();
  const counts = new Map<string, number>();
  const run = (c: string[]): unknown => {
    if (c[0] === "HGET") return hashes.get(c[1])?.v ?? null;
    if (c[0] === "HMGET") return [hashes.get(c[1])?.v ?? null, hashes.get(c[1])?.d ?? null];
    if (c[0] === "DEL") return hashes.delete(c[1]) ? 1 : 0;
    if (c[0] !== "EVAL") throw new Error(c[0]);
    const [, script, , key, a, b] = c;
    if (script.includes("INCR")) return counts.set(key, (counts.get(key) ?? 0) + 1).get(key);
    if ((hashes.get(key)?.v ?? "0") !== a) return 0;
    hashes.set(key, { v: String(Number(a) + 1), d: b });
    return Number(a) + 1;
  };
  return { hashes, counts, answer: (body: string) => Response.json({ result: run((JSON.parse(body) as unknown[]).map(String)) }) };
}
