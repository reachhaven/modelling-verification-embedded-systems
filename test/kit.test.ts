import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import {
  coverage,
  describe,
  evidenceTable,
  fromItf,
  parseTrace,
  readable,
  reduce,
  replaceBlock,
  replay,
  simulate,
  stateChart,
  storedWalks,
  transitionTable,
  updateDocument,
  variablesLabel,
} from "@reachhaven/mves-check";
import type { Driver, Trace } from "@reachhaven/mves-check";
import { canonical } from "../lib/canonical.ts";
import { readJson, runQuint } from "../lib/quint.ts";
import { writeWalks } from "../lib/stored.ts";
import { parseTlc, parseVeil, verify } from "../lib/verify.ts";
import type { VeilOutput } from "../lib/verify.ts";

const unit = { "#tup": [] };
const variant = (tag: string, value: unknown = unit) => ({ tag, value });
const fixture = (name: string): string => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

test("an ITF value takes its shape from its kind, never from its content", () => {
  assert.equal(fromItf({ "#bigint": "42" }), 42);
  assert.equal(fromItf({ "#bigint": "9007199254740993" }), 9007199254740993n);
  assert.deepEqual(fromItf({ "#tup": [{ "#bigint": "1" }, "x"] }), [1, "x"]);
  assert.deepEqual(fromItf(["b", "a"]), ["b", "a"], "a list keeps its order");
  assert.deepEqual(fromItf({ "#set": ["b", "a", "c"] }), new Set(["a", "b", "c"]));
  assert.deepEqual(fromItf({ "#set": [] }), new Set());
  assert.deepEqual(fromItf({ "#map": [["b", { "#bigint": "2" }], ["a", variant("Idle")]] }), new Map<string, unknown>([["a", "Idle"], ["b", 2]]));
  assert.deepEqual(fromItf({ "#map": [[{ "#tup": ["a", "b"] }, true]] }), new Map([[["a", "b"], true]]));
  assert.deepEqual(fromItf({ "#map": [[{ "#bigint": "1" }, "x"]] }), new Map([[1, "x"]]), "a map with number keys is a Map too");
  assert.deepEqual(fromItf({ "#map": [] }), new Map(), "an empty map is a Map");
  assert.deepEqual(fromItf({ outer: [{ inner: { "#set": [] } }] }), { outer: [{ inner: new Set() }] });
  assert.equal(fromItf(variant("Open")), "Open");
  assert.deepEqual(fromItf(variant("HeldBy", "a")), { tag: "HeldBy", value: "a" });
  assert.deepEqual(fromItf(variant("Some", { "#set": [] })), { tag: "Some", value: new Set() }, "an empty set is not the unit tuple");
  assert.deepEqual(fromItf(variant("Some", [])), { tag: "Some", value: [] }, "an empty list is not the unit tuple");
  assert.throws(() => fromItf({ "#unserializable": "a function" }), /cannot express/);
});

const raw = (states: Record<string, unknown>[]) => ({ "#meta": { format: "ITF" }, vars: [], states });

test("a trace keeps the action, the picks that were made and short variable names", () => {
  const trace = parseTrace(
    raw([
      { "#meta": { index: 0 }, "design::lock::holder": variant("Nobody"), "mbt::actionTaken": "init", "mbt::nondetPicks": {} },
      {
        "#meta": { index: 1 },
        "design::lock::holder": variant("HeldBy", "a"),
        "mbt::actionTaken": "acquire",
        "mbt::nondetPicks": { w: variant("Some", "a"), unused: variant("None"), group: variant("Some", { "#set": [] }) },
      },
    ]),
    "lock.qnt, trace 0",
  );
  assert.deepEqual(trace.steps, [
    { index: 0, action: "init", picks: {}, state: { holder: "Nobody" } },
    { index: 1, action: "acquire", picks: { w: "a", group: new Set() }, state: { holder: { tag: "HeldBy", value: "a" } } },
  ]);
  assert.throws(() => parseTrace(raw([{ x: 1 }]), "t"), /quint run --mbt/);
  assert.throws(() => parseTrace({}, "t"), /not an ITF trace/);
});

test("variables of two instances of one module keep as much of their qualified names as tells them apart", () => {
  const state = (names: string[]) =>
    parseTrace(raw([{ ...Object.fromEntries(names.map((name, index) => [name, index])), "mbt::actionTaken": "init" }]), "t").steps[0]?.state;
  // The names `quint run --mbt` gives the variables of test/fixtures/counters.qnt, module pair.
  assert.deepEqual(state(["pair::a::count", "pair::b::count"]), { "a::count": 0, "b::count": 1 });
  assert.deepEqual(state(["m::a::count", "m::b::count", "m::a::total"]), { "a::count": 0, "b::count": 1, total: 2 }, "a unique name stays short");
  assert.deepEqual(state(["m::count", "m::a::count"]), { "m::count": 0, "a::count": 1 });
  assert.deepEqual(state(["a::x", "b::a::x"]), { "a::x": 0, "b::a::x": 1 }, "a name that ends another one keeps all its parts");
});

function walk(source: string, ...steps: [action: string, state: Record<string, unknown>, picks?: Record<string, unknown>][]): Trace {
  return { source, steps: steps.map(([action, state, picks = {}], index) => ({ index, action, picks, state })) };
}

const off = { light: "Off", presses: 0 };
const on = { light: "On", presses: 1 };
const walks = [
  walk("a", ["init", off], ["press", on], ["press", on], ["reset", off]),
  walk("b", ["init", off], ["press", on], ["reset", off], ["reset", off]),
];

test("coverage counts distinct states and distinct steps across traces", () => {
  // off-press-on, on-press-on, on-reset-off, off-reset-off
  assert.deepEqual(coverage(walks), { states: 2, transitions: 4, actions: { press: 3, reset: 3 } });
  const picked = [walk("c", ["init", off], ["press", on, { who: "a" }]), walk("d", ["init", off], ["press", on, { who: "b" }])];
  assert.equal(coverage(picked).transitions, 2, "the same step with another pick is another transition");
});

test("coverage and reduce compare Sets and Maps by content, whatever the order they were built in", () => {
  const state = (tokens: [string, number][], seen: string[]) => ({ token: new Map(tokens), seen: new Set(seen) });
  const first = walk("first", ["init", state([["a", 1], ["b", 2]], ["x", "y"])]);
  const reordered = walk("reordered", ["init", state([["b", 2], ["a", 1]], ["y", "x"])]);
  const other = walk("other", ["init", state([["a", 1], ["b", 3]], ["x"])]);
  assert.equal(coverage([first, reordered]).states, 1);
  assert.equal(coverage([first, other]).states, 2);
  assert.equal(coverage([walk("map", ["init", { m: new Map([["a", 1]]) }]), walk("object", ["init", { m: { a: 1 } }])]).states, 2);

  const grow = (source: string, to: number) => walk(source, ["init", { m: new Map([["a", 0]]) }], ["grow", { m: new Map([["a", to]]) }]);
  assert.deepEqual(reduce([grow("one", 1), grow("two", 2), grow("again", 1)]).map((trace) => trace.source), ["one", "two"]);
});

test("reduce keeps a small set of traces that take every transition, each cut after its last new step", () => {
  const long = walk("long", ["init", off], ["press", on], ["press", on], ["reset", off], ["reset", off], ["press", on]);
  const short = walk("short", ["init", off], ["press", on]);
  const reduced = reduce([short, ...walks, long]);
  assert.deepEqual(reduced.map((trace) => [trace.source, trace.steps.length - 1]), [["long", 4]]);
  assert.deepEqual(coverage(reduced), { states: 2, transitions: 4, actions: { press: 2, reset: 2 } });
  assert.equal(coverage(reduce(walks)).transitions, coverage(walks).transitions);
  assert.deepEqual(reduce([]), []);
});

const keptSteps = (traces: Trace[]): number => traces.reduce((sum, trace) => sum + trace.steps.length - 1, 0);
const reached = (traces: Trace[]) => ({ states: coverage(traces).states, transitions: coverage(traces).transitions });

test("reduce prefers the walks and cut points that add the most per step, and drops what later walks cover", () => {
  const at = (n: number) => ({ n });
  // `long` takes three new steps early and its last new one only after many repeats.
  const long = walk("long", ["init", at(0)], ["up", at(1)], ["down", at(0)], ["up", at(1)], ["down", at(0)], ["up", at(1)], ["up", at(2)]);
  const short = walk("short", ["init", at(0)], ["up", at(1)], ["up", at(2)]);
  const reduced = reduce([long, short]);
  assert.deepEqual(reduced.map((trace) => [trace.source, trace.steps.length - 1]), [["long", 2], ["short", 2]]);
  assert.deepEqual(reached(reduced), reached([long, short]));
  // `climb` adds the most per step and is kept first. `detour` is kept for its own steps and takes all of `climb`'s
  // as well, so `climb` is dropped in the end.
  const climb = walk("climb", ["init", at(0)], ["up", at(1)], ["up", at(2)], ["up", at(3)]);
  const detour = walk("detour", ["init", at(0)], ["up", at(1)], ["down", at(0)], ["up", at(1)], ["up", at(2)], ["up", at(3)], ["jump", at(6)]);
  assert.deepEqual(reduce([climb, detour]).map((trace) => [trace.source, trace.steps.length - 1]), [["detour", 6]]);
});

