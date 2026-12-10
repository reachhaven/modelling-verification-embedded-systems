// Tests that run the TLC model checker on the models in fixtures/. Each run of the model checker takes 13 to 21 seconds
// on a machine with 10 cores, and needs Java 21 or later.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { verify } from "@reachhaven/mves-check";

const spec = fileURLToPath(new URL("./fixtures/counters.qnt", import.meta.url));
const fan = fileURLToPath(new URL("./fixtures/fan.qnt", import.meta.url));
const builtins = fileURLToPath(new URL("./fixtures/builtins.qnt", import.meta.url));
const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const summary = (verdicts: { name: string; kind: string; holds: boolean }[]) => verdicts.map(({ name, kind, holds }) => [name, kind, holds]);

test("verify checks each instance of a module under its own name, observations included", { timeout: 600_000 }, async () => {
  const result = await verify(spec, { main: "pair" });
  assert.deepEqual(summary(result.verdicts), [
    ["a::withinLimit", "invariant", true],
    ["b::withinLimit", "invariant", true],
    ["a::reachesLimit", "observation", true],
    ["a::passesLimit", "observation", false],
    ["b::reachesLimit", "observation", true],
    ["b::passesLimit", "observation", false],
    ["equal", "observation", true],
  ]);
  assert.equal(result.verdicts[1]?.doc, "The count never passes the limit.");
  assert.deepEqual([result.states, result.transitions], [4, 4]);
});

test("when an invariant fails, verify still searches the observations", { timeout: 600_000 }, async () => {
  const result = await verify(spec, { main: "ticker" });
  assert.deepEqual(summary(result.verdicts), [
    ["belowTwo", "invariant", false],
    ["reachesTwo", "observation", true],
  ]);
  assert.deepEqual(
    result.verdicts[0]?.counterexample?.map((step) => step.state),
    [{ n: "0" }, { n: "1" }, { n: "2" }],
  );
  assert.equal(result.states, 3, "the observation run explores the whole model");
});

test("verify with TLC checks a model that uses the built-ins Quint 0.35.0-haven.4 defines for Apalache and TLC", { timeout: 600_000 }, async () => {
  const result = await verify(builtins, { backend: "tlc" });
  assert.equal(result.ok, true);
  assert.deepEqual(summary(result.verdicts), [
    ["builtinsHold", "invariant", true],
    ["reachesTwo", "observation", true],
  ]);
  assert.deepEqual([result.states, result.transitions, result.depth], [3, 9, 2]);
});

/** Runs the command line and returns its exit code and output, also when the exit code is not 0. */
const command = (...args: string[]): Promise<{ status: number; stdout: string; stderr: string }> =>
  new Promise((resolve) => {
    execFile(process.execPath, [cli, ...args], (error, stdout, stderr) => resolve({ status: error ? Number(error.code) : 0, stdout, stderr }));
  });

test("--expect-violation takes a temporal property without --temporal, and exits with 0 when it is violated", { timeout: 600_000 }, async () => {
  const result = await command("verify", spec, "--main", "ticker", "--expect-violation", "alwaysBelowTwo");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^\| `alwaysBelowTwo` \| temporal \| violated \| The count stays below two for ever, which is false\. \|$/m);
  // The temporal property is the only run. TLC checks a property of the form always(p) like an invariant and stops
  // at the first state that breaks it, so the result has no numbers of states and transitions.
  assert.match(result.stdout, /^Module `ticker`\.$/m);
});

test("verify exits with 0 when every property holds", { timeout: 600_000 }, async () => {
  const result = await command("verify", fan, "--main", "fanDesign");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^\| `neverFast` \| invariant \| holds \| The fan never runs fast\. \|$/m);
});

test("verify exits with 1 when a property is violated, also when it writes the table, and with 2 when --check finds the document stale", { timeout: 600_000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "mves-verify-"));
  try {
    const doc = join(dir, "fan.md");
    await writeFile(doc, "# Fan\n\n<!-- mves:begin properties -->\n<!-- mves:end properties -->\n\nProse stays.\n");
    const written = await command("verify", fan, "--main", "fanUnlimited", "--file", doc);
    assert.equal(written.status, 1, "a violated invariant fails the command, also when the table is written");
    assert.match(written.stderr, /Updated .*fan\.md\./);
    // The steps in the model's words: an argument that is a variant without a value, and a state variable that holds
    // a variant with one.
    assert.ok(
      written.stdout.includes(
        'Counterexample for neverFast:\n1. init: speed = Off, setter = Nobody\n2. setSpeed("ann", Fast): speed = Fast, setter = SetBy("ann")\n',
      ),
      written.stdout,
    );
    const text = await readFile(doc, "utf8");
    const table = written.stdout.split("\n\nCounterexample")[0] ?? "";
    assert.ok(text.includes(`<!-- mves:begin properties -->\n${table}\n<!-- mves:end properties -->\n\nProse stays.`), text);
    assert.match(text, /^\| `neverFast` \| invariant \| violated \| The fan never runs fast\. \|$/m);

    const stale = text.replace("| violated |", "| holds |");
    await writeFile(doc, stale);
    const checked = await command("verify", fan, "--main", "fanUnlimited", "--file", doc, "--check");
    assert.equal(checked.status, 2, "a stale document is an error, whatever the properties do");
    assert.match(checked.stderr, /fan\.md is out of date with the model/);
    assert.equal(await readFile(doc, "utf8"), stale, "a check changes nothing");
  } finally {
    await rm(dir, { recursive: true });
  }
});
