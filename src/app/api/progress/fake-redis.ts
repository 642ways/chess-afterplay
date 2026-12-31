/** A stand-in for the database's HTTP address, for tests: the few commands route.ts uses, in memory. */
export function fakeRedis() {
  const hashes = new Map<string, Record<string, string>>();
  const counts = new Map<string, number>();
  const run = ([command, key, ...rest]: string[]): unknown => {
    const hash = hashes.get(key) ?? {};
    if (command === "HGET") return hash[rest[0]] ?? null;
    if (command === "HMGET") return rest.map((f) => hash[f] ?? null);
    if (command === "HKEYS") return Object.keys(hash);
    if (command === "HSET") return hashes.set(key, { ...hash, [rest[0]]: rest[1] }) && 1;
    if (command === "HDEL") return rest.filter((f) => delete hash[f]).length;
    if (command === "EXPIRE") return hashes.has(key) ? 1 : 0;
    if (command === "DEL") return [key, ...rest].filter((k) => hashes.delete(k)).length;
    if (command !== "EVAL") throw new Error(command);
    const [, name, a, b, , at] = rest;
    if (key.includes("INCR")) return counts.set(name, (counts.get(name) ?? 0) + 1).get(name);
    if ((hashes.get(name)?.v ?? "0") !== a) return 0;
    hashes.set(name, { v: String(Number(a) + 1), d: b, t: at });
    return Number(a) + 1;
  };
  return { hashes, counts, answer: (body: string) => Response.json({ result: run((JSON.parse(body) as unknown[]).map(String)) }) };
}
