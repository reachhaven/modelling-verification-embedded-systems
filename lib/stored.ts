// Keeps reduced walks of a model in a file of the project, so that a test reads them instead of simulating again
// until the model changes. The walks are stored as ITF documents (https://apalache-mc.org/docs/adr/015adr-trace.html).

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { constants, gunzip, gzip } from "node:zlib";
import { parseTrace, reduce } from "./itf.ts";
import type { ItfDocument, Trace } from "./itf.ts";
import { simulate } from "./simulate.ts";
import type { SimulateOptions } from "./simulate.ts";

/** The version of the file layout and of what goes into the key. A new version makes every stored file stale. */
const FORMAT = 1;
const ITF = "https://apalache-mc.org/docs/adr/015adr-trace.html";

export interface StoredWalksOptions extends Omit<SimulateOptions, "seed"> {
  /** One simulation of `traces` walks per seed, each reduced together with the walks kept so far. Defaults to `[1]`. */
  seeds?: number[];
  /**
   * Further files whose text goes into the key. The key covers the options, the text of the model, the text of every
   * file the model imports through a `from "…"` clause, followed through the files it finds, and the text of the files
   * listed here, so a change to any of them makes the stored walks out of date. The key does not cover the walks in
   * the file, so an edit to them goes unnoticed, nor the Quint version, nor how this package generates walks.
   */
  sources?: string[];
  /**
   * Leave the file alone and fail when it is missing or out of date, as `updateDocument` does with `check`.
   * Without it, walks that are out of date are simulated again and written to the file.
   */
  check?: boolean;
}

/** Everything that shapes the walks besides the model text, with each default filled in. */
export interface WalkSettings {
  main: string;
  step: string;
  traces: number;
  maxSteps: number;
  backend: "typescript" | "rust";
  seeds: number[];
}

/** The content of a file of stored walks: one ITF document per walk. */
export interface StoredFile {
  format: number;
  key: string;
  options: WalkSettings;
  walks: unknown[];
}

function settingsOf(spec: string, options: StoredWalksOptions): WalkSettings {
  const settings: WalkSettings = {
    main: options.main ?? basename(spec, ".qnt"),
    step: options.step ?? "step",
    traces: options.traces ?? 100,
    maxSteps: options.maxSteps ?? 20,
    backend: options.backend ?? "typescript",
    seeds: options.seeds ?? [1],
  };
  if (settings.seeds.length === 0) throw new Error("storedWalks needs at least one seed.");
  return settings;
}

/** A file's text with its line endings as LF, so that a checkout with CRLF gives the same key. */
const textOf = async (file: string): Promise<string> => (await readFile(file, "utf8")).replace(/\r\n/g, "\n");

/**
 * The paths in the `from "…"` clauses of a Quint text, those of `import … from "./base"`, in their order. Comments and
 * strings are skipped as Quint's lexer skips them: a comment runs from `//` to the end of the line or from `/*` to the
 * next `*\/`, and a string from `"` to the next `"`. Between `from` and its path, Quint allows white space and comments.
 */
function importPaths(text: string): string[] {
  const gap = String.raw`(?:\s|//[^\n]*|/\*[\s\S]*?\*/)*`;
  const tokens = new RegExp(String.raw`//[^\n]*|/\*[\s\S]*?\*/|"[^"]*"|\bfrom${gap}"([^"]*)"`, "g");
  return [...text.matchAll(tokens)].flatMap((match) => (match[1] === undefined ? [] : [match[1]]));
}

/**
 * The files a model imports, and the files those import, each once, in the order a breadth-first walk finds them.
 * Quint reads `from "./base"` as the file `base.qnt` in the folder of the importing file: it appends `.qnt` to every
 * path and joins it to that folder. Quint offers no way to list these files without running it, and the key must not
 * need Quint, so the clauses are read here.
 */
async function importedFiles(spec: string, texts: Map<string, string>): Promise<string[]> {
  const found: string[] = [];
  const seen = new Set([resolve(spec)]);
  const queue = [resolve(spec)];
  for (let importer = queue.shift(); importer !== undefined; importer = queue.shift()) {
    const text = texts.get(importer) ?? (await textOf(importer));
    for (const path of importPaths(text)) {
      const file = join(dirname(importer), `${path}.qnt`);
      if (seen.has(file)) continue;
      seen.add(file);
      const imported =
        texts.get(file) ??
        (await textOf(file).catch((error: Error) => {
          throw new Error(`Cannot read ${file}, which ${importer} imports: ${error.message}`);
        }));
      texts.set(file, imported);
      found.push(file);
      queue.push(file);
    }
  }
  return found;
}

/**
 * SHA-256 over the format version, the settings, and the texts of the model, of the files listed under `sources`, and
 * of the files the model imports that are not listed, in that order, each with its line endings as LF. An imported
 * file that is also listed counts once, where it is listed. So the key of a model that imports nothing, or lists
 * every file it imports, depends on the model and the listed files alone, and its committed walk files stay valid.
 */
async function keyOf(spec: string, options: StoredWalksOptions, settings: WalkSettings): Promise<string> {
  const listed = [spec, ...(options.sources ?? [])];
  const texts = new Map<string, string>();
  for (const file of listed) texts.set(resolve(file), await textOf(file));
  const imported = (await importedFiles(spec, texts)).filter((file) => !listed.some((entry) => resolve(entry) === file));
  const models = [...listed, ...imported].map((file) => texts.get(resolve(file)) ?? "");
  return createHash("sha256").update(JSON.stringify({ format: FORMAT, options: settings, models })).digest("hex");
}

