const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * A text for a value that does not depend on the order in which the value was built: JSON with object keys in
 * alphabetical order, a `Set` written as `Set {a, b}` and a `Map` as `Map {k => v}` with their elements in sorted
 * order, and a bigint as `5n`. Values that are deeply equal give the same text, so the text serves as a key, and it is
 * readable, so it serves in messages.
 */
export function canonical(value: unknown): string {
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "number") return Number.isFinite(value) ? JSON.stringify(value) : String(value);
  if (typeof value === "string" || typeof value === "boolean" || value === null) return JSON.stringify(value);
  if (value instanceof Set) return `Set {${[...value].map(canonical).sort(compare).join(", ")}}`;
  if (value instanceof Map) {
    return `Map {${[...value].map(([key, inner]) => `${canonical(key)} => ${canonical(inner)}`).sort(compare).join(", ")}}`;
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object") {
    const record = value as Record<string, unknown> & { toJSON?: () => unknown };
    if (typeof record.toJSON === "function") return canonical(record.toJSON());
    const fields = Object.keys(record).sort(compare);
    return `{${fields.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
  }
  return String(value);
}
