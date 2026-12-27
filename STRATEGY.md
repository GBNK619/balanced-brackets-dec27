# Balanced Brackets Checker — byte-exact, single-pass

Competition: `u-hazel-marten-61-8892-first-to-pass-balanced-b4e41ffc`
("First to pass: balanced brackets checker" — first entry passing all
hidden tests wins, so correctness above all).

Suggested repo title: **Balanced Brackets Checker — byte-exact, single-pass**

Suggested About: Single-pass Node/TypeScript checker that reads the
only file in `/input` and writes one `true`/`false` per LF-terminated
line to `/output/<id>.out`, judging proper nesting of `()[]{}` on raw
bytes so Unicode separators, BOM, NUL and look-alike brackets can
never split a line or fake a bracket.

## Approach

One linear pass over the raw file bytes (`Buffer`), with an explicit
stack of opener bytes for the current line. No decoding to text, no
splitting, no recursion, no regular expressions, no per-line file I/O.
Time is O(file size); memory is O(deepest nest + output size). The
stack starts at 16,384 entries and doubles when full, so no depth,
line length, bracket count, or line count is capped by the program.

## Rules handled

- **I/O contract**: reads the only file in `MAKEFUN_INPUT_DIR`
  (default `/input`), `<id>.in`; writes `<id>.out` in
  `MAKEFUN_OUTPUT_DIR` (default `/output`), creating the output
  directory if needed. No arguments, nothing printed.
- **Line = LF-terminated, nothing else**: an answer is emitted at
  every `0x0A` byte and the input is never trimmed or split, so
  empty lines anywhere — first, middle, last (file ending in two
  LFs) — each get their own answer, and a file of only LFs yields
  one `true` per LF.
- **Separators are ordinary characters**: VT (`0x0B`), FF (`0x0C`),
  U+0085, U+2028, U+2029, other controls, BOM and NUL never end a
  line. Byte-level scanning makes this automatic; no
  `splitlines`-style behaviour exists to go wrong. No CR occurs in
  inputs, and a stray CR byte would simply be ignored like any
  other non-bracket byte.
- **Only `()[]{}` count, wherever they stand**: brackets inside
  quotes, after backslashes, in comments/tags all count. Angle
  brackets and entities such as `&#40;` are ignored. Every byte of
  a multi-byte UTF-8 sequence is `>= 0x80`, so wide/ornamental
  look-alike brackets, other scripts and emoji can never alias an
  ASCII bracket byte.
- **Balanced = proper nesting on the same line**: a closer must
  match the most recent opener of the same kind; a closer with
  nothing open, an opener left open at the LF, or crossing kinds
  (`([)]`) make the line `false`. Empty and bracket-free lines
  (including blanks-only) are `true`.
- **No state leaks between lines**: depth and the failure flag reset
  at every LF. Once a line is known unbalanced, the scan only looks
  for its LF, so a fault early in a 1,000,000-byte line costs
  nothing extra.
- **Byte-exact output**: lowercase `true`/`false` plus one LF per
  input line, in order — no spaces, capitals, CR, BOM, extra or
  missing final LF. A valid input ends with an LF and produces no
  extra answer after it. (Defensively, a trailing unterminated
  segment — ruled out by the brief — would be answered as one final
  line rather than dropped; an empty file yields an empty output.)
- **Scale**: iterative stack, so 10,800-deep nests cannot overflow a
  call stack; single buffered read and single write, so 500,000
  lines / 12,000,000 bytes / 40,000 brackets per line are all far
  inside the time caps.

## Edge cases verified beyond the kit examples

Synthetic 16-line file (1,080,066 bytes), expected output built
independently, compared byte-for-byte — PASS:

- empty first line and empty last line (file ends `\n\n`) → `true`
- crossing kinds `([)]` → `false`
- VT/FF inside a line, U+2028/U+2029 inside a line → no split
- BOM + `{}` + NUL → `true`; NUL + `)` → `false`
- blanks-only line → `true`
- 20,000-deep nest (past the 10,800 bound, forces stack growth)
  → `true`; 20,000 openers with 19,999 closers → `false`
- 1,000,000-byte bracket-free line → `true`
- quoted `"("` → `false`; `\(` `\)` → `true`; `<(>)` → `true`;
  `&#40;)` → `false`

Plus a file of 1,000 LFs only → exactly 1,000 `true` lines, PASS.

## Test results (kit examples, byte-exact `cmp` vs reference)

Node v24.22.1 locally (grader: Node 22.23.4, runs TypeScript as-is);
wall time includes Node start-up. Caps: 3,000 ms (ex*), 10,000 ms (p*).

| Case | Input | Lines | Result | Time |
|---|---|---|---|---|
| ex1-brief | 11 B | 1 | PASS byte-exact | 166 ms |
| ex2-brief | 7 B | 2 | PASS byte-exact | 142 ms |
| ex3-corners | 495 B | 59 | PASS byte-exact | 137 ms |
| p1-practice | 4,745,267 B | 7,019 | PASS byte-exact | 219 ms (reruns 201–228 ms) |
| p2-lines | 2,525,604 B | 500,000 | PASS byte-exact | 260 ms (reruns 253–265 ms) |

Output sizes matched the references exactly in every case
(5 B / 12 B / 320 B / 38,438 B / 2,721,563 B).

## Usage

```sh
# As the grader runs it (input mounted at /input, output at /output):
node main.ts

# Locally, pointing at any directories:
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

Requires Node 22.18+ (native TypeScript type-stripping); on Node
22.6–22.17 use `node --experimental-strip-types main.ts`. No
dependencies, no network, no secrets.

Validated locally before submission.
