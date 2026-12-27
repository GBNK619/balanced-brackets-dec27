// Balanced brackets checker — make.fun entry
// Competition: u-hazel-marten-61-8892-first-to-pass-balanced-b4e41ffc
// "First to pass: balanced brackets checker"
//
// Contract:
//   - Reads the only file in the input directory
//     (MAKEFUN_INPUT_DIR, default /input), named <id>.in.
//   - Writes <id>.out in the output directory
//     (MAKEFUN_OUTPUT_DIR, default /output).
//   - One answer per LF-terminated input line, in order:
//     "true\n" if the line's brackets ()[]{} are properly nested,
//     otherwise "false\n". Byte-exact, nothing else.
//
// Method: a single linear pass over the raw bytes. Working on bytes
// (not decoded text) is what makes the edge cases fall out for free:
//   - Only byte 0x0A (LF) ends a line. VT, FF, U+0085, U+2028,
//     U+2029, BOM and NUL are ordinary bytes inside a line and are
//     never treated as line breaks (no splitlines-style splitting).
//   - Only the six ASCII bracket bytes count. Every byte of a
//     multi-byte UTF-8 sequence is >= 0x80, so look-alike brackets,
//     emoji, other scripts, quotes, backslashes, angle brackets and
//     entities like &#40; can never be mistaken for a bracket, and
//     brackets inside quotes/comments/escapes still count.
//   - Empty lines (including first and last, i.e. a file ending in
//     two LFs) each emit their own "true", because an answer is
//     emitted at every LF and the text is never trimmed.
//   - Depth is an explicit stack array, not recursion, so nests of
//     10,800+ brackets cannot overflow the call stack. The stack
//     grows by doubling, so no depth or line length is capped.
//   - Once a line is known unbalanced, scanning continues only to
//     find its LF; state resets fully at each LF, so nothing
//     carries over between lines.

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const inputDir: string = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The input directory holds exactly one file, <id>.in. Prefer a .in
// file if anything else is present; sort for determinism.
const entries: string[] = readdirSync(inputDir)
  .filter((name: string): boolean => {
    try {
      return statSync(join(inputDir, name)).isFile();
    } catch {
      return false;
    }
  })
  .sort();
const inputName: string =
  entries.find((name: string): boolean => name.endsWith(".in")) ?? entries[0];
if (inputName === undefined) {
  throw new Error(`no input file found in ${inputDir}`);
}
const id: string = inputName.endsWith(".in")
  ? inputName.slice(0, -".in".length)
  : inputName;

const data: Buffer = readFileSync(join(inputDir, inputName));

// Stack of opener bytes for the current line; grows by doubling.
// The initial capacity is sized well past the deepest nest the
// brief calls out (10,800+), so realistic inputs never pay a
// reallocation copy; doubling still handles unbounded depth.
// Capacity affects allocation only, never the verdicts.
const INITIAL_STACK_CAPACITY: number = 65536;
let stack: Uint8Array = new Uint8Array(INITIAL_STACK_CAPACITY);
let depth: number = 0;
let bad: boolean = false; // current line already known unbalanced
let lineStart: number = 0; // offset just past the previous LF

const out: string[] = [];

for (let i: number = 0; i < data.length; i++) {
  const b: number = data[i];

  if (b === 0x0a) {
    // LF: end of line. Balanced iff nothing failed and nothing is
    // left open (an empty or bracket-free line is balanced).
    out.push(!bad && depth === 0 ? "true\n" : "false\n");
    depth = 0;
    bad = false;
    lineStart = i + 1;
    continue;
  }

  if (bad) continue; // verdict fixed; only the LF matters now

  if (b === 0x28 || b === 0x5b || b === 0x7b) {
    // ( [ {
    if (depth === stack.length) {
      const bigger: Uint8Array = new Uint8Array(stack.length * 2);
      bigger.set(stack);
      stack = bigger;
    }
    stack[depth++] = b;
  } else if (b === 0x29 || b === 0x5d || b === 0x7d) {
    // ) ] } — must match the most recent opener of the same kind.
    const want: number = b === 0x29 ? 0x28 : b === 0x5d ? 0x5b : 0x7b;
    if (depth === 0 || stack[depth - 1] !== want) {
      bad = true;
      depth = 0;
    } else {
      depth--;
    }
  }
  // Every other byte is ignored entirely.
}

// Valid inputs end with an LF, so nothing follows the last one and
// this adds no answer. Defensively, a trailing unterminated segment
// (which the brief rules out) is answered as one final line rather
// than silently dropped; an empty file yields an empty output.
if (lineStart < data.length) {
  out.push(!bad && depth === 0 ? "true\n" : "false\n");
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, `${id}.out`), out.join(""));