/** A simpler greedy choice to measure `reduce` against: the walk with the most new transitions, cut after its last new one. */
function mostNewFirst(traces: Trace[]): Trace[] {
  const keys = traces.map((trace) => {
    const states = trace.steps.map((step) => canonical(step.state));
    return trace.steps.slice(1).map((step, at) => `${states[at]} ${step.action} ${canonical(step.picks)} ${states[at + 1]}`);
  });
  const covered = new Set<string>();
  const kept: Trace[] = [];
  for (;;) {
    const fresh = keys.map((own) => new Set(own.filter((key) => !covered.has(key))).size);
    const best = fresh.indexOf(Math.max(0, ...fresh));
    if (best < 0 || fresh[best] === 0) return kept;
    let last = -1;
    for (const [position, key] of (keys[best] ?? []).entries()) {
      if (!covered.has(key)) last = position;
      covered.add(key);
    }
    kept.push({ source: traces[best]?.source ?? "", steps: traces[best]?.steps.slice(0, last + 2) ?? [] });
  }
}

test("on the walks of both examples, reduce keeps all they cover in fewer steps, the same way every time", { timeout: 300_000 }, async (context) => {
  const example = (path: string): string => fileURLToPath(new URL(`../examples/${path}`, import.meta.url));
  // The walks the examples' tests replay.
  const pools = await Promise.all([
    simulate(example("airlock/airlock.qnt"), { main: "airlockDesign", traces: 300, maxSteps: 15, seed: 42 }),
    simulate(example("lease/lease.qnt"), { main: "leaseDesign", traces: 2000, maxSteps: 30, seed: 7 }),
  ]);
  for (const [name, pool] of [["airlock", pools[0]], ["lease", pools[1]]] as const) {
    const kept = reduce(pool);
    assert.deepEqual(reached(kept), reached(pool), `${name}: the kept walks cover what all walks cover`);
    const simpler = keptSteps(mostNewFirst(pool));
    context.diagnostic(`${name}: ${pool.length} walks of ${keptSteps(pool)} steps; reduce keeps ${kept.length} walks of ${keptSteps(kept)} steps, the simpler choice ${simpler}`);
    assert.ok(keptSteps(kept) <= simpler, `${name}: ${keptSteps(kept)} steps kept, the simpler choice keeps ${simpler}`);
    for (const trace of kept) assert.deepEqual(parseTrace(trace.itf, trace.source).steps, trace.steps, "a kept walk keeps its ITF document in step");
    // The same walks again, and parsed again into new objects, give the same result.
    assert.deepEqual(reduce(pool), kept);
    assert.deepEqual(reduce(pool.map((trace) => parseTrace(trace.itf, trace.source))), kept);
  }
});

const meta = { format: "ITF", source: "/home/someone/tokens.qnt", description: "Created by Quint on a Monday", timestamp: 1796075287440 };
/** A state of a model with a map, a set, variants and a tuple, as `quint run --mbt` writes it. */
const tokenState = (index: number, action: string, holder: unknown, tokens: [string, string][], seen: string[], picks: Record<string, unknown> = {}) => ({
  "#meta": { index },
  "m::holder": holder,
  "m::tokens": { "#map": tokens.map(([name, token]) => [name, { "#bigint": token }]) },
  "m::seen": { "#set": seen },
  "m::pair": { "#tup": [{ "#bigint": "-1" }, variant("Some", { "#set": [] })] },
  "mbt::actionTaken": action,
  "mbt::nondetPicks": picks,
});
const big = "9007199254740993";
const tokenWalks = () => [
  parseTrace(
    {
      "#meta": meta,
      vars: ["m::holder", "m::tokens", "m::seen", "m::pair"],
      states: [
        tokenState(0, "init", variant("Nobody"), [["a", "0"]], []),
        tokenState(1, "grant", variant("HeldBy", "a"), [["a", big]], ["a"], { w: variant("Some", "a") }),
        tokenState(2, "grant", variant("HeldBy", "b"), [["a", big], ["b", "1"]], ["a", "b"], { w: variant("Some", "b") }),
      ],
    },
    "tokens.qnt, trace 0",
  ),
  parseTrace(
    {
      "#meta": meta,
      vars: ["m::holder", "m::tokens", "m::seen", "m::pair"],
      states: [
        tokenState(0, "init", variant("Nobody"), [["a", "0"]], []),
        tokenState(1, "grant", variant("HeldBy", "a"), [["a", big]], ["a"], { w: variant("Some", "a") }),
        tokenState(2, "revoke", variant("Nobody"), [["a", big]], ["a"]),
        // Repeats nothing new, so reduce cuts it off.
        tokenState(3, "revoke", variant("Nobody"), [["a", big]], ["a"]),
        tokenState(4, "revoke", variant("Nobody"), [["a", big]], ["a"]),
      ],
    },
    "tokens.qnt, trace 1",
  ),
];

