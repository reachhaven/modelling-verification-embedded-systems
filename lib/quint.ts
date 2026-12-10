import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

export interface QuintRun {
  code: number;
  /** Standard output followed by standard error, with terminal colours removed. */
  output: string;
}

/** A property, action or variable declared in a Quint module, with its `///` doc comment. */
export interface Declared {
  name: string;
  doc?: string;
}

export interface SpecInfo {
  main: string;
  variables: Declared[];
  actions: Declared[];
  invariants: Declared[];
  observations: Declared[];
  temporal: Declared[];
  /** The variants of the sum types that the file and the files it imports declare, such as `Free` and `Held`. */
  variants: string[];
}

/**
 * The Quint CLI of the project that runs the check, so the Quint version is the one that project pins.
 * Falls back to the copy next to this package.
 */
function quintCli(): string {
  for (const base of [join(process.cwd(), "package.json"), import.meta.url]) {
    try {
      const require = createRequire(base);
      const manifest = require.resolve("@informalsystems/quint/package.json");
      const bin = (require(manifest) as { bin: Record<string, string> }).bin.quint;
      if (bin) return join(dirname(manifest), bin);
    } catch {
      // try the next place
    }
  }
  throw new Error("Cannot find @informalsystems/quint. Install it as a development dependency.");
}

export function runQuint(args: string[], cwd?: string): Promise<QuintRun> {
  return new Promise((resolveRun, reject) => {
    const child = spawn(process.execPath, [quintCli(), ...args], { cwd, env: { ...process.env, NO_COLOR: "1" } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    // eslint-disable-next-line no-control-regex
    child.on("close", (code) => resolveRun({ code: code ?? 1, output: output.replace(/\x1b\[[0-9;]*m/g, "") }));
  });
}

/** A TCP port nothing listens on at the moment. */
export function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolvePort(port));
    });
  });
}

/** Runs `work` with a fresh temporary directory and removes it afterwards. */
export async function withTempDir<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "mves-"));
  try {
    return await work(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function failure(what: string, run: QuintRun): Error {
  return new Error(`${what} (quint exit ${run.code}):\n${run.output.trim().split("\n").slice(-25).join("\n")}`);
}

interface ParsedDeclaration {
  kind: string;
  name?: string;
  qualifier?: string;
  doc?: string;
  protoName?: string;
  qualifiedName?: string;
  /** For a type definition, the type in Quint's syntax tree. */
  type?: unknown;
}

/**
 * The variant names of every sum type within a type of Quint's syntax tree: `type Hold = Free | Held(int)` is the
 * sum type `{ kind: "sum", fields: { kind: "row", fields: [{ fieldName: "Free", ... }, { fieldName: "Held", ... }] } }`.
 */
function variantNames(type: unknown, found: Set<string>): void {
  if (Array.isArray(type)) {
    for (const inner of type) variantNames(inner, found);
    return;
  }
  if (typeof type !== "object" || type === null) return;
  const node = type as { kind?: unknown; fields?: { fields?: { fieldName?: unknown }[] } };
  if (node.kind === "sum") {
    for (const field of node.fields?.fields ?? []) if (typeof field.fieldName === "string") found.add(field.fieldName);
  }
  for (const inner of Object.values(type)) variantNames(inner, found);
}

/** An error as Quint writes it into a JSON file. */
export interface ParseError {
  explanation: string;
  locs?: { source: string; start: { line: number; col: number } }[];
}

interface ParseResult {
  modules?: { name: string; declarations: ParsedDeclaration[] }[];
  errors?: ParseError[];
}

/** Quint's message for an error, after the place it refers to as `file:line:column`, counted from 1. */
export function parseErrorText(error: ParseError): string {
  const place = error.locs?.[0];
  return place ? `${place.source}:${place.start.line + 1}:${place.start.col + 1}: ${error.explanation}` : error.explanation;
}

/** The JSON in a file that Quint wrote, or undefined when there is no such file. */
export function readJson(path: string): Promise<unknown> {
  return readFile(path, "utf8").then(
    (text) => JSON.parse(text) as unknown,
    () => undefined,
  );
}

/** Runs `quint parse`, which writes the parsed modules, or its errors, into a JSON file. */
async function parse(spec: string): Promise<{ name: string; declarations: ParsedDeclaration[] }[]> {
  return withTempDir(async (dir) => {
    const out = join(dir, "spec.json");
    const run = await runQuint(["parse", resolve(spec), "--out", out]);
    const result = (await readJson(out)) as ParseResult | undefined;
    if (run.code === 0 && result?.modules) return result.modules;
    if (result?.errors?.length) throw new Error(`Cannot parse ${spec}:\n${result.errors.map(parseErrorText).join("\n")}`);
    throw failure(`Cannot parse ${spec}`, run);
  });
}

/**
 * What a module declares, read from Quint's own parser. A module that instantiates or imports another one
 * (`import lease(Workers = ...).*`) is described by the declarations it takes over from it. Each instance counts:
 * `import counter(Limit = 2) as a` and `import counter(Limit = 3) as b` give the properties `a::name` and `b::name`.
 */
export async function describe(spec: string, main?: string): Promise<SpecInfo> {
  const modules = new Map((await parse(spec)).map((module) => [module.name, module.declarations]));
  // Like Quint itself, take the module named after the file unless told otherwise.
  const name = main ?? basename(spec, ".qnt");
  if (!modules.has(name)) {
    throw new Error(`${spec} has no module ${name}. Its modules are: ${[...modules.keys()].join(", ")}.`);
  }

  const variants = new Set<string>();
  for (const declarations of modules.values()) {
    for (const declaration of declarations) if (declaration.kind === "typedef") variantNames(declaration.type, variants);
  }
  const info: SpecInfo = { main: name, variables: [], actions: [], invariants: [], observations: [], temporal: [], variants: [...variants] };
  // An instance is a module under a prefix. The same module imported twice under one prefix counts once.
  const seen = new Set<string>();
  const visit = (moduleName: string, prefix: string): void => {
    const instance = `${prefix}${moduleName}`;
    if (seen.has(instance)) return;
    seen.add(instance);
    for (const declaration of modules.get(moduleName) ?? []) {
      if ((declaration.kind === "instance" || declaration.kind === "import") && declaration.protoName) {
        visit(declaration.protoName, declaration.qualifiedName ? `${prefix}${declaration.qualifiedName}::` : prefix);
        continue;
      }
      if (!declaration.name) continue;
      const entry: Declared = { name: prefix + declaration.name, ...(declaration.doc ? { doc: declaration.doc } : {}) };
      if (declaration.kind === "var") info.variables.push(entry);
      else if (declaration.qualifier === "action" && !["init", "step"].includes(declaration.name)) info.actions.push(entry);
      else if (declaration.qualifier === "invariant") info.invariants.push(entry);
      else if (declaration.qualifier === "observation") info.observations.push(entry);
      else if (declaration.qualifier === "temporal") info.temporal.push(entry);
    }
  };
  visit(name, "");
  return info;
}