/**
 * The trace's ITF document with a `#meta` that holds nothing of the run that made it, such as the time or the
 * directory, so that the same walks give the same file on every machine.
 */
function storable(trace: Trace, model: string): ItfDocument {
  if (!trace.itf) throw new Error(`${trace.source} has no ITF document to store.`);
  const { "#meta": _meta, ...document } = trace.itf;
  return { "#meta": { format: "ITF", "format-description": ITF, source: model, description: trace.source }, ...document };
}

/** The file: one JSON document with the header first and then one walk per line, so that a diff shows whole walks. */
function fileText(header: Omit<StoredFile, "walks">, traces: Trace[], model: string): string {
  const head = JSON.stringify(header).slice(0, -1);
  const walks = traces.map((trace) => JSON.stringify(storable(trace, model)));
  return `${head},"walks":[${walks.length ? `\n${walks.join(",\n")}\n` : ""}]}\n`;
}

/** The content of a file of stored walks, or nothing when the text is not such a file. */
function readText(text: string): StoredFile | undefined {
  try {
    const json = JSON.parse(text) as Partial<StoredFile>;
    if (typeof json.format === "number" && typeof json.key === "string" && Array.isArray(json.walks)) return json as StoredFile;
  } catch {
    // Not JSON, such as a file with merge conflict markers: it counts as out of date.
  }
  return undefined;
}

/** A file whose name ends in `.gz` holds the same text compressed with gzip. */
const gzipped = (file: string): boolean => file.endsWith(".gz");

/**
 * The text compressed with gzip, the same bytes for the same text and zlib. zlib writes no modification time, and
 * the operating system byte (RFC 1952, section 2.3) is set to 255, "unknown", in place of the platform zlib was built
 * for. Gunzip ignores that byte, and the header has no checksum over it.
 */
async function compress(text: string): Promise<Buffer> {
  const bytes = await promisify(gzip)(text, { level: constants.Z_BEST_COMPRESSION });
  bytes[9] = 255;
  return bytes;
}

/** The content of the bytes of a file of stored walks, or nothing when they are not such a file. */
async function readBytes(file: string, bytes: Buffer): Promise<StoredFile | undefined> {
  if (!gzipped(file)) return readText(bytes.toString("utf8"));
  // Not gzip, or cut short: it counts as out of date, as broken JSON does.
  const text = await promisify(gunzip)(bytes).catch(() => undefined);
  return text === undefined ? undefined : readText(text.toString("utf8"));
}

/** The traces of a stored file, each named after the file and its place in it. */
function walksOf(stored: StoredFile, file: string): Trace[] {
  return stored.walks.map((walk, index) => parseTrace(walk, `${basename(file)}, walk ${index + 1}`));
}

/** Writes walks to a file for the model and options, as `storedWalks` does, and returns what it wrote. */
export async function writeWalks(spec: string, file: string, options: StoredWalksOptions, walks: Trace[]): Promise<StoredFile> {
  const settings = settingsOf(spec, options);
  const text = fileText({ format: FORMAT, key: await keyOf(spec, options, settings), options: settings }, walks, basename(spec));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, gzipped(file) ? await compress(text) : text);
  return JSON.parse(text) as StoredFile;
}

/**
 * Walks of a model, kept in a file of the project. When `file` holds walks for the current text of the model, of the
 * files it imports and of the `sources`, and for these options, they are read from it and Quint does not run. Otherwise the model is
 * simulated once per seed, the walks are reduced (see `reduce`) and written to the file, and the kept walks are
 * returned; with `check`, the call fails instead and names the file. Commit the file: a test then replays the same
 * walks on every run without the simulator, and fails with `check` once the model changes until the file is generated
 * again. What the key covers, and what it does not, is described at `sources`. The walks are only as good as the model they came from, which `verify` checks. A `file` whose name ends in
 * `.gz` holds the same JSON compressed with gzip.
 */
export async function storedWalks(spec: string, file: string, options: StoredWalksOptions = {}): Promise<Trace[]> {
  const settings = settingsOf(spec, options);
  const key = await keyOf(spec, options, settings);
  const bytes = await readFile(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
  const found = bytes === undefined ? undefined : await readBytes(file, bytes);
  if (found?.format === FORMAT && found.key === key) return walksOf(found, file);
  if (options.check) {
    const how =
      "Generate them again with check off (in the documented setup, check: !process.env.MVES_UPDATE, run the test with MVES_UPDATE=1) and commit the file.";
    if (bytes === undefined) throw new Error(`${file} does not exist, so there are no stored walks. ${how}`);
    if (!found) throw new Error(`${file} cannot be read as stored walks. ${how}`);
    throw new Error(`${file} is out of date: the model or the options changed since its walks were written. ${how}`);
  }

  const { seeds, ...shape } = settings;
  let walks: Trace[] = [];
  for (const seed of seeds) walks = reduce([...walks, ...(await simulate(spec, { ...shape, seed }))]);
  return walksOf(await writeWalks(spec, file, options, walks), file);
}