test("stored walks read back as the traces that were written, with maps, sets, variants and big integers, and Quint does not run", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    // Not a Quint model: any run of Quint on it fails, so walks that come back were read from the file.
    const spec = join(dir, "tokens.qnt");
    await writeFile(spec, "This is not a Quint model.\n");
    const file = join(dir, "walks", "tokens.walks.json");
    const kept = reduce(tokenWalks());
    assert.deepEqual(
      kept.map((trace) => [trace.source, trace.steps.length]),
      [["tokens.qnt, trace 1", 4], ["tokens.qnt, trace 0", 3]],
      "the walk that adds the most comes first, cut before its repeated step",
    );
    for (const trace of kept) assert.deepEqual(parseTrace(trace.itf, trace.source).steps, trace.steps, "a cut walk keeps its ITF document in step");
    const options = { main: "m", traces: 2, maxSteps: 4, seeds: [3, 4] };
    await writeWalks(spec, file, options, kept);
    const text = await readFile(file, "utf8");
    const lines = text.split("\n");
    assert.deepEqual([lines.length, lines.at(-2), lines.at(-1)], [kept.length + 3, "]}", ""], "a header line, one line per walk, and a newline at the end");
    assert.doesNotMatch(text, /\r|timestamp|Created by Quint|someone/, "LF only, and nothing of the machine or the time");

    const read = await storedWalks(spec, file, options);
    assert.deepEqual(read.map((trace) => trace.steps), kept.map((trace) => trace.steps));
    assert.equal((read[0]?.steps[2]?.state.tokens as Map<string, unknown>).get("a"), 9007199254740993n);
    assert.deepEqual(read.map((trace) => trace.source), ["tokens.walks.json, walk 1", "tokens.walks.json, walk 2"]);
    assert.equal(await readFile(file, "utf8"), text, "reading writes nothing");
    await writeWalks(spec, join(dir, "again.json"), options, reduce(tokenWalks()));
    assert.equal(await readFile(join(dir, "again.json"), "utf8"), text, "the same walks give the same file");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("stored walks belong to one model text and one set of options, whatever the line endings", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    const spec = join(dir, "tokens.qnt");
    const imported = join(dir, "base.qnt");
    const model = "module m {\n  import base.* from \"./base\"\n}\n";
    await writeFile(spec, model);
    await writeFile(imported, "module base {}\n");
    const file = join(dir, "tokens.walks.json");
    const options = { main: "m", traces: 2, seeds: [3], sources: [imported], check: true };
    await writeWalks(spec, file, options, reduce(tokenWalks()));
    const text = await readFile(file, "utf8");
    assert.equal((await storedWalks(spec, file, options)).length, 2);
    await writeFile(spec, model.replace(/\n/g, "\r\n"));
    assert.equal((await storedWalks(spec, file, options)).length, 2, "CRLF line endings give the same key");

    const refused = async (change: string, run: () => Promise<unknown>) =>
      assert.rejects(run(), (error: Error) => {
        assert.ok(error.message.startsWith(`${file} is out of date: the model or the options changed since its walks were written.`), `${change}: ${error.message}`);
        assert.match(error.message, /MVES_UPDATE=1/);
        return true;
      });
    await writeFile(spec, model.replace("}", "  // a comment\n}"));
    await refused("model text", () => storedWalks(spec, file, options));
    await writeFile(spec, model);
    await writeFile(imported, "module base { val x = 1 }\n");
    await refused("imported file", () => storedWalks(spec, file, options));
    await writeFile(imported, "module base {}\n");
    for (const change of [{ main: "n" }, { step: "walk" }, { traces: 3 }, { maxSteps: 21 }, { seeds: [3, 4] }, { backend: "rust" as const }]) {
      await refused(JSON.stringify(change), () => storedWalks(spec, file, { ...options, ...change }));
    }
    assert.equal((await storedWalks(spec, file, { ...options, sources: [] })).length, 2, "an imported file counts once, listed or not");
    await refused("another listed file", () => storedWalks(spec, file, { ...options, sources: [spec] }));
    assert.equal(await readFile(file, "utf8"), text, "a check changes nothing");

    await assert.rejects(storedWalks(spec, join(dir, "none.json"), options), /none\.json does not exist, so there are no stored walks\./);
    await writeFile(file, `<<<<<<< HEAD\n${text}`);
    await assert.rejects(storedWalks(spec, file, options), /cannot be read as stored walks/);
    await assert.rejects(storedWalks(spec, file, { ...options, seeds: [] }), /at least one seed/);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the key of stored walks follows the files a model imports, as Quint finds them, without running Quint", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    await mkdir(join(dir, "models", "shared"), { recursive: true });
    const spec = join(dir, "models", "card.qnt");
    // Quint reads `from "./shared/base"` as models/shared/base.qnt, and a path in base.qnt from the folder of base.qnt.
    // A `from` in a comment or a string imports nothing: none of old, older and none exists, and the key needs none.
    await writeFile(
      spec,
      [
        '// import old.* from "./old"',
        '/* import older.* from "./older" */',
        '/// A card, whose types come from "./none".',
        "module card {",
        '  import base(N = 2) as b from /* the shared types */ "./shared/base"',
        '  val note = "the shared types come from "',
        '  val other = "./none"',
        "}",
        "",
      ].join("\n"),
    );
    const base = join(dir, "models", "shared", "base.qnt");
    const units = join(dir, "models", "shared", "units.qnt");
    await writeFile(base, 'module base {\n  const N: int\n  import units.* from "./units"\n}\n');
    await writeFile(units, "module units {}\n");
    const file = join(dir, "card.walks.json");
    const options = { main: "card", traces: 2, seeds: [3], check: true };
    await writeWalks(spec, file, options, reduce(tokenWalks()));
    assert.equal((await storedWalks(spec, file, options)).length, 2);

    const stale = (change: string) =>
      assert.rejects(storedWalks(spec, file, options), /card\.walks\.json is out of date/, `${change} makes the walks out of date`);
    await writeFile(units, "module units { val unit = 1 }\n");
    await stale("a file that an imported file imports");
    await writeFile(units, "module units {}\n");
    await writeFile(base, 'module base {\n  const N: int\n  import units.* from "./units"\n  val n = N\n}\n');
    await stale("an imported file");
    await writeFile(base, 'module base {\n  const N: int\n  import units.* from "./units"\n}\n');
    assert.equal((await storedWalks(spec, file, options)).length, 2, "the same texts give the same key again");

    await writeFile(spec, 'module card {\n  import base(N = 2) as b from "./shared/missing"\n}\n');
    await assert.rejects(storedWalks(spec, file, options), /Cannot read .*missing\.qnt, which .*card\.qnt imports/);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the key of a model that imports nothing is the one the walk files in projects carry", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    // Computed with the code before stored walks followed the files a model imports. Committed walk files of a model
    // that imports nothing carry this key, and must stay valid.
    const spec = join(dir, "lamp.qnt");
    const notes = join(dir, "notes.qnt");
    await writeFile(spec, "module lamp {\n  var on: bool\n  action init = on' = false\n  action step = on' = not(on)\n}\n");
    await writeFile(notes, "module notes {}\n");
    const options = { main: "lamp", traces: 50, maxSteps: 10, seeds: [1, 2] };
    const key = async (more: { sources?: string[] }) => (await writeWalks(spec, join(dir, "walks.json"), { ...options, ...more }, [])).key;
    assert.equal(await key({}), "22ef4fe79c3f0e86f085f9efcf91c8e168cd73305be6f607f488911eabcfdfad");
    assert.equal(await key({ sources: [notes] }), "a2a0f5b168f3375cc19e084c549f7a1dd58df687672ae36804be42300bfdd79c");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("stored walks in a .gz file are the same JSON compressed with gzip, with the same bytes on every write", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    const spec = join(dir, "tokens.qnt");
    await writeFile(spec, "This is not a Quint model.\n");
    const plain = join(dir, "tokens.walks.json");
    const file = join(dir, "tokens.walks.json.gz");
    const options = { main: "m", traces: 2, seeds: [3], check: true };
    const kept = reduce(tokenWalks());
    await writeWalks(spec, plain, options, kept);
    await writeWalks(spec, file, options, kept);
    const text = await readFile(plain);
    const bytes = await readFile(file);
    assert.deepEqual([...bytes.subarray(0, 3)], [0x1f, 0x8b, 8], "the gzip magic bytes and deflate");
    assert.deepEqual([...bytes.subarray(4, 8)], [0, 0, 0, 0], "no modification time");
    assert.equal(bytes[9], 255, "no operating system");
    assert.ok(bytes.length < text.length, `${bytes.length} bytes compressed, ${text.length} plain`);
    assert.deepEqual(gunzipSync(bytes), text, "the same JSON as the plain file");

    const steps = (traces: Trace[]) => traces.map((trace) => trace.steps);
    const read = await storedWalks(spec, file, options);
    assert.deepEqual(steps(read), steps(kept));
    assert.deepEqual(steps(read), steps(await storedWalks(spec, plain, options)));
    assert.deepEqual(read.map((trace) => trace.source), ["tokens.walks.json.gz, walk 1", "tokens.walks.json.gz, walk 2"]);
    assert.deepEqual(await readFile(file), bytes, "reading writes nothing");
    await writeWalks(spec, file, options, reduce(tokenWalks()));
    assert.deepEqual(await readFile(file), bytes, "writing again gives the same bytes");

    const refused = (message: string) => (error: Error) => {
      assert.ok(error.message.startsWith(`${file} ${message}`), error.message);
      assert.match(error.message, /MVES_UPDATE=1/);
      return true;
    };
    await writeFile(spec, "This is another model.\n");
    await assert.rejects(storedWalks(spec, file, options), refused("is out of date: the model or the options changed since its walks were written."));
    await writeFile(spec, "This is not a Quint model.\n");
    assert.equal((await storedWalks(spec, file, options)).length, 2);
    const corrupt = [
      ["plain JSON", text],
      ["cut short", bytes.subarray(0, bytes.length - 12)],
      ["a changed byte", Buffer.from(bytes.map((byte, index) => (index === 40 ? byte ^ 0xff : byte)))],
      ["gzip of other JSON", gzipSync('{"walks":[]}')],
    ] as const;
    for (const [what, content] of corrupt) {
      await writeFile(file, content);
      await assert.rejects(storedWalks(spec, file, options), refused("cannot be read as stored walks."), what);
    }
    await rm(file);
    await assert.rejects(storedWalks(spec, file, options), refused("does not exist, so there are no stored walks."));
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("stored walks of the airlock take every step, are read back as written, and are simulated again once the model changes", { timeout: 300_000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-walks-"));
  try {
    const model = await readFile(fileURLToPath(new URL("../examples/airlock/airlock.qnt", import.meta.url)), "utf8");
    const spec = join(dir, "airlock.qnt");
    await writeFile(spec, model);
    const file = join(dir, "airlock.walks.json");
    const options = { main: "airlockDesign", traces: 100, maxSteps: 15, seeds: [1, 2] };
    const walks = await storedWalks(spec, file, options);
    assert.deepEqual(reached(walks), { states: 8, transitions: 48 }, "the numbers of the exhaustive check");
    const text = await readFile(file, "utf8");
    assert.deepEqual(await storedWalks(spec, file, { ...options, check: true }), walks);

    await writeFile(spec, `${model}// A comment changes the text, so the walks are out of date.\n`);
    await assert.rejects(storedWalks(spec, file, { ...options, check: true }), /airlock\.walks\.json is out of date/);
    assert.deepEqual(await storedWalks(spec, file, options), walks, "the same seeds give the same walks");
    const rewritten = await readFile(file, "utf8");
    assert.notEqual(rewritten, text, "the file has a new key");
    assert.equal(rewritten.split("\n").slice(1).join("\n"), text.split("\n").slice(1).join("\n"), "and the same walks");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the chart draws one box per label and leaves out steps that stay within a label", () => {
  const label = (state: Record<string, unknown>) => `Light ${String(state.light).toLowerCase()}`;
  assert.equal(
    stateChart(walks, { label }),
    ["stateDiagram-v2", "    s0: Light off", "    s1: Light on", "    [*] --> s0", "    s0 --> s1: press", "    s1 --> s0: reset"].join("\n"),
  );
  assert.equal(
    transitionTable(walks, { label }),
    ["| From | Action | To |", "| --- | --- | --- |", "| Light off | press | Light on |", "| Light on | reset | Light off |"].join("\n"),
  );
  assert.doesNotMatch(stateChart(walks, { label, hide: (action) => action === "reset" }), /reset/);
  assert.match(stateChart(walks), /s0: light = Off, presses = 0/, "without a label every variable is shown");
  assert.equal(stateChart([...walks].reverse(), { label }), stateChart(walks, { label }), "the text does not depend on trace order");
  const tokens = [walk("t", ["init", { token: new Map([["b", 0], ["a", 1]]) }])];
  assert.match(stateChart(tokens), /s0: token = \{a#58; 1, b#58; 0\}/, "a Map is shown by its content");
});

test("the default label writes values as a reader writes them, and Mermaid's entity codes only where Mermaid needs them", () => {
  // The values as `fromItf` gives them for a state of a model with variants, sets, maps, records, tuples and big integers.
  const state = {
    status: "Open",
    hold: { tag: "Held", value: 1 },
    wrapped: { tag: "Some", value: new Set(["b", "a"]) },
    seen: new Set([10, 2]),
    none: new Set(),
    token: new Map<string, number>([["b", 2], ["a", 1]]),
    owners: new Map<number, unknown>([[10, { tag: "HeldBy", value: "a" }], [9, "Nobody"]]),
    card: { frozen: true, balance: 0 },
    pair: [9007199254740993n, "x"],
  };
  const text = "status = Open, hold = Held(1), wrapped = Some({a, b}), seen = {2, 10}, none = {}, token = {a: 1, b: 2}, " +
    "owners = {9: Nobody, 10: HeldBy(a)}, card = {balance: 0, frozen: true}, pair = [9007199254740993, x]";
  assert.equal(readable(state.hold), "Held(1)");
  assert.equal(variablesLabel()(state), text);
  assert.equal(variablesLabel(["hold", "token"])(state), "hold = Held(1), token = {a: 1, b: 2}", "a label through named variables");
  const trace = [walk("v", ["init", state])];
  assert.equal(transitionTable([walk("v", ["init", state], ["close", { ...state, status: "Closed" }])]).split("\n")[2], `| ${text} | close | ${text.replace("Open", "Closed")} |`);
  // Mermaid reads `:` as syntax and needs its entity code. Braces, brackets and parentheses it shows as they are.
  assert.equal(stateChart(trace).split("\n")[1], `    s0: ${text.replaceAll(":", "#58;")}`);
});

test("the chart writes Mermaid's entity codes for characters Mermaid would read as syntax", () => {
  const label = (state: Record<string, unknown>) => (state.light === "On" ? `On: "bright"; #1 <b>hot</b> 'now'\nnext` : "Off");
  const chart = stateChart([walk("w", ["init", off], ["press;#<i>", on])], { label });
  assert.equal(
    chart,
    [
      "stateDiagram-v2",
      "    s0: Off",
      "    s1: On#58; #34;bright#34;#59; #35;1 #60;b#62;hot#60;/b#62; #39;now#39; next",
      "    [*] --> s0",
      "    s0 --> s1: press#59;#35;#60;i#62;",
    ].join("\n"),
  );
  for (const text of chart.split("\n").flatMap((line) => line.split(": ").slice(1))) {
    assert.doesNotMatch(text.replace(/#\d+;/g, ""), /[<>"';#:]/, "no raw syntax is left in a label");
  }
  assert.equal(
    transitionTable([walk("w", ["init", off], ["press", { light: "a|b\nc" }])], { label: (state) => String(state.light) }),
    ["| From | Action | To |", "| --- | --- | --- |", "| Off | press | a\\|b c |"].join("\n"),
  );
});

function lamp(broken = false) {
  let state = { ...off };
  const closed: string[] = [];
  return {
    closed,
    driver: {
      actions: {
        press: () => void (state = { light: "On", presses: broken ? state.presses + 1 : 1 }),
        reset: () => void (state = { ...off }),
      },
      observe: () => state,
      close: () => void closed.push("closed"),
    },
  };
}

test("replay passes when the implementation shows what the model says after every step", async () => {
  const good = lamp();
  assert.deepEqual(await replay(walks, () => good.driver), { traces: 2, steps: 6 });
  assert.equal(good.closed.length, 2, "the driver of every trace is closed");
});

test("replay reports the first difference with the steps that lead to it", async () => {
  const bad = lamp(true);
  await assert.rejects(replay(walks, () => bad.driver), {
    message: [
      "a: the implementation differs from the model at step 2.",
      "Steps: press, press",
      'Model:          {"light":"On","presses":1}',
      'Implementation: {"light":"On","presses":2}',
    ].join("\n"),
  });
  assert.equal(bad.closed.length, 1, "the driver is closed after a failure too");
});

test("replay compares Sets and Maps by content and shows them in a fixed order", async () => {
  const model = [walk("m", ["init", { token: new Map([["b", 0], ["a", 1]]), seen: new Set(["y", "x"]) }])];
  const same = { actions: {}, observe: () => ({ token: new Map([["a", 1], ["b", 0]]), seen: new Set(["x", "y"]) }) };
  assert.deepEqual(await replay(model, () => same), { traces: 1, steps: 0 });
  const other = { actions: {}, observe: () => ({ token: new Map([["a", 1], ["b", 1]]), seen: new Set(["x", "y"]) }) };
  await assert.rejects(replay(model, () => other), {
    message: [
      "m: the implementation differs from the model at step 0.",
      "Steps: (initial state)",
      'Model:          {"seen":Set {"x", "y"},"token":Map {"a" => 1, "b" => 0}}',
      'Implementation: {"seen":Set {"x", "y"},"token":Map {"a" => 1, "b" => 1}}',
    ].join("\n"),
  });
});

test("replay treats -0 and 0 as the same number", async () => {
  const model = [walk("z", ["init", { x: 0, list: [0], token: new Map([["a", 0]]) }])];
  const driver = { actions: {}, observe: () => ({ x: -0, list: [-0], token: new Map([["a", -0]]) }) };
  assert.deepEqual(await replay(model, () => driver), { traces: 1, steps: 0 });
});

test("replay compares only what the implementation can show, when told which part that is", async () => {
  const model = [walk("a", ["init", { light: "Off", history: [] }], ["press", { light: "On", history: ["press"] }])];
  let light = "Off";
  const driver = { actions: { press: () => void (light = "On") }, observe: () => ({ light }) };
  await assert.rejects(replay(model, () => driver), /differs from the model at step 0/);
  light = "Off";
  assert.deepEqual(await replay(model, () => driver, { expected: ({ light: shown }) => ({ light: shown }) }), { traces: 1, steps: 1 });
});

test("replay names a missing handler and keeps the cause when the implementation throws", async () => {
  const none = { actions: {}, observe: () => off };
  await assert.rejects(replay(walks, () => none), /no handler for the model action "press"/);
  const inherited = [walk("t", ["init", off], ["toString", off])];
  await assert.rejects(replay(inherited, () => none), /no handler for the model action "toString"/, "a handler is the driver's own");
  const failing = { actions: { press: () => assert.fail("sensor offline") }, observe: () => off };
  await assert.rejects(replay(walks, () => failing), (error: Error) => {
    assert.match(error.message, /^a: the implementation threw after: press$/);
    assert.match(String((error.cause as Error).message), /sensor offline/);
    return true;
  });
});

test("replay reports the first error when close fails as well", async () => {
  const close = () => {
    throw new Error("cannot close");
  };
  const differs = { actions: {}, observe: () => on, close };
  await assert.rejects(replay([walk("c", ["init", off])], () => differs), /differs from the model at step 0/);
  const throws = { actions: { press: () => assert.fail("sensor offline") }, observe: () => off, close };
  await assert.rejects(replay(walks, () => throws), /the implementation threw after: press/);
  const fine = { actions: {}, observe: () => off, close };
  await assert.rejects(replay([walk("c", ["init", off])], () => fine), /cannot close/, "a failing close is reported when nothing else failed");
});

test("a handler may declare the picks it expects", async () => {
  let chosen = "";
  const driver: Driver = {
    actions: { choose: ({ s }: { s: "anna" | "ben" }) => void (chosen = s) },
    observe: () => ({ chosen }),
  };
  const model = [walk("p", ["init", { chosen: "" }], ["choose", { chosen: "ben" }, { s: "ben" }])];
  assert.deepEqual(await replay(model, () => driver), { traces: 1, steps: 1 });
});

const info = {
  variables: [{ name: "holder" }, { name: "token" }, { name: "last" }],
  actions: [{ name: "acquire" }, { name: "expire" }, { name: "write" }],
  variants: ["Nobody", "HeldBy", "Accepted", "Refused"],
};

test("a clean TLC report gives the size of the state space, also when observation runs follow", () => {
  const report = parseTlc(
    [
      "Finished computing initial states: 1 distinct state generated at 2026-11-30 12:08:45.",
      "Model checking completed. No error has been found.",
      "49 states generated, 8 distinct states found, 0 states left on queue.",
      "The depth of the complete state graph search is 4.",
      "[ok] No violation found (1150ms).",
      "[TLC] Searching for observations: outerDoorOpens",
      "Finished computing initial states: 1 distinct state generated at 2026-11-30 12:08:46.",
      "Error: Invariant q_noObservation0 is violated.",
      "State 1: <Initial predicate>",
      "4 states generated, 4 distinct states found, 0 states left on queue.",
      "Observations:",
      "outerDoorOpens was observed",
    ].join("\n"),
    info,
  );
  assert.deepEqual(report, { violated: false, states: 8, transitions: 48, depth: 4, counterexample: [] });
});

test("a violated invariant gives the steps in the model's names and no state-space size", () => {
  const report = parseTlc(
    [
      "Finished computing initial states: 1 distinct state generated at 2026-11-30 12:14:28.",
      "Error: Invariant q_inv is violated.",
      "Error: The behavior up to this point is:",
      "State 1: <Initial predicate>",
      '/\\ leaseNoFencing_lease_holder = [Nobody |-> [tag |-> "UNIT"]]',
      "/\\ leaseNoFencing_lease_token = (\"a\" :> 0 @@ \"b\" :> 0)",
      "",
      'State 2: <leaseNoFencing_lease_acquire("a") line 93, col 3 to line 112, col 65 of module leaseNoFencing>',
      '/\\ leaseNoFencing_lease_holder = [HeldBy |-> "a"]',
      "/\\ leaseNoFencing_lease_token = ( \"a\" :> 1 @@",
      "  \"b\" :> 0 )",
      "",
      "State 3: <leaseNoFencing_lease_expire line 166, col 3 to line 178, col 65 of module leaseNoFencing>",
      '/\\ leaseNoFencing_lease_holder = [Nobody |-> [tag |-> "UNIT"]]',
      "",
      "821 states generated, 176 distinct states found, 48 states left on queue.",
      "The depth of the complete state graph search is 10.",
    ].join("\n"),
    info,
  );
  assert.equal(report.violated, true);
  assert.equal(report.states, undefined, "TLC stopped early, so the counts are not those of the whole model");
  assert.deepEqual(report.counterexample, [
    { action: "init", state: { holder: "Nobody", token: '("a" :> 0 @@ "b" :> 0)' } },
    { action: 'acquire("a")', state: { holder: 'HeldBy("a")', token: '( "a" :> 1 @@ "b" :> 0 )' } },
    { action: "expire", state: { holder: "Nobody" } },
  ]);
});

test("an action's arguments name a variant without payload, as state values do, and are separated by a space", () => {
  const parse = (header: string) =>
    parseTlc(["Error: Invariant q_inv is violated.", "State 1: <Initial predicate>", "n = 0", "", header, "n = 1", ""].join("\n"), {
      variables: [{ name: "n" }],
      actions: [{ name: "setSpeed" }],
      variants: ["Off", "Slow", "Fast", "Nobody", "SetBy"],
    }).counterexample.map((step) => step.action);
  // TLC's line for test/fixtures/fan.qnt, module fanUnlimited, invariant neverFast.
  assert.deepEqual(
    parse('State 2: <fanUnlimited_fan_setSpeed("ann",[Fast |-> [tag |-> "UNIT"]]) line 59, col 3 to line 62, col 56 of module fanUnlimited>'),
    ["init", 'setSpeed("ann", Fast)'],
  );
  // Commas inside a string, a record, a tuple, a set or a function do not separate arguments.
  assert.deepEqual(parse('State 2: <m_setSpeed("a,b",[x |-> 1, y |-> <<2, 3>>],{4, 5},(6 :> 7 @@ 8 :> 9)) line 1, col 1 to line 2, col 2 of module m>'), [
    "init",
    'setSpeed("a,b", [x |-> 1, y |-> <<2, 3>>], {4, 5}, (6 :> 7 @@ 8 :> 9))',
  ]);
  assert.deepEqual(parse('State 2: <m_setSpeed([SetBy |-> "ann"],<<[Slow |-> [tag |-> "UNIT"]], 1>>) line 1, col 1 to line 2, col 2 of module m>'), [
    "init",
    'setSpeed(SetBy("ann"), <<Slow, 1>>)',
  ]);
});

test("a variant with a value reads as Quint writes it, and only a record of one field named like a variant is one", () => {
  const state = (...lines: string[]) =>
    parseTlc(["Error: Invariant q_inv is violated by the initial state:", ...lines, ""].join("\n"), {
      variables: [{ name: "v" }, { name: "w" }],
      actions: [],
      variants: ["Free", "Held", "Some", "SetBy"],
    }).counterexample[0]?.state;
  // The states TLC printed for test/fixtures/fan.qnt, module fanUnlimited, invariant neverFast.
  assert.deepEqual(state('/\\ v = [Off |-> [tag |-> "UNIT"]]', '/\\ w = [SetBy |-> "ann"]'), { v: "Off", w: 'SetBy("ann")' });
  assert.deepEqual(state("/\\ v = [Held |-> 1]", "/\\ w = [Some |-> [Held |-> <<1, 2>>]]"), { v: "Held(1)", w: "Some(Held(<<1, 2>>))" }, "variants nest");
  assert.deepEqual(state("/\\ v = [count |-> 1]", "/\\ w = [Held |-> 1, count |-> 2]"), { v: "[count |-> 1]", w: "[Held |-> 1, count |-> 2]" }, "records stay records");
  assert.deepEqual(state('/\\ v = [a |-> [Free |-> [tag |-> "UNIT"]], b |-> [Held |-> 2]]', '/\\ w = {[Held |-> 1], [Held |-> 2]}'), {
    v: "[a |-> Free, b |-> Held(2)]",
    w: "{Held(1), Held(2)}",
  });
  assert.deepEqual(state('/\\ v = "[Held |-> 1] \\" [Held |-> 2]"', '/\\ w = <<"a", [Held |-> 3]>>'), { v: '"[Held |-> 1] \\" [Held |-> 2]"', w: '<<"a", Held(3)>>' }, "strings stay as they are");
  // TLC breaks a long value over several lines.
  assert.deepEqual(state("/\\ v = [ a |-> [Held |->", "    1],", "  b |-> [Held |-> 2] ]", "/\\ w = 0"), { v: "[ a |-> Held(1), b |-> Held(2) ]", w: "0" });
  assert.deepEqual(state("/\\ v = [ Held |->", "    [ Held |-> 1 ] ]", "/\\ w = 0"), { v: "Held(Held(1))", w: "0" });
});

test("a model with one variable, which TLC prints without a leading conjunction, keeps its states", () => {
  // TLC's lines for test/fixtures/counters.qnt, module ticker, invariant belowTwo.
  const report = parseTlc(
    [
      "Finished computing initial states: 1 distinct state generated at 2026-11-30 20:27:24.",
      "Error: Invariant q_inv is violated.",
      "Error: The behavior up to this point is:",
      "State 1: <Initial predicate>",
      "n = 0",
      "",
      "State 2: <:= line 14, col 9 to line 14, col 25 of module one>",
      "n = 1",
      "",
      "State 3: <:= line 14, col 9 to line 14, col 25 of module one>",
      "n = 2",
      "",
      "3 states generated, 3 distinct states found, 0 states left on queue.",
      "The depth of the complete state graph search is 3.",
      "",
      "[violation] Found an issue (989ms).",
      "error: found a counterexample",
    ].join("\n"),
    { variables: [{ name: "n" }], actions: [] },
  );
  assert.deepEqual(
    report.counterexample.map((step) => step.state),
    [{ n: "0" }, { n: "1" }, { n: "2" }],
  );
});

test("an invariant that is false in the initial state gives that state as the counterexample", () => {
  const one = parseTlc(
    ["Error: Invariant q_inv is violated by the initial state:", "n = 0", "", "", "[violation] Found an issue (990ms).", "error: found a counterexample"].join("\n"),
    { variables: [{ name: "n" }], actions: [] },
  );
  assert.deepEqual(one, { violated: true, counterexample: [{ action: "init", state: { n: "0" } }] });
  const two = parseTlc(
    ["Error: Invariant q_inv is violated by the initial state:", "/\\ m = 0", "/\\ n = 1", "", "", "[violation] Found an issue (995ms)."].join("\n"),
    { variables: [{ name: "m" }, { name: "n" }], actions: [] },
  );
  assert.deepEqual(two.counterexample, [{ action: "init", state: { m: "0", n: "1" } }]);
});

test("initial states that coincide are counted as TLC generated them", () => {
  const report = parseTlc(
    [
      "Finished computing initial states: 3 states generated, with 2 of them distinct at 2026-11-30 20:27:42.",
      "Model checking completed. No error has been found.",
      "  Estimates of the probability that TLC did not check all reachable states",
      "  because two distinct states had the same fingerprint:",
      "  calculated (optimistic):  val = 3.3E-19",
      "5 states generated, 2 distinct states found, 0 states left on queue.",
      "The depth of the complete state graph search is 1.",
      "The average outdegree of the complete state graph is 0 (minimum is 0, the maximum 0 and the 95th percentile is 0).",
      "",
      "[ok] No violation found (1161ms).",
    ].join("\n"),
    { variables: [{ name: "n" }, { name: "m" }], actions: [] },
  );
  assert.deepEqual(report, { violated: false, states: 2, transitions: 2, depth: 1, counterexample: [] });
});

test("a violated temporal property keeps the state-space size and shows where the behaviour stops moving", () => {
  const report = parseTlc(
    [
      "Finished computing initial states: 1 distinct state generated at 2026-11-30 12:15:09.",
      "Progress(10) at 2026-11-30 12:15:09: 1,569 states generated, 224 distinct states found, 0 states left on queue.",
      "Checking temporal properties for the complete state space with 224 total distinct states at (2026-11-30 12:15:09)",
      "Error: Temporal property q_temporalProps was violated.",
      "Error: The following behavior constitutes a counter-example:",
      "State 1: <Initial predicate>",
      'State 2: <leaseDesign_lease_write("b") line 141, col 3 to line 160, col 59 of module leaseDesign>',
      "State 3: Stuttering",
      "1569 states generated, 224 distinct states found, 0 states left on queue.",
      "The depth of the complete state graph search is 10.",
    ].join("\n"),
    info,
  );
  assert.deepEqual([report.violated, report.states, report.transitions, report.depth], [true, 224, 1568, 10]);
  assert.deepEqual(report.counterexample.map((step) => step.action), ["init", 'write("b")', "stuttering"]);
});

/**
 * What `quint verify --backend veil --out NAME.json --out-itf NAME.itf.json` wrote for a model of fixtures/, and the
 * exit code it gave: Quint 0.35.0 in fixtures/veil/, and the release 0.35.0-haven.4 of the fork reachhaven/quint, run
 * with `--mbt` as `verify` runs it, and without it where Quint refuses it, in fixtures/veil/haven.4/. The results are
 * cut to the fields that `parseVeil` reads and `violated`; the traces are whole. Each test names the model and the
 * arguments.
 */
const veilRun = async (name: string, code: number): Promise<VeilOutput> => ({
  code,
  result: await readJson(fixture(`veil/${name}.json`)),
  trace: await readJson(fixture(`veil/${name}.itf.json`)),
});

test("a clean Veil run of Quint 0.35.0 gives the number of states and the observations reached, and no transitions", async () => {
  // counters.qnt, module pair: --invariant a::withinLimit,b::withinLimit --search-observations
  const run = await veilRun("pair", 0);
  assert.deepEqual(parseVeil(run, { variables: [{ name: "a::count" }, { name: "b::count" }], actions: [] }, "counters.qnt"), {
    violated: false,
    states: 4,
    counterexample: [],
    reached: ["equal"],
  });
});

test("a Veil counterexample of Quint 0.35.0 names the variables as the module does, writes values as readable does, and names no action", async () => {
  // fan.qnt, module fanUnlimited: --invariant neverFast
  const report = parseVeil(await veilRun("fanUnlimited-neverFast", 1), { variables: [{ name: "speed" }, { name: "setter" }], actions: [{ name: "setSpeed" }] }, "fan.qnt");
  assert.deepEqual([report.violated, report.states], [true, undefined]);
  assert.deepEqual(report.counterexample, [
    { action: "init", state: { speed: "Off", setter: "Nobody" } },
    { action: "step", state: { speed: "Fast", setter: "SetBy(bob)" } },
  ]);
});

test("a Veil counterexample that loops ends with the state it returns to, numbered from 1 as TLC numbers it", async () => {
  // counters.qnt, module ticker: --no-invariant --temporal alwaysBelowTwo
  const report = parseVeil(await veilRun("ticker-alwaysBelowTwo", 1), { variables: [{ name: "n" }], actions: [] }, "counters.qnt");
  assert.deepEqual(
    report.counterexample.map((step) => step.state.n ?? step.action),
    ["0", "1", "2", "0", "1", "2", "back to state 4"],
  );
});

test("a clean Veil run of Quint 0.35.0-haven.4 also gives the transitions, and the depth as TLC with one worker counts it", async () => {
  // counters.qnt, module pair: --invariant a::withinLimit,b::withinLimit --search-observations. TLC gives 4, 4 and 4.
  const run = await veilRun("haven.4/pair", 0);
  assert.deepEqual(parseVeil(run, { variables: [{ name: "a::count" }, { name: "b::count" }], actions: [] }, "counters.qnt"), {
    violated: false,
    states: 4,
    transitions: 4,
    depth: 4,
    counterexample: [],
    reached: ["equal"],
  });
});

test("a Veil counterexample of Quint 0.35.0-haven.4 names the action of each step and the values its nondets picked", async () => {
  // fan.qnt, module fanUnlimited: --invariant neverFast. The step picks `who` and `s`, then calls setSpeed(who, s).
  const fan = parseVeil(await veilRun("haven.4/fanUnlimited-neverFast", 1), { variables: [{ name: "speed" }, { name: "setter" }], actions: [{ name: "setSpeed" }] }, "fan.qnt");
  assert.deepEqual(fan.counterexample, [
    { action: "init", state: { speed: "Off", setter: "Nobody" } },
    { action: "step(s = Fast, who = bob)", state: { speed: "Fast", setter: "SetBy(bob)" } },
  ]);
  // airlock.qnt, module airlockNoInterlock: --invariant neverBothOpen. Its step is `any` of the actions.
  const variables = ["inner", "outer", "chamber", "last"].map((name) => ({ name }));
  const airlock = parseVeil(await veilRun("haven.4/airlockNoInterlock-neverBothOpen", 1), { variables, actions: [{ name: "openOuter" }, { name: "openInner" }] }, "airlock.qnt");
  assert.deepEqual(airlock.counterexample.map((step) => step.action), ["init", "openOuter", "openInner"]);
  assert.deepEqual(airlock.counterexample[2]?.state, { inner: "Open", outer: "Open", chamber: "Cabin", last: "Accepted" });
});

test("a Veil run without a verdict fails with Quint's reason", async () => {
  const fails = (run: VeilOutput, message: RegExp): void => {
    assert.throws(() => parseVeil(run, { variables: [{ name: "n" }], actions: [] }, "counters.qnt"), message);
  };
  // counters.qnt, module ticker: --state-constraints 'n < 3'
  fails(await veilRun("refused", 1), /^Error: Cannot check counters\.qnt with Veil: the Veil backend takes a state constraint by the name of a definition, not n < 3$/);
  // counters.qnt, module ticker: --invariant noSuchInvariant
  fails(await veilRun("unknown-invariant", 1), /with Veil: Argument error\n\[QNT404\] Name 'noSuchInvariant' not found \(given with --invariant\)$/);
  // counters.qnt, module ticker: --invariant belowTwo, with its trace left out
  fails(await veilRun("ticker-belowTwo", 1), /Veil found a violation in counters\.qnt, but Quint wrote no counterexample\./);
  fails({ code: 1, result: undefined, trace: undefined }, /Cannot check counters\.qnt with Veil: Quint wrote no result\./);
  // A search for observations that fails after a clean run of the invariants: Quint keeps the status of that run and
  // exits with 1 (`searchObservationsOnceVerified` in Quint 0.35).
  const failedSearch = { status: "ok", exploredStates: 3, message: "observation search failed: the checker was stopped", errors: [] };
  fails({ code: 1, result: failedSearch, trace: undefined }, /with Veil: observation search failed: the checker was stopped$/);
  // An error with the place it refers to, shaped as `quint verify test/fixtures/broken.qnt --backend veil --out` writes it.
  const located = { message: "parsing failed", errors: [{ explanation: "[QNT000] mismatched input", locs: [{ source: "broken.qnt", start: { line: 3, col: 0 } }] }] };
  fails({ code: 1, result: located, trace: undefined }, /with Veil: parsing failed\nbroken\.qnt:4:1: \[QNT000\] mismatched input$/);
});

/** Recorded Veil runs of fixtures/veil/ of one model, with the arguments they were made with, such as `--invariant x`. */
interface RecordedRuns {
  args: string;
  mbt?: string;
  plain: string;
}

/**
 * Runs `work` in a project whose Quint, which `verify` takes from the working directory, answers `quint verify` with a
 * recorded Veil run: `runs.mbt` when it gets `--mbt`, and `runs.plain` when it does not. It refuses a run without
 * `runs.args`. Without `runs.mbt`, its help does not list `--mbt`, and it refuses the option as Quint 0.35.0 does in a
 * German locale. Every other command goes to the real Quint.
 */
async function withRecordedVeil<T>(runs: RecordedRuns, work: () => Promise<T>): Promise<T> {
  const manifest = createRequire(import.meta.url).resolve("@informalsystems/quint/package.json");
  const real = join(dirname(manifest), (JSON.parse(await readFile(manifest, "utf8")) as { bin: { quint: string } }).bin.quint);
  const project = await mkdtemp(join(tmpdir(), "mves-quint-"));
  const home = join(project, "node_modules", "@informalsystems", "quint");
  await mkdir(home, { recursive: true });
  await writeFile(join(project, "package.json"), "{}");
  await writeFile(join(home, "package.json"), JSON.stringify({ name: "@informalsystems/quint", bin: { quint: "cli.cjs" } }));
  await writeFile(
    join(home, "cli.cjs"),
    `const { spawnSync } = require("node:child_process");
const { copyFileSync, existsSync } = require("node:fs");
const runs = ${JSON.stringify(runs)};
const args = process.argv.slice(2);
if (args[0] !== "verify") process.exit(spawnSync(process.execPath, [${JSON.stringify(real)}, ...args], { stdio: "inherit" }).status ?? 1);
if (args.includes("--help")) {
  console.log(runs.mbt ? "  --mbt   (experimental) with --backend veil, whether to produce" : "  --out   output file");
  process.exit(0);
}
if (!runs.mbt && args.includes("--mbt")) {
  console.error("Unbekanntes Argument: mbt");
  process.exit(1);
}
if (!args.join(" ").includes(runs.args)) {
  console.error("The recorded runs check " + runs.args + ", not " + args.join(" "));
  process.exit(2);
}
const run =${JSON.stringify(fixture("veil"))} + "/" + (args.includes("--mbt") ? runs.mbt : runs.plain);
copyFileSync(run + ".json", args[args.indexOf("--out") + 1]);
if (existsSync(run + ".itf.json")) copyFileSync(run + ".itf.json", args[args.indexOf("--out-itf") + 1]);
process.exit(1);
`,
  );
  const cwd = process.cwd();
  process.chdir(project);
  try {
    return await work();
  } finally {
    process.chdir(cwd);
    await rm(project, { recursive: true, force: true });
  }
}

test("verify asks Veil for the action names where Quint has the option, and leaves it out where it does not", { timeout: 120_000 }, async () => {
  // fan.qnt, module fanUnlimited: --invariant neverFast, with --mbt in Quint 0.35.0-haven.4 and without it in 0.35.0.
  const actions = async (runs: RecordedRuns): Promise<string[] | undefined> => {
    const result = await withRecordedVeil(runs, () => verify(fixture("fan.qnt"), { main: "fanUnlimited", backend: "veil" }));
    assert.deepEqual(result.verdicts.map(({ name, holds }) => [name, holds]), [["neverFast", false]]);
    return result.verdicts[0]?.counterexample?.map((step) => step.action);
  };
  const args = "--invariant neverFast";
  assert.deepEqual(await actions({ args, mbt: "haven.4/fanUnlimited-neverFast", plain: "fanUnlimited-neverFast" }), ["init", "step(s = Fast, who = bob)"]);
  assert.deepEqual(await actions({ args, plain: "fanUnlimited-neverFast" }), ["init", "step"]);
});

test("verify checks a model without the action names where Quint refuses them for a nondet of a polymorphic type", { timeout: 60_000 }, async () => {
  // polymorphic.qnt: --invariant belowTwo, which Quint 0.35.0-haven.4 refuses with --mbt and checks without it.
  const runs = { args: "--invariant belowTwo", mbt: "haven.4/polymorphic-belowTwo-refused", plain: "haven.4/polymorphic-belowTwo" };
  const result = await withRecordedVeil(runs, () => verify(fixture("polymorphic.qnt"), { backend: "veil" }));
  assert.deepEqual(result.verdicts.map(({ name, holds }) => [name, holds]), [["belowTwo", false]]);
  assert.deepEqual(result.verdicts[0]?.counterexample, [
    { action: "init", state: { n: "0" } },
    { action: "step", state: { n: "1" } },
    { action: "step", state: { n: "2" } },
  ]);
});

test("generated blocks are replaced in place, and a stale document fails a check", async () => {
  const text = "# Doc\n\n<!-- mves:begin chart -->\nold\n<!-- mves:end chart -->\n\nProse stays.\n";
  assert.equal(replaceBlock(text, "chart", "new\n"), "# Doc\n\n<!-- mves:begin chart -->\nnew\n<!-- mves:end chart -->\n\nProse stays.\n");
  assert.throws(() => replaceBlock(text, "table", "x"), /has no block table/);

  const dir = await mkdtemp(join(tmpdir(), "mves-test-"));
  try {
    const file = join(dir, "doc.md");
    await writeFile(file, text);
    await assert.rejects(updateDocument(file, { chart: "new" }, { check: true }), /out of date with the model/);
    assert.equal(await readFile(file, "utf8"), text, "a check changes nothing");
    assert.equal(await updateDocument(file, { chart: "new" }), true);
    assert.equal(await updateDocument(file, { chart: "new" }, { check: true }), false);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("a block marker counts only as a whole line, once, and never inside the content", () => {
  const begin = "<!-- mves:begin chart -->";
  const end = "<!-- mves:end chart -->";
  const mention = `Write \`${begin}\` and \`${end}\` around a chart.\n\n${begin}\nold\n${end}\n`;
  assert.equal(replaceBlock(mention, "chart", "new"), `Write \`${begin}\` and \`${end}\` around a chart.\n\n${begin}\nnew\n${end}\n`);
  assert.throws(() => replaceBlock(`${begin}\na\n${end}\n${begin}\nb\n${end}\n`, "chart", "x"), /more than one block chart/);
  assert.throws(() => replaceBlock(`${begin}\na\n${end}\n${end}\n`, "chart", "x"), /more than one block chart/);
  assert.throws(() => replaceBlock(`${begin}\na\n${end}\n`, "chart", `x\n${end}\ny`), /holds a block marker/);
  assert.throws(() => replaceBlock(`${begin}\na\n${end}\n`, "chart", "x\n  <!-- mves:begin other -->"), /holds a block marker/);
});

test("a document with CRLF line endings keeps them", async () => {
  const text = "# Doc\r\n\r\n<!-- mves:begin chart -->\r\nold\r\n<!-- mves:end chart -->\r\nProse.\r\n";
  const expected = "# Doc\r\n\r\n<!-- mves:begin chart -->\r\nnew\r\nlines\r\n<!-- mves:end chart -->\r\nProse.\r\n";
  assert.equal(replaceBlock(text, "chart", "new\nlines\n"), expected);
  const dir = await mkdtemp(join(tmpdir(), "mves-test-"));
  try {
    const file = join(dir, "doc.md");
    await writeFile(file, text);
    assert.equal(await updateDocument(file, { chart: "new\nlines" }), true);
    assert.equal(await readFile(file, "utf8"), expected);
    assert.equal(await updateDocument(file, { chart: "new\nlines" }, { check: true }), false, "an up-to-date CRLF document passes a check");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the evidence table states the scope and each property's meaning and result", () => {
  const table = evidenceTable({
    spec: "airlock.qnt",
    main: "airlockDesign",
    ok: false,
    states: 8,
    transitions: 48,
    verdicts: [
      { name: "neverBothOpen", kind: "invariant", holds: true, doc: "The two doors are never open together." },
      { name: "outerDoorOpens", kind: "observation", holds: false },
    ],
  });
  assert.match(table, /^Module `airlockDesign`: 8 reachable states and 48 transitions, all explored\.$/m);
  assert.match(table, /^\| `neverBothOpen` \| invariant \| holds \| The two doors are never open together\. \|$/m);
  assert.match(table, /^\| `outerDoorOpens` \| observation \| never reached \|  \|$/m);
  // Veil counts the states but not the transitions.
  assert.match(evidenceTable({ spec: "counters.qnt", main: "pair", ok: true, states: 4, verdicts: [] }), /^Module `pair`: 4 reachable states, all explored\.$/m);
});

test("describe lists each instance of a module under its own name", { timeout: 60_000 }, async () => {
  const spec = await describe(fixture("counters.qnt"), "pair");
  const names = (entries: { name: string }[]) => entries.map((entry) => entry.name);
  assert.deepEqual(names(spec.variables), ["a::count", "b::count"]);
  assert.deepEqual(names(spec.invariants), ["a::withinLimit", "b::withinLimit"]);
  assert.deepEqual(names(spec.observations), ["a::reachesLimit", "a::passesLimit", "b::reachesLimit", "b::passesLimit", "equal"]);
  assert.equal(spec.invariants[1]?.doc, "The count never passes the limit.");
});

test("describe reports a syntax error with Quint's message, file, line and column", { timeout: 60_000 }, async () => {
  await assert.rejects(describe(fixture("broken.qnt")), /broken\.qnt:4:1: \[QNT000\] mismatched input '}'/);
});

test("the model in the skill's Quint notes passes Quint's type checker", { timeout: 120_000 }, async () => {
  const notes = await readFile(fileURLToPath(new URL("../skills/model-workflows/references/quint.md", import.meta.url)), "utf8");
  const model = /```quint\n([\s\S]*?)```/.exec(notes)?.[1] ?? assert.fail("no quint block in the notes");
  const dir = await mkdtemp(join(tmpdir(), "mves-notes-"));
  try {
    await writeFile(join(dir, "printer.qnt"), model);
    const checked = await runQuint(["typecheck", join(dir, "printer.qnt")]);
    assert.equal(checked.code, 0, checked.output);
  } finally {
    await rm(dir, { recursive: true });
  }
});

const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const run = (cwd: string, ...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });

test("the command line copies the starter and the skill, and refuses to overwrite either", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-cli-"));
  try {
    const created = run(dir, "init", "airlock");
    assert.equal(created.status, 0);
    assert.match(created.stdout, /node --test airlock[/\\]airlock\.test\.mts/);
    assert.match(await readFile(join(dir, "airlock", "airlock.qnt"), "utf8"), /module airlock/);
    assert.match(await readFile(join(dir, "airlock", "airlock.test.mts"), "utf8"), /from "\.\/airlock\.mts"/);
    assert.match(run(dir, "init", "airlock").stderr, /already exists/);

    assert.equal(run(dir, "install-skill", "claude").status, 0);
    assert.match(await readFile(join(dir, ".claude", "skills", "model-workflows", "SKILL.md"), "utf8"), /^name: model-workflows$/m);
    const again = run(dir, "install-skill", "claude");
    assert.deepEqual([again.status, /--force/.test(again.stderr)], [2, true]);
    assert.equal(run(dir, "install-skill", "claude", "--force").status, 0);
    assert.equal(run(dir, "install-skill", "agents").status, 0);

    const help = run(dir, "--help");
    assert.deepEqual([help.status, /mves-check <command>/.test(help.stdout)], [0, true]);
    assert.match(help.stdout, /^Exit codes:\n {2}0 .*\n.*\n {2}1 .*\n.*\n {2}2 {3}An error: a mistake in the arguments, a missing file, a failure of Quint, Java or Veil, or, with --check,\n {6}a document that is out of date\./m);
    assert.equal(run(dir, "verify").status, 2);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the command line rejects a wrong argument with one line on stderr and exit code 2", { timeout: 120_000 }, () => {
  const spec = fixture("counters.qnt");
  const rejected = (message: RegExp, ...args: string[]) => {
    const result = run(process.cwd(), ...args);
    const said = `mves-check ${args.join(" ")} said: ${result.stdout}${result.stderr}`;
    assert.equal(result.status, 2, said);
    assert.match(result.stderr, message, said);
    assert.equal(result.stderr.trimEnd().split("\n").length, 1, said);
  };
  rejected(/needs a command/);
  rejected(/Unknown command "draw"/, "draw", spec);
  rejected(/verify needs/, "verify");
  rejected(/--nope/, "chart", spec, "--nope");
  rejected(/--traces must be a positive integer, not "0"/, "chart", spec, "--main", "ticker", "--traces", "0");
  rejected(/--max-steps must be a positive integer, not "1\.5"/, "chart", spec, "--main", "ticker", "--max-steps", "1.5");
  rejected(/--seed must be a positive integer, not "-1"/, "chart", spec, "--main", "ticker", "--seed=-1");
  rejected(/--traces must be a positive integer, not "many"/, "chart", spec, "--main", "ticker", "--traces", "many");
  rejected(/--vars: nosuch is not a variable of ticker\. Its variables are: n\./, "chart", spec, "--main", "ticker", "--vars", "n,nosuch");
  rejected(/--vars: count is not a variable of pair\. Its variables are: a::count, b::count\./, "chart", spec, "--main", "pair", "--vars", "count");
  rejected(/--expect-violation: reachesTwo is an observation/, "verify", spec, "--main", "ticker", "--expect-violation", "reachesTwo");
  rejected(/--expect-violation: ticker has no invariant or temporal property nosuch/, "verify", spec, "--main", "ticker", "--expect-violation", "nosuch");
  rejected(/--backend must be tlc or veil, not "java"/, "verify", spec, "--main", "ticker", "--backend", "java");
  rejected(/--check needs --file/, "verify", spec, "--main", "ticker", "--check");
  rejected(/--check needs --file/, "chart", spec, "--main", "ticker", "--check");
});

test("verify and chart refuse a document without their blocks before the model checker or the simulator runs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-cli-"));
  try {
    const doc = join(dir, "doc.md");
    await writeFile(doc, "# Doc\n\n<!-- mves:begin chart -->\n<!-- mves:end chart -->\n");
    // Not a Quint model: had Quint run, the command would have failed on the model instead.
    const spec = join(dir, "flow.qnt");
    await writeFile(spec, "This is not a Quint model.\n");
    for (const [command, block] of [["verify", "properties"], ["chart", "transitions"]] as const) {
      const result = run(dir, command, spec, "--file", doc);
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stderr, new RegExp(`doc\\.md: The document has no block ${block}\\.`));
    }
    const missing = run(dir, "verify", spec, "--file", join(dir, "none.md"));
    assert.deepEqual([missing.status, /ENOENT.*none\.md/.test(missing.stderr)], [2, true], missing.stderr);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the command line exits with 2 when Quint cannot read the model or the model is missing", { timeout: 120_000 }, () => {
  const broken = run(process.cwd(), "verify", fixture("broken.qnt"));
  assert.equal(broken.status, 2, broken.stderr);
  assert.match(broken.stderr, /broken\.qnt:4:1: \[QNT000\] mismatched input '}'/);
  for (const command of ["verify", "chart"]) {
    const missing = run(process.cwd(), command, fixture("none.qnt"));
    assert.equal(missing.status, 2, missing.stderr);
    assert.match(missing.stderr, /none\.qnt/);
  }
});

test("a module whose invariant is violated still gives walks, stored walks and a chart", { timeout: 120_000 }, async () => {
  // `onlyOnes` is false as soon as a shop holds 2, which `quint run` stops at unless told not to check invariants.
  const spec = fixture("holds.qnt");
  const breaks = (trace: Trace) => trace.steps.findIndex((step) => (step.state.seen as Set<number>).has(2));
  const walks = await simulate(spec, { traces: 40, maxSteps: 6 });
  assert.equal(walks.length, 40);
  assert.ok(walks.every((trace) => trace.steps.length === 7), "every walk takes all its steps");
  assert.ok(walks.some((trace) => breaks(trace) >= 0 && breaks(trace) < 6), "walks go on after a state that breaks the invariant");

  const dir = await mkdtemp(join(tmpdir(), "mves-violated-"));
  try {
    const stored = await storedWalks(spec, join(dir, "holds.walks.json"), { traces: 40, maxSteps: 6 });
    assert.deepEqual(reached(stored), reached(walks), "the stored walks cover what the walks cover");

    const doc = join(dir, "holds.md");
    await writeFile(doc, "<!-- mves:begin chart -->\n<!-- mves:end chart -->\n<!-- mves:begin transitions -->\n<!-- mves:end transitions -->\n");
    const charted = run(dir, "chart", spec, "--vars", "hold", "--traces", "40", "--max-steps", "6", "--file", doc);
    assert.equal(charted.status, 0, charted.stderr);
    const text = await readFile(doc, "utf8");
    assert.match(text, /^ {4}s\d+: hold = Held\(2\)$/m);
    assert.match(text, /^\| hold = Free \| reserve \| hold = Held\(2\) \|$/m);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("two instances of one module give walks, stored walks, a replay and a chart, each variable under its own name", { timeout: 120_000 }, async () => {
  const spec = fixture("counters.qnt");
  const options = { main: "pair", traces: 5, maxSteps: 4 };
  const walks = await simulate(spec, options);
  // The counters count together until a reaches its limit of 2 and b its limit of 3.
  assert.deepEqual(
    walks[0]?.steps.map((step) => step.state),
    [0, 1, 2, 2, 2].map((a, at) => ({ "a::count": a, "b::count": Math.min(at, 3) })),
  );
  assert.deepEqual(reached(walks), { states: 4, transitions: 4 }, "the numbers of the exhaustive check");

  const counters = (): Driver => {
    const count = { a: 0, b: 0 };
    return {
      actions: { step: () => void ((count.a = Math.min(count.a + 1, 2)), (count.b = Math.min(count.b + 1, 3))) },
      observe: () => ({ "a::count": count.a, "b::count": count.b }),
    };
  };
  assert.deepEqual(await replay(walks, counters), { traces: 5, steps: 20 });

  const dir = await mkdtemp(join(tmpdir(), "mves-pair-"));
  try {
    const stored = await storedWalks(spec, join(dir, "pair.walks.json"), options);
    assert.deepEqual(reached(stored), reached(walks));
    const charted = run(dir, "chart", spec, "--main", "pair", "--vars", "b::count", "--traces", "5", "--max-steps", "4");
    assert.equal(charted.status, 0, charted.stderr);
    assert.match(charted.stdout, /^\| b::count = 2 \| step \| b::count = 3 \|$/m);
    const label = variablesLabel(["b::count"]);
    assert.equal(charted.stdout, `\`\`\`mermaid\n${stateChart(walks, { label })}\n\`\`\`\n\n${transitionTable(walks, { label })}\n`, "a test draws what the command draws");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("the load hook in the conformance notes imports existing .ts code in a project of any module type", { timeout: 60_000 }, async () => {
  const notes = await readFile(fileURLToPath(new URL("../skills/model-workflows/references/conformance.md", import.meta.url)), "utf8");
  const hook = /```ts\n(import \{ registerHooks \}[\s\S]*?)```/.exec(notes)?.[1] ?? assert.fail("no block with registerHooks in the notes");
  const named = 'import { GiftCard } from "../../src/giftCard.ts";\n';
  const check = "\nif (new GiftCard(2).balance !== 2) throw new Error(\"not the card\");\n";
  // The layout of a project with existing code in src/ and the model and its test in models/giftCard/.
  const node = async (type: string | undefined, test: string) => {
    const dir = await mkdtemp(join(tmpdir(), "mves-import-"));
    try {
      await writeFile(join(dir, "package.json"), JSON.stringify({ name: "shop", ...(type ? { type } : {}) }));
      await mkdir(join(dir, "src"));
      await writeFile(join(dir, "src", "giftCard.ts"), "export class GiftCard {\n  balance: number;\n  constructor(amount: number) {\n    this.balance = amount;\n  }\n}\n");
      await mkdir(join(dir, "models", "giftCard"), { recursive: true });
      await writeFile(join(dir, "models", "giftCard", "giftCard.test.mts"), test + check);
      return spawnSync(process.execPath, [join(dir, "models", "giftCard", "giftCard.test.mts")], { cwd: dir, encoding: "utf8" });
    } finally {
      await rm(dir, { recursive: true });
    }
  };
  for (const type of ["commonjs", "module", undefined]) {
    const hooked = await node(type, hook);
    assert.equal(hooked.status, 0, `with the hook, type ${type}: ${hooked.stderr}`);
  }
  for (const type of ["module", undefined]) {
    const plain = await node(type, named);
    assert.equal(plain.status, 0, `a plain import, type ${type}: ${plain.stderr}`);
  }
  // What the hook is for: under "type": "commonjs" Node.js loads the .ts file as CommonJS, which cannot hold `export`.
  assert.match((await node("commonjs", named)).stderr, /does not provide an export named 'GiftCard'/);
  assert.match((await node("commonjs", `const { GiftCard } = await import("../../src/giftCard.ts");`)).stderr, /Unexpected token 'export'/);
});
