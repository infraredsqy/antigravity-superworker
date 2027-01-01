import { basename, dirname, join, resolve } from "node:path";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from "node:fs";
import * as fsPromises from "node:fs/promises";
import { mkdir, open as open$1, readFile, readdir, rename, rm, unlink } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { AsyncLocalStorage } from "node:async_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
// src/clock.ts
/**
* The record timestamp "now": the microsecond shape the graph (node records) uses,
* UTC with a literal `Z` (`2026-01-01T00:00:00.000000Z`). Seconds and milliseconds
* come from the wall clock (`Date.now()`), the microsecond tail from the monotonic
* clock (`process.hrtime.bigint()`) — the wall clock is only millisecond-coarse, the
* monotonic clock fills the elapsed time between two readings down to microseconds,
* so the microsecond digits are real and no longer always zero. Strictly increasing
* within the process — writes in the same microsecond each get their own timestamp,
* none shares a value with another.
*
* Lines (state.json), handoff tickets and session files use the seconds
* shape (`2026-01-01T00:00:00Z`): the wall clock truncated to seconds, writes in the
* same second share one reading — the seconds shape is coarse by design.
*/
const PAD_WIDTH = 2;
function pad(value, width = PAD_WIDTH) {
	return String(value).padStart(width, "0");
}
/**
* The second-resolution prefix both shapes share: `YYYY-MM-DDTHH:MM:SS`, UTC. The two spellings below
* are this prefix plus their own tail, so the calendar spelling of one instant is written once.
*/
function utcSecondText(moment) {
	return `${pad(moment.getUTCFullYear(), 4)}-${pad(moment.getUTCMonth() + 1)}-${pad(moment.getUTCDate())}T${pad(moment.getUTCHours())}:${pad(moment.getUTCMinutes())}:${pad(moment.getUTCSeconds())}`;
}
/** The microsecond-shape spelling of an epoch-microsecond reading (seconds and milliseconds go into Date, the last three digits are the microsecond remainder). */
function microTimestampOf(epochUs) {
	const epochMs = Math.floor(epochUs / 1e3);
	const microRemainder = epochUs - epochMs * 1e3;
	const moment = new Date(epochMs);
	return `${utcSecondText(moment)}.${pad(moment.getUTCMilliseconds() * 1e3 + microRemainder, 6)}Z`;
}
/**
* The anchor pair of the microsecond clock: wall clock and monotonic clock each take
* one reading at the same moment, and later microseconds are filled in from the
* monotonic clock's elapsed time. When the monotonic reading drifts from the wall
* clock by more than a millisecond (the clock was set, the machine woke up) the anchor
* is taken again — timestamps always stay close to the wall clock.
*/
let anchorWallUs = 0;
let anchorNs = 0n;
let lastUs = Number.NEGATIVE_INFINITY;
const REANCHOR_TOLERANCE_US = 1e3;
function epochMicros() {
	const wallMs = Date.now();
	const ns = process.hrtime.bigint();
	if (anchorNs === 0n) {
		anchorWallUs = wallMs * 1e3;
		anchorNs = ns;
	}
	let us = anchorWallUs + Number((ns - anchorNs) / 1000n);
	if (Math.abs(wallMs * 1e3 - us) > REANCHOR_TOLERANCE_US) {
		anchorWallUs = wallMs * 1e3;
		anchorNs = ns;
		us = anchorWallUs;
	}
	if (us <= lastUs) us = lastUs + 1;
	lastUs = us;
	return us;
}
/** The microsecond-shape timestamp of now; strictly increasing within the process, one value per write. */
function nowMicro() {
	return microTimestampOf(epochMicros());
}
/** The seconds-shape spelling of an epoch-microsecond reading (the sub-second tail is cut off, UTC with a literal `Z`). */
function secondsTimestampOf(epochUs) {
	return `${utcSecondText(new Date(Math.floor(epochUs / 1e3)))}Z`;
}
/**
* The seconds-shape timestamp of now (the shape lines, handoff tickets and session files
* use); drawn from the same microsecond clock, also increasing within the process.
*
* The spelling is `secondsTimestampOf`'s, not a second one cut out of the micro shape: `nowSeconds`
* is `secondsTimestampOf(epochMicros())`, so the pinned and the live path are one spelling.
*/
function nowSeconds() {
	return secondsTimestampOf(epochMicros());
}
// src/errors.ts
var RecordError = class extends Error {
	code;
	/** The path of the record or the lock being faced when the error happened (for diagnostics; how to present it is up to the caller). */
	path;
	constructor(code, path, message, options) {
		super(message, options);
		this.name = "RecordError";
		this.code = code;
		this.path = path;
	}
};
/** Tell whether a thrown value is a RecordError carrying this code (the wording is not touched, only the code is read). */
function isRecordError(value, code) {
	return value instanceof RecordError && (code === void 0 || value.code === code);
}
/** Wait a while as such (the cadence of backoff retries); it continues by itself when the time is up. */
function sleep(ms) {
	return new Promise((resolveSleep) => {
		setTimeout(resolveSleep, ms);
	});
}
/** The code of a Node disk error (`ENOENT`, `EEXIST`, `EPERM` …); no code means an empty answer. */
function errorCodeOf(error) {
	if (error !== null && typeof error === "object" && "code" in error) {
		const code = error.code;
		if (typeof code === "string") return code;
	}
}
/**
* The one line an error answer carries: an error's message as a sentence, whatever was thrown. The
* one spelling for every sentence that names a failure, so the record IO foundation and its readers
* cannot drift into two wordings of the same throw.
*/
function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* Whether a value is a JSON object: not null, an object, and not an array. The one shape reading of
* "this cell is a table" — records, declarations, tickets, layer files and plugin answers all ask it
* — so the tree cannot drift into two spellings of the same judgement (an array or a bare word is
* not an object anywhere). Only the shape question is shared here: each caller keeps its own
* tolerance for what a shape that is not an object means (some swallow it, some throw).
*/
function isJsonObject(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}
/**
* Whether two byte strings are the same: length first, then byte by byte. The one reading behind
* both "is the file already the bytes we would write" (the layout repair) and "would the merged
* result rewrite the file" (the merge driver) — one comparison, so the two judgements cannot change
* their strictness separately.
*/
function bytesEqual(left, right) {
	if (left.byteLength !== right.byteLength) return false;
	for (let index = 0; index < left.byteLength; index += 1) if (left[index] !== right[index]) return false;
	return true;
}
/** This step failed because the target was absent all along (even the enclosing directory is only a plain file). */
function isMissingPath(error) {
	const code = errorCodeOf(error);
	return code === "ENOENT" || code === "ENOTDIR";
}
/** This step failed because another process is holding the target right now (a brief standoff on Windows). */
function isBusyPath(error) {
	const code = errorCodeOf(error);
	return code === "EPERM" || code === "EACCES";
}
/** This step failed because the target is already there (an exclusive creation met an existing file). */
function isExistingPath(error) {
	return errorCodeOf(error) === "EEXIST";
}
/**
* A path as it is shown and compared: backslashes folded to forward slashes. The one spelling of
* "a path a person reads" — the layout's spec path, the merge driver's verdict, its record-tree
* lookup and the exclude line all take it from here, so a path compared in two places cannot be
* compared by two spellings.
*/
function toPosixSlashes(path) {
	return path.replace(/\\/gu, "/");
}
/** The same path cut into segments: the folded spelling above, split on `/`. */
function splitPosixSlashes(path) {
	return toPosixSlashes(path).split("/");
}
/**
* Whether this location is a file. The reading is the same everywhere it is asked — is a layout file
* in place, is the old directory one `init` laid down, is a settings file at the new home — so it is
* written once:
*
* - a path that is not there answers "no such file" (`ENOENT` / `ENOTDIR`, an absent directory
*   included): a cell that was never written is an answer, not a failure;
* - any other disk error is thrown as it is: a permission or a handle that stops the question is not
*   the same fact as an absent file, and folding it into "no" is how a writer rewrites what it could
*   not read.
*/
function isFileThere(path) {
	return statsSay(path, (stats) => stats.isFile());
}
/** Whether this location is a directory, by the one reading above: absent answers "no", every other disk error is thrown. */
function isDirectoryThere(path) {
	return statsSay(path, (stats) => stats.isDirectory());
}
/**
* Whether anything is at this location at all — a file, a directory, whatever the name holds. The
* question a caller asks when the name itself is the fact: is the new record directory free to land
* (a plain file there is not free either), is this position occupied before an answer is asked about
* it. `isFileThere` / `isDirectoryThere` answer a narrower question and must not stand in for this
* one — a file where a directory is expected would read as "nothing there".
*/
function isOccupied(path) {
	return statsSay(path, () => true);
}
function statsSay(path, reading) {
	try {
		return reading(statSync(path));
	} catch (error) {
		if (isMissingPath(error)) return false;
		throw error;
	}
}
/**
* The standoff readings a removal retries on: both spellings of the standoff code `isBusyPath` takes
* (some runtimes report "another process holds it" as a PermissionError; Node on Windows spells the
* same share violation `EBUSY`). Every removal in the record IO foundation reads it from here, so no
* second list can drift shorter than this one.
*/
function isBusyRemoval(error) {
	return isBusyPath(error) || errorCodeOf(error) === "EBUSY";
}
/**
* Remove a record file:
* absent counts as removed already; on a standoff it backs off and retries at the step's
* own cadence, and if the standoff is still there once the limit is reached the error is
* handed out as it is. The standoff readings come from `isBusyRemoval` above.
*/
async function unlinkWithRetry(path) {
	for (let attempt = 1;; attempt++) try {
		await unlink(path);
		return;
	} catch (error) {
		if (isMissingPath(error)) return;
		if (!isBusyRemoval(error) || attempt >= 4) throw error;
		await sleep(50 * attempt);
	}
}
/**
* Remove a whole directory tree, on the same reading as the file removal above: absent counts as
* removed already; a standoff (another process still holding a file inside the tree, or the
* directory itself) backs off at the step's own cadence and is retried, and if it is still there
* once the limit is reached the error is handed out as it is.
*
* A record's directory is not a record — it goes only after the records that named it have landed
* — but on Windows a directory that is still held throws `EPERM` / `EBUSY` rather than disappearing,
* and a caller reading that as "nothing happened" would be wrong about the record that already
* moved. So the deletion reads the standoff the way every other removal here does, instead of
* trusting `force` (which only swallows `ENOENT`).
*/
async function rmDirWithRetry(path) {
	for (let attempt = 1;; attempt++) try {
		await rm(path, {
			recursive: true,
			force: true
		});
		return;
	} catch (error) {
		if (isMissingPath(error)) return;
		if (!isBusyRemoval(error) || attempt >= 4) throw error;
		await sleep(50 * attempt);
	}
}
/**
* The same removal in its never-throwing spelling, for a leftover nobody is waiting on: a temporary
* file the caller is about to hand out the *original* error over. Absent counts as cleared, a
* standoff is retried at the same cadence over the same readings (it is the loop above), and once
* the limit is reached the file is left where it is — a second error must not cover the first, and
* the next write to that directory's record lands beside it.
*/
async function tryUnlinkWithRetry(path) {
	try {
		await unlinkWithRetry(path);
	} catch {}
}
// src/jsonio.ts
/**
* The only reader and the only writer of `.superworker` records. The reading:
*
* - **the bytes of one record on disk**: two-space indent; non-ASCII written as it is
*   (Chinese text in a record stays readable); **LF on every platform** (machine-read bytes
*   must be the same byte for byte whichever machine wrote them, otherwise a merge of two
*   sides that say the same thing would still rewrite the whole file); no trailing newline;
*   key order is given by the caller — the writers of ideas.json and issues.json sort keys
*   deeply (each writer's own habit), the other records land in construction order. Which
*   record is sorted is in `jsonOptionsForRecord`.
* - **a write is atomic**: the temporary file lands in the target's own directory (a
*   cross-directory rename leaves half a file on the way), created exclusively, written out
*   and fsynced, then renamed into place; when the rename meets a process that is reading,
*   it backs off and retries in small steps (within a limit). Any step failing: the
*   temporary file is cleared, the original file stays as it was, the error is thrown as it
*   is — a reader sees either the old record or the new one, never half of one.
* - **a read has only three readings**: present (`kind: 'present'`); missing
*   (`kind: 'missing'`, whether that counts as empty is up to the caller); unparsable
*   (throws `RecordError`, the code is decidable, never repaired automatically). A read
*   tolerates unknown fields: whatever parses is handed back, no validation, no rewriting.
*/
/**
* The platform line ending. Only the text products a **person** reads follow the platform (the
* dispatch prompt, the run doc, the `started` marker); everything a machine reads — the records
* and the four layout files — is LF on every platform, which `jsonBytes` writes as it is.
*/
const EOL = process.platform === "win32" ? "\r\n" : "\n";
const encoder = new TextEncoder();
/** Byte-strict UTF-8 decoding: a bad byte reports at once; a byte order mark stays in the text (and fails parsing just the same). */
const strictUtf8 = new TextDecoder("utf-8", {
	fatal: true,
	ignoreBOM: true
});
/**
* The bytes of UTF-8 text exactly as it stands — no newline rewriting: the one encoder behind every
* byte writer of this engine (the records, the layout files, the exclude file), so a text that
* `utf8Text` reads back is the same text and the same bytes.
*/
function utf8Bytes(text) {
	return encoder.encode(text);
}
/**
* Strict UTF-8 decoding, the pair of `utf8Bytes`: a bad byte reports at once rather than turning into
* a replacement character, and a byte order mark stays in the text (so it fails parsing just the
* same). The one decoder behind the record reader (`recordValueOf`) and the exclude file's read
* (`initledger.updateExcludeFile`): what these bytes are, and what they say, cannot be judged two
* ways — valid UTF-8 round-trips byte for byte through the encoder above.
*/
function utf8Text(bytes) {
	return strictUtf8.decode(bytes);
}
/**
* One text with every line ending it already carries read as one break: `\r\n`, a doubled `\r\r\n`
* (what rewriting an already-CRLF text produces when the rule is a bare `\n` → `EOL`), and a lone `\r`
* all become `\n`. The one place the newline rule is applied downwards, so the writer below and the
* record spelling beside it cannot disagree about what a line break is.
*/
function lfText(text) {
	return text.replace(/\r+\n|\r/gu, "\n");
}
/**
* The bytes of a text product a person reads (the dispatch prompt, the run doc, the `started` marker):
* the text with its line endings normalized to the platform's (`EOL`), encoded as UTF-8 — the same
* convention the record writer follows, in one spelling. Every text face lands through here, so the
* newline rule has one home. A text that already carries CRLF is normalized, never doubled: the answer
* is one `EOL` per line break, whatever spelling came in.
*/
function textBytes(text) {
	return utf8Bytes(lfText(text).replace(/\n/gu, EOL));
}
/**
* The bytes of one record's text (a node's `spec.md`): the same normalization, written back as LF —
* a record is LF in every platform, so the same text lands byte for byte the same whichever machine
* the plugin ran on. The one spelling beside `textBytes`, and the only difference between them is
* which line ending a line break gets.
*/
function recordTextBytes(text) {
	return utf8Bytes(lfText(text));
}
/**
* Give the key-order options of one record kind when landing: the issue pool and the graph sort keys, the
* rest keep construction order. A name outside this engine's own list keeps construction order too — the
* merge driver hands in the kind words of its own table (`src/ledgermerge/`), and the byte rule is one rule
* for every name.
*/
function jsonOptionsForRecord(record) {
	return record === "ideas" || record === "issues" ? { sortKeys: true } : {};
}
/** Keys are compared by code point, not in UTF-16 code unit order. */
function compareCodePoints(a, b) {
	const left = Array.from(a);
	const right = Array.from(b);
	const shared = Math.min(left.length, right.length);
	for (let i = 0; i < shared; i++) {
		const difference = (left[i]?.codePointAt(0) ?? 0) - (right[i]?.codePointAt(0) ?? 0);
		if (difference !== 0) return difference;
	}
	return left.length - right.length;
}
function sortDeep(value) {
	if (Array.isArray(value)) return value.map(sortDeep);
	if (value !== null && typeof value === "object") {
		const source = value;
		const sorted = Object.create(null);
		for (const key of Object.keys(source).sort(compareCodePoints)) sorted[key] = sortDeep(source[key]);
		return sorted;
	}
	return value;
}
/**
* The bytes of one record on disk — exactly the block `atomicWriteJson` lands.
* A caller that has to tell whether a write would change the file (the merge driver
* later) takes the bytes from here instead of spelling a second serialization itself.
*
* The bytes are LF on every platform: the same record written on two machines has to be the
* same bytes, so that "both sides are byte-identical, nothing to do" can hold at merge time.
*/
function jsonBytes(value, options = {}) {
	const ordered = options.sortKeys === true ? sortDeep(value) : value;
	const text = JSON.stringify(ordered, null, 2);
	if (text === void 0) throw new TypeError("the value jsonBytes received does not serialize to JSON (undefined / function / symbol)");
	return utf8Bytes(text);
}
/** The mark of a top-level JSON number: the literal hangs on a private symbol key JSON cannot spell, and recognising the mark is recognising the number. */
const numberLiteralMark = Symbol("superworker.jsonNumberLiteral");
function isMarkedNumber(value) {
	return typeof value === "object" && value !== null && numberLiteralMark in value;
}
/**
* The on-disk literal of every top-level JSON number (`{"a": 4.0}` → `{a: '4.0'}`). Parsing
* uses a reviver that hangs each number leaf's original literal (`JSON.parse`'s third argument
* `context.source`) on the mark, and only the root object's own cells are taken — a
* configuration layer file is a flat object, so the root level is enough and nested cells are
* not taken.
*/
function topLevelNumberLiterals(text) {
	const annotated = JSON.parse(text, ((_key, value, context) => {
		if (typeof value === "number" && typeof context?.source === "string") return { [numberLiteralMark]: context.source };
		return value;
	}));
	const out = {};
	if (!isJsonObject(annotated)) return out;
	for (const [key, cell] of Object.entries(annotated)) if (isMarkedNumber(cell)) out[key] = cell[numberLiteralMark];
	return out;
}
/**
* The value of one record taken from bytes already in hand: the strict decode and the parse
* `readJsonFile` performs, with its two decidable errors (`invalid_utf8` / `parse_failure`).
*
* Exported because a reader that has to keep the bytes it read parses those same bytes here instead
* of reading the file a second time: the merge driver's three sides decide on the bytes (does the
* merged result differ from `%A`?) *and* on the parsed record, and one read is the only way the two
* cannot come from two different moments of the file.
*/
function recordValueOf(bytes, path, label = path, options = {}) {
	let text;
	try {
		text = utf8Text(bytes);
	} catch (error) {
		throw new RecordError("invalid_utf8", path, `${label} is not valid UTF-8: ${messageOf(error)}`, { cause: error });
	}
	try {
		const value = JSON.parse(text);
		if (options.numberLiterals !== true) return { value };
		return {
			value,
			numberLiterals: topLevelNumberLiterals(text)
		};
	} catch (error) {
		throw new RecordError("parse_failure", path, `${label} parse failure: ${messageOf(error)}`, { cause: error });
	}
}
/**
* Read one record. `label` is the name the caller shows people (`state.json`,
* `signals/<line>/<node>.json`); errors name it, and the path itself is the default.
*/
async function readJsonFile(path, label = path, options = {}) {
	let bytes;
	try {
		bytes = await readFile(path);
	} catch (error) {
		if (isMissingPath(error)) return { kind: "missing" };
		throw error;
	}
	return {
		kind: "present",
		...recordValueOf(bytes, path, label, options)
	};
}
/**
* Land a block of bytes onto `path` as a whole: readers see only the old record or the new one.
* The temporary file shares the target's directory, is created exclusively, renamed after fsync;
* on failure it is cleared away and the original error is handed out.
*/
async function atomicWriteBytes(path, payload) {
	await landTemp(path, payload, (tmp) => renameWithRetry(tmp, path));
}
async function atomicWriteJson(path, value, options = {}) {
	await atomicWriteBytes(path, jsonBytes(value, options));
}
/** The bytes of one file, or null when it is not there (nothing to put back). */
async function snapshotBytes(path) {
	try {
		return await readFile(path);
	} catch {
		return null;
	}
}
/**
* The names in one directory, for the rollback readings of `recordTransaction`: an absent directory
* reads as an empty listing (the round added nothing there, because there was nothing there to add
* to), and a location that is not a directory at all — a plain file where a directory is expected —
* fails loudly through `readdirSync` (`ENOTDIR`) instead of quietly reading as "no names".
*
* The probe before `readdirSync` is `existsSync`, deliberately not `isOccupied` or
* `isDirectoryThere` (`fs-helpers.ts`): routing this through `isOccupied` would turn a permission
* error into a throw where the rollback only needs "did names appear", and `isDirectoryThere` would
* read a file at that location as an empty listing — the ENOTDIR a rollback should never hide. The
* two readings stay apart until one three-state reading (absent / occupied / unreadable) can be
* handed to both.
*/
function listingOf(dir) {
	if (!existsSync(dir)) return /* @__PURE__ */ new Set();
	return new Set(readdirSync(dir, { withFileTypes: true }).map((entry) => entry.name));
}
/**
* Run one round of record writes as a transaction: the named record files are snapshotted before the
* body runs, the named directories' listings are taken with them, and a body that throws puts the files
* back by byte and hands every name the body added to `discard` — no half record is left behind.
*
* The rollback is a round of its own: every snapshot's restore and every discarded name is attempted,
* each one on its own — a step that fails is collected and the round goes on, so one stuck file cannot
* leave the rest of the transaction standing half-rolled-back. When the round is done and something did
* fail along it, one aggregate error is thrown with the body's own error as its `cause`: the reason the
* transaction rolled back is the error a reader needs first, and a disk failure of the rollback must
* never take its place. A rollback that completes cleanly hands out the body's error as it is.
*
* The rollback list is the caller's declaration, not a hand-kept list inside the round: a round that
* grows another landing point names its files and directories in one place, and the restore covers them
* all without a second edit.
*/
async function recordTransaction(options, body) {
	const snapshots = [];
	for (const path of options.files) {
		const bytes = await snapshotBytes(path);
		if (bytes !== null) snapshots.push({
			path,
			bytes
		});
	}
	const listings = (options.dirs ?? []).map((dir) => ({
		dir,
		names: listingOf(dir)
	}));
	try {
		return await body();
	} catch (error) {
		const failures = [];
		for (const snap of snapshots) try {
			await atomicWriteBytes(snap.path, snap.bytes);
		} catch (restoreError) {
			failures.push(`restore ${snap.path}: ${messageOf(restoreError)}`);
		}
		for (const { dir, names } of listings) {
			let current;
			try {
				current = listingOf(dir);
			} catch (listError) {
				failures.push(`list ${dir}: ${messageOf(listError)}`);
				continue;
			}
			for (const name of current) {
				if (names.has(name)) continue;
				try {
					await options.discard?.(name);
				} catch (discardError) {
					failures.push(`discard ${join(dir, name)}: ${messageOf(discardError)}`);
				}
			}
		}
		if (failures.length > 0) throw new Error("the transaction failed, and its rollback did not finish cleanly — the original failure is the cause, and these rollback steps failed too:\n" + failures.map((line) => `  - ${line}`).join("\n"), { cause: error });
		throw error;
	}
}
/**
* Land a block of bytes onto `path` by **exclusive creation**: the file either appears whole (the
* first writer wins) or, when it is already there, is not touched by one byte and Node's own
* `EEXIST` is handed out — the disk's decidable "already there" (the caller branches on the code;
* the foundation adds no vocabulary of its own).
*
* The landing is a same-directory temporary file written out and synced, then hard-linked onto the
* target name: the link is the moment the file comes into existence, so a reader sees either the
* old nothing or the whole new file, never half of one, and two creators racing on one target name
* cannot both win — the second link reports `EEXIST` and its temporary file is cleared. This is
* the run doc's landing (`<record>/nodes/<node>/run.md`): the first dispatch preparation sets it up,
* and whatever a live session has written into it since is never overwritten.
*/
async function exclusiveCreateBytes(path, payload) {
	const linkIntoPlace = fsPromises;
	await landTemp(path, payload, (tmp) => linkIntoPlace.link(tmp, path));
}
/**
* The one landing a block of bytes onto `path` goes through: the temporary file sits in the target's
* own directory (a cross-directory rename leaves half a file on the way), is created exclusively,
* written out and fsynced; `place` is the one step that differs between the two landings — a rename
* onto the target (atomic write) or a hard link onto it (exclusive creation). The temporary file is
* cleared either way once `place` is done (after a rename it is already gone), and on any failure the
* handle is closed, the temporary file is cleared and the original error is handed out as it is — the
* original record stays as it was, and a reader sees either the old file or the new one, never half.
*
* The temporary name's rule, the fsync moment and the failure cleanup therefore have one home: a
* hardening of any of them lands for both writers at once instead of one of them keeping half the fix.
*/
async function landTemp(path, payload, place) {
	const dir = dirname(path);
	await mkdir(dir, { recursive: true });
	let handle;
	const tmp = join(dir, tempName(basename(path)));
	try {
		handle = await open$1(tmp, "wx");
		await handle.writeFile(payload);
		await handle.sync();
		await handle.close();
		handle = void 0;
		await place(tmp);
	} catch (error) {
		if (handle !== void 0) try {
			await handle.close();
		} catch {}
		await discardTemp(tmp);
		throw error;
	}
	await discardTemp(tmp);
}
let tempSequence = 0;
function tempName(target) {
	tempSequence += 1;
	return `.${target}.${`${Date.now().toString(36)}-${tempSequence}-${Math.random().toString(36).slice(2, 10)}`}.tmp`;
}
/** A rename meeting a process that is reading (a brief standoff on Windows) backs off and retries. */
async function renameWithRetry(from, to) {
	for (let attempt = 1;; attempt++) try {
		await rename(from, to);
		return;
	} catch (error) {
		if (!isBusyPath(error) || attempt >= 4) throw error;
		await sleep(50 * attempt);
	}
}
/**
* Clear a leftover temporary file: the foundation's one removal protocol, in its never-throwing
* spelling (`fs-helpers.tryUnlinkWithRetry`) — absent counts as cleared, a brief standoff (EPERM,
* EACCES, EBUSY) backs off and retries, and if it will not clear it is left in place: the original
* error is the thing to hand out. Leaving a `.<name>.<entropy>.tmp` behind is silent, so it must
* not be given up on the first busy reading.
*/
async function discardTemp(tmp) {
	await tryUnlinkWithRetry(tmp);
}
// src/state.ts
/**
* The state ledger's record-layer primitives: the one reading and writing of `state.json` and the
* claim readers every consumer shares. This module keeps only record-shape dependencies (errors,
* record IO, paths, frozen types) — the settings chain and the cycles verbs both depend on it, and
* it depends on neither: the settings chain no longer imports the cycles verbs, the cycles verbs
* depend one way on the settings chain, and no module cycle remains.
*
* - the whole document is carried through (`data`), and its `cycles` table is normalized into line
*   records in place: a missing or non-list table is empty, and an entry that is not a line record
*   is dropped, so a hand-edited or half-merged record cannot crash one reader while another looks
*   past it. A document whose top level is not a JSON object is refused, never read as empty.
* - the claim readers accept both on-disk roster shapes: the canonical `[{ id, since }]` and the
*   old bare id string, read as `since: null`.
*/
function isCycleRecord(value) {
	return isJsonObject(value);
}
/**
* The one reading of state.json — the record tree's lines table — for the whole engine: the cycles
* verbs and the settings chain both ask it, so "where the table is, how an entry is recognized, what
* a bad shape reads as" is written here once.
*
* The whole document is handed back (the lines own only the `cycles` table, every other top-level key
* is carried back as it was), and the table is normalized in place: a missing or non-list `cycles` is
* an empty table, and entries that are not line records are dropped — which keeps a hand-edited table
* from crashing one reader while the other looks past it.
*
* One shape is refused rather than normalized: a document whose top level is not a JSON object is not
* a record at all. Reading it as an empty table would hand every reader "nothing is held", and a reader
* that acts on that (the temp sweep) would delete what a line holds — so the gate is here, once.
*/
async function readStateLedger(paths) {
	const read = await readJsonFile(paths.stateJson, "state.json");
	const document = read.kind === "present" ? read.value : {};
	if (!isJsonObject(document)) throw new RecordError("parse_failure", paths.stateJson, "state.json is not an object with a cycles list; refusing to read it as a record");
	const data = document;
	if (!Array.isArray(data.cycles)) data.cycles = [];
	const table = data.cycles;
	for (let index = table.length - 1; index >= 0; index -= 1) if (!isCycleRecord(table[index])) table.splice(index, 1);
	return {
		data,
		cycles: table
	};
}
/** One line by exact id — never a prefix guess for the caller; not on the table answers `undefined`. */
function findCycleRecord(ledger, cycleId) {
	return ledger.cycles.find((record) => record.id === cycleId);
}
/**
* Find one line by the exact id the caller named, and refuse `cycle_not_found` when the account does
* not hold it — the one finding-and-refusing for every caller that names a line: the cycles verbs, the
* settings chain's cycle layer and the conductor's line reader. The code is the error table's; the
* sentence is written here, once, so one absence has one answer wherever a caller meets it.
*/
function cycleRecordOrRefuse(paths, ledger, cycleId) {
	const record = findCycleRecord(ledger, cycleId);
	if (record === void 0) throw new RecordError("cycle_not_found", paths.stateJson, `cycle "${cycleId}" not found in state.json`);
	return record;
}
/**
* Write state.json back: the whole document as it was, only the lines table changed, in construction
* order (state is not sorted). The one spelling of that write — every line verb and the graph layer's
* split (which changes the account under its own lock) come through here.
*/
async function writeStateLedger(paths, ledger) {
	await atomicWriteJson(paths.stateJson, ledger.data, jsonOptionsForRecord("state"));
}
/**
* The roster a line holds, canonical shape: `[{id, since}]`; the old on-disk shape (a bare id string)
* reads as since null. **The one reading of "what a claim looks like on disk"** — the line verbs read it
* through `holdingIds`, and the plugin seam's `readCycles` cell hands a plugin's storage the table with
* every roster already turned through this, so a plugin never judges the two shapes a second time.
*/
function cycleHoldingOf(record) {
	const holding = record.holding;
	if (!Array.isArray(holding)) return [];
	const out = [];
	for (const item of holding) if (isJsonObject(item) && typeof item.id === "string" && item.id !== "") out.push({
		id: item.id,
		since: item.since ?? null
	});
	else if (typeof item === "string" && item !== "") out.push({
		id: item,
		since: null
	});
	return out;
}
/** The ids of the nodes one line holds right now, read through the roster's one canonical shape. */
function holdingIds(record) {
	return cycleHoldingOf(record).map((item) => item.id);
}
/** The ids of the nodes one line holds right now, accepting both on-disk shapes — the canonical one and a bare id string (the single exit of the read side). */
function cycleHoldingIds(record) {
	return holdingIds(record);
}
/**
* The node ids every line holds right now, as one set: the `holding` ids of all lines through the one
* claim reader (`cycleHoldingIds`). The temp sweep and the `dag list` marks read the same answer from
* here, so the aggregation is not spelled a second time.
*/
function holdingIdsOfAll(cycles) {
	const held = /* @__PURE__ */ new Set();
	for (const record of cycles) for (const id of cycleHoldingIds(record)) held.add(id);
	return held;
}
/** The lines holding one node right now, read through the same claim reader: both on-disk shapes count. */
function holdingCycles(ledger, nodeId) {
	return ledger.cycles.filter((record) => holdingIds(record).includes(nodeId));
}
// src/graph.ts
/** Whether one cell of the `nodes` table is a node record: a JSON object (an array or a bare word is not). */
function isNodeRecord(value) {
	return isJsonObject(value);
}
async function readNodeTable(paths) {
	const read = await readJsonFile(paths.ideasJson, "ideas.json");
	const document = read.kind === "present" ? read.value : {};
	if (!isJsonObject(document)) throw new RecordError("parse_failure", paths.ideasJson, "ideas.json is not an object with a nodes table; refusing to read it as a record");
	const data = document;
	const raw = data.nodes;
	const nodes = Object.create(null);
	if (isJsonObject(raw)) {
		for (const [uid, record] of Object.entries(raw)) if (isNodeRecord(record)) nodes[uid] = record;
	}
	data.nodes = nodes;
	return {
		data,
		nodes
	};
}
/**
* The node table as one snapshot: the records read once by the caller (absent means an empty graph).
* The plugin seam takes this shape and never reads ideas.json itself; the reading underneath is the one
* above, so the seam and the engine cannot disagree about what a bad table reads as.
*/
async function readGraphSnapshot(paths) {
	return { nodes: (await readNodeTable(paths)).nodes };
}
/** Normalise a list of words: trim each word, drop the empty ones, keep the given order, drop duplicates. */
function normalizeWordList(raw) {
	const out = [];
	for (const item of raw) {
		const word = typeof item === "string" ? item.trim() : "";
		if (word && !out.includes(word)) out.push(word);
	}
	return out;
}
/**
* The short spelling of an id: the eight characters the plan, the receipt and a line record cite a
* node by. The one definition of the width: `words/out`'s printer and the other print faces of the
* word layer cite this rule rather than slicing an id themselves; the merge driver's own id cells
* (`ledgermerge/`) are a separate face and still spell their own.
*/
function short$1(id) {
	return id.slice(0, 8);
}
/**
* Whether a keyed table owns this name itself: the node table and the adjacency tables are plain
* objects, so a membership test that walked the prototype would read `constructor`, `toString`,
* `__proto__` and their kin as members of a graph that never heard of them — a read would answer
* from a wider layer under a name the graph has never heard of, and a write would mint an edge to
* one. The one membership test of the node table and the adjacency tables; the settings chain
* gates its own tables the same way (`Object.hasOwn` in `config.ts`).
*/
function ownsKey(table, key) {
	return Object.hasOwn(table, key);
}
/**
* The one unique-prefix reading of a list of names: the name itself first, then a prefix long enough
* to name exactly one; several matches refuse (no guessing), none answers `null`. The node table's
* ids read through it (`resolveNodeKey` over the table's keys), and so do one record's dependency
* edges (`dag.unlink` over the deps list) — the same judgement two faces of the graph used to spell
* twice, so a prefix cannot get two verdicts. `noun` is what the refusal calls the things matched.
*/
function uniqueKeyOf(uid, keys, noun) {
	if (keys.includes(uid)) return uid;
	const matches = keys.filter((key) => key.startsWith(uid));
	if (matches.length === 1) return matches[0];
	if (matches.length > 1) throw new Error(`"${uid}" matches multiple ${noun} (${matches.join(", ")})`);
	return null;
}
/**
* The key one id spelling names on the node table: a full id is taken as it is, and a prefix long
* enough to be unique is taken too. A prefix matching several keys is refused (no guessing), and
* one matching none comes back as `null` — `resolveNodeId` throws that absence, `dag.get` folds it
* into `null`. The one matching of an id spelling: every verb on the graph that speaks in ids
* shares it, so one prefix gets the same verdict on every verb. The matching itself is the graph
* layer's one unique-prefix reading (`uniqueKeyOf`), over the table's own keys.
*/
function resolveNodeKey(uid, nodes) {
	return uniqueKeyOf(uid, Object.keys(nodes), "nodes");
}
/** The id spelling resolved all the way: the key `resolveNodeKey` names, refused when it names nothing. */
function resolveNodeId(uid, nodes) {
	const key = resolveNodeKey(uid, nodes);
	if (key === null) throw new Error(`node ${uid} not found`);
	return key;
}
function adjacency(nodes) {
	const adj = Object.create(null);
	for (const [uid, node] of Object.entries(nodes)) adj[uid] = [...node.dependencies ?? []];
	return adj;
}
/** The reverse adjacency table: {node: [the nodes that depend on it, ...]}; edges pointing outside the adjacency table do not enter it. */
function reverseAdjacency(adj) {
	const rev = Object.create(null);
	for (const uid of Object.keys(adj)) rev[uid] = [];
	for (const [uid, deps] of Object.entries(adj)) for (const dep of deps) if (ownsKey(rev, dep)) rev[dep].push(uid);
	return rev;
}
/** The pair above, built once from one node table. */
function graphTables(nodes) {
	const adj = adjacency(nodes);
	return {
		adj,
		rev: reverseAdjacency(adj),
		nodeIds: new Set(Object.keys(nodes))
	};
}
/** Whether the pair above was built from exactly this node table: the same ids, none missing, none extra. */
function tablesDescribe(tables, nodes) {
	const ids = Object.keys(nodes);
	if (ids.length !== tables.nodeIds.size) return false;
	return ids.every((uid) => tables.nodeIds.has(uid));
}
/**
* The same pair kept to the nodes still in play: a completed node is not ranked, and an edge to one
* is an edge out of the subgraph. Dropping those keys and those ends in one pass over the whole
* graph's pair gives what `adjacency` / `reverseAdjacency` would build from that subgraph alone — the
* order of the dependents included, which is the order they were read in.
*/
function unfinishedTables(tables, nodes) {
	const playing = (uid) => {
		const node = nodes[uid];
		return node !== void 0 && (node.status ?? "todo") !== "completed";
	};
	const adj = Object.create(null);
	for (const [uid, deps] of Object.entries(tables.adj)) {
		if (!playing(uid)) continue;
		adj[uid] = deps.filter((dep) => playing(dep));
	}
	const rev = Object.create(null);
	for (const [uid, dependents] of Object.entries(tables.rev)) {
		if (!playing(uid)) continue;
		rev[uid] = dependents.filter((dependent) => playing(dependent));
	}
	return {
		adj,
		rev,
		nodeIds: tables.nodeIds
	};
}
/** Whether start can reach target along dependency edges; if so the path comes back with it (both ends are in the path). */
function canReach(adj, start, target, visited = /* @__PURE__ */ new Set()) {
	if (start === target) return [true, [target]];
	if (visited.has(start)) return [false, []];
	visited.add(start);
	for (const next of adj[start] ?? []) {
		if (!ownsKey(adj, next)) continue;
		const [found, path] = canReach(adj, next, target, visited);
		if (found) return [true, [start, ...path]];
	}
	return [false, []];
}
/** Kahn topological order: dependencies first, dependents after; nodes left on a cycle are appended at the end in their original order. The reverse table is the caller's when it already holds one (`GraphTables.rev`). */
function topologicalOrder(adj, rev = reverseAdjacency(adj)) {
	const inDegree = Object.create(null);
	for (const [uid, deps] of Object.entries(adj)) {
		let count = 0;
		for (const dep of deps) if (ownsKey(adj, dep)) count += 1;
		inDegree[uid] = count;
	}
	const order = [];
	const queue = Object.keys(inDegree).filter((uid) => inDegree[uid] === 0);
	while (queue.length > 0) {
		const uid = queue.shift();
		order.push(uid);
		for (const dependent of rev[uid] ?? []) if (ownsKey(inDegree, dependent)) {
			inDegree[dependent] -= 1;
			if (inDegree[dependent] === 0) queue.push(dependent);
		}
	}
	for (const uid of Object.keys(adj)) if (!order.includes(uid)) order.push(uid);
	return order;
}
/**
* The urgency score: the fewer unfinished downstream blocks a node has, the more urgent it is.
* Normalised by the size of the transitive dependency set, so the least urgent node on the graph
* gets 0.
*/
function urgencyScores(adj, rev = reverseAdjacency(adj)) {
	const topo = topologicalOrder(adj, rev);
	const depSet = Object.create(null);
	for (const uid of topo) {
		const set = /* @__PURE__ */ new Set([uid]);
		for (const dep of adj[uid] ?? []) {
			if (!ownsKey(depSet, dep)) continue;
			for (const item of depSet[dep]) set.add(item);
		}
		depSet[uid] = set;
	}
	const raw = Object.create(null);
	for (const [uid, set] of Object.entries(depSet)) raw[uid] = -(set.size - 1);
	const values = Object.values(raw);
	if (values.length === 0) return raw;
	const offset = -Math.min(...values);
	const scores = Object.create(null);
	for (const [uid, value] of Object.entries(raw)) scores[uid] = value + offset;
	return scores;
}
/** The importance score: count the transitive dependents (itself excluded); the more nodes depend on it, the more important it is. */
function importanceScores(adj, rev = reverseAdjacency(adj)) {
	const topo = topologicalOrder(adj, rev);
	const dependentSet = Object.create(null);
	for (const uid of [...topo].reverse()) {
		const set = /* @__PURE__ */ new Set([uid]);
		for (const dependent of rev[uid] ?? []) {
			if (!ownsKey(dependentSet, dependent)) continue;
			for (const item of dependentSet[dependent]) set.add(item);
		}
		dependentSet[uid] = set;
	}
	const scores = Object.create(null);
	for (const [uid, set] of Object.entries(dependentSet)) scores[uid] = set.size - 1;
	return scores;
}
/**
* Read urgency and importance off the unfinished subgraph: the one place either score is computed.
* `tables` is the graph's own pair when the caller already read it (`dag.info` reads one node's
* dependents off the same tables); left out, the pair is built from the table in hand.
*
* A pair carries the ids it was built from (`GraphTables.nodeIds`), and a pair describing another
* table is refused rather than trusted: ranking this graph by another graph's edges would order it
* silently wrong. The ranking falls back to a pair built from `nodes` and says so through
* `tablesFrom`.
*/
function rankScores(nodes, tables = graphTables(nodes)) {
	const fromGiven = tablesDescribe(tables, nodes);
	const { adj, rev } = unfinishedTables(fromGiven ? tables : graphTables(nodes), nodes);
	return {
		urgency: urgencyScores(adj, rev),
		importance: importanceScores(adj, rev),
		tablesFrom: fromGiven ? "given" : "rebuilt"
	};
}
/**
* The Eisenhower ordering of a set of ids: importance first, urgency after. An id with no score
* (completed, shelved, or absent from the table) counts as 0, and ties keep the order the ids came
* in — `Array.prototype.sort` is stable. The one ordering rule of the graph layer: `dag.list`,
* `dag.info` and a line's ranking all read from here.
*/
function eisenhowerOrder(ids, scores) {
	const order = [...ids];
	order.sort((a, b) => (scores.importance[b] ?? 0) - (scores.importance[a] ?? 0) || (scores.urgency[b] ?? 0) - (scores.urgency[a] ?? 0));
	return order;
}
/**
* The one reading of ready: **the node itself is todo** (an absent status reads todo, as `api.md`
* says; only a node that left todo is out of the game), **every dependency is delivered** (a
* dangling dependency counts as delivered — that is what `validate` should name, and it must not
* stall the whole line), and — when the caller names the closing moment — a node in
* `assumeCompleted` reads as already delivered.
*
* `assumeCompleted` is the closing reading: the node being closed has not been written back to its
* status yet, so counting it delivered is what shows the downstream it just unlocked; the same set
* also drops the closing node itself from the ready set. The criterion is not copied anywhere else:
* `dag.list` / `dag.search` / `dag.info`, a line's ranking and the planner all call this.
*/
function nodeReady(uid, allNodes, options = {}) {
	const assumed = options.assumeCompleted;
	if (assumed !== void 0 && assumed.has(uid)) return false;
	const node = allNodes[uid];
	if (node === void 0) return false;
	if ((node.status ?? "todo") !== "todo") return false;
	for (const dep of node.dependencies ?? []) {
		if (!ownsKey(allNodes, dep)) continue;
		if (assumed !== void 0 && assumed.has(dep)) continue;
		if ((allNodes[dep].status ?? "todo") !== "completed") return false;
	}
	return true;
}
/** Three-colour DFS for cycles; on finding one it returns (true, cycle path), whose ends are the same node. */
function detectCycle(adj) {
	const WHITE = 0;
	const GRAY = 1;
	const BLACK = 2;
	const colour = Object.create(null);
	for (const uid of Object.keys(adj)) colour[uid] = WHITE;
	const parent = Object.create(null);
	const outPath = [];
	const visit = (uid) => {
		colour[uid] = GRAY;
		for (const next of adj[uid] ?? []) {
			if (!(next in colour)) continue;
			if (colour[next] === GRAY) {
				const path = [next];
				let current = uid;
				while (current !== next && current !== void 0) {
					path.push(current);
					current = parent[current];
				}
				path.push(next);
				path.reverse();
				outPath.push(...path);
				return true;
			}
			if (colour[next] === WHITE) {
				parent[next] = uid;
				if (visit(next)) return true;
			}
		}
		colour[uid] = BLACK;
		return false;
	};
	for (const uid of Object.keys(adj)) if (colour[uid] === WHITE && visit(uid)) return [true, outPath];
	return [false, []];
}
// src/env.ts
/**
* The six runtime environment switches, in the one place that reads them.
*
* A switch is read **on every call**, never cached at import time: a sandbox that moves the
* machine layer or the plugin folder between two calls is answered on the second call. The
* precedence is the same for all of them — an explicit option handed in on the call wins, the
* environment variable sits underneath it, and the built-in default underneath both — so a test
* that shuts one of them into a temporary directory never has the environment run over it, and a
* process that states nothing behaves exactly as it did before these switches were read here.
*
* The names and what each one moves:
*
* - `SUPERWORKER_HOME_DIR` — the machine layer's home: `<home>/.superworker/config.json`, and nothing else.
* - `SW_DOORS_DIR` — the unified local host-door directory, overriding every home-derived location.
* - `SUPERWORKER_PLUGINS_DIR` — the folder one plugin per sub-folder is read from; whitespace is cut off,
*   a value opening with `~` is expanded to this machine's home (`~` alone is the home itself),
*   and an empty value means the default `<root>/plugins`.
* - `DSH_CONDUCT_SPAWN_DRY_RUN` — the drill switch: read like every other switch (trimmed first, a
*   blank value is no value at all), then anything but `0`, `false`, `False` is on.
* - `DSH_CONDUCT_MODEL` — the model route this machine hands the sessions it opens (`provider/model`);
*   a per-call name wins over it, and a line's own `model` policy wins over both.
* - `DSH_SESSION_ID` — the session id of this process itself: a node registered here notes the
*   conversation it was born in under that id.
*/
const SUPERWORKER_HOME_DIR = "SUPERWORKER_HOME_DIR";
const SW_DOORS_DIR = "SW_DOORS_DIR";
const SUPERWORKER_PLUGINS_DIR = "SUPERWORKER_PLUGINS_DIR";
const DSH_CONDUCT_SPAWN_DRY_RUN = "DSH_CONDUCT_SPAWN_DRY_RUN";
const DSH_CONDUCT_MODEL = "DSH_CONDUCT_MODEL";
const DSH_SESSION_ID = "DSH_SESSION_ID";
/** The words the drill switch reads as off; every other value (including none at all) is its own word. */
const DRY_RUN_OFF = [
	"",
	"0",
	"false",
	"False"
];
/** One switch as a trimmed non-empty string; an absent or blank value is `undefined` (the default speaks instead). */
function switchedFrom(name, env) {
	const raw = env[name];
	if (raw === void 0) return void 0;
	const text = raw.trim();
	return text === "" ? void 0 : text;
}
/** One switch as a trimmed non-empty string off this process's own environment; an absent or blank value is `undefined` (the default speaks instead). */
function switched(name) {
	return switchedFrom(name, process.env);
}
/**
* A path-shaped value with a leading `~` opened up: a bare `~` is this machine's home, and `~/x` is
* `x` under it. A `~` opening a longer word (`~user`) is left as written — this engine resolves no
* other user's home, and a path that only looks like one must not be guessed at.
*/
function expandHome(value) {
	if (value === "~") return homedir();
	if (value.startsWith("~/")) return join(homedir(), value.slice(2));
	return value;
}
/** `SUPERWORKER_HOME_DIR` read off the environment table handed in, not this process's own: the one reader a caller with an injected env asks, so the switch's name stays spelled here alone. */
function envHomeDirFrom(env) {
	return switchedFrom(SUPERWORKER_HOME_DIR, env);
}
/** `SW_DOORS_DIR` read off the environment table handed in, not this process's own: the same expansion rule as the process's own reading, one reader either way. */
function envDoorsDirFrom(env) {
	const stated = switchedFrom(SW_DOORS_DIR, env);
	return stated === void 0 ? void 0 : expandHome(stated);
}
/** `SUPERWORKER_PLUGINS_DIR`: the plugin folder, or `undefined` when the switch names none; a `~` at its head is expanded. */
function envPluginsDir() {
	const stated = switched(SUPERWORKER_PLUGINS_DIR);
	return stated === void 0 ? void 0 : expandHome(stated);
}
/** `DSH_CONDUCT_SPAWN_DRY_RUN`: whether this dispatch is a drill (the switch's own truthiness rule). */
function envSpawnDryRun() {
	const stated = switched(DSH_CONDUCT_SPAWN_DRY_RUN);
	return stated !== void 0 && !DRY_RUN_OFF.includes(stated);
}
/**
* `DSH_CONDUCT_MODEL`: the model route this machine's sessions open with, or `undefined`.
*
* The value is carried as one word in the ecosystem's own spelling, `provider/model`; this layer
* neither splits it nor knows providers — whoever opens the session does.
*/
function envModel() {
	return switched(DSH_CONDUCT_MODEL);
}
/** `DSH_SESSION_ID`: the session id of this process itself, or `undefined` when nothing names one. */
function envSessionId() {
	return switched(DSH_SESSION_ID);
}
// src/paths.ts
/**
* The `.superworker` directory layout: the record directory, the records this engine keeps, the signals
* directory, node directories, metadata and session files.
*
* Every write location is given by the constants and functions here; no arbitrarily spelled path
* string is accepted as a location. Item by item (the record directory, the records this engine owns, and
* the separate locations of session files and the issue pool):
*
*   <root>/.superworker/                        record directory
*     state.json                         lines (the `cycles` table)
*     ideas.json                         nodes (the `nodes` table)
*     issues/issues.json                 issue pool (the `issues` table; kept in the issues/ subdirectory)
*     config.json                        project-layer settings (init lands the starter preset's fields there; the machine layer is `<home>/.superworker/config.json`)
*     signals/<line>/<node>.json         handoff tickets
*     nodes/<node>/                      node directory (spec, run.md run doc, report group, temp/; `config.json` is a settings layer of one node's own)
*     worktrees/<short id>/              the worktree of one node under the parallel mode (one checkout per node, removed after the merge back at closing)
*     meta/                              where the pipeline pieces live (cross-process lock, session files, dispatch pieces)
*       ledger.lock                      cross-process lock (present while held, an empty file)
*       sessions/<node>.json             session file
*       launch/<line>/<node>/prompt.txt  the prompt handed to the session at dispatch (written by dispatch later)
*       launch/<line>/<node>/started     the marker of a successful dispatch: this node's session is already running
*/
const RECORD_DIR_NAME = ".superworker";
/**
* The project root a word acts on: the directory named, else the caller's own — as it is, with one
* exception. Inside a linked worktree the ledger is not the worktree's own copy: in parallel mode a
* node's code work goes into the main tree's `.superworker/worktrees/<short id>`, and the worktree
* holds a copy of `.superworker/` as of the fork, so a recording command that accepted it would
* settle on a stale snapshot. A worktree root is recognised by its `.git` being a **file** pointing
* at `<main>/.git/worktrees/<name>`; that pointer leads back to the main tree, and only when the
* main tree really has a `.superworker/`. Everything else — a subdirectory, a submodule (its `.git`
* file points at `.git/modules/…`), a directory that is no project at all — is answered as the
* directory it is. Nothing climbs to a repository root: the engine itself refuses a folder with no
* `.superworker` of its own rather than trying one above it.
*
* It lives here, beside the layout it resolves against: the words layer asks it before every verb
* and a plugin's command surface reaches it through `ctx.projectRootOf`.
*/
function projectRootOf(named, start) {
	const base = named === void 0 || named === "" ? start : resolve(named);
	return mainTreeOf(base) ?? base;
}
/** The main tree a linked worktree's checkout root points back at, or `null` when this is no worktree root. */
function mainTreeOf(start) {
	const dotGit = join(start, ".git");
	if (!isFileThere(dotGit)) return null;
	let firstLine;
	try {
		firstLine = readFileSync(dotGit, "utf8").split("\n")[0].trim();
	} catch {
		return null;
	}
	if (!firstLine.startsWith("gitdir:")) return null;
	const target = firstLine.slice(7).trim();
	if (target === "") return null;
	const gitdir = resolve(start, target);
	if (basename(dirname(gitdir)) !== "worktrees") return null;
	const main = resolve(gitdir, "..", "..", "..");
	if (!isDirectoryThere(join(main, ".superworker"))) return null;
	return main;
}
/**
* The record file names and the handoff tickets' directory name: `recordPaths` builds every location from
* these, and the merge driver recognises a record by the same names (a second spelling of them is a second
* landing table, which is exactly what the driver must not have).
*/
const STATE_FILE_NAME = "state.json";
const IDEAS_FILE_NAME = "ideas.json";
const SIGNALS_DIR_NAME = "signals";
function recordPaths(projectRoot) {
	const recordDir = join(projectRoot, RECORD_DIR_NAME);
	return {
		root: projectRoot,
		recordDir,
		stateJson: join(recordDir, STATE_FILE_NAME),
		ideasJson: join(recordDir, IDEAS_FILE_NAME),
		issuesJson: join(recordDir, "issues", "issues.json"),
		configJson: join(recordDir, "config.json"),
		signalsDir: join(recordDir, SIGNALS_DIR_NAME),
		nodesDir: join(recordDir, "nodes"),
		worktreesDir: worktreesIn(recordDir),
		metaDir: join(recordDir, "meta"),
		sessionsDir: join(recordDir, "meta", "sessions"),
		relayFaultsDir: join(recordDir, "meta", "relay-faults"),
		pluginEventsDir: join(recordDir, "meta", "plugin-events")
	};
}
/**
* The parallel-mode worktree area of one record directory: `<record>/worktrees/`. It takes the
* record directory itself rather than a project root, so the readers of a record directory under
* another name (the legacy `.pf` a migration inspects for a checked-out worktree) ask the same
* question, and the landing is spelled here once either way.
*/
function worktreesIn(recordDir) {
	return join(recordDir, "worktrees");
}
/** The cross-process lock of one record directory: `<record>/meta/ledger.lock` — the project tree's own lock, or the old directory's before a move. */
function ledgerLockIn(recordDir) {
	return join(recordDir, "meta", "ledger.lock");
}
/** The settings file of one machine-layer home: `<home>/<record dir name>/config.json` — the current name, or the old one a migration copies forward. */
function configIn(home, dirName) {
	return join(home, dirName, "config.json");
}
/**
* One name that becomes one directory or file name inside a record directory. A name carrying a path
* separator, a `.` / `..` segment or nothing at all would join to a location outside its own place in
* the record, so it is refused here, at the one place a name becomes a path; the caller names what the
* string was and picks the error code and location that say so (a node id refuses as `node_not_found`
* against `ideas.json`, a plugin-events name as `invalid_value` against the events directory). Every
* node-id builder below runs through this guard; a raw caller string is never handed to `join`. Line
* ids are only guarded where an exported primitive takes one straight from a caller (`pluginEventPath`);
* `signalPath` / `launchDir` take their cycle id out of a record the state reader has already resolved,
* so a line id that reaches these builders is one the record holds.
*
* Through the setting verbs an empty id never gets this far: the layer pointer (`layerPointOf`) drops
* an empty `node` / `cycle` string, finds no layer named, and refuses the call as a `TypeError`. This
* guard's empty-id arm answers a caller that reaches a path builder directly.
*/
function assertOneRecordName(name, what, code, location) {
	if (name === "" || name === "." || name === ".." || name.includes("/") || name.includes("\\")) throw new RecordError(code, location, `the ${what} ${JSON.stringify(name)} is not one name a record directory can hold: an empty id, a self or parent segment, or one carrying a path separator would address a file outside its own place in the record; nothing was read or written.`);
}
/** The node-id spelling of the one name guard (`assertOneRecordName`). */
function assertOneNodeId(paths, nodeId) {
	assertOneRecordName(nodeId, "node id", "node_not_found", paths.ideasJson);
}
/** The plugin-events spelling of the one name guard: a bad cycle or plugin name is an invalid value against the events directory. */
function assertOneEventName(paths, name, what) {
	assertOneRecordName(name, what, "invalid_value", paths.pluginEventsDir);
}
/** The directory of one node: `<record>/nodes/<node>/`. */
function nodeDir(paths, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(paths.nodesDir, nodeId);
}
/** The file name of spec.md. add lays down the node directory only; the file appears once the requirements are written. */
const SPEC_FILE_NAME = "spec.md";
/**
* The spec.md location of one node: `<record>/nodes/<node>/spec.md`, with forward slashes as a human
* reads it. The graph side (`ledger.dag.specPath`) and dispatch preparation (which cites it in the
* run doc) both take the spelling from here.
*/
function nodeSpecPath(paths, nodeId) {
	return toPosixSlashes(join(nodeDir(paths, nodeId), SPEC_FILE_NAME));
}
/**
* The run doc location of one node: `<record>/nodes/<node>/run.md`. Dispatch preparation sets it up on
* the first preparation (once written it is not touched again — that round's session keeps writing
* into it), and a repeated preparation does not produce a second one.
*/
function nodeRunDocPath(paths, nodeId) {
	return join(nodeDir(paths, nodeId), "run.md");
}
/** The settings layer of one node's own: `<record>/nodes/<node>/config.json`. */
function nodeConfigPath(paths, nodeId) {
	return join(nodeDir(paths, nodeId), "config.json");
}
/**
* The home directory the machine layer lives in: `<home>/.superworker/`. home is resolved in this order: the
* option the call hands in (tests shut it into a temporary directory), then `SUPERWORKER_HOME_DIR`, then this
* machine's user home directory. The option wins over the switch on purpose: a sandbox stays closed
* even when the environment names a home.
*
* That directory is a record directory of its own — the machine layer's settings file hangs in it —
* so its writers hold that directory's ledger lock (`<home>/.superworker/meta/ledger.lock`): the same protocol
* as a project tree's record lock, its own file, never the project tree's.
*/
function globalHomeDir(homeDir, env = process.env) {
	return homeDir ?? envHomeDirFrom(env) ?? homedir();
}
/** The location of the machine-layer settings file: `<home>/.superworker/config.json` — the same spelling as the project layer. */
function globalConfigPath(homeDir) {
	return configIn(globalHomeDir(homeDir), RECORD_DIR_NAME);
}
/** The location of the machine-layer model routing roster: `<home>/.superworker/roster.json`. */
function globalRosterPath(homeDir) {
	return join(globalHomeDir(homeDir), RECORD_DIR_NAME, "roster.json");
}
/**
* The unified local host-door directory: `<home>/.superworker/doors/`. Every host writes its own
* door file here (`<host>-<pid>.json`), so discovery scans one directory instead of knowing each
* host's private location. The dedicated `SW_DOORS_DIR` switch wins over everything; otherwise the
* explicit home option wins over `SUPERWORKER_HOME_DIR`, and this machine's user home is the default.
* Both switches are read through the one switch reader in `env.ts`; an injected `env` (a caller that
* scans another environment, tests above all) answers the same two switches off the table handed in —
* the one spelling of this location, with or without an injected env.
*/
function globalDoorsDir(homeDir, env = process.env) {
	return envDoorsDirFrom(env) ?? join(globalHomeDir(homeDir, env), ".superworker", "doors");
}
/** One host's own unified door file: `<doors>/<host>-<pid>.json`. */
function globalDoorPath(host, pid, homeDir) {
	return join(globalDoorsDir(homeDir), `${host}-${pid}.json`);
}
/**
* The legacy DSH door directory under one DSH home: `<dshHome>/superworker/doors/` — the one spelling
* both directions of the mirror read. The `hosts` word scans it for the per-process door records a
* DSH host's older half publishes there, and that half's inbound door writes its own `<pid>.json`
* into the same directory; a drift on either side would strand the other's doors. Only the DSH home
* itself is resolved per side — the reader takes the DSH_HOME a caller's env names, else the
* `<home>/.dsh` default, while the writer pins this process's own home — the directory shape under
* it is the shared part.
*/
function legacyDshDoorsDir(dshHome) {
	return join(dshHome, "superworker", "doors");
}
/**
* The Antigravity sidecar's discovery files under a home, in probe order: the hosted `plugin_data`
* location first, then the legacy/standalone plugin `data/` one. The one spelling both readers of
* the contract share — the `hosts` word scans them for a live sidecar's discovery record, and this
* repo's own Antigravity dispatcher probes the same two before it falls to the hub road. Only the
* home is resolved per side (the scan takes the env a caller injected, the dispatcher takes its
* deps' homedir), and each reader keeps its own explicit-file override: the two files themselves
* are the shared part.
*/
function sidecarDiscoveryPaths(home) {
	return [join(home, ".gemini", "antigravity", "plugin_data", "antigravity-superworker", "sidecar-discovery.json"), join(home, ".gemini", "config", "plugins", "antigravity-superworker", "data", "sidecar-discovery.json")];
}
/** The process-artifact directory of one node: `<record>/nodes/<node>/temp/` (temporary, not in the repository). */
function nodeTempDir(paths, nodeId) {
	return join(nodeDir(paths, nodeId), "temp");
}
/** The location of one handoff ticket: `<record>/signals/<line>/<node>.json`. */
function signalPath(paths, cycleId, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(paths.signalsDir, cycleId, `${nodeId}.json`);
}
/** The session file of one node: `<record>/meta/sessions/<node>.json`. */
function sessionNotePath(paths, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(paths.sessionsDir, `${nodeId}.json`);
}
/** The latest background relay-fault snapshot of one node: `<record>/meta/relay-faults/<node>.json`. */
function relayFaultPath(paths, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(paths.relayFaultsDir, `${nodeId}.json`);
}
/**
* The degradation-event slot of one (cycle, plugin): `<record>/meta/plugin-events/<cycle>/<plugin>.json`.
* One slot per pair, overwritten in place — never appended to. Both axes are guarded here: the
* exported record and dismiss primitives take the cycle and the plugin straight from a caller, and a
* name with a separator or a parent segment on either axis would address a location outside the
* events directory. (`readPluginEvents` enumerates real directory names, which pass the guard on
* their own.)
*/
function pluginEventPath(paths, cycleId, plugin) {
	assertOneEventName(paths, cycleId, "cycle id");
	assertOneEventName(paths, plugin, "plugin name");
	return join(paths.pluginEventsDir, cycleId, `${plugin}.json`);
}
/**
* The dispatch-piece directory of one line: `<record>/meta/launch/<line>/` — one subdirectory per node.
* One node's prompt and its dispatch marker both hang here, so the path is spelled in this one place.
*/
function launchDir(paths, cycleId) {
	return join(paths.metaDir, "launch", cycleId);
}
/** The prompt location handed to the session when one node is dispatched: `<record>/meta/launch/<line>/<node>/prompt.txt`. */
function launchPromptPath(paths, cycleId, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(launchDir(paths, cycleId), nodeId, "prompt.txt");
}
/**
* The marker of a successful dispatch: `<record>/meta/launch/<line>/<node>/started`.
* The plan no longer counts this node in the dispatch list (a second session could never be taken
* back), and the two paths that hand out the next step skip it on the same reading.
*/
function startedMarkerPath(paths, cycleId, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(launchDir(paths, cycleId), nodeId, "started");
}
/**
* The in-flight placeholder of a dispatch being opened right now:
* `<record>/meta/launch/<line>/<node>/dispatching`. It exists only between the moment a dispatch
* wins the right to open a session and the moment the claim lands (or the attempt is given up), so
* a second dispatch of the same cell — another process or another concurrent call, neither of
* which can read the winner's mind — answers already_open instead of opening a second session.
* The content carries the holder's pid first: a holder that died before its claim landed leaves
* the file behind, and the next claim reads that pid, finds no process, and takes the file back
* (`claimDispatch`'s stale recovery). Machine-local like the claim beside it.
*/
function dispatchingMarkerPath(paths, cycleId, nodeId) {
	assertOneNodeId(paths, nodeId);
	return join(launchDir(paths, cycleId), nodeId, "dispatching");
}
function ledgerLockPath(paths) {
	return ledgerLockIn(paths.recordDir);
}
/**
* The route-anchor directory of one record tree: `<record>/meta/routes/` — one small file per line.
* The anchor says which session on this machine routed (created or first bound) the line, and is the
* fork source the acceptance-review rounds chain from. Machine-local like the session files: it does
* not travel with the records, and a tree that never met a session-carrying host has no directory.
*/
function routesDir(paths) {
	return join(paths.metaDir, "routes");
}
/** The route-session anchor of one line: `<record>/meta/routes/<line>.json`. */
function routeSessionPath(paths, cycleId) {
	return join(routesDir(paths), `${cycleId}.json`);
}
/**
* The host capability file of one record tree: `<record>/meta/host.json` — the one place this
* machine's host half states what it can do for the acceptance-review dispatch (a session fork is
* reachable, the compaction seam is present). The host package spells the name for its own side from
* one constant (`src/host/contract.ts`), and the layout keeps the landing here, beside the route
* anchors: it lives inside the record directory the engine owns, so no reader of it spells `meta` or
* `host.json` itself. Machine-local like the session files: absent on a tree that never met a
* session-carrying host, and that absence is a reading, never an error.
*/
function hostCapabilityPath(paths) {
	return join(paths.metaDir, "host.json");
}
function recordLocations(projectRoot) {
	const paths = recordPaths(projectRoot);
	return {
		paths,
		signal: (cycleId, nodeId) => signalPath(paths, cycleId, nodeId),
		launchPrompt: (cycleId, nodeId) => launchPromptPath(paths, cycleId, nodeId)
	};
}
// src/presets.ts
/**
* The starter presets: the two field tables a new workspace is born with, the machine knob naming the
* default one, and the read-only standing of one project against the preset in force.
*
* - **Two presets, written out whole.** `code` is the code-engineering starter, `general` the office /
*   general one (the factory default: see `DEFAULT_STARTER_PRESET`). The tables are the one spelling of
*   "what a starter carries": `init` lands them, the standing reads them, and a caller that shows the
*   choices (`STARTER_PRESET_NAMES`) reads them here.
* - **`init` lands the fields explicitly, once.** A fresh (or force-reset) `.superworker/config.json`
*   carries the preset's fields as ordinary settings, so the project is decoupled from the machine's
*   default from birth: later switching it never reaches back into an existing project. An existing
*   `config.json` is never touched by the landing — `config set` is the only writer afterwards.
* - **The machine's own default is one knob.** `starter_preset` takes the machine layer alone; reading
*   it for the landing tolerates a machine layer that cannot be read — `init` is the bottom line and
*   does not refuse over it, so the raw read answers the factory default instead of throwing.
*/
/**
* The names of the two starter presets, in display order (`code` first); the factory default: see
* `DEFAULT_STARTER_PRESET`.
*/
const STARTER_PRESET_NAMES = ["code", "general"];
/** The starter preset a new workspace gets when nobody named one: the factory default (`general`). */
const DEFAULT_STARTER_PRESET = "general";
/** The knob that names the machine's starter preset for new workspaces (`config set starter_preset … --global`). */
const STARTER_PRESET_KNOB = "starter_preset";
/**
* The two starter presets, verbatim: what `init` lands into a fresh project config, and what the
* standing compares the project's explicit fields against.
*/
const STARTER_PRESETS = {
	code: {
		code: "on",
		node_review_rounds: "unlimited"
	},
	general: {
		code: "off",
		node_review_rounds: 0,
		worktree_mode: "off"
	}
};
/** The preset name a raw value stands for: one of the two words, or the factory default for anything else. */
function starterPresetNameOf(raw) {
	return raw === "general" ? "general" : raw === "code" ? "code" : DEFAULT_STARTER_PRESET;
}
/**
* The machine layer's config document as the raw object it states, or `null` when the file is
* absent, cannot be read, or states no object — the one tolerant read the two machine-layer entries
* share (`globalStarterPreset`, `effectiveGlobalStarterFields`): their callers (`init` above all)
* must not refuse over the machine layer's own state, so a file that is there but says nothing
* readable answers as "nothing stated" and the factory defaults stand.
*/
async function readMachineConfigDocument(homeDir) {
	try {
		const read = await readJsonFile(globalConfigPath(homeDir), "the machine layer config");
		if (read.kind === "present" && isJsonObject(read.value)) return read.value;
	} catch {}
	return null;
}
/**
* The machine's starter preset for new workspaces: the `starter_preset` word of the machine layer's
* config (`<home>/.superworker/config.json`), factory default: see `DEFAULT_STARTER_PRESET`. A
* machine layer that is absent, cannot
* be read, or does not parse states nothing here — the factory default answers — because the callers
* of this read (`init` above all) must not refuse over the machine layer's own state.
*/
async function globalStarterPreset(homeDir) {
	return starterPresetNameOf((await readMachineConfigDocument(homeDir))?.[STARTER_PRESET_KNOB]);
}
/** The document a fresh (or force-reset) `.superworker/config.json` lands with: the preset's fields, in the record writers' byte rule (two-space JSON, LF, no trailing newline). */
function starterPresetBody(name) {
	return utf8Text(jsonBytes(STARTER_PRESETS[name]));
}
/** Serialize an arbitrary starter-field map into the `.superworker/config.json` byte format. */
function starterFieldsBody(fields) {
	return utf8Text(jsonBytes(fields));
}
/**
* Read the machine's effective starter fields from `<home>/.superworker/config.json`.
* Starts from the named `starter_preset` (or factory `general`), overlays any valid explicit
* global starter fields (`code`, `node_review_rounds`, `worktree_mode`),
* and omits `worktree_mode` when `code === 'on'` and `worktree_mode` is not explicitly pinned.
*/
async function effectiveGlobalStarterFields(homeDir) {
	const { BUILTIN_KNOBS, parseConfigValue } = await Promise.resolve().then(() => config_exports);
	const raw = await readMachineConfigDocument(homeDir);
	const baseName = raw !== null && raw["starter_preset"] !== void 0 ? starterPresetNameOf(raw[STARTER_PRESET_KNOB]) : DEFAULT_STARTER_PRESET;
	const fields = { ...STARTER_PRESETS[baseName] };
	if (raw !== null) {
		const code = parseConfigValue("switch", raw["code"]);
		if (typeof code === "string") fields["code"] = code;
		const rounds = parseConfigValue("count", raw["node_review_rounds"]);
		if (typeof rounds === "string" || typeof rounds === "number") fields["node_review_rounds"] = rounds;
		const mode = parseConfigValue("word", raw["worktree_mode"], BUILTIN_KNOBS["worktree_mode"]?.values);
		if (typeof mode === "string") fields["worktree_mode"] = mode;
		else if (fields["code"] === "on") delete fields["worktree_mode"];
		else fields["worktree_mode"] = "off";
	}
	return fields;
}
/** Match a field map against the two built-in starter presets, or `null` when custom. */
function matchStarterPreset(fields) {
	for (const name of STARTER_PRESET_NAMES) {
		const table = STARTER_PRESETS[name];
		if (!Object.entries(table).every(([key, value]) => fields[key] === value)) continue;
		if (name === "code" && fields["worktree_mode"] !== void 0) continue;
		return name;
	}
	return null;
}
/**
* The read-only standing of one project: the global starter preset in force, the preset this
* project's config states (if either), and the facts a host acts on — the project's explicit preset
* fields differing from that global starter fields, the project config lacking an explicit `code` setting
* (the legacy shape, the one the migration hint names), and whether the config file is there but
* unreadable (the state over which no hint is honest). Nothing is written; a project config that is
* absent, unreadable, or not an object reads as one stating nothing.
*/
async function starterPresetStanding(root, options = {}) {
	const globalFields = await effectiveGlobalStarterFields(options.homeDir);
	const globalPreset = matchStarterPreset(globalFields);
	const { document, unreadable } = await projectConfigDocument(root);
	const code = document?.["code"];
	const missingCode = !(code === "on" || code === "off");
	const differsFromGlobal = document === null || Object.entries(globalFields).some(([key, value]) => document[key] !== value);
	let projectPreset = null;
	if (document !== null) projectPreset = matchStarterPreset(document);
	return {
		globalPreset,
		globalFields,
		projectPreset,
		differsFromGlobal,
		missingCode,
		configUnreadable: unreadable,
		hintApplies: missingCode && !unreadable
	};
}
/**
* The project config document as the raw JSON object it states, with the reading's own third state:
* `document` is null when the file is absent or states no object, and `unreadable` is true only when
* the file is there but no document could be taken from it — unparsable bytes, JSON that is not an
* object, or a read that failed. The distinction is the whole point: an absent file is the legacy
* shape a migration hint may name, while a file that is there and cannot be read is a state the
* cells that own that file report, and a hint over it would be a guess.
*/
async function projectConfigDocument(root) {
	try {
		const read = await readJsonFile(recordPaths(root).configJson, "config.json");
		if (read.kind === "present") {
			if (isJsonObject(read.value)) return {
				document: read.value,
				unreadable: false
			};
			return {
				document: null,
				unreadable: true
			};
		}
	} catch {
		return {
			document: null,
			unreadable: true
		};
	}
	return {
		document: null,
		unreadable: false
	};
}
// src/initledger/git-facts.ts
/**
* The git facts the engine asks through the injected runner: whether this is a checkout, where the
* repository root is, where `info/exclude` lives, what a local config key holds — one argv spelling
* and one answer reading per fact.
*/
/**
* The three questions the engine puts to git, as argv, and how each answer is read — one spelling per
* fact, so the four callers of a fact cannot drift into two wordings (the checkout probe, the tracked
* directory, one local config key).
*/
const CHECKOUT_PROBE_ARGS = ["rev-parse", "--git-common-dir"];
/** The argv of "does this project's git track that directory". */
function trackedDirArgs(dirName) {
	return [
		"ls-files",
		"--",
		dirName
	];
}
/** The argv of "what does this local config key hold". */
function configKeyArgs(key) {
	return [
		"config",
		"--local",
		"--get",
		key
	];
}
/** Whether one checkout-probe answer says "this directory is in a checkout". */
function isCheckoutAnswer(result) {
	return result.code === 0;
}
/** Whether one tracked-directory answer says "the directory is tracked by this project's git". */
function saysTracked(result) {
	return result.code === 0 && result.stdout.trim() !== "";
}
/**
* The value one config-key answer names; null when git does not have the key. A key git does not have
* is absent, not empty (git says so with its exit code and no text).
*/
function configValueOf(result) {
	const value = result.stdout.trim();
	return result.code === 0 && value !== "" ? value : null;
}
async function probeCheckout(root, git) {
	if (git === void 0) return {
		kind: "not-a-checkout",
		note: "no git was handed to the engine"
	};
	try {
		const result = await git.run(root, CHECKOUT_PROBE_ARGS);
		if (isCheckoutAnswer(result)) return {
			kind: "checkout",
			git
		};
		return {
			kind: "not-a-checkout",
			note: `git answered that this is not a checkout (rev-parse --git-common-dir exited ${result.code})`
		};
	} catch (error) {
		return {
			kind: "not-a-checkout",
			note: `git could not be run (${messageOf(error)})`
		};
	}
}
/** Ask git for a path it knows the location of; null when it will not say. Exported: the migration asks where the same file lives before it writes it. */
async function gitPathOf(root, git, ...args) {
	try {
		const result = await git.run(root, ["rev-parse", ...args]);
		if (result.code !== 0) return null;
		const spelled = result.stdout.trim();
		return spelled === "" ? null : resolve(root, spelled);
	} catch {
		return null;
	}
}
// src/initledger/exclude.ts
/**
* The one exclude line: its text algorithm (the splitter, the splicer, the ending a new line takes),
* the resolution of a project's line inside a repository, and the whole read → splice → land flow both
* of the flow's writers (`init`, `migrate`) go through.
*/
/**
* Put this project's line into the exclude text (`keep`), or take it out.
*
* Exactly one line per project root: a duplicate of this project's line is dropped, and a line
* spelling the same project root is replaced in place, so a repeated write never leaves two lines
* behind. Lines belonging to **other** project roots in the same repository are
* left exactly as they are — taking one away would silently un-ignore another project's records,
* which is the accident this rule exists to prevent. "Exactly as they are" is byte-level: every
* line keeps the ending it already had (`\n`, `\r\n`, or a lone `\r`), so a CRLF file stays CRLF
* and a hand-mixed one is not half-normalized by this write. `had` says whether this project's
* line was there before.
*
* Exported because the migration switches the same file to the new directory name: the old line
* goes out through one `keep: false` call per old spelling, and the new line in through one
* `keep: true` call — one splicer, so the byte rules cannot drift between the two writers.
*/
function withExcludeLine(text, line, keep) {
	const lines = text === "" ? [] : splitExcludeLines(text);
	const out = [];
	let had = false;
	let placed = false;
	for (const current of lines) {
		if (current.text.trim() === line) {
			had = true;
			if (keep && !placed) {
				out.push({
					text: line,
					ending: current.ending
				});
				placed = true;
			}
			continue;
		}
		out.push(current);
	}
	if (keep && !placed) out.push({
		text: line,
		ending: addedEndingOf(lines)
	});
	if (out.length === 0) return {
		text: "",
		had
	};
	const pieces = [];
	for (let index = 0; index < out.length; index += 1) {
		const current = out[index];
		const ending = current.ending !== "" ? current.ending : index < out.length - 1 ? "\n" : "";
		pieces.push(current.text + ending);
	}
	return {
		text: pieces.join(""),
		had
	};
}
/**
* The ending a line this run adds takes: the ending every existing line shares, when there is such
* an ending; LF otherwise (no file yet, or a file that was already mixed, including a last line
* that had no ending at all).
*/
function addedEndingOf(lines) {
	const shared = lines[0]?.ending ?? "";
	if (shared === "") return "\n";
	return lines.every((one) => one.ending === shared) ? shared : "\n";
}
/** Split the exclude text into lines, keeping each line's own ending (`\r\n`, `\n`, a lone `\r`, or none on the last one). Exported beside the splicer it serves: a reader of these lines that split them differently would read the endings differently too. */
function splitExcludeLines(text) {
	const lines = [];
	const pattern = /([^\r\n]*)(\r\n|\n|\r|$)/g;
	for (;;) {
		const match = pattern.exec(text);
		if (match === null) break;
		if (match[0] === "") break;
		lines.push({
			text: match[1],
			ending: match[2]
		});
	}
	return lines;
}
/**
* The exclude line one directory name gets for this project: anchored at the repository root, so
* several record directories in one repository each get their own. The directory name is a
* parameter, not a constant, because the migration asks for the old name's line — the line it has
* to take out — through the same probe that writes the new name's.
*/
async function excludeLineFor(root, git, dirName = RECORD_DIR_NAME) {
	try {
		const result = await git.run(root, ["rev-parse", "--show-prefix"]);
		if (result.code !== 0) return null;
		const prefix = toPosixSlashes(result.stdout.trim()).replace(/^\/+/u, "").replace(/\/+$/u, "");
		return prefix === "" ? `/${dirName}/` : `/${prefix}/${dirName}/`;
	} catch {
		return null;
	}
}
/**
* The sentence a failed exclude attachment leaves. All three kinds are `failed` readings: a file
* the engine could not read, could not re-encode, or could not write must not be rewritten from a
* half-reading of it, and each sentence names which one it was. One table for every writer of the
* file (`init` and `migrate`), so the byte rules and their wording cannot drift apart.
*/
function excludeFailure(wording, excludePath, kind, detail) {
	const failure = kind === "read" ? `${excludePath} was found but could not be read (${detail ?? ""})` : kind === "bytes" ? `${excludePath} was found but its bytes are not valid UTF-8` : `${excludePath} was found but could not be written (${detail ?? ""})`;
	const why = kind === "read" ? "so rewriting it could drop another project's line" : kind === "bytes" ? "so rewriting it would replace bytes this engine cannot re-encode" : null;
	const tail = wording.tail === void 0 ? "" : `, and ${wording.tail}`;
	return why === null ? `${wording.goal}: ${failure}; nothing was written${tail}.` : `${wording.goal}: ${failure}, ${why}; nothing was written${tail}.`;
}
/**
* Switch this project's line in the repository's `info/exclude`: **the whole flow, once** — ask git
* where the file is and where this project sits, read the file (absent means an empty one), decode it
* strictly, splice the caller's change in (`withExcludeLine`), land the result atomically when its
* bytes differ, and name every failure in one sentence.
*
* The rules that must not fork between the two writers live here, not in each of them: only a missing
* file reads as empty (a read failure folded to `''` and written back would drop every other
* project's line), bytes this engine cannot re-encode are never rewritten (lenient decoding would
* destroy the user's own lines), and a failure leaves the file exactly as it was.
*/
async function updateExcludeFile(root, probe, options) {
	const skipped = (fact) => ({
		reading: "skipped-not-a-checkout",
		warning: `${options.wording.goal}: ${fact}`
	});
	if (probe.kind !== "checkout") return skipped(`the info/exclude line was not written because ${probe.note}.`);
	const excludePath = await gitPathOf(root, probe.git, "--git-path", "info/exclude");
	if (excludePath === null) return skipped("git would not say where info/exclude is (rev-parse --git-path info/exclude answered nothing usable).");
	const lines = {};
	for (const name of options.lineNames) lines[name] = await excludeLineFor(root, probe.git, name);
	if (lines[options.requiredLine] === null) return skipped("git would not say where this project sits inside the repository (rev-parse --show-prefix answered nothing usable).");
	let bytes = null;
	try {
		bytes = await readFile(excludePath);
	} catch (error) {
		if (!isMissingPath(error)) return {
			reading: "failed",
			warning: excludeFailure(options.wording, excludePath, "read", messageOf(error))
		};
	}
	let current = "";
	if (bytes !== null) try {
		current = utf8Text(bytes);
	} catch {
		return {
			reading: "failed",
			warning: excludeFailure(options.wording, excludePath, "bytes")
		};
	}
	const next = options.rewrite(current, lines);
	if (next !== current) try {
		await atomicWriteBytes(excludePath, utf8Bytes(next));
	} catch (error) {
		return {
			reading: "failed",
			warning: excludeFailure(options.wording, excludePath, "write", messageOf(error))
		};
	}
	return { reading: "written" };
}
/**
* `init`'s attachment: this project's line goes into the repository's `info/exclude` — the flow, the
* byte rules and the sentences are `updateExcludeFile`'s, and only the line itself is this word's.
*/
async function syncExclude(root, probe) {
	return updateExcludeFile(root, probe, {
		lineNames: [RECORD_DIR_NAME],
		requiredLine: RECORD_DIR_NAME,
		rewrite: (current, lines) => withExcludeLine(current, lines[RECORD_DIR_NAME], true).text,
		wording: { goal: ".superworker is not kept out of the project repository" }
	});
}
/**
* Which resolved lock path the running async extent currently holds: a call that sees its own
* key here is a re-entry — it rejoins the holding body instead of queueing behind it.
*/
const holding = new AsyncLocalStorage();
/** The tail of the chain of same-path holders in this process; the key is the resolved lock path. */
const chains = /* @__PURE__ */ new Map();
/**
* Hold **one record lock named by its path** through one "read → change → write": the cross-process
* protocol of this module — exclusive creation of an empty file, a 50 ms probe, a decidable
* `lock_timeout` on timeout, and the in-process promise chain with its re-entry — over any lock path
* a caller names. The record tree's lock (`withLedgerLock`) is the `ledger.lock` spelling of this one
* reading; a record owned by a plugin (the issue pool's `issues.lock`, the instruction account's
* `instructions.lock`) takes the same protocol under its own path, through the plugin base's
* `withLock`. One record, one lock, and no operation holds two.
*/
async function withRecordLock(lockPath, body, options = {}) {
	const key = resolve(lockPath);
	if (holding.getStore() === key) return body();
	const timeoutMs = options.timeoutMs ?? 1e4;
	const label = options.label ?? "ledger";
	const claim = (chains.get(key) ?? Promise.resolve()).then(() => holding.run(key, async () => {
		await acquire(key, timeoutMs, label);
		try {
			return await body();
		} finally {
			await release(key);
		}
	}));
	const settled = claim.catch(() => void 0);
	chains.set(key, settled);
	settled.then(() => {
		if (chains.get(key) === settled) chains.delete(key);
	});
	return claim;
}
/** Hold the record tree's lock through one "read → change → write". Not getting the lock throws `RecordError('lock_timeout')`. */
async function withLedgerLock(paths, body, options = {}) {
	return withRecordLock(ledgerLockPath(paths), body, options);
}
async function acquire(path, timeoutMs, label) {
	await mkdir(dirname(path), { recursive: true });
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		let handle;
		try {
			handle = await open$1(path, "wx");
		} catch (error) {
			if (!isExistingPath(error)) throw error;
			if (Date.now() >= deadline) throw new RecordError("lock_timeout", path, `the ${label} lock ${path} stayed busy for ${timeoutMs} ms; another process is mid-write. If you are sure nobody is writing right now, delete that path and run again: an empty lock file is the only thing a holder that died leaves behind. Nothing was changed.`, { cause: error });
			await sleep(50);
			continue;
		}
		await handle.close();
		return;
	}
}
/**
* Delete the lock file: the foundation's one unlink protocol (`fs-helpers.unlinkWithRetry`), the same
* retry a record file's removal takes. A file that is already gone counts as released, and a brief
* standoff backs off and retries in both of its spellings — the two PermissionError codes and Node on
* Windows' own `EBUSY`; giving up here would leave the lock file on disk, and the next acquire would
* wait out the whole timeout before reporting `lock_timeout`.
*/
async function release(path) {
	await unlinkWithRetry(path);
}
// src/initledger/layout.ts
/**
* The record directory's layout: the one table the four layout files come from, the landing that
* writes them, and the two readings of "deliberately set up" (`init`'s marks, the doctor's check).
*/
/**
* `.superworker/.gitignore`: where the three machine pieces go (dispatch, worktrees, a node's temp).
* Written with LF like every other file a machine reads.
*/
const GITIGNORE_BODY = [
	"# This tool's own machinery: where dispatch lands, worktrees, the temp files a node produces.",
	"meta/",
	"worktrees/",
	"temp/",
	""
].join("\n");
/**
* `.superworker/.gitattributes`: the line endings of these files are ours, and every record under the directory
* merges entry-wise rather than line by line.
*
* The record line is a pattern, not a list of names: a record is recognised by its own shape (the four it
* names, then the anonymous one-collection-of-`id`-entries rule), so a record that changes hands keeps
* merging without this file being edited again. The one file that steps out is the layout's own settings:
* `config.json` is one setting, not a table of entries. Handed to the driver it is none of the four records
* and not the anonymous shape either, so the driver rejects it (exit 2, not a byte written); `-merge` steps
* it out here instead, and git leaves the two settings to a person.
*/
const GITATTRIBUTES_BODY = [
	"# The line endings of these files are ours: every record is written with LF, and no machine's",
	"# core.autocrlf has any business rewriting that.",
	"** -text",
	"",
	"# Records merge entry-wise, not line by line; the driver is sw-merge-ledger, and that command is",
	"# registered in each machine's git config (ledger.register). Every JSON under this directory is a",
	"# record and goes to the driver -- the settings file is one setting, not a table of entries, so it",
	"# steps out of that line explicitly.",
	"*.json merge=superworker",
	"config.json -merge",
	""
].join("\n");
/** `.superworker/AGENTS.md`: how to use this directory. The engine writes it at init time and the project carries it along. */
const LEDGER_AGENTS_BODY = [
	"# .superworker usage note",
	"",
	"> This file (`.superworker/AGENTS.md`) must not exceed 100 lines.",
	"> This file is written and maintained by this tool at `init` time. **To change it, ask the user first** -- once they have said \"go ahead\", then touch it.",
	"",
	"This directory is the superworker pipeline's ledger: `ideas.json`, `state.json` and",
	"`signals/` are the pipeline's records, and `nodes/<uuid>/` holds the spec and the deliverable of",
	"each slot (DAG node).",
	"",
	"- Records are read and written only through the pipeline's words (`dag …`, `plan`); hand-editing the JSON is forbidden, and so is reading `ideas.json` raw -- use the tool's list / plan output.",
	"- Process artifacts belonging to one slot (probes, raw output, self-check scripts) go in `.superworker/nodes/<uuid>/temp/`, which is temporary and not committed: do not submit them as deliverables.",
	"- Everything else temporary goes in `.tmp/` at the workspace root.",
	"- `meta/`, `worktrees/` and `nodes/<id>/temp/` are kept out of the repository by `.gitignore`; do not move anything from inside them out by hand and commit it.",
	""
].join("\n");
const LAYOUT_FILES = [
	{
		name: ".gitignore",
		body: GITIGNORE_BODY,
		initMarker: true
	},
	{
		name: ".gitattributes",
		body: GITATTRIBUTES_BODY,
		initMarker: true
	},
	{
		name: "AGENTS.md",
		body: LEDGER_AGENTS_BODY,
		initMarker: false
	},
	{
		name: "config.json",
		body: "{}",
		initMarker: false,
		onlyWhenAbsent: true
	}
];
/** Every layout file's name, in the order they land: what `init` lays down and what the doctor checks for. */
const LAYOUT_FILE_NAMES = LAYOUT_FILES.map((file) => file.name);
/**
* The two marks init lands: only with these two files present does this `.superworker` count as deliberately set up.
* Derived from the layout table above — a mark is a column of that table, not a second list of names.
*/
const INIT_MARKERS = LAYOUT_FILES.filter((file) => file.initMarker).map((file) => file.name);
/**
* Whether one record directory carries every init mark (`INIT_MARKERS`) — the one reading of
* "deliberately set up", asked of this project tree's record directory and of the old directory a
* migration may move. The marks are the layout table's own column, so a third mark lands in both
* readings at once.
*/
function carriesInitMarks(dir) {
	return INIT_MARKERS.every((marker) => isFileThere(join(dir, marker)));
}
/** Whether this record directory counts as init-ed: the directory is there and both marks are there — a pure filesystem question, git is never asked. */
function isLedgerInitialized(paths) {
	return isDirectoryThere(paths.recordDir) && carriesInitMarks(paths.recordDir);
}
/** The one gate the verbs that change records share: refuse when never init-ed, landing no byte and creating no directory. */
function assertLedgerInitialized(paths) {
	if (isLedgerInitialized(paths)) return;
	throw new Error(`${paths.recordDir} was never init-ed (missing ${INIT_MARKERS.join(" or ")}). Ask \`init\` first.`);
}
/**
* Whether the layout file is already the bytes this run would write: the file's own bytes read in,
* compared by the foundation's one byte reading (`fs-helpers.bytesEqual`); a file that cannot be
* read is simply not a match.
*/
async function bytesMatch(path, payload) {
	try {
		return bytesEqual(await readFile(path), payload);
	} catch {
		return false;
	}
}
/**
* Land the layout files from the one table: the three constant files whenever their bytes differ,
* `.superworker/config.json` only when absent (or `force`).
*
* `configBody` is the document a fresh (or force-reset) `config.json` lands with — `init` hands in
* the starter preset's fields, so a workspace is born with them stated (and stays decoupled from the
* global starter preset afterwards); absent, the table's own empty object lands. The bytes rule is
* the record writers' own either way.
*
* The config.json landing is a read → change → write of a record, so it goes through the record
* tree's lock, and whether the file is there is read **inside** that lock: a `config set` another
* process is running right now is either finished or not started — without the lock, init could look
* between the `set`'s read and its write and put the whole document back. The lock is taken only when
* this run really has that write to do: a run with nothing to land on config.json answers at once
* instead of queueing behind a `config set` that holds the lock, or waiting out a lock file a dead
* holder left behind. The gate outside the lock is a plain filesystem read; the one inside asks
* again, so the write acts on an answer that still holds. When the lock is needed it is taken around
* the whole landing, so a lock nobody can get leaves no half of the layout behind: nothing lands,
* and the directory does not read as init-ed.
*/
async function writeLayoutFiles(paths, force, configBody) {
	const written = [];
	const gated = LAYOUT_FILES.filter((file) => file.onlyWhenAbsent === true);
	/** The one landing, in table order: the constant files, then the ones that only land when absent. */
	const land = async () => {
		for (const file of LAYOUT_FILES) {
			const path = join(paths.recordDir, file.name);
			const payload = utf8Bytes(file.name === "config.json" && configBody !== void 0 ? configBody : file.body);
			if (file.onlyWhenAbsent === true) {
				if (!force && isFileThere(path)) continue;
			} else if (await bytesMatch(path, payload)) continue;
			await atomicWriteBytes(path, payload);
			written.push(file.name);
		}
	};
	if (force || gated.some((file) => !isFileThere(join(paths.recordDir, file.name)))) await withLedgerLock(paths, land);
	else await land();
	return written;
}
/**
* Bring one constant layout file's bytes current, under the same rule the whole landing applies:
* written when its bytes differ, untouched when they match. `name` must be one of the layout table's
* constant names — the migration asks for the one file whose driver attribute moves with a directory
* rename, and the constant body is the only spelling of the new attribute there is.
*/
async function repairLayoutFile(paths, name) {
	const file = LAYOUT_FILES.find((entry) => entry.name === name);
	if (file === void 0 || file.onlyWhenAbsent === true) return false;
	const path = join(paths.recordDir, file.name);
	const payload = utf8Bytes(file.body);
	if (await bytesMatch(path, payload)) return false;
	await atomicWriteBytes(path, payload);
	return true;
}
// src/initledger/merge-driver.ts
/**
* The merge driver's registration: the one absolute-form command string this package writes and
* reads, its reading against this machine, and the two `git config --local` keys — the mechanical
* layer `register` and the migration both land through.
*/
/** The same args as they appear in the driver string. */
const MERGE_DRIVER_ARGS_TEXT = [
	"%O",
	"%A",
	"%B",
	"%P"
].join(" ");
/** The built entry the absolute form points at (a sibling of `dist/index.mjs`). */
const MERGE_DRIVER_PRODUCT = "merge-ledger.mjs";
/**
* The built entry the absolute form points at. Three shapes are shipped or run, and the entry sits
* beside this module in only the first of them:
*
* - the engine product itself (`dist/index.mjs`): its sibling `merge-ledger.mjs`;
* - the host bundle (`lib/host/index.js`, which inlines this module): the entry did not come along,
*   and the package carries it where the publishing surface lists it,
*   `packages/superworker-core/dist/`;
* - run from source (a test importing `src/`): the product `pnpm build` lays in the package's `dist/`
*   — two directories above this module's own folder inside `src/`.
*
* The first candidate that is a file here wins. When none is, the first is named as it stands: a
* driver string that points at nothing is worth seeing spelled out rather than guessed around.
*/
function mergeLedgerProductPath() {
	const here = fileURLToPath(import.meta.url);
	const dir = dirname(here);
	const candidates = basename(here).endsWith(".ts") ? [resolve(dir, "..", "..", "dist", MERGE_DRIVER_PRODUCT)] : [join(dir, MERGE_DRIVER_PRODUCT), resolve(dir, "..", "..", "packages", "superworker-core", "dist", MERGE_DRIVER_PRODUCT)];
	return candidates.find((candidate) => isFileThere(candidate)) ?? candidates[0];
}
/**
* The string written into `merge.superworker.driver`, in the one form this package writes and reads:
* `process.execPath` (node) plus this package's built entry, both quoted — a Windows node path has
* spaces in it, and git splits the driver string on spaces. The registration names no command on
* `PATH`: a form that depends on what a machine happens to have installed answers on one machine and
* dies on the next, and a registration spelled out in full is one the reader can actually judge.
*/
function mergeDriverCommand() {
	return `"${process.execPath}" "${mergeLedgerProductPath()}" ${MERGE_DRIVER_ARGS_TEXT}`;
}
/**
* The absolute form this package writes: the quoted node path, the quoted built entry, then git's args —
* the args spelled from `MERGE_DRIVER_ARGS`, the same array the command string is built from. A second
* literal copy of `%O %A %B %P` here would let a change of order (or one arg more) go unrecognised by the
* reader, and the registration a person's machine really answers would be judged dead and rewritten.
*/
const ABSOLUTE_FORM = new RegExp(`^"([^"]+)" "([^"]+)" ${MERGE_DRIVER_ARGS_TEXT}$`);
/**
* Read an absolute-form registration against this machine. The absolute form is the only form this
* package writes; a registration is only worth the green cell when the thing it names can actually
* be answered here, so the interpreter **and** the built entry both have to be present. A moved
* checkout leaves both paths behind, and the string that pointed at them is dead — it must not be
* certified as "works on this machine".
*/
function readAbsoluteForm(driver) {
	const match = ABSOLUTE_FORM.exec(driver);
	if (match === null) return {
		shaped: false,
		paths: [],
		missing: []
	};
	const paths = [match[1], match[2]];
	return {
		shaped: true,
		paths,
		missing: paths.filter((path) => !isFileThere(path))
	};
}
/**
* Whether this machine really answers one registered driver string: the absolute form only, with
* both quoted paths files here. One predicate for the writer and the doctor, so what is written and
* what is judged cannot describe two different forms — anything else on the key is dead, whatever
* once wrote it.
*/
function driverRunsHere(driver) {
	const absolute = readAbsoluteForm(driver);
	return absolute.shaped && absolute.missing.length === 0;
}
/**
* Write the two keys through `git config --local`, and nothing else: git owns the config file's
* locking, atomicity and every other section in it, so the engine writes no config byte itself.
* The first key that comes back non-zero is the failure, named with git's own first stderr line.
* Exported because the migration re-registers the same pair, through the same one writer.
*/
async function writeMergeDriverKeys(root, git, command) {
	const failed = [await git.run(root, [
		"config",
		"--local",
		"merge.superworker.name",
		"superworker ledger three-way merge"
	]), await git.run(root, [
		"config",
		"--local",
		"merge.superworker.driver",
		command
	])].find((result) => result.code !== 0);
	if (failed === void 0) return { ok: true };
	const detail = failed.stderr.trim().split(/\r?\n/)[0] ?? "";
	return {
		ok: false,
		detail: `git config exited ${failed.code}${detail === "" ? "" : ` (${detail})`}`
	};
}
/**
* Register the merge driver through `git config --local` (see `writeMergeDriverKeys` for why the
* engine writes no config byte itself).
*
* The registration is read first. One this machine really answers is left exactly as it is — an
* existing working driver is not rewritten behind a person's back, and re-running `init` therefore
* has no side effect on it. Only a missing or dead registration is replaced, with the command computed now.
*/
async function writeMergeDriver(root, probe) {
	if (probe.kind !== "checkout") return {
		reading: "skipped-no-config",
		command: null,
		warning: `The merge driver was not registered because ${probe.note}, so two branches that both changed a record come back as a plain git conflict.`
	};
	try {
		const registered = configValueOf(await probe.git.run(root, configKeyArgs("merge.superworker.driver"))) ?? "";
		if (registered !== "" && driverRunsHere(registered)) return {
			reading: "kept",
			command: registered
		};
		const command = mergeDriverCommand();
		const wrote = await writeMergeDriverKeys(root, probe.git, command);
		if (!wrote.ok) return {
			reading: "skipped-no-config",
			command: null,
			warning: `The merge driver was not registered: ${wrote.detail}. Two branches that both changed a record come back as a plain git conflict.`
		};
		return {
			reading: "written",
			command
		};
	} catch (error) {
		return {
			reading: "skipped-no-config",
			command: null,
			warning: `The merge driver was not registered: git could not be run (${messageOf(error)}).`
		};
	}
}
// src/initledger.ts
/**
* Settle `.superworker`'s own repository: create one when the caller asked for it and there is none
* yet, otherwise only report what is there. The whole look is one presence question — `existsSync`
* answers `false` on any error instead of throwing — so the reading has no "unknown" state, and the
* one `git init` goes through the injected runner.
*
* This probe deliberately does not go through `isOccupied` (`fs-helpers.ts`), even though the
* question is the same one: that reading throws on a permission or handle error, which would turn
* "this directory's repository cannot be looked at" into a failed `init` over a step whose whole
* job is a best-effort attachment. Here an unreadable answer counts as "not there", which the
* caller states with its own sentence and advice.
*/
async function settleOwnRepo(paths, ownRepo, git) {
	const dotGit = join(paths.recordDir, ".git");
	if (existsSync(dotGit)) return { reading: "present" };
	if (!ownRepo) return { reading: "skipped" };
	const advice = "The records are one local copy until then: `git clean -xdf` would take the history with it.";
	if (git === void 0) return {
		reading: "skipped-no-git",
		warning: `No git was handed to the engine, so this directory has no repository of its own: run \`git init .superworker\` by hand once git is available. ${advice}`
	};
	try {
		const done = await git.run(paths.recordDir, ["init", "--quiet"]);
		if (done.code === 0) return { reading: "created" };
		const detail = done.stderr.trim().split(/\r?\n/u)[0] ?? "";
		return {
			reading: "skipped",
			warning: `\`git init\` failed: ${detail === "" ? `git exited ${done.code}` : detail}. ${advice}`
		};
	} catch (error) {
		return {
			reading: "skipped",
			warning: `\`git init\` failed: git could not be run (${messageOf(error)}). ${advice}`
		};
	}
}
/**
* The one gate `init` refuses on: a record directory the project's git tracks. The records belong to
* the machine that runs the pipeline, and taking them back out of a repository's history is a
* person's decision — so the error hands the job to an agent instead of naming git's own commands,
* and lands no byte. A git that cannot be asked is not this gate: outside a checkout there is
* nothing to track with.
*/
async function refuseTrackedRecordDir(root, git) {
	if (git === void 0) return;
	let listing;
	try {
		listing = await git.run(root, trackedDirArgs(RECORD_DIR_NAME));
	} catch {
		return;
	}
	if (saysTracked(listing)) throw new Error(`${join(root, RECORD_DIR_NAME)} is tracked by this project's git: the records belong to the machine that runs the pipeline, and taking them back out of the repository's history is not this engine's call — consult an agent. Nothing was written.`);
}
/**
* `register`: write the merge driver's two keys into this project's git config — or keep a registration
* this machine already answers — and hand back the command now in force (null when git cannot be asked,
* or this is not a checkout: nothing was registered, so there is no string to claim).
*/
async function registerLedger(root, options = {}) {
	const probe = await probeCheckout(root, options.git);
	if (probe.kind !== "checkout") return null;
	return (await writeMergeDriver(root, probe)).command;
}
/**
* Set up the `.superworker/` record directory for a project: the four layout files first (the bottom
* line, true in every environment), then the three best-effort attachments, each failure named in
* `warnings` instead of thrown. Idempotent: re-running it never does anything twice. A record
* directory the project's git tracks is the one refusal — it stops `init` before a byte lands.
*
* A fresh (or force-reset) `config.json` lands with the starter preset's fields — the one named, or
* the machine's `starter_preset` setting when none was. An existing `config.json` is never
* overwritten by this landing.
*/
async function initLedger(root, options = {}) {
	await refuseTrackedRecordDir(root, options.git);
	const paths = recordPaths(root);
	mkdirSync(paths.recordDir, { recursive: true });
	const landing = await starterLandingFor(options);
	const written = await writeLayoutFiles(paths, options.force === true, landing.body);
	const warnings = [];
	const probe = await probeCheckout(root, options.git);
	const ownRepo = await settleOwnRepo(paths, options.ownRepo !== false, options.git);
	if (ownRepo.warning !== void 0) warnings.push(ownRepo.warning);
	const exclude = await syncExclude(root, probe);
	if (exclude.warning !== void 0) warnings.push(exclude.warning);
	const mergeDriver = await writeMergeDriver(root, probe);
	if (mergeDriver.warning !== void 0) warnings.push(mergeDriver.warning);
	return {
		written,
		ownRepo: ownRepo.reading,
		exclude: exclude.reading,
		mergeDriver: mergeDriver.reading,
		mergeDriverCommand: mergeDriver.command,
		preset: {
			name: landing.name,
			applied: written.includes("config.json") ? "written" : "kept"
		},
		warnings
	};
}
/**
* The starter configuration this init lands: the named preset when `--preset` was passed, else
* the machine's actual effective global starter fields (which may be a built-in preset or custom).
*/
async function starterLandingFor(options) {
	const named = options.preset;
	if (named !== void 0) {
		if (!STARTER_PRESET_NAMES.includes(named)) throw new TypeError(`unknown starter preset ${JSON.stringify(named)}: the presets are ${STARTER_PRESET_NAMES.join(", ")}`);
		return {
			name: named,
			body: starterPresetBody(named)
		};
	}
	const fields = await effectiveGlobalStarterFields(options.homeDir);
	return {
		name: matchStarterPreset(fields) ?? "custom",
		body: starterFieldsBody(fields)
	};
}
// src/config.ts
var config_exports = /* @__PURE__ */ __exportAll({
	BUILTIN_KNOBS: () => BUILTIN_KNOBS,
	parseConfigValue: () => parseConfigValue
});
/** All four layers of the resolution chain, narrowest first. */
const CHAIN_LAYERS = [
	"node",
	"cycle",
	"project",
	"global"
];
/** The settings the core itself reads. Vocabulary and defaults are in the table below. The line policies live here too: a line policy is a knob the line layer takes, and `config set --cycle` is their door. */
const BUILTIN_KNOBS = {
	max_agents: {
		kind: "integer",
		default: 3,
		layers: ["project", "global"],
		summary: "how many subagents one session may have in flight at once"
	},
	node_review_rounds: {
		kind: "count",
		default: 0,
		layers: CHAIN_LAYERS,
		summary: "how many independent review rounds one node may run inside itself: 0 skips the review-fix loop, unlimited keeps it until the criticals are gone"
	},
	on_review_limit: {
		kind: "word",
		values: ["stop", "continue"],
		default: "stop",
		layers: CHAIN_LAYERS,
		summary: "what a node does when its capped review rounds end with a critical still open: stop and report to a person, or note the item and carry on to the wrap-up"
	},
	worktree_mode: {
		kind: "word",
		values: [
			"off",
			"fork",
			"reuse"
		],
		default: (root) => isOccupied(join(root, ".git")) ? "fork" : "off",
		layers: [
			"cycle",
			"project",
			"global"
		],
		summary: "whether a node gets a worktree of its own: fork by default in a git project, off otherwise; resolves cycle > project > global > factory default"
	},
	[STARTER_PRESET_KNOB]: {
		kind: "word",
		values: STARTER_PRESET_NAMES,
		default: DEFAULT_STARTER_PRESET,
		layers: ["global"],
		summary: "which starter preset a new workspace begins with (`code` or `general`): the one `init` lands into a fresh config.json"
	},
	when_shelved: {
		kind: "word",
		values: ["stop", "continue"],
		default: "stop",
		layers: [
			"cycle",
			"project",
			"global"
		],
		summary: "what this line does when a node comes back not delivered: stop and wait for a person, or mark it shelved and carry on; a line that states none inherits the project layer, then the machine layer"
	},
	parallel: {
		kind: "integer",
		default: 1,
		layers: [
			"cycle",
			"project",
			"global"
		],
		summary: "how many nodes this line holds and how many sessions it opens at once (a cap: whether they can run side by side is the graph's call); a line that states none inherits the project layer, then the machine layer"
	},
	model: {
		kind: "routes",
		default: null,
		layers: CHAIN_LAYERS,
		summary: "which model the sessions this node, line or workspace opens use, per host: a map of host name to that host's own bound selection — the route, with an optional thinking effort beside it (`{\"dsh\": {\"model\": \"provider/model\", \"effort\": \"high\"}}`; a bare route string reads as the model at its default effort). The map is laid on host by host (node > cycle > project > global): a narrower layer stating one host leaves every other host on the wider layer's entry, and restating a host's model without an effort resets that host to the new model's default effort — an effort is bound to its model and never carried across a model change. Only a host no layer names opens on that host's own default, which is the only thing one host may say about another; a call's own --model wins over the whole chain"
	},
	host: {
		kind: "word",
		default: null,
		layers: ["node", "cycle"],
		summary: "which harness opens this cell (e.g. dsh, antigravity); resolves node > cycle, and unset everywhere leaves the driving host in charge"
	}
};
/** The merge point of the knob list: the core built-ins plus the plugin declarations. A built-in name keeps its own cell and declarations are appended after it. */
function knobSpecs(declared = {}) {
	const out = {};
	for (const [name, cell] of Object.entries(BUILTIN_KNOBS)) {
		assertDefault(name, cell);
		out[name] = { ...cell };
	}
	for (const [name, cell] of Object.entries(declared)) {
		if (Object.hasOwn(out, name)) continue;
		assertDefault(name, cell, "plugin");
		const merged = {
			layers: [...CHAIN_LAYERS],
			...cell
		};
		if (defaultFits$1(merged)) out[name] = merged;
	}
	return out;
}
/** Whether a cell's stated default can be honoured by it: a cell stating none or `null` keeps the plugin door's meaning, and a function is worked out when it is read. */
function defaultFits$1(spec) {
	const stated = spec.default;
	if (stated === void 0 || stated === null || typeof stated === "function") return true;
	return parseKnobValue(spec, stated) !== null;
}
/**
* The declaration gate: a setting the engine declares carries a factory value — written down or
* worked out from the project root — and a declaration that leaves it out, states `null` (unless the
* knob's absence is itself a reading — see `KnobSpec.default`), or states a literal that is not of
* its own kind is refused right here, at the moment the list is merged, naming the setting. A plugin
* declaration is not put through this gate: `null` keeps its "no factory value" meaning, and the kind
* of a declared default is judged where the declaration is read (`declaredKnobSpecs`) — a cell that
* cannot be honoured keeps out of the list, and doctor says why.
*/
function assertDefault(name, spec, declaredBy = "engine") {
	const stated = spec.default;
	if (stated === void 0) throw new TypeError(`the setting ${JSON.stringify(name)} has no default: every declaration carries one (a literal, or a function of the project root)`);
	if (stated === null) {
		if (declaredBy === "plugin") return;
		if (!acceptedLayers(spec).some((layer) => layer === "project" || layer === "global")) return;
		if (spec.kind === "word" && spec.values === void 0) return;
		if (spec.kind === "routes") return;
		throw new TypeError(`the setting ${JSON.stringify(name)} has a default of null: a default is required and may not be null (a literal, or a function of the project root)`);
	}
	if (typeof stated === "function") return;
	if (declaredBy === "plugin") return;
	if (parseKnobValue(spec, stated) === null) throw new TypeError(`the setting ${JSON.stringify(name)} has a default that is not a ${spec.kind}: ${JSON.stringify(stated)}`);
}
/** Which layers a knob accepts: what its cell declares is followed, otherwise all four are taken. */
function acceptedLayers(spec) {
	return spec.layers ?? CHAIN_LAYERS;
}
/**
* The knob names readable along the inheritance chain ending at `layer` (or the two wide layers
* when omitted), sorted.
*/
function readableKnobNames(specs, layer) {
	const wanted = layer === void 0 ? ["project", "global"] : CHAIN_LAYERS.slice(CHAIN_LAYERS.indexOf(layer));
	return Object.keys(specs).filter((name) => acceptedLayers(specs[name]).some((accepted) => wanted.includes(accepted))).sort();
}
/**
* The knob names writable at the single target `layer` (default: `project`), sorted.
*/
function writableKnobNames(specs, layer = "project") {
	return Object.keys(specs).filter((name) => acceptedLayers(specs[name]).includes(layer)).sort();
}
/**
* Whether a knob's value in force lets a gated cell through — a guide's `when_knob`, a plugin's own
* switch: stated on the chain, and neither the switch's `off` nor the count's `0` nor the "nobody
* said anything" `null` of a knob without a factory value. Those are the three spellings of "this
* knob is dormant" across the kinds the settings chain carries, judged here so every reader keeps
* the one rule.
*/
function knobInForce(value) {
	return value !== void 0 && value !== null && value !== "off" && value !== 0;
}
/**
* Why one engine knob's cell is moot given the chain's values in force — the reason a dormancy mark
* spells, or `undefined` when the knob governs. The engine declares one such rule itself: a review
* ceiling of 0 skips the review-fix loop (`node_review_rounds`' summary says so), so
* `on_review_limit` — what a node does when the capped rounds end with a critical still open — has
* nothing left to govern. The describe listing, the run doc's settings lines and any other reader
* of that dormancy ask here, so the rule lives once.
*/
function mootOf(key, chain) {
	if (key === "on_review_limit" && chain["node_review_rounds"]?.value === 0) return "node_review_rounds = 0";
}
/**
* One knob of a merged list: only a name the table owns counts. Every object inherits `constructor`,
* `toString`, `__proto__` and the like, so a membership test that walks the prototype would read those
* as settings and hand back a function where a value belongs; the table owns the knob list, and nothing
* else does.
*/
function knobOf(specs, key) {
	return Object.hasOwn(specs, key) ? specs[key] : void 0;
}
/**
* The one reading of an integral value — the twin core the two integral kinds (`integer`, `count`)
* share: a boolean never becomes a number, an integer string takes `1_000` = 1000 (underscores
* between digits are typography) and nothing else (`4.0`, `0x10` are not taken), and a number is
* judged against the on-disk `literal` (a JS number has no integer/float distinction, so only the
* text tells `4` from `4.0`, and the latter is not taken). The whole number comes back, or `null`;
* each kind applies its own floor after it (`parseConfigValue`).
*/
function parseIntegralText(value, literal) {
	if (typeof value === "boolean") return null;
	if (typeof value === "string") {
		const text = value.trim();
		if (!/^[+-]?\d+(?:_\d+)*$/.test(text)) return null;
		value = Number(text.replace(/_/g, ""));
	}
	if (typeof value === "number") {
		if (literal !== void 0 && !/^-?\d+$/.test(literal)) return null;
		return Number.isInteger(value) ? value : null;
	}
	return null;
}
/**
* One value of one kind, moved into the knob's own domain; `null` when it does not move.
* A boolean never becomes a number: it is a decision JSON spells out, and reading it as 1 would go wrong.
* Number spellings: an integer string takes `1_000` = 1000 (underscores between digits are typography), and
* `4.0` or `0x10` are not taken at all; a numeric string only takes a decimal spelling.
*
* A numeric kind takes positive values only — `integer` at least 1, `number` above 0 — and that boundary
* is written here, once: the write gate and the layer-file reading both come through this function, so a
* hand-written `-1` on disk is skipped exactly as `set` refuses it instead of being read as a value in
* force. `count` is the one exception, and a spelled-out one: it takes a whole number 0 and up — the
* stated 0 means "this many, and that is none" — plus the exact word `unlimited` for a bound that is
* not there at all; `unset` stays outside this gate as the way a layer says nothing at all, so a count
* knob's 0, `unlimited` and unset are three different answers. The two integral kinds share the one
* reading of an integral value (`parseIntegralText`) and each states only its own floor and word here.
*/
function parseConfigValue(kind, value, values, literal) {
	if (kind === "integer") {
		const parsed = parseIntegralText(value, literal);
		return parsed !== null && parsed >= 1 ? parsed : null;
	}
	if (kind === "count") {
		if (typeof value === "string" && value.trim() === "unlimited") return "unlimited";
		const parsed = parseIntegralText(value, literal);
		return parsed !== null && parsed >= 0 ? parsed : null;
	}
	if (kind === "number") {
		if (typeof value === "boolean") return null;
		if (typeof value === "string") {
			const text = value.trim();
			if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null;
			value = Number(text);
		}
		return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
	}
	if (kind === "word") {
		if (typeof value !== "string") return null;
		return values === void 0 || values.includes(value) ? value : null;
	}
	if (kind === "routes") {
		if (typeof value === "string") {
			const word = value.trim();
			return word.length === 0 ? null : word;
		}
		return parseRouteMap(value);
	}
	if (kind === "switch") return value === "on" || value === "off" ? value : null;
	return null;
}
/**
* One host-keyed route map, moved into the knob's own domain; `null` when it does not move.
*
* The shape is the whole rule this gate enforces, and it is deliberately the *only* rule: a plain
* object whose every key is a non-empty host name and every value that host's own entry — a
* non-empty route (the older spelling, the model at its default effort), or the bound entry object
* `{"model": route, "effort": effort}` where the model is required and the effort optional. Nothing
* here judges what a route or an effort looks like — `provider/model` is one harness's spelling and
* another's is a bare alias, and the effort is that harness's own reasoning-level word — because a
* word only its own host can resolve is exactly the fact this kind exists to keep. The one thing
* judged about the binding is its shape: an entry carrying an effort without a model is refused,
* whole, exactly as the write side refuses it.
* An empty map is refused rather than read as "nothing stated": a layer that wants to say nothing
* leaves the key out (`unset`), so `{}` on disk is a hand edit with no meaning to honour. The one
* string form taken is the legacy one (`parseRouteMap` never sees it) — see {@link legacyRouteOf}.
*/
function parseRouteMap(value) {
	if (!isJsonObject(value)) return null;
	const out = {};
	const keys = Object.keys(value);
	if (keys.length === 0) return null;
	for (const key of keys) {
		if (typeof key !== "string" || key.trim().length === 0) return null;
		const entry = value[key];
		if (typeof entry === "string") {
			if (entry.trim().length === 0) return null;
			out[key] = entry;
			continue;
		}
		if (!isJsonObject(entry)) return null;
		if (Object.keys(entry).some((field) => field !== "model" && field !== "effort")) return null;
		const model = entry["model"];
		const effort = entry["effort"];
		if (typeof model !== "string" || model.trim().length === 0) return null;
		if (effort !== void 0 && (typeof effort !== "string" || effort.trim().length === 0)) return null;
		const trimmedEffort = effort === void 0 ? void 0 : effort.trim();
		out[key] = trimmedEffort === void 0 ? { model } : {
			model,
			effort: trimmedEffort
		};
	}
	return out;
}
/**
* The one route a `routes` value states for one host, or `undefined` when it states none for it.
*
* Two shapes are read, and they are not the same statement:
*
* - a **map** names its hosts, so the answer is the entry under `host` — a host the map does not
*   name gets no route at all, which is the reading this kind exists for: one host never speaks for
*   another;
* - a **bare string** is the legacy shape a build before this kind could write, where one word stood
*   for "the model" whole. It is read as that one route **for the host reading it and no other**
*   (`host === drivingHost`) — the same meaning as if the file had said `{ [drivingHost]: word }`.
*   A legacy word is one harness's spelling, so handing it to a different harness is exactly the
*   leak this kind removes; doctor names the file so the person can rewrite it once.
*
* Neither shape is judged for what a route looks like: only the serving host knows that.
*
* The route is the model half of the host's **bound selection**: the entry object may carry a
* thinking effort beside the model, and this reader hands both back (`selectionForHostOf`) so a
* caller that spells selections can carry the effort with it. An effort an entry states without a
* model never gets this far — the map gate refuses the whole cell first.
*/
function selectionForHostOf(value, host, drivingHost) {
	if (value === null || value === void 0) return void 0;
	if (typeof value === "string") {
		const word = value.trim();
		if (word.length === 0) return void 0;
		if (host === void 0 || drivingHost === void 0) return void 0;
		return host === drivingHost ? { model: word } : void 0;
	}
	if (typeof value !== "object") return void 0;
	if (host === void 0) return void 0;
	const held = value[host];
	if (typeof held === "string") return held.trim().length > 0 ? { model: held } : void 0;
	if (isJsonObject(held)) {
		if (Object.keys(held).some((key) => key !== "model" && key !== "effort")) return void 0;
		const model = held["model"];
		if (typeof model !== "string" || model.trim().length === 0) return void 0;
		const effort = held["effort"];
		if (effort === void 0) return { model };
		if (typeof effort !== "string") return void 0;
		const trimmedEffort = effort.trim();
		return trimmedEffort.length === 0 ? void 0 : {
			model,
			effort: trimmedEffort
		};
	}
}
/**
* Whether one parsed value sits under a count's own floor: the half of the count gate the kind does
* not know (`parseConfigValue` takes no knob), shared by the knob gate (`parseKnobValue`) and the
* declaration checks, so a default and a stated value both read "below the floor"
* the one way. A floor of 0 — the kind's own, and what an absent floor spells — puts nothing under it.
*/
function underCountFloor(floor, parsed) {
	return typeof parsed === "number" && (floor ?? 0) > parsed;
}
/**
* The one gate a knob's value passes: the kind's own gate (`parseConfigValue`), then the knob's own
* floor. A count carries the kind's three answers unchanged unless its cell raises the floor, and a
* stated value below that floor is refused on a write exactly as it is skipped on a layer read — the
* boundary travels with the knob, not with the caller. Every caller that holds a spec comes through
* here; the bare kind gate stays for the callers that judge a kind alone (the line policies, and the
* declaration checks that run before a spec exists to hold the floor).
*/
function parseKnobValue(spec, value, literal) {
	const parsed = parseConfigValue(spec.kind, value, spec.values, literal);
	if (parsed === null || underCountFloor(spec.floor, parsed)) return null;
	return parsed;
}
/**
* The factory value of a knob: what the cell states, or what its function works out from the project
* root. A plugin cell stating `null` reads as no value (the engine's own cells never state it).
*/
function defaultOf(spec, root) {
	const stated = spec.default;
	if (stated === null) return null;
	return parseKnobValue(spec, typeof stated === "function" ? stated(root) : stated);
}
/**
* What a `routes` value takes, spelled once: the write gate's refusal (`refuseMessage`) and the
* record-side line-policy writer's refusal (`policyValueForRecord` in `cycles.ts`) both name the
* expectation with these words, so the sentence cannot drift apart between the two gates.
*/
function routesExpectation() {
	return "a map of host name to that host's own model route (for example {\"dsh\": \"provider/model\"} or {\"dsh\": {\"model\": \"provider/model\", \"effort\": \"high\"}}; an effort never lands without its model)";
}
/** The refusal sentence of the write side: it names the key and what this kind takes (a knob with a vocabulary names the vocabulary along with it, and a count with its own floor names the floor). */
function refuseMessage(key, spec, value) {
	const read = JSON.stringify(value) ?? String(value);
	if (spec.kind === "number") return `${key} wants a positive number, but read ${read}`;
	if (spec.kind === "integer") return `${key} wants a positive integer, but read ${read}`;
	if (spec.kind === "count") {
		const floor = spec.floor ?? 0;
		return `${key} wants a count (${floor > 0 ? `a whole number ${floor} and up, or unlimited` : "a whole number 0 or up, or unlimited"}), but read ${read}`;
	}
	if (spec.kind === "switch") return `${key} wants on or off, but read ${read}`;
	if (spec.kind === "routes") return `${key} wants ${routesExpectation()}, but read ${read}`;
	if (spec.values !== void 0) return `${key} wants one of ${JSON.stringify(spec.values)}, but read ${read}`;
	return `${key} wants a word, but read ${read}`;
}
/**
* The refusal of a name that is not on the list, in the one spelling every verb uses: the code, the
* sentence and the list of configurable names are written here, and the verbs only hand in the file
* they were pointed at (the project layer of the directory being asked).
*/
function unknownKeyRefusal(path, key, specs) {
	return new RecordError("unknown_key", path, `unknown key ${JSON.stringify(key)}; configurable: ${Object.keys(specs).sort().join(", ")}`);
}
/**
* The refusal of a layer the knob does not take, in the one spelling every verb uses: the layers it does
* take are read off the knob, and `did` is the verb's own half of the sentence — `nothing was written`
* for the two write verbs, `nothing was read` for `get`.
*/
function layerNotAllowedRefusal(path, key, spec, layer, did) {
	return new RecordError("layer_not_allowed", path, `${key} does not take the ${layer} layer (it takes: ${acceptedLayers(spec).join(", ")}); ${did}`);
}
/**
* The flag spelling that names each narrow layer on a settings line: the hint a wide read's refusal
* prints when the knob asked takes no wide layer at all, read off the knob's own accepted layers —
* a declaration narrowed to one narrow layer gets that layer's word, never a fixed one.
*/
function narrowLayerHints(layers) {
	return layers.map((layer) => layer === "cycle" ? "--cycle <id> names the line" : "--node <id> names the node");
}
/** What one verb does with its layer, for the refusal sentence: a write names the layer it writes, a read the layer it reads up to. */
const LAYER_VERBS = {
	set: "writes",
	unset: "writes",
	get: "reads up to",
	list: "reads up to"
};
/**
* Read the layer out of its spelling: exactly one of the four has to be named. None named, two named,
* or a spelling that is not an object at all is refused on the spot — there is no default layer.
*/
function layerPointOf(at, verb) {
	const does = LAYER_VERBS[verb] ?? "works on";
	if (!isJsonObject(at)) throw new TypeError(`${verb} needs the layer it ${does}: project / global / cycle / node.`);
	const named = [];
	const raw = at;
	if (raw["project"] === true) named.push({ layer: "project" });
	if (raw["global"] === true) named.push({ layer: "global" });
	const cycle = raw["cycle"];
	if (typeof cycle === "string" && cycle !== "") named.push({
		layer: "cycle",
		cycle
	});
	const node = raw["node"];
	if (typeof node === "string" && node !== "") named.push({
		layer: "node",
		node
	});
	if (named.length !== 1) throw new TypeError(`${verb} points at one layer at a time: project / global / cycle / node.`);
	return named[0];
}
/**
* The directory one verb works in: the handle's own project root when none is named; a named directory
* has to hold a `.superworker` itself, because guessing upward would read a wider project's settings without
* the caller noticing. A relative path is taken against the process's current directory.
*
* The handle's own root is a directory like any other here, and the same `.superworker` refusal applies to it: a
* fork-mode node works in its own worktree, and that checkout carries no `.superworker` of
* its own (the records stay out of every repository), so the answer an agent gets there has to be "this is
* not a superworker project" — never the main tree's settings read quietly from a wider layer.
*/
function rootOf(dir, fallback, requireProject = true) {
	let root;
	if (dir === void 0 || dir === null) root = fallback;
	else {
		if (typeof dir !== "string" || dir === "") throw new TypeError("the directory a setting verb works in has to be a non-empty path");
		root = resolve(dir);
	}
	if (requireProject && !isDirectoryThere(join(root, ".superworker"))) throw new RecordError("not_a_project", root, `${root} holds no ${RECORD_DIR_NAME} of its own: this is not a superworker project root. Pass the directory of a superworker project (a directory with a .superworker in it); no directory above it is tried instead.`);
	return root;
}
/**
* The merged settings list of one project: the built-ins plus the knobs the plugins of that project declare.
* An explicit table wins; otherwise the reader is asked with the directory this call was pointed at, so a verb
* pointed at another project reads that project's declarations (and a handle opened where no plugin directory
* is reads an empty list, the same way it would read no folders).
*/
async function specsFor(root, options = {}) {
	if (options.declaredKnobs !== void 0) return knobSpecs(options.declaredKnobs);
	if (options.declaredKnobsOf !== void 0) return knobSpecs(await options.declaredKnobsOf(root));
	return knobSpecs();
}
/**
* Validate a map of node-layer config entries against the merged knob registry (`specs`) and return
* the normalized values ready to write to `.superworker/nodes/<id>/config.json`. Throws `RecordError`
* (`unknown_key`, `layer_not_allowed`, `invalid_value`) on any invalid entry, matching `config.set`.
* `location` is the file the refusal names — the caller says where these entries are bound (the node
* config a batch row would land, or the project layer a verb writes), so an error never points at a
* file the entries have nothing to do with.
*/
function validateNodeConfigEntries(location, raw, specs, rowAt) {
	const out = {};
	for (const [key, value] of Object.entries(raw)) {
		const spec = knobOf(specs, key);
		if (spec === void 0) {
			const err = unknownKeyRefusal(location, key, specs);
			throw rowAt === void 0 ? err : new RecordError(err.code, err.path, `row ${rowAt}: ${err.message}`);
		}
		if (!acceptedLayers(spec).includes("node")) {
			const err = layerNotAllowedRefusal(location, key, spec, "node", "nothing was written");
			throw rowAt === void 0 ? err : new RecordError(err.code, err.path, `row ${rowAt}: ${err.message}`);
		}
		const stored = parseKnobValue(spec, value);
		if (stored === null) {
			const msg = refuseMessage(key, spec, value);
			throw new RecordError("invalid_value", location, rowAt === void 0 ? msg : `row ${rowAt}: ${msg}`);
		}
		out[key] = stored;
	}
	return out;
}
/**
* The one merge of a layer's raw key/value pairs into settings: a name the list does not know is skipped,
* a known name this layer does not take is skipped, and a value that does not match its kind is skipped —
* none of the three changes a reading, so this side stays silent about them.
*
* Both layers go through here; a layer only fetches its own raw pairs. `literals` is the file layer's
* extra evidence (the on-disk literal of each top-level number, so `4.0` written into an integer cell is
* not taken); the line layer has no such text and passes none.
*/
function mergeLayerValues(raw, specs, layer, literals) {
	const out = {};
	for (const [key, value] of Object.entries(raw)) {
		const spec = knobOf(specs, key);
		if (spec === void 0) continue;
		if (!acceptedLayers(spec).includes(layer)) continue;
		const parsed = parseKnobValue(spec, value, literals?.[key]);
		if (parsed === null) continue;
		out[key] = parsed;
	}
	return out;
}
/**
* The knobs one file layer declares, parsed by kind. A missing file means an empty table (the ordinary
* state); everything else is the merge's business (`mergeLayerValues`). A file that cannot be read or
* parsed is the one thing this refuses, because then no data is there.
*/
async function readLayerValues(path, specs, layer) {
	const read = await readJsonFile(path, path, { numberLiterals: true });
	if (read.kind === "missing") return {};
	const data = read.value;
	if (!isJsonObject(data)) throw new RecordError("invalid_config_file", path, `${path} must be a JSON object (key -> value)`);
	return mergeLayerValues(data, specs, layer, read.numberLiterals);
}
/** The line layer: the knobs recognised in the `policies` slot, read loosely — an unrecognised value counts as unsaid. */
function cycleLayerValues(policies, specs) {
	if (!isJsonObject(policies)) return {};
	return mergeLayerValues(policies, specs, "cycle");
}
/** Find one line's record in state.json through the engine's one lines reading; an id that is not there reports `cycle_not_found` — the one finding-and-refusing (`cycleRecordOrRefuse`) the cycles verbs and the conductor's line reader answer through too. */
async function cycleRecordOf(paths, cycleId) {
	return cycleRecordOrRefuse(paths, await readStateLedger(paths), cycleId);
}
/**
* A node id that is not on this project's graph reports `node_not_found`: the node layer is never
* created for the caller.
*
* The table comes from the graph's one reading of ideas.json (`readNodeTable`), so this gate asks what
* that reading hands back and nothing more: a bad document is refused there (one answer for every
* caller), and the table it does hand back owns only its own keys — an inherited name
* (`constructor`, `__proto__`, `toString`) is not on the graph, so a write mints no directory for one of
* them and a read answers from no wider layer.
*/
async function requireNode(paths, nodeId) {
	const { nodes } = await readNodeTable(paths);
	if (!Object.hasOwn(nodes, nodeId)) throw new RecordError("node_not_found", paths.ideasJson, `this project's graph has no node "${nodeId}"`);
}
/**
* The one line holding this node right now: `null` when no line holds it (then the node has no
* line-layer value and the line layer is skipped), and a refusal naming the lines when more than one
* holds it — a record that puts one node in two lines' hands is inconsistent, and guessing which one is
* meant would answer with a value that is not in force. The claim list is read through the engine's one
* holder reader (`holdingCycles`), so both on-disk shapes count: the canonical `[{ id, since }]` and
* the old bare id string. The lines table is handed in: the caller already read it once.
*/
function cycleHoldingNode(ledger, paths, nodeId) {
	const holders = holdingCycles(ledger, nodeId).map((record) => typeof record.id === "string" ? record.id : "(a line with no id)");
	if (holders.length > 1) throw new RecordError("ambiguous_holder", paths.stateJson, `the node ${JSON.stringify(nodeId)} is held by ${String(holders.length)} lines at once (${holders.join(", ")}): one node is held by one line at a time, so this node's reading cannot be placed on the line layer; nothing was read from it.`);
	return holders[0] ?? null;
}
/**
* The reading of the chain: the declaration's default underneath, then the wide layers (global →
* project, unless the caller reads up to the machine layer alone) → the line layer, then the node layer,
* each laid on top; the one laid on last takes effect, and the source follows the last layer that laid a
* value. A node read takes the line holding that node as its line layer (see `cycleHoldingNode`).
*/
async function chainValues(root, options, narrow, wide = ["global", "project"], resolved) {
	const paths = recordPaths(root);
	const specs = resolved ?? await specsFor(root, options);
	const chainLayers = [...wide, ...Object.keys(narrow)];
	const carried = Object.entries(specs).filter(([, spec]) => acceptedLayers(spec).some((layer) => chainLayers.includes(layer)));
	const out = {};
	for (const [key, spec] of carried) out[key] = {
		value: defaultOf(spec, root),
		source: "builtin"
	};
	const stated = [];
	for (const layer of wide) if (layer === "global") stated.push(["global", await readLayerValues(globalConfigPath(options.homeDir), specs, "global")]);
	else if (layer === "project") stated.push(["project", await readLayerValues(paths.configJson, specs, "project")]);
	if (narrow.cycle !== void 0 || narrow.node !== void 0) {
		const ledger = await readStateLedger(paths);
		const lineId = narrow.cycle ?? (narrow.node === void 0 ? null : cycleHoldingNode(ledger, paths, narrow.node));
		if (lineId !== null) {
			const record = cycleRecordOrRefuse(paths, ledger, lineId);
			stated.push(["cycle", cycleLayerValues(record.policies, specs)]);
		}
	}
	if (narrow.node !== void 0) stated.push(["node", await readLayerValues(nodeConfigPath(paths, narrow.node), specs, "node")]);
	for (const [layer, values] of stated) for (const [key, value] of Object.entries(values)) {
		const spec = specs[key];
		out[key] = spec !== void 0 && spec.kind === "routes" ? layRoutes(out[key], value, layer) : {
			value,
			source: layer
		};
	}
	return out;
}
/**
* One `routes` layer laid onto the reading beneath it: the narrower layer's cell wins **host by
* host**, and every host it does not name keeps the entry — and the source layer — it already had.
*
* This is what keying a cell by host is for. A line that routes its sessions to another harness says
* nothing about the harness it did not name, so reading its whole cell as one unit would silently drop
* the project's entry for this one. `source` and `sources` therefore move together: `sources` maps each
* host to the layer that stated **that host's** entry, and `source` stays the layer that spoke most
* recently, which is a true statement about the cell rather than about any one host.
*
* An entry travels **whole**: the narrower layer's selection for a host replaces the wider layer's
* entry for that host, model and effort together. That is the binding kept honest — a narrower layer
* that restates a host's model without an effort lands as "the new model at its default effort", not
* as the old model's effort carried across the model change; and an effort alone can never travel,
* because the gate refuses an entry that carries one without a model.
*
* A legacy bare word is not a map and cannot be keyed for a host it never named, so it travels whole
* and leaves no per-host source behind: that shape belongs to the host reading the record
* (`routeForHostOf`), and inventing a key for it here would guess which harness wrote it.
*/
function layRoutes(before, over, layer) {
	const wider = before?.value ?? null;
	if (typeof over !== "object" || over === null) return {
		value: over,
		source: layer
	};
	const widerMap = typeof wider === "object" && wider !== null ? wider : {};
	const overMap = over;
	const sources = {};
	for (const host of Object.keys(widerMap)) sources[host] = before?.sources?.[host] ?? before?.source ?? "builtin";
	for (const host of Object.keys(overMap)) sources[host] = layer;
	return {
		value: {
			...widerMap,
			...overMap
		},
		source: layer,
		sources
	};
}
/** The chain one named layer asks for: reading up to `global` stops at the machine layer, up to `project` takes both wide layers, and the two narrow layers add themselves on top. */
function chainUpTo(at) {
	if (at === void 0) return {
		narrow: {},
		wide: ["global", "project"]
	};
	if (at.layer === "global") return {
		narrow: {},
		wide: ["global"]
	};
	if (at.layer === "project") return {
		narrow: {},
		wide: ["global", "project"]
	};
	if (at.layer === "cycle") return {
		narrow: { cycle: at.cycle },
		wide: ["global", "project"]
	};
	return {
		narrow: { node: at.node },
		wide: ["global", "project"]
	};
}
/**
* The reading of the whole chain of one project: the declaration's default underneath, global → project,
* and the line / node layers when they are named. The namespace's `get` / `list` reach the same reading
* through a named layer; this entry is the whole chain, for the callers inside the package.
*/
async function resolveConfig(root, options = {}) {
	return chainValues(root, options, {
		cycle: options.cycle,
		node: options.node
	});
}
/**
* One node's own layer laid on top of a whole-chain reading the caller already holds: `readings` comes
* back with that node's settings file merged in, the same way the chain lays it (the narrow layer wins
* over whatever is beneath), and without re-reading the wide layers the caller has just read. A caller
* that resolves one chain for a whole round and needs the per-node layer on top of it per slot asks
* here instead of re-reading the chain once per slot.
*/
async function withNodeLayer(root, readings, options) {
	const specs = await specsFor(root, options);
	const stated = await readLayerValues(nodeConfigPath(recordPaths(root), options.node), specs, "node");
	const out = { ...readings };
	for (const [key, value] of Object.entries(stated)) {
		const spec = specs[key];
		out[key] = spec !== void 0 && spec.kind === "routes" ? layRoutes(out[key], value, "node") : {
			value,
			source: "node"
		};
	}
	return out;
}
/** The read-change-write of one layer file as a whole document: unknown keys are kept as they are, and a document that is not an object is rewritten as an empty table. */
async function writeLayerFile(path, key, stored) {
	const read = await readJsonFile(path);
	let data = {};
	if (read.kind === "present" && isJsonObject(read.value)) data = read.value;
	if (stored === null) delete data[key];
	else data[key] = stored;
	await atomicWriteJson(path, data);
}
/**
* Writing the line layer: the `policies` slot of this line's record in `state.json`, read and rewritten as
* a whole document, past the init gate first, holding the lock throughout. After everything is taken off,
* the emptied `policies` slot stays on the record, and `updated_at` moves with every write.
*/
async function writeCyclePolicy(paths, cycleId, key, stored) {
	assertLedgerInitialized(paths);
	await withLedgerLock(paths, async () => {
		const ledger = await readStateLedger(paths);
		const record = cycleRecordOrRefuse(paths, ledger, cycleId);
		const raw = record.policies;
		const stated = isJsonObject(raw) ? raw : {};
		if (stored === null) delete stated[key];
		else stated[key] = stored;
		record.policies = stated;
		record.updated_at = nowSeconds();
		await atomicWriteJson(paths.stateJson, ledger.data, jsonOptionsForRecord("state"));
	});
}
/**
* Where one of these three layers lands: the project file, the machine file, one node's own file. The
* line layer is not here — its values ride on that line's record in `state.json` and are written by
* `writeCyclePolicy`, so naming a file for it would be a second answer to one question.
*/
function layerPathOf(paths, point, options) {
	if (point.layer === "global") return globalConfigPath(options.homeDir);
	if (point.layer === "node") return nodeConfigPath(paths, point.node);
	return paths.configJson;
}
/**
* The one gate of writing: the name is on the list, this layer takes it, the line or node it points at
* exists, the value matches the kind — only all four open the way to a location. The merged list is worked
* out once per call and handed in, so the name's kind and the layers it takes are read off one table.
*/
async function validated(root, key, value, point, specs) {
	const paths = recordPaths(root);
	const spec = knobOf(specs, key);
	if (spec === void 0) throw unknownKeyRefusal(paths.configJson, key, specs);
	if (!acceptedLayers(spec).includes(point.layer)) throw layerNotAllowedRefusal(paths.configJson, key, spec, point.layer, "nothing was written");
	if (point.layer === "cycle") await cycleRecordOf(paths, point.cycle);
	if (point.layer === "node") await requireNode(paths, point.node);
	let stored = null;
	if (value !== null) {
		stored = parseKnobValue(spec, value);
		if (stored === null) throw new RecordError("invalid_value", paths.configJson, refuseMessage(key, spec, value));
	}
	return {
		spec,
		stored
	};
}
/**
* Land one write on exactly one layer, every one of them with its read → change → write inside a lock.
* The project and node layers go past the init gate first and hold the record tree's lock throughout;
* the line layer goes through the record's own writer (the same gate and lock), and the machine layer —
* this machine's own file, outside any project tree — holds the lock of the record directory it lives in.
* One operation never holds two locks.
*
* The node layer is looked up again inside the lock: the check in `validated` is a read with no lock, so
* a `dag.remove` landing between the two would otherwise have its directory brought back by the atomic
* write (which makes the directory it writes into). Inside the lock the node is either still on the
* graph or the write refuses with `node_not_found`.
*/
async function landWrite(paths, point, key, stored, options) {
	if (point.layer === "cycle") {
		await writeCyclePolicy(paths, point.cycle, key, stored);
		return;
	}
	const path = layerPathOf(paths, point, options);
	if (point.layer === "project") {
		assertLedgerInitialized(paths);
		await withLedgerLock(paths, () => writeLayerFile(path, key, stored));
		return;
	}
	if (point.layer === "node") {
		assertLedgerInitialized(paths);
		const nodeId = point.node;
		await withLedgerLock(paths, async () => {
			await requireNode(paths, nodeId);
			await writeLayerFile(path, key, stored);
		});
		return;
	}
	await withLedgerLock(recordPaths(globalHomeDir(options.homeDir)), () => writeLayerFile(path, key, stored));
}
/**
* The routes-only verbs' own gate, run before the lock: the host named has to be a word — an empty
* one would lay an entry nobody can ask for — and the knob has to be one of the `routes` kind. The
* words layer refuses `--host` on a scalar before it calls; the engine repeats the gate in its own
* refusal, so a caller that skips the words layer is refused by the same sentence the whole-cell
* write would answer with.
*/
function refuseNotARouteCell(key, spec, shown, host, path) {
	if (typeof host !== "string" || host.trim() === "") throw new TypeError(`writing ${JSON.stringify(key)} one host at a time needs the host the entry belongs to: a non-empty host name.`);
	if (spec.kind !== "routes") throw new RecordError("invalid_value", path, refuseMessage(key, spec, shown));
}
/**
* One routes cell merged with one host's statement, as the value that lands: the layer's own cell is
* read through the knob gate (`parseKnobValue`), a well-formed map is the map the merge lays onto,
* and anything else it answers (a cell that states nothing, the legacy bare word, a broken shape)
* merges over an empty map — the same preparatory reading `layerValuesOf` gives the words layer.
* The merge lays one key on (`route`: the older bare route string, or the bound entry object with
* its effort) or takes one off (`null`); a map emptied by the merge lands as "no cell" (`null`),
* because an empty map on disk is a hand edit with no meaning to honour (`parseRouteMap`). The
* merged value goes back through the knob gate: a map that does not parse — an orphan effort
* included — is a refusal naming the key, thrown inside the caller's lock.
*/
function mergedRouteCell(spec, key, path, raw, host, route) {
	const parsed = parseKnobValue(spec, raw);
	const map = parsed !== null && typeof parsed === "object" ? { ...parsed } : {};
	if (route === null) delete map[host];
	else map[host] = route;
	if (Object.keys(map).length === 0) return null;
	const stored = parseKnobValue(spec, map);
	if (stored === null) throw new RecordError("invalid_value", path, refuseMessage(key, spec, map));
	return stored;
}
/**
* Land one routes write on exactly one layer, the host-keyed way: the read of the layer's own cell,
* the one host key laid on it (or taken off it) and the write back all run inside the same lock
* `landWrite` holds. The words layer hands in the host and the route only, so two callers each
* naming one host queue behind one another instead of each rewriting the whole map from its own
* stale reading — that stale-reading race is the one `setRoute` / `unsetRoute` exist to close. The
* per-layer lock, the init gate and the in-lock node check are `landWrite`'s own, spelled again here
* because the value is computed inside the lock rather than handed in.
*/
async function landRouteWrite(paths, point, key, spec, host, route, options) {
	if (point.layer === "cycle") {
		await withLedgerLock(paths, async () => {
			const ledger = await readStateLedger(paths);
			const record = cycleRecordOrRefuse(paths, ledger, point.cycle);
			const stated = isJsonObject(record.policies) ? { ...record.policies } : {};
			const raw = isJsonObject(record.policies) ? record.policies[key] : void 0;
			const stored = mergedRouteCell(spec, key, paths.stateJson, raw, host, route);
			if (stored === null) delete stated[key];
			else stated[key] = stored;
			record.policies = stated;
			record.updated_at = nowSeconds();
			await atomicWriteJson(paths.stateJson, ledger.data, jsonOptionsForRecord("state"));
		});
		return;
	}
	const path = layerPathOf(paths, point, options);
	const body = async () => {
		const read = await readJsonFile(path);
		const data = read.kind === "present" && isJsonObject(read.value) ? read.value : {};
		const stored = mergedRouteCell(spec, key, path, data[key], host, route);
		if (stored === null) delete data[key];
		else data[key] = stored;
		await atomicWriteJson(path, data);
	};
	if (point.layer === "project") {
		assertLedgerInitialized(paths);
		await withLedgerLock(paths, body);
		return;
	}
	if (point.layer === "node") {
		assertLedgerInitialized(paths);
		const nodeId = point.node;
		await withLedgerLock(paths, async () => {
			await requireNode(paths, nodeId);
			await body();
		});
		return;
	}
	await withLedgerLock(recordPaths(globalHomeDir(options.homeDir)), body);
}
/** Assemble the config namespace (the real implementation; home and the source of the plugin declarations are taken from its own options, and the frozen surface does not change). */
function createConfigNamespace(root, options = {}) {
	const specsHere = (rootHere) => specsFor(rootHere, options);
	/**
	* The one opening every verb shares: read the layer out of the spelling (`layerPointOf`), the
	* directory the verb works in (`rootOf` — the handle's own project root when none is named, and no
	* project at all for the `global` layer), the merged settings list of that directory, and its record
	* locations. The five verbs differ in what they do with the scope, never in how it is read.
	*
	* `layerMayBeAbsent` is the read verbs' half: `get` / `list` / `keys` may name no layer (they read
	* up to one), while the two write verbs always need one — a write with none is the refusal
	* `layerPointOf` spells.
	*/
	const scopeOf = async (at, dir, verb, layerMayBeAbsent) => {
		const point = (at === void 0 || at === null) && layerMayBeAbsent ? void 0 : layerPointOf(at, verb);
		const rootHere = rootOf(dir, root, point?.layer !== "global");
		return {
			point,
			rootHere,
			specs: await specsHere(rootHere),
			paths: recordPaths(rootHere)
		};
	};
	/**
	* The read side's gate on a node layer, the same one a write goes through: the id is resolved against
	* the graph before anything is read, so a mistyped id is refused instead of answering with a wider
	* layer's value. A node that is on the graph but has no settings file of its own is not an error —
	* that layer yields nothing and the reading goes on below it.
	*/
	const resolveReadNode = async (point, paths) => {
		if (point !== void 0 && point.layer === "node") await requireNode(paths, point.node);
	};
	return {
		get: async (key, at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "get", true);
			const spec = knobOf(specs, key);
			if (spec === void 0) throw unknownKeyRefusal(paths.configJson, key, specs);
			if (point === void 0 && !acceptedLayers(spec).some((layer) => layer === "project" || layer === "global")) throw new RecordError("layer_not_allowed", paths.configJson, `${key} takes only the ${acceptedLayers(spec).join(" / ")} layer: name it to read it (${narrowLayerHints(acceptedLayers(spec)).join(" / ")}).`);
			await resolveReadNode(point, paths);
			const chain = chainUpTo(point);
			return (await chainValues(rootHere, options, chain.narrow, chain.wide, specs))[key];
		},
		set: async (key, value, at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "set", false);
			const { stored } = await validated(rootHere, key, value, point, specs);
			await landWrite(paths, point, key, stored, options);
		},
		unset: async (key, at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "unset", false);
			await validated(rootHere, key, null, point, specs);
			await landWrite(paths, point, key, null, options);
		},
		setRoute: async (key, host, route, at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "set", false);
			const { spec } = await validated(rootHere, key, null, point, specs);
			refuseNotARouteCell(key, spec, route, host, paths.configJson);
			await landRouteWrite(paths, point, key, spec, host, route, options);
		},
		unsetRoute: async (key, host, at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "unset", false);
			const { spec } = await validated(rootHere, key, null, point, specs);
			refuseNotARouteCell(key, spec, host, host, paths.configJson);
			await landRouteWrite(paths, point, key, spec, host, null, options);
		},
		list: async (at, dir) => {
			const { point, rootHere, specs, paths } = await scopeOf(at, dir, "list", true);
			await resolveReadNode(point, paths);
			const chain = chainUpTo(point);
			return chainValues(rootHere, options, chain.narrow, chain.wide, specs);
		},
		keys: async (at, dir) => {
			const { point, specs } = await scopeOf(at, dir, "keys", true);
			return readableKnobNames(specs, point?.layer);
		},
		writableKeys: async (at, dir) => {
			const { point, specs } = await scopeOf(at ?? { project: true }, dir, "writableKeys", false);
			return writableKnobNames(specs, point.layer);
		}
	};
}
// src/cycles/record.ts
/**
* The record-level readings and writers of the cycles layer: pure functions of one line account or
* one line record, plus the policy tables and chain readings. The namespace verbs live beside this
* in `cycles/verbs-*.ts`; the entry `cycles.ts` re-exports what callers outside this module ask for.
*/
/**
* The verdict words one walked step takes — and a handoff ticket's status takes the same three
* (`pending` is the marker a re-run leaves, coming from the re-run verb, not from a session): one
* table, both gates read it (this module's settle gate and the conductor's handoff gate).
*/
const VALID_NODE_RESULTS = [
	"completed",
	"failed",
	"stopped"
];
let policyTableCell;
let cycleGateCell;
/**
* Build the folded-policy table off the settings list's one knob table: every engine knob that takes the
* cycle layer and rides in the `policies` slot, with the kind, vocabulary and factory default read from
* the knob cell. `wide` decides whether the knobs that also take a wide layer are in: the write gate
* opens them (the chain answers them, so a write to this line may set them), while the fold that reads
* the record's own effective set leaves them to the chain. The table is derived on first use rather than
* at import time: it is a reading of the knob list, and the module graph is now one-way (this module
* imports `config.ts`; `config.ts` reads the line-table primitives from `state.ts`), so no module cycle
* requires the laziness — it is kept as the table's own derivation.
*/
function buildPolicyTable(wide) {
	const out = {};
	for (const [name, spec] of Object.entries(BUILTIN_KNOBS)) {
		const layers = acceptedLayers(spec);
		if (!layers.includes("cycle")) continue;
		if (!wide && layers.some((layer) => layer === "project" || layer === "global")) continue;
		out[name] = {
			kind: spec.kind === "integer" ? "integer" : spec.kind === "routes" ? "routes" : "word",
			...spec.values === void 0 ? {} : { values: spec.values },
			default: typeof spec.default === "function" ? null : spec.default
		};
	}
	return out;
}
/** The folded policies the record itself carries (the narrow table: no knob that also lands on a wide layer). */
function policyTable() {
	policyTableCell ??= buildPolicyTable(false);
	return policyTableCell;
}
/** The gate table of the line layer: every engine knob that takes the cycle layer and rides in the `policies` slot — the same builder, plus the wide-layer knobs the chain answers, so a write refuses exactly what a read would skip. */
function cycleGateTable() {
	cycleGateCell ??= buildPolicyTable(true);
	return cycleGateCell;
}
/** The defaults of the always-present folded policies: they go underneath when reading the effective set. */
function policyDefaults() {
	const out = {};
	for (const [key, spec] of Object.entries(policyTable())) if (spec.default !== null) out[key] = spec.default;
	return out;
}
function defaultRunningCycle(cycles) {
	const running = cycles.filter((record) => holdingIds(record).length > 0);
	if (running.length === 1) return {
		kind: "one",
		cycle: running[0]
	};
	if (running.length === 0) return { kind: "none" };
	return {
		kind: "several",
		ids: running.map((record) => String(record.id))
	};
}
/**
* The sentence naming the lines that hold work right now when the caller named none: the one
* spelling every unnamed-line reader asks with (the line account's `current`, the conductor's line
* reader, the planner's ask). `ids` rides in its JSON shape — part of the product, so an answer
* cannot be spelled two ways.
*/
function severalRunningCyclesSentence(ids) {
	return `several running cycles: continue which one? ${JSON.stringify(ids)}`;
}
/** Whether a line id is a single safe path segment for cleaning per-cycle directories and route files. */
function isSafeCycleSegment(id) {
	return id !== "" && id !== "." && id !== ".." && !id.includes("/") && !id.includes("\\");
}
/** Whether a line has no colored subgraph, no active claims, and no walked history. */
function isEmptyCycle(record) {
	return cycleNodesOf(record).length === 0 && cycleHoldingIds(record).length === 0 && (!Array.isArray(record.path) || record.path.length === 0);
}
/**
* The default-line pointer of one state.json reading: the top-level `current` key, a line id. Absent,
* empty, naming a line that is not on the record, or naming an empty line (no subgraph, no claims, no
* walked history) all read as "no pointer" — the fallback derivation answers instead, so a hand-edited,
* half-merged, or emptied pointer can never blackhole the unnamed reading.
*/
function defaultCycleId(ledger) {
	const pointer = ledger.data["current"];
	if (typeof pointer !== "string" || pointer === "") return null;
	const record = ledger.cycles.find((r) => r.id === pointer);
	return record !== void 0 && !isEmptyCycle(record) ? pointer : null;
}
/**
* The one reading of "the line to act on when the caller names none": the explicit pointer first
* (`cycle start` wrote it), the single line holding nodes underneath it. A pointed line answers even
* when it holds nothing — the pointer is what makes the default explicit — and an archived pointed
* line is refused by the callers' own gates, not silently swapped here.
*/
function resolveDefaultCycle(ledger) {
	const pointer = defaultCycleId(ledger);
	if (pointer !== null) return {
		kind: "one",
		cycle: ledger.cycles.find((record) => record.id === pointer)
	};
	return defaultRunningCycle(ledger.cycles);
}
/**
* The subgraph one line colors in, canonical: a list of node ids, in the order they were colored,
* duplicates dropped. A record without the key (an old line, or one nothing was colored into) reads
* as an empty subgraph — the one exit of the read side. The list goes through the graph layer's one
* normalization of a string-list cell (`normalizeWordList`), so an id spelled with spaces reads here
* exactly as it does on a dependency edge.
*/
function cycleNodesOf(record) {
	const nodes = record.nodes;
	if (!Array.isArray(nodes)) return [];
	return normalizeWordList(nodes);
}
/**
* The ids of the nodes of one line's subgraph that are still unfinished (not `completed` on the graph); an
* id no longer on the graph reads as finished — a removed node cannot hold a line open. The one reading of
* that rule: the archive and drain gates and the planner's stopping reasons all ask it. `exclude` is the
* closing reading's one exception — the node a close is about has not been written back to its status yet,
* and there it reads as delivered.
*/
function cycleUnfinished(record, nodes, exclude) {
	return cycleNodesOf(record).filter((id) => {
		if (id === exclude) return false;
		const node = nodes[id];
		if (node === void 0) return false;
		return (node.status ?? "todo") !== "completed";
	});
}
/**
* Whether one line is archived — a derived reading, never stored. A line with a colored subgraph is
* archived when the subgraph is fully delivered and nothing is held; an old line without a `nodes`
* key is archived when nothing is held and every node it walked is delivered (the smooth reading of a
* pre-coloring account). A line that never colored anything and never walked anything is not archived:
* there is nothing finished to have archived.
*
* A step naming a node the graph no longer holds reads as delivered: `dag rm` takes such steps out of
* the account (`dropNodeFromCycles`), so what reaches this fallback is a record written before that
* tidy-up or one edited by hand — a step with nothing behind it cannot hold a line open.
*/
function cycleArchived(record, nodes) {
	if (cycleHoldingIds(record).length > 0) return false;
	if (cycleNodesOf(record).length > 0) return cycleUnfinished(record, nodes).length === 0;
	const path = Array.isArray(record.path) ? record.path : [];
	if (path.length === 0) return false;
	return path.every((step) => {
		const id = step.node;
		const node = typeof id === "string" ? nodes[id] : void 0;
		return node === void 0 ? true : (node.status ?? "todo") === "completed";
	});
}
/** Whether one line is drained — the cycle_drain reading: its subgraph is colored, nothing is held, and nothing in the subgraph is unfinished. An old line without a subgraph never drains (it can never auto-archive). */
function cycleDrainReady(record, nodes) {
	if (cycleNodesOf(record).length === 0) return false;
	return cycleHoldingIds(record).length === 0 && cycleUnfinished(record, nodes).length === 0;
}
/** The ends of one line's subgraph: the colored nodes no other colored node depends on — what the drain's insertions hang behind, so a landed round is downstream of the whole delivered bundle rather than of one step. */
function cycleSinkIds(record, nodes) {
	const colored = cycleNodesOf(record);
	const depended = /* @__PURE__ */ new Set();
	for (const id of colored) for (const dep of nodes[id]?.dependencies ?? []) depended.add(dep);
	return colored.filter((id) => !depended.has(id));
}
/** The explicit pause bit: a line the word `cycle pause` put on pause. Absent reads as not paused. */
function cyclePaused(record) {
	return record.paused === true;
}
/**
* Whether one line may schedule right now — the one gate every picking reading passes through:
* a paused line claims and opens nothing new (what it holds keeps settling), and an archived line
* has nothing left to pick by definition. `reason` spells the refusal when the answer is no.
*/
function cycleScheduleBlock(record, nodes) {
	if (cyclePaused(record)) return `cycle "${String(record.id)}" is paused (the \`cycle pause\` bit is on): it claims and opens nothing new. To carry on: cycle resume ${String(record.id)}`;
	if (cycleArchived(record, nodes)) return `cycle "${String(record.id)}" is archived (its subgraph is fully delivered -- a milestone): it refuses new work until nodes are colored back in. To run again: \`cycle add ${String(record.id)} <node…>\` or \`dag add <title> --cycle ${String(record.id)}\``;
	return null;
}
/**
* The honest stopping reason when a cycle's subgraph (`nodes`) is empty: either a legacy line
* written before cycles declared their subgraph (`path` non-empty, no `nodes` key), or a line
* whose subgraph has no nodes colored in yet. Kept separate from `cycleScheduleBlock` because
* dispatch and `pinSlots` share that gate.
*/
function cycleEmptySubgraphReason(record) {
	const id = String(record.id);
	const path = Array.isArray(record.path) ? record.path : [];
	if (!Array.isArray(record.nodes) && path.length > 0) return `cycle "${id}" walked ${path.length} step(s) but colors no nodes into its subgraph (a line written before cycles declared their subgraph): it picks nothing until work is colored in with \`cycle add ${id} <node…>\``;
	return `cycle "${id}" has no nodes in its subgraph: it picks nothing until work is colored in with \`cycle add ${id} <node…>\` or \`dag add <title> --cycle ${id}\``;
}
/**
* Every node id some line has a claim on — colored into a subgraph or held right now. The one
* membership reading of "assigned"; the judgement built on it (an unfinished node nobody claims) is
* `unassignedNode` below, and that is what the read verbs ask.
*/
function assignedNodeIds(ledger) {
	const out = /* @__PURE__ */ new Set();
	for (const record of ledger.cycles) {
		for (const id of cycleNodesOf(record)) out.add(id);
		for (const id of holdingIds(record)) out.add(id);
	}
	return out;
}
/**
* The one ownership judgement of one node: an unfinished node no line colors in and no line holds
* has nobody waiting on it and is `unassigned`. `dag info` and `dag list` both ask this, so the one
* node cannot read two ways through the two verbs; the status cell is normalized here exactly as the
* read side always reads it (an absent status is `todo`).
*/
function unassignedNode(id, node, assigned) {
	return (node.status ?? "todo") !== "completed" && !assigned.has(id);
}
/** Parse one policy value by kind, `undefined` when it does not parse: the one gate both sides of the line layer come through (the read side takes a failure as never written, the write side refuses), and both branches are the settings chain's own gate (`parseConfigValue`), so a write takes exactly the spellings a read takes. */
function parsePolicyValue(kind, value, values) {
	if (kind === "integer") return parseConfigValue("integer", value) ?? void 0;
	if (kind === "routes") {
		const parsed = parseConfigValue("routes", value);
		if (parsed === null) return void 0;
		return typeof parsed === "string" ? parsed : parsed;
	}
	return parseConfigValue("word", value, values) ?? void 0;
}
/**
* The effective set of one line's folded policies: the defaults underneath, the values written on the line
* parsed by kind, and the ones that do not parse taken as never written. `parallel` is not in the set — it
* takes the wide layers too, so the chain reads it (`cycleParallel`); the verbs that print a whole set lay
* the chain's width on top. `model` is the same shape for the same reason (`cycleModel`).
*/
function cyclePolicy(record) {
	const out = { ...policyDefaults() };
	const stated = record.policies;
	if (!isJsonObject(stated)) return out;
	for (const [key, value] of Object.entries(stated)) {
		const spec = policyTable()[key];
		if (spec === void 0) continue;
		const parsed = parsePolicyValue(spec.kind, value, spec.values);
		if (parsed !== void 0) out[key] = parsed;
	}
	return out;
}
/** The chain readings one policy set lays on top — the width, the not-delivered verdict, the worktree mode, the host, and the route — taken from one resolved chain. The knobs' own gates live here once (`parallel`'s floor of one, `when_shelved`'s two words, `worktree_mode`'s vocabulary, `host`'s non-empty word), so no knob is read two ways: `policySetOf` reads them all off one `resolveConfig` instead of one per knob, and the single-knob readers answer from the same table. */
function chainKnobsOf(readings) {
	const width = readings["parallel"]?.value;
	const host = readings["host"]?.value;
	const wt = readings["worktree_mode"]?.value;
	return {
		parallel: typeof width === "number" && width >= 1 ? width : 1,
		whenShelved: readings["when_shelved"]?.value === "continue" ? "continue" : "stop",
		worktreeMode: wt === "off" || wt === "fork" || wt === "reuse" ? wt : void 0,
		host: typeof host === "string" && host !== "" ? host : void 0,
		model: readings["model"]?.value
	};
}
/**
* The width one line claims at, read off the chain's one reading (`resolveConfig`): the line's own slot
* when named, then the project layer, the machine layer, and the factory default underneath. The knob's own
* gate has already judged every value the chain lays on, so the answer is always a number of at least one —
* the callers read it and none of them guards the kind a second time. The verbs that plan a line's moves
* (`start`'s opening pin, the planner's slot count) read the width here, and nowhere else.
*/
async function cycleParallel(root, options = {}) {
	return chainKnobsOf(await resolveConfig(root, {
		homeDir: options.homeDir,
		cycle: options.cycle
	})).parallel;
}
/**
* What one line does when a node comes back not delivered, read off the same chain (`resolveConfig`):
* the line's own slot when named, then the project layer, the machine layer, and `'stop'` underneath.
*/
async function cycleWhenShelved(root, options = {}) {
	return chainKnobsOf(await resolveConfig(root, {
		homeDir: options.homeDir,
		cycle: options.cycle
	})).whenShelved;
}
/**
* The **bound selection** one line's or node's sessions open with for one host: the model route and,
* when the winning entry states one, the thinking effort bound to it. The resolution is `cycleModel`'s
* own — the chain's `model` cell read for the host this session will really run on — and the effort
* travels only while it stays bound: a narrower layer that restated the model without an effort has
* already reset it to the new model's default (the effort is absent here), and an effort can never
* appear without the model, because no gate lets one land alone. The empty answer (neither field) is
* the host's own default speaking, model and effort alike.
*/
async function cycleSelection(root, options = {}) {
	return selectionForHostOf((await resolveConfig(root, {
		homeDir: options.homeDir,
		cycle: options.cycle,
		...options.node === void 0 ? {} : { node: options.node }
	}))["model"]?.value, options.host, options.drivingHost);
}
/**
* Which harness opens sessions for a node or line: the node layer, then the line's `host` policy,
* then the project's `host` setting — read off the settings chain so all three layers follow the same
* resolution rule. Returns `undefined` when unset everywhere (the driving host stays in charge).
*/
async function cycleHost(root, options = {}) {
	return chainKnobsOf(await resolveConfig(root, {
		homeDir: options.homeDir,
		cycle: options.cycle,
		...options.node === void 0 ? {} : { node: options.node }
	})).host;
}
/** One policy value on the write side: `null` clears the entry (and `off` clears it only when `off` is not itself a valid value in the policy's vocabulary); the value is judged by the one gate (`parsePolicyValue`), and a value that fails it is refused. */
function policyValueForRecord(key, value) {
	const spec = cycleGateTable()[key];
	if (spec === void 0) throw new Error(`unknown policy ${JSON.stringify(key)}; valid keys: ${Object.keys(cycleGateTable()).join(", ")}`);
	if (value === null) return null;
	const offIsValue = spec.values?.includes("off") === true;
	if (!offIsValue && typeof value === "string" && value.trim().toLowerCase() === "off") return null;
	const parsed = parsePolicyValue(spec.kind, value, spec.values);
	if (parsed === void 0) {
		if (spec.kind === "integer") throw new Error(`policy ${key} takes a positive integer (at least 1) or \`off\`, got ${JSON.stringify(value)}`);
		if (spec.kind === "routes") throw new Error(`policy ${key} takes ${routesExpectation()} or \`off\`, got ${JSON.stringify(value)}`);
		const clearHint = offIsValue ? "null" : "`off`";
		throw new Error(`policy ${key} must be one of ${JSON.stringify(spec.values ?? [])} or ${clearHint}, got ${JSON.stringify(value)}`);
	}
	return parsed;
}
/**
* One line record with its roster turned into the canonical shape (`cycleHoldingOf`): what the plugin
* seam's `readCycles` cell hands a plugin's storage. The roster rules stay in the record layer
* (`state.ts`) — a plugin reads `holding` as `[{id, since}]` and never judges the two on-disk shapes
* itself.
*/
function canonicalCycleRecord(record) {
	return {
		...record,
		holding: cycleHoldingOf(record)
	};
}
/**
* The lines whose `path` already walked one node: the one reading of "walked in a line's path" —
* the split's standing (`splitColoringOf`) and the holder verb both come through here, so the
* predicate is not spelled a second time.
*/
function cycleWalkedIn(cycles, nodeId) {
	return cycles.filter((record) => (record.path ?? []).some((step) => step.node === nodeId));
}
function splitColoringOf(ledger, nodeId) {
	const ids = (records) => records.map((record) => String(record.id ?? ""));
	return {
		holding: ids(ledger.cycles.filter((record) => holdingIds(record).includes(nodeId))),
		walked: ids(cycleWalkedIn(ledger.cycles, nodeId))
	};
}
/**
* Color a batch of freshly registered nodes into one line's subgraph — `dag add --from-file --cycle`'s
* second write, and the same coloring `cycle add` performs. The line is the call's operand and not a
* row's cell: one batch, one line, the way one `add` names one line.
*
* The caller holds the record lock across both documents (the graph write is its own), so this only
* touches the line account in memory and does not write it. An unknown line id refuses here — through
* the same `cycleRecordOrRefuse` every caller naming a line comes through — and the caller's graph write
* has not happened yet, so the whole batch is refused with not one byte written.
*/
function colorNodesInto(paths, ledger, cycleId, nodeIds) {
	const record = cycleRecordOrRefuse(paths, ledger, cycleId);
	setNodes(record, [...cycleNodesOf(record), ...nodeIds]);
	record.updated_at = nowSeconds();
	return record;
}
/**
* Swap one node id for the batch that replaced it, in the subgraph of every line that colored it in:
* the batch lands where the old id stood (the order the line already had is kept), and nothing else
* about the line moves. The graph write that puts the batch on the table is the caller's — the one
* caller is the graph layer's split, and it holds the record lock across both writes.
*
* Hands back the ids of the lines it changed. The document is not written here: the caller hands the
* ledger to `writeStateLedger` when the list is not empty, so the swap and the caller's own change are
* one landing rather than two.
*/
function swapColoredNode(ledger, oldId, newIds) {
	const changed = [];
	for (const record of ledger.cycles) {
		const colored = cycleNodesOf(record);
		if (!colored.includes(oldId)) continue;
		setNodes(record, colored.flatMap((id) => id === oldId ? [...newIds] : [id]));
		record.updated_at = nowSeconds();
		changed.push(String(record.id ?? ""));
	}
	return changed;
}
/**
* Take one node id out of the line account: every subgraph that colored it loses it, every roster
* holding it lays the claim down, and every `path` step naming it is dropped — the line side of
* "this node is gone". The graph layer's `remove` calls it under the same lock as its own write, so
* no line is left coloring, holding or citing an id the graph no longer has (the tidy-up `split`
* performs through `swapColoredNode`, for a node that has no replacement).
*
* A path step is history, and a history entry that names a node the graph no longer holds is a
* reference to nothing: it is dropped with the rest. A line whose only evidence of work was such a
* step therefore reads as "nothing finished to archive" rather than as archived — what is gone is
* gone from the account too.
*
* Hands back the ids of the lines it changed. The document is not written here: the caller hands the
* ledger to `writeStateLedger` when the list is not empty.
*/
function dropNodeFromCycles(ledger, nodeId) {
	const changed = [];
	for (const record of ledger.cycles) {
		const colored = cycleNodesOf(record);
		const held = cycleHoldingOf(record);
		const path = Array.isArray(record.path) ? record.path : [];
		const keptColored = colored.filter((id) => id !== nodeId);
		const keptHeld = held.filter((item) => item.id !== nodeId);
		const keptPath = path.filter((step) => step.node !== nodeId);
		const coloredChanged = keptColored.length !== colored.length;
		const heldChanged = keptHeld.length !== held.length;
		const pathChanged = keptPath.length !== path.length;
		if (!coloredChanged && !heldChanged && !pathChanged) continue;
		if (coloredChanged) setNodes(record, keptColored);
		if (heldChanged) setHolding(record, keptHeld);
		if (pathChanged) record.path = keptPath;
		if (ledger.data["current"] === record.id && isEmptyCycle(record)) delete ledger.data["current"];
		record.updated_at = nowSeconds();
		changed.push(String(record.id ?? ""));
	}
	return changed;
}
/**
* The refusal of "this node is not on this line's claim list": the criterion and the sentence in one
* place. The code is the error table's `not_holding`; the settle's gate, the ticket's gate and the
* closing verb all throw this one error, so the same absence presents the same (coded) face on every
* caller. `tail` is the caller's own continuation after the shared sentence.
*/
function notHoldingError(paths, cycle, nodeId, tail) {
	const cycleId = String(cycle.id ?? "");
	const names = cycleHoldingIds(cycle).map((id) => short$1(id)).join(", ") || "nothing";
	return new RecordError("not_holding", paths.stateJson, `cycle "${cycleId}" is not holding ${nodeId} (it is holding ${names})${tail}`);
}
/**
* The refusal of a delivered node in the verbs that put work on a line (`start`'s opening pin,
* `attach`'s coloring, `hold`'s claim): one sentence for the three, so the same impossible request
* presents the same face whichever verb met it. `cycleId` is the line the work was headed for; the
* wording is the fullest of the three this one sentence replaces.
*/
function deliveredNodeRefusal(cycleId, key) {
	return /* @__PURE__ */ new Error(`node "${short$1(key)}" is already delivered; coloring is for work, and a delivered node cannot enter cycle "${cycleId}"'s subgraph.`);
}
/** Write the canonical shape back onto this line: `holding` has exactly one shape. */
function setHolding(record, items) {
	record.holding = items.map((item) => ({
		id: item.id,
		since: item.since ?? null
	}));
}
/**
* Write the subgraph back onto this line: `nodes` lands only when there is something in it — a line
* that colors nothing keeps today's shape (no key at all). The canonical shape (trimmed, deduped,
* order kept) comes from the same normalization the read side uses, so the write and the read of one
* spelling cannot part ways.
*/
function setNodes(record, ids) {
	const colored = normalizeWordList(ids);
	if (colored.length === 0) delete record.nodes;
	else record.nodes = colored;
}
/**
* The canonical view of one line handed back by a verb: the claims and the subgraph both normalized
* (the old bare-id holding shape reads as since null; the `nodes` key stays absent when the record
* has none). The on-disk bytes are not touched by a read.
*/
function viewOf(record) {
	const view = {
		...record,
		holding: cycleHoldingOf(record)
	};
	if (Array.isArray(record.nodes)) view.nodes = cycleNodesOf(record);
	return view;
}
/** One line's canonical view (`viewOf`) read off an account the caller has already read — `show`'s reading without the re-read of state.json, refused the same way when the line is not on the account (`cycleRecordOrRefuse`). The dispatch preparation asks it once for its slots instead of re-opening the record per slot. */
function cycleViewFromLedger(paths, ledger, cycleId) {
	return viewOf(cycleRecordOrRefuse(paths, ledger, cycleId));
}
/** Both timestamp spellings parse into epoch microseconds, null when unrecognisable (comparisons are only made on these two shapes). */
function momentToUs(value) {
	const seconds = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(value);
	if (seconds !== null) {
		const [, y, m, d, h, mi, s] = seconds;
		return Date.UTC(Number(y), Number(m) - 1, Number(d), Number(h), Number(mi), Number(s)) * 1e3;
	}
	const micro = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{6})Z$/.exec(value);
	if (micro !== null) {
		const [, y, m, d, h, mi, s, frac] = micro;
		return Date.UTC(Number(y), Number(m) - 1, Number(d), Number(h), Number(mi), Number(s)) * 1e3 + Number(frac);
	}
	return null;
}
/** Whether a person approved this batch of deliveries: the approval only counts when its timestamp is after the completion timestamp (one of the criteria for an approval holding). */
function deliveryApproved(node) {
	const { approved_at: approved, completed_at: completed } = node;
	if (!approved || !completed) return false;
	const approvedUs = momentToUs(approved);
	const completedUs = momentToUs(completed);
	if (approvedUs !== null && completedUs !== null) return approvedUs >= completedUs;
	return approved >= completed;
}
// src/cycles/context.ts
/** Build the per-root context the cycles verb groups are wired over. */
function createCycleContext(root, options = {}) {
	const paths = recordPaths(root);
	async function policySetOf(record, id) {
		const knobs = chainKnobsOf(await resolveConfig(root, {
			homeDir: options.homeDir,
			cycle: id
		}));
		return {
			...cyclePolicy(record),
			when_shelved: knobs.whenShelved,
			parallel: knobs.parallel,
			...knobs.worktreeMode === void 0 ? {} : { worktree_mode: knobs.worktreeMode },
			...knobs.model === null || knobs.model === void 0 ? {} : { model: knobs.model },
			...knobs.host === void 0 ? {} : { host: knobs.host }
		};
	}
	/** The record's one reading (see `readStateLedger`), on this tree's paths. */
	async function readState() {
		return readStateLedger(paths);
	}
	async function writeState(ledger) {
		await writeStateLedger(paths, ledger);
	}
	/** The one gate the verbs that change the line account share: the init decision first (which creates no directory), then the lock and the read-change-write. */
	function mutate(body) {
		assertLedgerInitialized(paths);
		return withLedgerLock(paths, async () => {
			return body(await readState());
		});
	}
	function createEntry(ledger, input, now) {
		if (ledger.cycles.some((record) => record.id === input.id)) throw new Error(`cycle "${input.id}" already exists`);
		const entry = {
			id: input.id,
			title: input.title !== void 0 && input.title !== null && input.title !== "" ? input.title : `Cycle ${now.slice(0, 10)}`,
			holding: [],
			path: [],
			created_at: now,
			updated_at: now
		};
		ledger.cycles.push(entry);
		return entry;
	}
	function rankedReadyNodes(nodes, busyElsewhere, scope) {
		const inScope = new Set(scope);
		return eisenhowerOrder(Object.entries(nodes).filter(([uid]) => inScope.has(uid)).filter(([uid]) => nodeReady(uid, nodes)).filter(([uid]) => !busyElsewhere.has(uid)).map(([uid]) => uid), rankScores(nodes));
	}
	function nodesHeldElsewhere(ledger, exceptCycleId) {
		const busy = /* @__PURE__ */ new Set();
		for (const record of ledger.cycles) {
			if (record.id === exceptCycleId) continue;
			for (const id of holdingIds(record)) busy.add(id);
		}
		return busy;
	}
	function refuseColorConflict(ledger, selfId, nodeId) {
		const coloredBy = ledger.cycles.find((other) => other.id !== selfId && cycleNodesOf(other).includes(nodeId));
		if (coloredBy !== void 0) throw new Error(`node "${short$1(nodeId)}" is already colored into cycle "${String(coloredBy.id)}" -- one unfinished node belongs to one cycle at a time. Run it there, or take it in there first.`);
		const heldBy = ledger.cycles.find((other) => other.id !== selfId && holdingIds(other).includes(nodeId));
		if (heldBy !== void 0) throw new Error(`node "${short$1(nodeId)}" is already held by cycle "${String(heldBy.id)}" -- one node belongs to one cycle at a time. Close it there first, or pick another node.`);
	}
	/** Clear one old ticket: a file that is not there counts as cleared (the ordinary case on the re-run path), and a standoff backs off and retries at the foundation's cadence. */
	async function dropSignal(cycleId, nodeId) {
		await unlinkWithRetry(signalPath(paths, cycleId, nodeId));
	}
	return {
		root,
		paths,
		options,
		readState,
		writeState,
		mutate,
		policySetOf,
		createEntry,
		rankedReadyNodes,
		nodesHeldElsewhere,
		refuseColorConflict,
		dropSignal
	};
}
// src/signals.ts
/**
* Handoff tickets (`signals/<line>/<node>.json`) — the record layer's one reader and one writer.
*
* A ticket has one reading with three states, and every consumer (the settle gate, the planner and
* the line's standing reading) asks this module instead of judging the file again:
*
* - `absent` — no ticket on disk, or the file holds something that is not a JSON object: the cell
*   has said nothing;
* - `pending` — a ticket still stating `pending` (the marker a re-run leaves): no verdict yet;
* - `present` — a ticket stating anything else: the verdict cell to settle.
*
* The write side is one construction and landing too: the six-key shape (cycle / node / status /
* summary / outputs / timestamp, in that key order, a byte contract the record format fixes), atomic,
* and a second ticket for the same (line, node) overwrites the whole file.
*/
/**
* The one reading of one cell's handoff ticket: missing and non-object files read as `absent` alike,
* `pending` is the re-run marker, and everything else is the verdict on disk. Unreadable bytes or
* unparsable JSON refuse through `readJsonFile` (parse_failure / invalid_utf8), the same gate every
* record read answers through.
*/
async function readHandoffTicket(paths, cycleId, nodeId) {
	const read = await readJsonFile(signalPath(paths, cycleId, nodeId), `signals/${cycleId}/${nodeId}.json`);
	if (read.kind !== "present" || !isJsonObject(read.value)) return { kind: "absent" };
	const ticket = read.value;
	return ticket.status === "pending" ? {
		kind: "pending",
		ticket
	} : {
		kind: "present",
		ticket
	};
}
/**
* The one construction and landing of a handoff ticket's six-key shape (`HandoffRecord`): the ticket
* a session files (`conductor.handoff`) and the `pending` marker a re-run leaves (`cycles.retry`) both
* come through here, so the shape cannot be spelled twice. The write is atomic, and a second ticket
* for the same (line, node) is legitimate and overwrites the whole file. `outputs` left out lands the
* empty object — a ticket always states the key.
*/
async function writeHandoffTicket(paths, cycleId, nodeId, cells) {
	const record = {
		cycle: cycleId,
		node: nodeId,
		status: cells.status,
		summary: cells.summary,
		outputs: cells.outputs ?? {},
		timestamp: nowSeconds()
	};
	await atomicWriteJson(signalPath(paths, cycleId, nodeId), record, jsonOptionsForRecord("signal"));
	return record;
}
// src/cycles/verbs-read.ts
/** The read-only line-account verbs: listing, the default line, one line's show, holder, policies and one node's standing. */
function cycleReadVerbs(ctx) {
	const { paths } = ctx;
	return {
		async list() {
			const { cycles } = await ctx.readState();
			return cycles.map((record) => viewOf(record));
		},
		async current() {
			const pick = resolveDefaultCycle(await ctx.readState());
			if (pick.kind === "several") throw new Error(severalRunningCyclesSentence(pick.ids));
			if (pick.kind === "none") return null;
			return viewOf(pick.cycle);
		},
		async show(id) {
			return cycleViewFromLedger(paths, await ctx.readState(), id);
		},
		/**
		* Which line holds one node now, and which lines have already walked it. One record judgement, in
		* one place: the same reading the closing gate asks (`holding` / `path`), handed back to whoever
		* has to say it in words. A read verb: no lock, no write.
		*/
		async holder(node) {
			const { cycles } = await ctx.readState();
			const lines = cycles.map((record) => viewOf(record));
			return {
				holders: lines.filter((line) => cycleHoldingOf(line).some((item) => item.id === node)),
				closedOn: cycleWalkedIn(lines, node),
				lines
			};
		},
		/** One line's effective policy set: the folded defaults, then whatever this line states, with the width and the route the chain answers for. */
		async policies(id) {
			const ledger = await ctx.readState();
			const record = cycleRecordOrRefuse(paths, ledger, id);
			return ctx.policySetOf(record, id);
		},
		/**
		* One node's standing in one line: whether this line holds it now (with the claim's moment), walked
		* it before (the most recent step naming it), or knows nothing about it -- plus the ticket on disk
		* for that (line, node), read as it is. A read verb: no lock, no init gate, not one byte written.
		*/
		async standing(id, node) {
			const ledger = await ctx.readState();
			const record = cycleRecordOrRefuse(paths, ledger, id);
			const standing = {
				cycle: id,
				node,
				standing: "nothing",
				signal: null
			};
			const held = cycleHoldingOf(record).find((item) => item.id === node);
			if (held !== void 0) {
				standing.standing = "holding";
				standing.since = held.since ?? null;
			} else {
				const step = [...record.path ?? []].reverse().find((item) => item.node === node);
				if (step !== void 0) {
					const raw = step;
					standing.standing = "walked";
					standing.step = {
						result: step.result,
						started_at: raw.started_at ?? null,
						ended_at: raw.ended_at ?? null
					};
				}
			}
			const reading = await readHandoffTicket(paths, id, node);
			if (reading.kind !== "absent") {
				const ticket = reading.ticket;
				const outputs = ticket.outputs;
				standing.signal = {
					status: String(ticket.status ?? ""),
					summary: String(ticket.summary ?? ""),
					outputs: isJsonObject(outputs) ? outputs : null
				};
			}
			return standing;
		}
	};
}
// src/cycles/verbs-settle.ts
/** The claim and settlement verbs: claiming one node or a batch onto a line, settling a walked step and re-running a step. */
function cycleSettleVerbs(ctx) {
	const { paths } = ctx;
	return {
		async hold(id, nodes) {
			const wanted = normalizeWordList(typeof nodes === "string" ? [nodes] : nodes);
			if (wanted.length === 0) throw new Error("hold needs at least one node id; nothing was changed.");
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				const holding = cycleHoldingOf(record);
				const colored = cycleNodesOf(record);
				const now = nowSeconds();
				const { nodes: graph } = await readNodeTable(paths);
				const keys = wanted.map((node) => resolveNodeId(node, graph));
				for (const key of keys) {
					if ((graph[key].status ?? "todo") === "completed") throw deliveredNodeRefusal(String(record.id), key);
					ctx.refuseColorConflict(ledger, id, key);
					if (!holding.some((item) => item.id === key)) holding.push({
						id: key,
						since: now
					});
					colored.push(key);
				}
				setHolding(record, holding);
				setNodes(record, colored);
				record.updated_at = now;
				await ctx.writeState(ledger);
				return viewOf(record);
			});
		},
		async close(id, input) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				if (!VALID_NODE_RESULTS.includes(input.result)) throw new Error(`result must be one of ${JSON.stringify([...VALID_NODE_RESULTS].sort())}`);
				const holding = cycleHoldingOf(record);
				const item = holding.find((entry) => entry.id === input.node);
				if (item === void 0) throw notHoldingError(paths, record, input.node, "; nothing was changed.");
				const now = nowSeconds();
				record.path = [...record.path ?? [], {
					node: input.node,
					started_at: item.since,
					ended_at: now,
					result: input.result
				}];
				setHolding(record, holding.filter((entry) => entry.id !== input.node));
				record.updated_at = now;
				await ctx.writeState(ledger);
				return viewOf(record);
			});
		},
		async retry(id, node, options) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				let target = node;
				if (target === void 0 || target === null) {
					const holding = holdingIds(record);
					if (holding.length === 1) target = holding[0];
					else {
						const steps = record.path ?? [];
						const last = steps[steps.length - 1];
						if (last !== void 0 && last.node) target = last.node;
					}
				}
				if (target === void 0 || target === null || target === "") throw new Error(`cycle "${id}" has no node to retry (nothing in hand, nothing walked)`);
				if (node !== void 0 && node !== null) {
					const { nodes: graph } = await readNodeTable(paths);
					const key = resolveNodeId(target, graph);
					const walked = (record.path ?? []).some((step) => step?.node === key);
					if (!holdingIds(record).includes(key) && !walked) throw notHoldingError(paths, record, key, "; nothing was changed.");
					target = key;
				}
				await ctx.dropSignal(id, target);
				if (options?.drop === true) {
					await unlinkWithRetry(startedMarkerPath(paths, id, target));
					return viewOf(record);
				}
				await writeHandoffTicket(paths, id, target, {
					status: "pending",
					summary: options?.summary !== void 0 && options.summary !== "" ? options.summary : "Node restarted (previous signal cleared)"
				});
				return viewOf(record);
			});
		}
	};
}
// src/cycles/verbs-write.ts
/** The line-account write verbs: setting up, starting, coloring, pause, removal, rename and policy writes. */
function cycleWriteVerbs(ctx) {
	const { paths } = ctx;
	return {
		async create(input) {
			return ctx.mutate(async (ledger) => {
				const entry = viewOf(ctx.createEntry(ledger, input, nowSeconds()));
				await ctx.writeState(ledger);
				return entry;
			});
		},
		async start(input) {
			return ctx.mutate(async (ledger) => {
				const wanted = normalizeWordList(typeof input.nodes === "string" ? [input.nodes] : input.nodes ?? []);
				if (wanted.length === 0) throw new Error("ledger.cycles.start colors and pins the opening nodes: pass `nodes` (the ids to color into this line, or refs resolved on the graph). To set a line up without pinning, use `create`, then color work in with `attach` / the graph's `cycle` cell.");
				let stated = null;
				if (input.parallel !== void 0 && input.parallel !== null) {
					const parsed = policyValueForRecord("parallel", input.parallel);
					stated = parsed === null ? null : parsed;
				}
				const cap = stated ?? await cycleParallel(ctx.root, { homeDir: ctx.options.homeDir });
				const { nodes } = await readNodeTable(paths);
				const keys = wanted.map((node) => resolveNodeId(node, nodes));
				for (const key of keys) {
					if ((nodes[key].status ?? "todo") === "completed") throw deliveredNodeRefusal(String(input.id), key);
					ctx.refuseColorConflict(ledger, null, key);
				}
				const now = nowSeconds();
				const entry = ctx.createEntry(ledger, input, now);
				if (stated !== null) {
					const policies = entry.policies ?? {};
					policies.parallel = stated;
					entry.policies = policies;
				}
				setNodes(entry, keys);
				const busy = ctx.nodesHeldElsewhere(ledger, null);
				const ranked = ctx.rankedReadyNodes(nodes, busy, keys).slice(0, cap);
				if (ranked.length === 0) throw new Error(`cycle "${entry.id}": none of its opening nodes is ready yet (each must be todo with every dependency delivered, and held by no other line). Color in the nodes whose dependencies are delivered, or deliver the blockers first.`);
				setHolding(entry, ranked.map((uid) => ({
					id: uid,
					since: entry.created_at
				})));
				ledger.data["current"] = entry.id;
				await ctx.writeState(ledger);
				return viewOf(entry);
			});
		},
		/**
		* Color nodes into one line's subgraph — the word `cycle add` answers to. Explicit ownership is
		* the one path to scheduling: an unassigned node taken in here becomes this line's to run, and
		* coloring unfinished work into an archived line is the explicit un-archive. The whole batch is
		* one write: every id is resolved and judged first, and a refusal colors nothing.
		*/
		async attach(id, nodes) {
			const wanted = normalizeWordList(typeof nodes === "string" ? [nodes] : nodes);
			if (wanted.length === 0) throw new Error("attach needs at least one node id; nothing was changed.");
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				const { nodes: graph } = await readNodeTable(paths);
				const keys = wanted.map((node) => resolveNodeId(node, graph));
				for (const key of keys) {
					if ((graph[key].status ?? "todo") === "completed") throw deliveredNodeRefusal(String(record.id), key);
					ctx.refuseColorConflict(ledger, id, key);
				}
				setNodes(record, [...cycleNodesOf(record), ...keys]);
				record.updated_at = nowSeconds();
				await ctx.writeState(ledger);
				return viewOf(record);
			});
		},
		/** Put one line on pause: the explicit bit that stops it claiming and opening anything new (what it holds keeps settling). Idempotent. */
		async pause(id) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				if (record.paused !== true) {
					record.paused = true;
					record.updated_at = nowSeconds();
					await ctx.writeState(ledger);
				}
				return viewOf(record);
			});
		},
		/** Take one line off pause: the bit comes off the record, and nothing else moves. Idempotent. */
		async resume(id) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				if (record.paused === true) {
					delete record.paused;
					record.updated_at = nowSeconds();
					await ctx.writeState(ledger);
				}
				return viewOf(record);
			});
		},
		async remove(ids) {
			const wanted = normalizeWordList(typeof ids === "string" ? [ids] : ids);
			if (wanted.length === 0) throw new Error("remove needs at least one cycle id; nothing was changed.");
			return ctx.mutate(async (ledger) => {
				const { nodes: graph } = await readNodeTable(paths);
				const targets = [];
				for (const id of wanted) {
					const record = cycleRecordOrRefuse(paths, ledger, id);
					const held = cycleHoldingIds(record);
					if (held.length > 0) throw new Error(`cycle "${id}" is currently holding ${held.map(short$1).join(", ")} -- close or drop its claims first; nothing was changed.`);
					const path = Array.isArray(record.path) ? record.path : [];
					if (path.length > 0) throw new Error(`cycle "${id}" has walked ${path.length} step(s) (history cannot be removed); nothing was changed.`);
					if (cycleArchived(record, graph)) throw new Error(`cycle "${id}" is archived (a milestone cannot be removed); nothing was changed.`);
					targets.push(record);
				}
				const removed = targets.map((record) => viewOf(record));
				const targetSet = new Set(wanted);
				for (let index = ledger.cycles.length - 1; index >= 0; index -= 1) {
					const id = ledger.cycles[index]?.id;
					if (typeof id === "string" && targetSet.has(id)) ledger.cycles.splice(index, 1);
				}
				if (typeof ledger.data["current"] === "string" && targetSet.has(ledger.data["current"])) delete ledger.data["current"];
				await ctx.writeState(ledger);
				for (const id of wanted) {
					if (!isSafeCycleSegment(id)) continue;
					for (const remove of [
						() => rmDirWithRetry(join(paths.signalsDir, id)),
						() => rmDirWithRetry(launchDir(paths, id)),
						() => unlinkWithRetry(routeSessionPath(paths, id))
					]) try {
						await remove();
					} catch {}
				}
				return removed;
			});
		},
		async rename(id, title) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				record.title = title;
				record.updated_at = nowSeconds();
				await ctx.writeState(ledger);
				return viewOf(record);
			});
		},
		async setPolicy(id, key, value) {
			return ctx.mutate(async (ledger) => {
				const record = cycleRecordOrRefuse(paths, ledger, id);
				const stored = policyValueForRecord(key, value);
				const policies = record.policies ?? {};
				if (stored === null) delete policies[key];
				else policies[key] = stored;
				record.policies = policies;
				record.updated_at = nowSeconds();
				await ctx.writeState(ledger);
				return ctx.policySetOf(record, id);
			});
		}
	};
}
// src/cycles.ts
/**
* Assemble the cycles namespace: the line account's sixteen verbs are split into verb groups under
* `cycles/` — the line writes (`cycles/verbs-write.ts`), the read-side queries (`cycles/verbs-read.ts`)
* and the claim/settle verbs (`cycles/verbs-settle.ts`) — over the per-root context
* (`cycles/context.ts`) and the record-level readings (`cycles/record.ts`). This entry only captures
* the project root, builds the context and wires the verbs back together. Behaviour and on-disk bytes:
*
* - every verb that changes state.json holds the record tree's lock through the whole "read → change →
*   write"; the init gate comes before the lock (the gate sits before the lock creates any directory, so a
*   `.superworker` that was never initialised gets not one byte). Read-side verbs (list / current / show) hold no
*   lock and ask no gate: writes are atomic, and a never-initialised line account reads as an empty one.
* - state.json is read and rewritten as a whole document: the lines own only the `cycles` table, and every
*   other top-level key is carried back as it was. The top-level `current` key (a line id, or absent) is the
*   explicit default-line pointer: `cycle start` writes it, and every unnamed-line reading takes the line it
*   names when it is on the record, falling back to "the single line holding nodes" when it is not. Key order
*   lands in the writer's construction order (no sorting); the timestamps of line records are always the
*   seconds shape.
* - a line's subgraph is colored in explicitly (its `nodes` set): `cycle start --node`, `cycle add` and
*   `dag add --cycle` write it, and only nodes in the set are ever scheduled, by DAG dependency order.
*   Ownership is exclusive: an unfinished node is colored into at most one line at a time. Claiming
*   (`hold`) colors the node in too, in the same write. The graph layer's `split` is the one write that
*   takes a node back out: it swaps the old id for the batch that replaced it, in place, under the
*   graph's own lock (`splitColoringOf` reads the standing, `swapColoredNode` swaps, this module writes).
* - starting a line colors and pins its opening nodes (`--node`): ready = todo and every dependency
*   delivered (absent counts as delivered); the ranking puts importance first and urgency after (the same
*   ordering rule as `dag list`); the claim ceiling is the line's `parallel` read off the chain (a line
*   that states none inherits the project layer, then the machine layer, then the factory 1), and a line
*   whose opening nodes hold nothing ready refuses to start.
* - claims are mutually exclusive across lines: one node is on only one line's roster at a time
*   (re-claiming one's own is legitimate, the restart reading).
* - settling writes only the line account: the verdict goes into path, the claim is laid down; the handoff
*   ticket is a conductor-layer action and is not written here.
* - the reading of a re-run: the old ticket of that step is cleared and rewritten as pending (the marker a
*   re-run leaves), and the line account is not changed by one character; node defaults to the single step
*   in hand, otherwise the step walked most recently.
* - the pause bit is explicit (`cycle pause` / `cycle resume`); archived and every other state word are
*   derived readings of the graph, the claims and the walked path — none of them is stored.
*/
/** Build the cycles namespace: one per project root; the machine layer's home is shut in by the caller (tests use a temporary directory). */
function createCyclesNamespace(root, options = {}) {
	const context = createCycleContext(root, options);
	const write = cycleWriteVerbs(context);
	const read = cycleReadVerbs(context);
	const settle = cycleSettleVerbs(context);
	return {
		create: write.create,
		start: write.start,
		attach: write.attach,
		pause: write.pause,
		resume: write.resume,
		remove: write.remove,
		rename: write.rename,
		setPolicy: write.setPolicy,
		list: read.list,
		current: read.current,
		show: read.show,
		holder: read.holder,
		policies: read.policies,
		standing: read.standing,
		hold: settle.hold,
		close: settle.close,
		retry: settle.retry
	};
}
// src/sessions.ts
/** The version of the session file: a version other than this makes the record count as never written. */
const NOTE_VERSION = 1;
/** Fallback host when a caller or legacy record omits a valid non-empty host. */
const DEFAULT_HOST = "dsh";
/** The names of the two lists, which are also how `reading` reads them. */
const ROLES = ["discussion", "run"];
function emptyNote() {
	return {
		v: 1,
		discussion: [],
		run: []
	};
}
/** Normalize a host value: preserve any valid non-empty string, otherwise fall back to `'dsh'`. */
function normalizeHost(host) {
	if (typeof host !== "string") return DEFAULT_HOST;
	const trimmed = host.trim();
	return trimmed === "" ? DEFAULT_HOST : trimmed;
}
/**
* The shape an entry is recognised by under any reading: entries without an object shape or a session
* id are dropped, an unrecognisable timestamp is null (none is made up), and a valid non-empty host
* is preserved (missing, empty, or non-string hosts fall back to `'dsh'`).
*/
function cleanEntry(raw) {
	if (!isJsonObject(raw)) return null;
	const entry = raw;
	const session = entry.session;
	if (typeof session !== "string" || session === "") return null;
	const clean = {
		session,
		host: normalizeHost(entry.host),
		at: typeof entry.at === "string" ? entry.at : null
	};
	if (typeof entry.source === "string") clean.source = entry.source;
	return clean;
}
/**
* One raw session file in the reading shape: two lists, entries outside the closed set dropped, and
* every entry's valid non-empty host preserved. Nothing in the file can stop the read — one loop, so
* the fields an entry carries are decided in one place for the reader and the writer that carries a
* note forward.
*/
function cleanEntries(record) {
	const note = emptyNote();
	for (const role of ROLES) {
		const entries = record[role];
		if (!Array.isArray(entries)) continue;
		for (const entry of entries) {
			const clean = cleanEntry(entry);
			if (clean !== null) note[role].push(clean);
		}
	}
	return note;
}
/**
* One node's session file, raw: `null` when it can say nothing at all.
*
* A missing file, an unreadable one (bad JSON / bad bytes) and an unrecognised version all read as
* `null` — a session file is local corroboration that any reader can rebuild from the session itself,
* and it must not be a reason for the engine to die.
*/
async function readRawNote(paths, nodeId) {
	let raw;
	try {
		const read = await readJsonFile(sessionNotePath(paths, nodeId), "session note");
		if (read.kind !== "present") return null;
		raw = read.value;
	} catch {
		return null;
	}
	if (!isJsonObject(raw)) return null;
	const record = raw;
	if (record.v !== NOTE_VERSION) return null;
	return record;
}
/**
* One node's session file, always in the reading shape: two lists, empty when nothing was written.
*
* This is the one reading `show` and the node detail both use: the file first, and nothing else to
* read (an unreadable file is a page that says nothing, never a refusal). Each entry's recorded
* non-empty host is preserved, with missing or invalid hosts defaulting to `'dsh'`.
*/
async function readSessionNote(root, nodeId) {
	const record = await readRawNote(recordPaths(root), nodeId);
	if (record === null) return emptyNote();
	return cleanEntries(record);
}
/**
* Note one session under one role: `true` when the file changed, `false` when the id was already there
* (a retry after a partial failure must not leave the same run in the note twice).
*
* The read and the write are one act and the project's ledger lock is held for it, so two writers
* noting two sessions on one node cannot lose one another. A caller already holding the lock (the
* node registration writes its discussion note inside its own read-change-write) may call this: the
* lock is re-entrant for the process. The file is rewritten in the canonical shape — two lists,
* `{v, discussion, run}` — and everything the old file carried forward comes back through
* `cleanEntries`; nothing else is touched.
*/
async function appendSessionNote(root, nodeId, role, session, host) {
	if (role !== "discussion" && role !== "run") throw new Error(`session note role must be one of ${JSON.stringify([...ROLES])}, got ${JSON.stringify(role)}`);
	if (typeof session !== "string" || session === "") throw new Error("a session note entry needs a session id");
	const normalizedHost = normalizeHost(host);
	const paths = recordPaths(root);
	return withLedgerLock(paths, async () => {
		const raw = await readRawNote(paths, nodeId);
		const note = raw === null ? emptyNote() : cleanEntries(raw);
		if (note[role].some((entry) => entry.session === session)) return false;
		note[role].push({
			session,
			host: normalizedHost,
			at: nowSeconds()
		});
		await atomicWriteJson(sessionNotePath(paths, nodeId), note, jsonOptionsForRecord("session-note"));
		return true;
	});
}
/**
* The route-session anchor of one line: which session on this machine routed it — created it, or
* first bound work into it (`cycle create` / `cycle start` / `cycle add` / `hold --cycle`). The
* caller the words layer answers for hands its own session identity in as `callerSession`; the
* creating verbs note it here, and the acceptance-review rounds chain their fork sources from it.
*
* Machine-local like the session files: the anchor does not travel with the records. **First write
* wins**: the one routing moment of a line's life is its first binding, and every later claimant
* (a review or fix round driving the same line) answers `false` without touching the file. The
* check and the write are one act under the project's ledger lock, so two sessions first-binding
* the same line cannot both read an empty anchor and one overwrite the other — the same hold
* `appendSessionNote` takes for the session files (the lock is re-entrant for the process).
*/
async function recordRouteSession(root, cycleId, session, host) {
	if (typeof session !== "string" || session === "") throw new Error("a route-session anchor needs a session id");
	const paths = recordPaths(root);
	const path = routeSessionPath(paths, cycleId);
	return withLedgerLock(paths, async () => {
		if (await anchorSessionOf(path) !== null) return false;
		await atomicWriteJson(path, {
			v: 1,
			session,
			...host === void 0 ? {} : { host: normalizeHost(host) },
			at: nowSeconds()
		}, jsonOptionsForRecord("session-note"));
		return true;
	});
}
/** The anchor a usable file carries, including its host when recorded. */
async function anchorSessionOf(path) {
	let read;
	try {
		read = await readJsonFile(path, "route-session anchor");
	} catch {
		return null;
	}
	if (read.kind !== "present") return null;
	const record = read.value;
	if (!isJsonObject(record)) return null;
	const { session, host } = record;
	if (typeof session !== "string" || session === "") return null;
	return {
		session,
		...typeof host === "string" && host.trim() !== "" ? { host: host.trim() } : {}
	};
}
/**
* One line's route-session anchor id, `null` when this machine never recorded one (or the file
* says nothing usable). The anchor is corroboration, not a record: an unreadable file is an
* absence, never a refusal.
*/
async function readRouteSession(root, cycleId) {
	return (await readRouteSessionAnchor(root, cycleId))?.session ?? null;
}
async function readRouteSessionAnchor(root, cycleId) {
	if (!isSafeCycleSegment(cycleId)) return null;
	return anchorSessionOf(routeSessionPath(recordPaths(root), cycleId));
}
/**
* The node table on the graph, through the graph's one reading of ideas.json (`readNodeTable`): only
* ids and titles are borrowed here, so the records are not judged — and an absent graph reads as an
* empty one. What a *bad* table reads as is not this reader's business either: the one reader has
* already refused it (or normalized it), and this one forwards that same answer rather than keeping a
* second opinion behind a `try`.
*/
async function graphNodes(paths) {
	return (await readNodeTable(paths)).nodes;
}
/** One node's title off the table `graphNodes` read; a node that is gone (or says nothing) gives an empty string. */
function titleOn(nodes, nodeId) {
	const node = nodes[nodeId];
	if (node === void 0) return "";
	const title = node.title;
	return typeof title === "string" ? title : "";
}
/** Assemble the sessions namespace: one per project root. */
function createSessionsNamespace(root, defaultHost) {
	const paths = recordPaths(root);
	return {
		async list() {
			let names;
			try {
				names = readdirSync(paths.sessionsDir, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith(".json")).map((entry) => entry.name).sort();
			} catch (error) {
				if (isMissingPath(error)) return [];
				throw error;
			}
			const nodes = await graphNodes(paths);
			const out = [];
			for (const name of names) {
				const node = name.slice(0, -5);
				const record = await readRawNote(paths, node);
				if (record === null) continue;
				const note = cleanEntries(record);
				if (note.discussion.length === 0 && note.run.length === 0) continue;
				out.push({
					node,
					title: titleOn(nodes, node),
					note
				});
			}
			return out;
		},
		async show(node) {
			const nodes = await graphNodes(paths);
			const uid = resolveNodeId(node, nodes);
			const note = await readSessionNote(root, uid);
			return {
				node: uid,
				title: titleOn(nodes, uid),
				...note
			};
		},
		route: (cycle) => readRouteSessionAnchor(root, cycle),
		async note(node, role, session, host) {
			return appendSessionNote(root, node, role, session, host ?? defaultHost);
		}
	};
}
// src/dag/shared.ts
/** The three statuses a graph write may land (`setStatus`'s one gate). */
const VALID_STATUSES = [
	"todo",
	"shelved",
	"completed"
];
/** A missing key (or an unrecognised word) always reads as standard: better to send one person too many than to let a node skip the standard path. */
const DEFAULT_WEIGHT = "standard";
/** The modes a record may carry (a batch row's gate and the read side's default share it). */
const VALID_MODES = [
	"auto",
	"checkpoint",
	"manual"
];
/** The weights a record may carry. */
const VALID_WEIGHTS = ["light", "standard"];
/** The cells one batch row may carry; any other key is a typo the batch is refused for. */
const BATCH_ROW_KEYS = [
	"ref",
	"title",
	"mode",
	"weight",
	"depends_on",
	"config"
];
/** One row's string-array cell: anything but an array of strings is a bad row. */
function stringArrayCell(value, field, row) {
	if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) throw new Error(`row ${row}: ${field} must be an array of strings`);
	return value;
}
/** The weight reading of a node: only light ever landed on disk; everything else is standard. */
function weightOf(node) {
	return node.weight === "light" ? "light" : DEFAULT_WEIGHT;
}
/**
* The initial shape of a node record, one construction for the two write points that mint nodes —
* `add` one at a time, `shapeBatchRows` one row at a time — so the on-disk bytes cannot drift
* between the single and the batch: six keys in the record writer's order, both timestamps the one
* `now` the write carries, and the weight rule in its one place (only light lands as a key; a
* missing key is the one reading of standard, `weightOf`).
*/
function newNodeRecord(title, status, mode, weight, now) {
	const node = {
		title,
		status,
		mode,
		dependencies: [],
		created_at: now,
		updated_at: now
	};
	if (weight === "light") node.weight = "light";
	return node;
}
/** Add dep to uid's dependencies and look for a cycle; a self-edge is refused, a duplicate edge comes back as false as it was (no-op), and a cycle is rolled back and refused. */
function tryAddDependency(nodes, uid, dep) {
	if (dep === uid) throw new Error("self-dependency is not allowed");
	const deps = nodes[uid].dependencies;
	if (deps.includes(dep)) return false;
	deps.push(dep);
	const [found, path] = canReach(adjacency(nodes), dep, uid);
	if (found) {
		deps.pop();
		throw new Error(`cycle detected: ${[uid, ...path].join(" → ")}`);
	}
	return true;
}
/**
* Push one edge in memory if it is not there yet, and refuse a self-edge. This is the seam-wiring
* spelling of a batch: `split` decides the whole seam before anything lands, and the edge-level cycle
* check of `tryAddDependency` cannot judge a graph that is only half rewired — the whole-graph check
* (`detectCycle`) does that once, after the seam is complete.
*/
function linkOnce(nodes, uid, dep) {
	if (dep === uid) throw new Error("self-dependency is not allowed");
	const node = nodes[uid];
	const deps = node.dependencies ?? (node.dependencies = []);
	if (!deps.includes(dep)) deps.push(dep);
}
/**
* Shape and validate a whole batch in memory — the one reading of a batch row: `addMany`
* (`dag add --from-file`) and `split` (`dag split --from-file`) both come through here, so the two
* words take the same cells, refuse the same rows with the same sentences and write the same node
* shape. The only difference is the `status` every row lands as (a split hands the old node's status
* down) and the one `now` covering the batch. Nothing is inserted into the table here: the caller
* decides when the batch becomes part of the graph, and every row is judged before any of it lands.
*/
function shapeBatchRows(nodes, rows, now, status) {
	if (!Array.isArray(rows) || rows.length === 0) throw new Error("a batch needs a non-empty array of rows (one object per node)");
	const prepared = [];
	const byRef = /* @__PURE__ */ new Map();
	for (const [index, raw] of rows.entries()) {
		const at = index + 1;
		if (!isJsonObject(raw)) throw new Error(`row ${at}: expected an object with a title`);
		const cells = raw;
		for (const key of Object.keys(cells)) if (!BATCH_ROW_KEYS.includes(key)) throw new Error(`row ${at}: unknown field "${key}" (allowed: ${BATCH_ROW_KEYS.join(", ")})`);
		if (typeof cells.title !== "string" || cells.title === "") throw new Error(`row ${at}: title cannot be empty`);
		if (cells.mode !== void 0 && !VALID_MODES.includes(cells.mode)) throw new Error(`row ${at}: mode must be one of ${VALID_MODES.join(", ")}`);
		if (cells.weight !== void 0 && !VALID_WEIGHTS.includes(cells.weight)) throw new Error(`row ${at}: weight must be one of ${VALID_WEIGHTS.join(", ")}`);
		const dependsOn = cells.depends_on === void 0 ? [] : stringArrayCell(cells.depends_on, "depends_on", at);
		let config;
		if (cells.config !== void 0) {
			if (!isJsonObject(cells.config)) throw new Error(`row ${at}: config must be a plain object (key -> value)`);
			config = cells.config;
		}
		const ref = cells.ref;
		if (ref !== void 0) {
			if (typeof ref !== "string" || ref === "") throw new Error(`row ${at}: ref must be a non-empty string`);
			if (byRef.has(ref)) throw new Error(`row ${at}: ref "${ref}" is carried by an earlier row`);
			if (ownsKey(nodes, ref)) throw new Error(`row ${at}: ref "${ref}" is already a node id on the graph`);
		}
		const uid = randomUUID();
		const node = newNodeRecord(cells.title, status, cells.mode ?? "auto", cells.weight, now);
		if (ref !== void 0) byRef.set(ref, uid);
		prepared.push({
			at,
			uid,
			...ref === void 0 ? {} : { ref },
			node,
			dependsOn,
			...config === void 0 ? {} : { config }
		});
	}
	return {
		prepared,
		byRef
	};
}
/** The spec.md location: `<root>/.superworker/nodes/<id>/spec.md` — the one source of the spelling is paths (`nodeSpecPath`). */
function specPathOf(paths, uid) {
	return nodeSpecPath(paths, uid);
}
/**
* The spec.md body of one node, or `null` when the file cannot be read — the file's absence is how
* "the requirements are not written yet" is expressed, and a deep search skips such a candidate
* instead of failing. The decoding is the record-IO foundation's one (`jsonio.utf8Text`), so bytes
* that are not UTF-8 are unreadable the same way. The location always comes from paths; nothing
* here spells a second one.
*/
async function readSpecText(specPath) {
	try {
		return utf8Text(await readFile(specPath));
	} catch {
		return null;
	}
}
/**
* The one `node_started` refusal of `split`: the code and the sentence frame are one, and each gate
* hands in only its own fact (`why` — delivered, held, or walked), so a started node reads the same
* way whichever gate met it first.
*/
function nodeStartedError(path, uid, title, why) {
	return new RecordError("node_started", path, `node ${uid}${title ? ` (${title})` : ""} ${why}dag split replaces a node that has not started yet. Nothing was changed.`);
}
/**
* The discard one transaction hands back: the node directory and the session note file of one node
* id, both through the record IO foundation's one removal protocol (`rmDirWithRetry` /
* `unlinkWithRetry`): an already-gone target counts as gone, and a brief standoff (a Windows
* process holding the directory for a moment) backs off and retries instead of throwing on the
* first busy reading — a throw here would interrupt a rollback round and mask the error that
* caused it. The one construction is shared by every write point that can leave an orphan behind
* — `add`'s rollback, the `recordTransaction` discard of `addMany` and `split`, and the settle's —
* so an artifact a node carries is taken away in one place instead of one per caller.
*/
async function discardNodeArtifacts(paths, id) {
	await rmDirWithRetry(nodeDir(paths, id));
	await unlinkWithRetry(sessionNotePath(paths, id));
}
/**
* The session these nodes were born in, noted per node, best effort: the id is read at this call,
* never cached, and failing to write a note must not undo nodes that already landed — the error is
* swallowed, the note being local corroboration that can be rebuilt from the session at hand. The
* one construction behind `add`, `addMany` and `split`, so a note's spelling cannot drift apart
* between the three write points.
*/
async function noteSessionBestEffort(root, ids) {
	const session = envSessionId();
	if (session === void 0) return;
	for (const uid of ids) try {
		await appendSessionNote(root, uid, "discussion", session);
	} catch {}
}
/**
* One node's record read off an already-read table: the same reading `get` answers (an absence
* folds to `null`, a spelling naming several refuses), without re-reading ideas.json — a caller
* holding the table (`prepareDispatch`'s one read for all its slots) asks here per id instead of
* reopening the file once per slot.
*/
function nodeFromTable(nodes, id) {
	const key = resolveNodeKey(id, nodes);
	return key === null ? null : nodes[key];
}
/**
* The excerpt a deep search hands back for a body hit: a short window around the first match,
* whitespace flattened onto one line, `...` where the window was cut — never the whole spec
* (reading it in full is `dag open`'s business, after the node is found).
*/
const SNIPPET_PAD = 40;
function specSnippetOf(pattern, text) {
	const found = pattern.exec(text);
	if (found === null) return "";
	const start = Math.max(0, found.index - SNIPPET_PAD);
	const end = Math.min(text.length, found.index + found[0].length + SNIPPET_PAD);
	let excerpt = text.slice(start, end).split(/\s+/).filter(Boolean).join(" ").trim();
	if (start > 0) excerpt = `...${excerpt}`;
	if (end < text.length) excerpt = `${excerpt}...`;
	return excerpt;
}
// src/dag/batch.ts
/**
* Validate every row's optional `config` object against the merged knob registry (built-ins +
* currently loaded plugins) before anything touches disk. Returns a map of `uid -> normalized config`
* for rows with at least one config key.
*/
async function validateBatchConfigs(root, paths, prepared, knobSource) {
	const out = /* @__PURE__ */ new Map();
	if (!prepared.some((row) => row.config !== void 0)) return out;
	const specs = await specsFor(root, knobSource);
	for (const row of prepared) {
		if (row.config === void 0) continue;
		const normalized = validateNodeConfigEntries(nodeConfigPath(paths, row.uid), row.config, specs, row.at);
		if (Object.keys(normalized).length > 0) out.set(row.uid, normalized);
	}
	return out;
}
/** The batch verbs: `addMany` (one graph write for a whole batch) and `split` (replace one unstarted node with a whole subgraph). */
function dagBatchVerbs(core, knobSource = {}) {
	const { paths } = core;
	return {
		/**
		* Register a batch of nodes as one graph write. Every row is validated and every node is shaped in
		* memory first, then the edges are wired (a `depends_on` naming a row's `ref` points at that row;
		* anything else is resolved against the graph), and only then are the node directories set up, the
		* whole document written once and the session notes appended. So a bad row, an unknown dependency or
		* a cycle leaves not one byte behind: the node directories are not even created.
		*
		* A batch may name the line it is born into (`options.cycle`): the whole batch then colors into that
		* line's subgraph, in the same lock and after the graph write — the graph first, so nobody is ever
		* pointed at a node that is not on the table. The line is resolved before the graph lands, so an
		* unknown line id refuses the batch with not one byte written; the coloring is the same one
		* `cycles.attach` performs, and the receipt's line is the caller's own. The graph and the line
		* account land together or not at all (`recordTransaction`), the same transaction `dag rm` and
		* `dag split` land through.
		*/
		async addMany(rows, options = {}) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const { prepared, byRef } = shapeBatchRows(nodes, rows, nowMicro(), "todo");
				const validatedConfigs = await validateBatchConfigs(core.root, paths, prepared, knobSource);
				const state = options.cycle === void 0 ? null : await readStateLedger(paths);
				if (state !== null) cycleRecordOrRefuse(paths, state, options.cycle);
				for (const row of prepared) nodes[row.uid] = row.node;
				for (const row of prepared) for (const dep of normalizeWordList(row.dependsOn)) tryAddDependency(nodes, row.uid, byRef.get(dep) ?? resolveNodeId(dep, nodes));
				await recordTransaction({
					files: [paths.ideasJson, paths.stateJson],
					dirs: [paths.nodesDir],
					discard: (id) => discardNodeArtifacts(paths, id)
				}, async () => {
					for (const row of prepared) {
						mkdirSync(nodeDir(paths, row.uid), { recursive: true });
						const nodeConfig = validatedConfigs.get(row.uid);
						if (nodeConfig !== void 0) await atomicWriteJson(nodeConfigPath(paths, row.uid), nodeConfig);
					}
					await core.writeIdeas(ledger);
					if (state !== null) {
						colorNodesInto(paths, state, options.cycle, prepared.map((row) => row.uid));
						await writeStateLedger(paths, state);
					}
				});
				await noteSessionBestEffort(core.root, prepared.map((row) => row.uid));
				return prepared.map((row) => ({
					...row.node,
					id: row.uid,
					...row.ref === void 0 ? {} : { ref: row.ref }
				}));
			});
		},
		/**
		* Replace one node that has not started yet with a whole subgraph. The rows are `addMany`'s — one
		* reading of a batch row (`shapeBatchRows`), the same `ref` / `depends_on` grammar and the same
		* bad-row refusals — and the seam is decided from the old node's own record: the rows that wait on
		* no other row of the batch (the entries) inherit the old node's upstream dependencies, the rows
		* nothing in the batch waits on (the exits) take over its downstream dependents, and the old node
		* leaves the table in the same write. The batch lands with the old node's status (todo or shelved);
		* a node that has already started — delivered, held by a line, or walked in a line's `path` — is
		* refused with `node_started` before a byte moves. The whole seam is wired in memory and checked
		* for cycles as a whole (`detectCycle`), because the edge-level check cannot judge a half-rewired
		* graph; then both records land under this one lock: the graph first, then the line account's
		* subgraph (the lines that colored the old node in color the batch in instead), and the old node's
		* directory and session file go with it, as `dag rm` takes them.
		*/
		async split(id, rows) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const uid = resolveNodeId(id, nodes);
				const old = nodes[uid];
				const title = old.title ?? "";
				const state = await readStateLedger(paths);
				const coloring = splitColoringOf(state, uid);
				if ((old.status ?? "todo") === "completed") throw nodeStartedError(paths.ideasJson, uid, title, "is already delivered (status=completed); ");
				if (coloring.holding.length > 0) throw nodeStartedError(paths.stateJson, uid, title, `is held by cycle ${JSON.stringify(coloring.holding)} right now: it is work in hand, and `);
				if (coloring.walked.length > 0) throw nodeStartedError(paths.stateJson, uid, title, `has already been walked in cycle ${JSON.stringify(coloring.walked)}'s path; `);
				const status = (old.status ?? "todo") === "shelved" ? "shelved" : "todo";
				const { prepared, byRef } = shapeBatchRows(nodes, rows, nowMicro(), status);
				const validatedConfigs = await validateBatchConfigs(core.root, paths, prepared, knobSource);
				for (const row of prepared) for (const dep of normalizeWordList(row.dependsOn)) {
					if (byRef.has(dep)) continue;
					if (resolveNodeKey(dep, nodes) === uid) throw new Error(`row ${row.at}: depends_on names the node being split (${uid}); its upstream dependencies pass to the subgraph's entry nodes`);
				}
				const upstream = [...old.dependencies ?? []].filter((dep) => ownsKey(nodes, dep));
				const downstream = [...graphTables(nodes).rev[uid] ?? []];
				const namedByOther = /* @__PURE__ */ new Set();
				for (const row of prepared) for (const dep of normalizeWordList(row.dependsOn)) {
					const named = byRef.get(dep);
					if (named !== void 0) namedByOther.add(named);
				}
				const entries = prepared.filter((row) => normalizeWordList(row.dependsOn).every((dep) => !byRef.has(dep)));
				const exits = prepared.filter((row) => !namedByOther.has(row.uid));
				delete nodes[uid];
				for (const row of prepared) nodes[row.uid] = row.node;
				for (const dependent of downstream) {
					const deps = nodes[dependent].dependencies ?? (nodes[dependent].dependencies = []);
					const at = deps.indexOf(uid);
					if (at >= 0) deps.splice(at, 1);
					for (const exit of exits) linkOnce(nodes, dependent, exit.uid);
				}
				for (const entry of entries) for (const dep of upstream) linkOnce(nodes, entry.uid, dep);
				for (const row of prepared) for (const dep of normalizeWordList(row.dependsOn)) linkOnce(nodes, row.uid, byRef.get(dep) ?? resolveNodeId(dep, nodes));
				const [hasCycle, cyclePath] = detectCycle(adjacency(nodes));
				if (hasCycle) throw new Error(`cycle detected: ${cyclePath.join(" → ")}`);
				let cycles = [];
				await recordTransaction({
					files: [paths.ideasJson, paths.stateJson],
					dirs: [paths.nodesDir],
					discard: (id) => discardNodeArtifacts(paths, id)
				}, async () => {
					for (const row of prepared) {
						mkdirSync(nodeDir(paths, row.uid), { recursive: true });
						const nodeConfig = validatedConfigs.get(row.uid);
						if (nodeConfig !== void 0) await atomicWriteJson(nodeConfigPath(paths, row.uid), nodeConfig);
					}
					await core.writeIdeas(ledger);
					cycles = swapColoredNode(state, uid, prepared.map((row) => row.uid));
					if (cycles.length > 0) await writeStateLedger(paths, state);
				});
				await rmDirWithRetry(nodeDir(paths, uid));
				await unlinkWithRetry(sessionNotePath(paths, uid));
				await noteSessionBestEffort(core.root, prepared.map((row) => row.uid));
				return {
					replaced: uid,
					replaced_title: title,
					nodes: prepared.map((row) => ({
						...row.node,
						id: row.uid,
						...row.ref === void 0 ? {} : { ref: row.ref }
					})),
					entries: entries.map((row) => row.uid),
					exits: exits.map((row) => row.uid),
					upstream,
					downstream,
					cycles
				};
			});
		}
	};
}
// src/dag/core.ts
/** Build the shared graph-verb core: one per project root. */
function createDagCore(root) {
	const paths = recordPaths(root);
	async function writeIdeas(ledger) {
		mkdirSync(paths.nodesDir, { recursive: true });
		await atomicWriteJson(paths.ideasJson, ledger.data, jsonOptionsForRecord("ideas"));
	}
	function mutate(body) {
		assertLedgerInitialized(paths);
		return withLedgerLock(paths, async () => {
			return body(await readNodeTable(paths));
		});
	}
	return {
		root,
		paths,
		writeIdeas,
		mutate
	};
}
// src/dag/read.ts
/** The read-side graph verbs: one node's record and detail, its context, search, listing, spec paths and whole-graph validation. */
function dagReadVerbs(core) {
	const { paths } = core;
	return {
		async get(id) {
			const { nodes } = await readNodeTable(paths);
			return nodeFromTable(nodes, id);
		},
		/**
		* One node's detail: the record plus what only the graph can answer. Read-only, like `get`: no lock,
		* no init gate, and a record that is not on the graph stops on the spot.
		*
		* The two readings (urgency, importance) are computed on the unfinished subgraph — the same
		* algorithm `list` uses, never a second copy — and a shelved node is not ranked, so both read 0.
		* A dependency the graph no longer holds still shows up: it reads `(unknown)`, and it counts as
		* delivered for `ready` (the one readiness rule of the graph layer).
		*
		* The session lists come from this machine's note file, read through the one session-note reading:
		* the key is absent when both lists are empty, so "a key that is not here was never written" holds.
		*/
		async info(id, options = {}) {
			const verbose = options.verbose === true;
			const { nodes } = await readNodeTable(paths);
			const uid = resolveNodeId(id, nodes);
			const node = nodes[uid];
			const assigned = assignedNodeIds(await readStateLedger(paths));
			const dependsOn = [];
			for (const depId of node.dependencies ?? []) {
				const dep = nodes[depId];
				const edge = {
					id: depId,
					title: dep?.title ?? "(unknown)"
				};
				if (verbose) edge.status = dep?.status ?? "(unknown)";
				dependsOn.push(edge);
			}
			const tables = graphTables(nodes);
			const dependedBy = [];
			for (const otherId of tables.rev[uid] ?? []) {
				const other = nodes[otherId];
				const edge = {
					id: otherId,
					title: other.title ?? ""
				};
				if (verbose) edge.status = other.status ?? "";
				dependedBy.push(edge);
			}
			const scores = rankScores(nodes, tables);
			const blocked = (node.status ?? "todo") === "shelved";
			const info = {
				id: uid,
				title: node.title ?? "",
				status: node.status ?? "todo",
				mode: node.mode ?? "auto",
				depends_on: dependsOn,
				depended_by: dependedBy,
				ready: nodeReady(uid, nodes),
				urgency_level: blocked ? 0 : scores.urgency[uid] ?? 0,
				importance_score: blocked ? 0 : scores.importance[uid] ?? 0
			};
			if (weightOf(node) === "light") info.weight = "light";
			if (verbose) {
				info.created_at = node.created_at ?? "";
				info.updated_at = node.updated_at ?? "";
			}
			const note = await readSessionNote(core.root, uid);
			if (note.discussion.length > 0 || note.run.length > 0) info.sessions = {
				discussion: note.discussion,
				run: note.run
			};
			if (node.completed_at !== void 0) info.completed_at = node.completed_at;
			if (node.approved_at !== void 0) info.approved_at = node.approved_at;
			if (unassignedNode(uid, node, assigned)) info.unassigned = true;
			return info;
		},
		async context(id) {
			const { nodes } = await readNodeTable(paths);
			const uid = resolveNodeId(id, nodes);
			const node = nodes[uid];
			const { rev } = graphTables(nodes);
			const upstream = [];
			const visitedUp = /* @__PURE__ */ new Set([uid]);
			const upQueue = (node.dependencies ?? []).map((dep) => [dep, 1]);
			while (upQueue.length > 0) {
				const [depId, depth] = upQueue.shift();
				if (visitedUp.has(depId)) continue;
				visitedUp.add(depId);
				const depNode = nodes[depId];
				upstream.push({
					id: depId,
					title: depNode?.title ?? "(unknown)",
					status: depNode?.status ?? "(unknown)",
					depth
				});
				for (const grand of depNode?.dependencies ?? []) if (!visitedUp.has(grand)) upQueue.push([grand, depth + 1]);
			}
			const downstream = [];
			const visitedDown = /* @__PURE__ */ new Set([uid]);
			const downQueue = (rev[uid] ?? []).map((did) => [did, 1]);
			while (downQueue.length > 0) {
				const [did, depth] = downQueue.shift();
				if (visitedDown.has(did)) continue;
				visitedDown.add(did);
				const dependent = nodes[did];
				downstream.push({
					id: did,
					title: dependent?.title ?? "(unknown)",
					status: dependent?.status ?? "(unknown)",
					depth
				});
				for (const grand of rev[did] ?? []) if (!visitedDown.has(grand)) downQueue.push([grand, depth + 1]);
			}
			return {
				id: uid,
				title: node.title ?? "",
				status: node.status,
				upstream,
				downstream
			};
		},
		async search(query, options = {}) {
			const { nodes } = await readNodeTable(paths);
			const selected = options.activeOnly === true ? Object.fromEntries(Object.entries(nodes).filter(([, node]) => node.status !== "completed")) : nodes;
			let pattern;
			try {
				pattern = new RegExp(query, "i");
			} catch (error) {
				throw new Error(`invalid regex: ${messageOf(error)}`);
			}
			const deep = options.verbose === true;
			const hits = [];
			for (const [uid, node] of Object.entries(selected)) {
				const cells = {
					id: uid,
					title: node.title ?? "",
					status: node.status,
					ready: nodeReady(uid, nodes)
				};
				if (pattern.test(cells.title)) {
					hits.push(deep ? {
						...cells,
						match: "title"
					} : cells);
					continue;
				}
				if (!deep) continue;
				const body = await readSpecText(specPathOf(paths, uid));
				if (body === null || !pattern.test(body)) continue;
				hits.push({
					...cells,
					match: "spec",
					snippet: specSnippetOf(pattern, body)
				});
			}
			const limit = options.limit ?? 5;
			return limit > 0 ? hits.slice(0, limit) : hits;
		},
		async list(filter = {}) {
			const { nodes } = await readNodeTable(paths);
			const assigned = assignedNodeIds(await readStateLedger(paths));
			const selected = Object.create(null);
			for (const [uid, node] of Object.entries(nodes)) if (filter.status === void 0 || filter.status.includes(node.status)) selected[uid] = node;
			const scores = rankScores(nodes);
			const rows = [];
			for (const [uid, node] of Object.entries(selected)) {
				const status = node.status;
				const blocked = status === "shelved";
				const entry = {
					id: uid,
					title: node.title ?? "",
					status,
					mode: node.mode ?? "auto",
					ready: nodeReady(uid, nodes)
				};
				if (unassignedNode(uid, node, assigned)) entry.unassigned = true;
				if (weightOf(node) === "light") entry.weight = "light";
				if (status !== "completed" && !blocked) {
					entry.urgency_level = scores.urgency[uid] ?? 0;
					entry.importance_score = scores.importance[uid] ?? 0;
				}
				rows.push(entry);
			}
			const filtered = rows.filter((entry) => filter.ready !== true || entry.ready);
			const orderScores = {
				urgency: Object.create(null),
				importance: Object.create(null)
			};
			for (const entry of filtered) {
				orderScores.urgency[entry.id] = entry.urgency_level ?? 0;
				orderScores.importance[entry.id] = entry.importance_score ?? 0;
			}
			const byId = new Map(filtered.map((entry) => [entry.id, entry]));
			const ordered = eisenhowerOrder(filtered.map((entry) => entry.id), orderScores).map((id) => byId.get(id));
			const limit = filter.limit ?? 0;
			return limit > 0 ? ordered.slice(0, limit) : ordered;
		},
		async specPath(id) {
			const { nodes } = await readNodeTable(paths);
			const uid = resolveNodeId(id, nodes);
			return specPathOf(paths, uid);
		},
		async validate() {
			const { nodes } = await readNodeTable(paths);
			const total = Object.keys(nodes).length;
			const tables = graphTables(nodes);
			const statusCounts = Object.create(null);
			for (const node of Object.values(nodes)) {
				const status = node.status ?? "unknown";
				statusCounts[status] = (statusCounts[status] ?? 0) + 1;
			}
			const problems = [];
			const [hasCycle, cyclePath] = detectCycle(tables.adj);
			if (hasCycle) problems.push({
				kind: "no_cycles",
				text: `FAIL  check=no_cycles  reason="cycle detected: ${cyclePath.join(" → ")}"  nodes=${total}`
			});
			const seenEdges = /* @__PURE__ */ new Set();
			for (const [uid, node] of Object.entries(nodes)) for (const dep of node.dependencies ?? []) {
				if (!ownsKey(nodes, dep)) problems.push({
					kind: "no_dangling",
					text: `FAIL  check=no_dangling  node=${uid}  references=${dep}`
				});
				const edge = `${uid}->${dep}`;
				if (seenEdges.has(edge)) problems.push({
					kind: "no_duplicate_edges",
					text: `FAIL  check=no_duplicate_edges  node=${uid}  references=${dep}`
				});
				seenEdges.add(edge);
			}
			const isolated = [];
			const dependentsOf = tables.rev;
			for (const [uid, node] of Object.entries(nodes)) {
				if ((node.dependencies ?? []).length > 0) continue;
				if ((dependentsOf[uid] ?? []).length === 0) isolated.push(uid);
			}
			const report = {
				ok: problems.length === 0,
				total,
				status_counts: statusCounts,
				problems
			};
			if (isolated.length > 0) report.isolated = isolated;
			return report;
		}
	};
}
// src/dag/write.ts
/** The single-node graph write verbs: `add`, `remove`, `update`, edge writes, status, approval and reviving. */
function dagWriteVerbs(core) {
	const { paths } = core;
	return {
		async add(input) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				if (!input.title) throw new Error("title cannot be empty");
				const uid = randomUUID();
				const now = nowMicro();
				const node = newNodeRecord(input.title, "todo", input.mode ?? "auto", input.weight, now);
				if (input.inserted_by !== void 0 && input.inserted_by !== "") node.inserted_by = input.inserted_by;
				nodes[uid] = node;
				for (const dep of normalizeWordList(input.depends_on ?? [])) {
					if (!ownsKey(nodes, dep)) throw new Error(`dependency ${dep} not found`);
					tryAddDependency(nodes, uid, dep);
				}
				mkdirSync(nodeDir(paths, uid), { recursive: true });
				await core.writeIdeas(ledger);
				await noteSessionBestEffort(core.root, [uid]);
				return {
					...node,
					id: uid
				};
			});
		},
		async remove(id, options = {}) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const uid = resolveNodeId(id, nodes);
				const dependents = (graphTables(nodes).rev[uid] ?? []).map((nid) => [nid, nodes[nid]?.title ?? ""]);
				if (dependents.length > 0 && options.force !== true) {
					const lines = dependents.map(([nid, title]) => `  ${nid}  ${title}`);
					throw new Error(`the following nodes depend on this node:
${lines.join("\n")}\nUse --force to remove anyway.`);
				}
				const state = await readStateLedger(paths);
				for (const node of Object.values(nodes)) {
					const deps = node.dependencies ?? [];
					const at = deps.indexOf(uid);
					if (at >= 0) deps.splice(at, 1);
				}
				delete nodes[uid];
				await recordTransaction({ files: [paths.ideasJson, paths.stateJson] }, async () => {
					await core.writeIdeas(ledger);
					if (dropNodeFromCycles(state, uid).length > 0) await writeStateLedger(paths, state);
				});
				await rmDirWithRetry(nodeDir(paths, uid));
				await unlinkWithRetry(sessionNotePath(paths, uid));
			});
		},
		async update(id, patch) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const node = nodes[resolveNodeId(id, nodes)];
				let changed = false;
				if (patch.title !== void 0) {
					node.title = patch.title;
					changed = true;
				}
				if (patch.mode !== void 0) {
					node.mode = patch.mode;
					changed = true;
				}
				if (patch.weight !== void 0) {
					if (patch.weight === "light") node.weight = "light";
					else delete node.weight;
					changed = true;
				}
				if (changed) {
					node.updated_at = nowMicro();
					await core.writeIdeas(ledger);
				}
				return node;
			});
		},
		/**
		* Add dependency edges. One graph write covers the whole call: every dependency is resolved first,
		* so a spelling the graph does not hold refuses before an edge is touched, and an array lands all
		* its edges or none of them. An existing edge is a no-op, but the timestamp is touched and the
		* record is written just the same.
		*/
		async link(id, dependsOn) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const uid = resolveNodeId(id, nodes);
				const deps = (typeof dependsOn === "string" ? [dependsOn] : [...dependsOn]).map((spelling) => resolveNodeId(spelling, nodes));
				for (const dep of deps) tryAddDependency(nodes, uid, dep);
				nodes[uid].updated_at = nowMicro();
				await core.writeIdeas(ledger);
			});
		},
		async unlink(id, dependency) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const node = nodes[resolveNodeId(id, nodes)];
				const deps = node.dependencies ?? [];
				const target = uniqueKeyOf(dependency, deps, "dependencies");
				if (target === null) resolveNodeId(dependency, nodes);
				else {
					deps.splice(deps.indexOf(target), 1);
					node.updated_at = nowMicro();
					await core.writeIdeas(ledger);
				}
			});
		},
		async setStatus(id, status) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const node = nodes[resolveNodeId(id, nodes)];
				if (!VALID_STATUSES.includes(status)) throw new Error(`invalid status "${String(status)}". Valid: ${[...VALID_STATUSES].sort().join(", ")}`);
				node.status = status;
				node.updated_at = nowMicro();
				if (status === "completed") node.completed_at = node.updated_at;
				else delete node.completed_at;
				await core.writeIdeas(ledger);
				return node;
			});
		},
		async approve(id, at) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const uid = resolveNodeId(id, nodes);
				const node = nodes[uid];
				if (!(node.status === "completed" || node.completed_at !== void 0)) {
					const title = node.title ?? "";
					throw new Error(`node ${uid}${title ? ` (${title})` : ""} has not been delivered yet (status=${node.status ?? "todo"}, and no completion moment): there is nothing here to approve. What an approval is about is a delivery, and that is what closing out the round which delivered it writes down.`);
				}
				const moment = at ?? nowMicro();
				node.approved_at = moment;
				node.updated_at = moment;
				await core.writeIdeas(ledger);
				return node;
			});
		},
		async revive(id) {
			return core.mutate(async (ledger) => {
				const { nodes } = ledger;
				const node = nodes[resolveNodeId(id, nodes)];
				const status = node.status;
				if (status !== "shelved") throw new Error(`node is not shelved (status=${JSON.stringify(status ?? null)}); use "status <id> todo" to change it`);
				node.status = "todo";
				node.updated_at = nowMicro();
				await core.writeIdeas(ledger);
				return node;
			});
		}
	};
}
// src/dag.ts
/**
* Assemble the graph namespace: the whole command surface for nodes and edges is split into verb
* groups under `dag/` — the single-node writes (`dag/write.ts`), the batch and split verbs
* (`dag/batch.ts`) and the read-side queries (`dag/read.ts`) — over the shared core (`dag/core.ts`)
* and record primitives (`dag/shared.ts`). This entry only captures the project root, builds the
* core and wires the verbs back together. Behaviour and on-disk bytes:
*
* - every verb that changes the graph holds the record tree's lock through the whole "read → change → write";
*   the init gate comes before the lock (a `.superworker` that was never initialised gets not one byte — the lock's
*   directory creation is the only trace that would be left, so the gate has to come before it).
* - read-side verbs (get / info / context / search / list / specPath / validate) hold no lock and ask no
*   gate: writes are atomic and what is read is one complete record; a graph that was never initialised
*   reads as an empty graph.
* - every rewrite touches `updated_at`; landing completed writes `completed_at` and leaving takes it off;
*   `approved_at` only moves on an approval and is not taken off when the node leaves completed (whether an
*   approval still counts is up to "the approval timestamp is not earlier than the completion timestamp", and
*   the write side does not block it).
* - ideas.json is read and rewritten as a whole document: the graph owns only the `nodes` table, and every
*   other top-level key (manual merges, foreign sections) is carried back as it was, so one dag write never
*   clears them.
* - validate's isolated-node detection (no dependencies and no dependents) is an item the spec asks for
*   explicitly: it only names them (the isolated field), and the verdict of ok still covers only cycles /
*   dangling / duplicate edges.
* - the node directory `<record>/nodes/<id>/` is set up by add and holds no artifact yet; add lays down no
*   spec.md, so the file being absent is how "the requirements are not written yet" is expressed. rm takes
*   the directory away as a whole.
* - the verbs that change the graph and the line account at once — a batch born into a line
*   (`addMany` with `cycle`), rm and split — land both records as one transaction
*   (`jsonio.recordTransaction`): a second write that fails puts both back by byte, so no node is
*   ever removed from one record and left standing in the other.
* - split is the one verb that moves more than one node's edges: the batch lands with the old node's
*   status, entries inherit its upstreams, exits take over its downstreams, the whole seam is checked for
*   cycles before anything lands, and the graph and the line account's subgraph are written back under
*   the one record lock (the graph first). A node that has started — delivered, held, or walked — is
*   refused with `node_started`, not one byte written.
*/
/** Build the dag namespace: one per project root. */
function createDagNamespace(root, options = {}) {
	const core = createDagCore(root);
	const write = dagWriteVerbs(core);
	const batch = dagBatchVerbs(core, options);
	const read = dagReadVerbs(core);
	return {
		add: write.add,
		addMany: batch.addMany,
		split: batch.split,
		remove: write.remove,
		update: write.update,
		link: write.link,
		unlink: write.unlink,
		setStatus: write.setStatus,
		approve: write.approve,
		revive: write.revive,
		get: read.get,
		snapshot: async () => (await readNodeTable(core.paths)).nodes,
		info: read.info,
		context: read.context,
		search: read.search,
		list: read.list,
		specPath: read.specPath,
		validate: read.validate
	};
}
// src/hosts/catalog.ts
/**
* The one reading of a host's served catalog: whether a model is listed, and which reasoning
* efforts the host names for it. Both answers match the **whole** route word the host itself
* spells — a `provider/model` id matches its own entry and nothing else — because the route is
* a name only the serving host resolves, and one host (or one provider on a shared catalog)
* never lends another an entry: two providers listing the same bare model name are two different
* words here, judged by their own entries alone. A caller that reads a model and its effort asks
* these two functions on **one** reading, so the pair is judged where the host stated it and
* cannot drift onto a sibling entry.
*
* Both answers are narrow on purpose: an unlisted model and an effort with no list are facts the
* caller reads as "unconfirmed here", never as failures — the lenient reading that never turns a
* missing word into a false alarm.
*/
/**
* The reasoning efforts one model lists in a catalog reading, or `undefined` when the host names
* none for it: the model's own entry first, the default reading as the fall-through. An
* `undefined` answer judges nobody — a host that states no list leaves a configured effort
* unconfirmed, and no caller may read that silence as a confirmation.
*/
function effortsOf(reading, modelId) {
	const listed = reading.models.find((entry) => entry.id === modelId);
	if (listed?.efforts !== void 0) return listed.efforts;
	if (reading.defaultModel?.id === modelId && reading.defaultModel.efforts !== void 0) return reading.defaultModel.efforts;
}
/**
* Whether the catalog names this model at all: its own list, or the default reading. The whole
* route word again, and a caller that flags an unknown model from this answer first asks the
* reading's own reach (`supported`, `complete`) — a truncated reading names less than the host
* serves, and a degraded one names almost nothing, so neither may stand for "the host lacks it".
*/
function modelListedIn(reading, modelId) {
	if (reading.models.some((entry) => entry.id === modelId)) return true;
	return reading.defaultModel?.id === modelId;
}
// src/planner.ts
/**
* The planner layer: read the graph, the lines and the dispatch pieces, and hand back "what
* the next step is" — a plan, not one byte written.
*
* This module is the whole of planning, and its reading is:
*
* - **read-only**: it holds no lock, passes no init gate and writes not one byte. The write-side verbs
*   (closing, claiming, landing the prompt) are not in this module; the plan only answers "who to dispatch /
*   why it stopped / whether to ask a person".
* - **derived values do not land**: `ready` = todo, every dependency delivered (a dangling dependency counts
*   as delivered), and no other line holding it; `running` = a todo some line is holding right now. Both are
*   labels computed when read; on disk there are only the three states (todo / shelved / completed) and the
*   line's `holding`; the two things each keep a field of their own and neither explains the other.
* - **ordering has one place**: the full ordering comes from the graph side (`dag.list`'s urgency ×
*   importance and its tie order), and this module only deletes rows by readiness, by the line's picking range
*   and by another line's holdings — it never rewrites the scoring.
* - **stopping has one place**: the node's own `mode` speaks (`checkpoint` stops at the close, `manual`'s gate
*   is inside the session, `auto` opens the next one at the close), and the line's own `when_shelved`
*   decides whether the line goes on after "this node did not deliver". Those are the only two stop
*   points there are, and both are laid down before the line runs: a count in the settings could only
*   add a hidden third one.
* - **the bytes of a plan are fixed byte for byte**: the action bag's key order is construction order (the
*   corpus compares directly against the output of `plan --json`), and the preview keeps the "mechanical steps not
*   run yet" outside the action, leaving only one `settling` note — that is the preview rule: **when the
*   preview is in hand, the mechanical steps are still behind it**.
*/
/** The node table the planner works on: the graph's one reading of ideas.json (`readNodeTable`), with the mode cell normalized — a missing `mode` reads `auto`, the same default the graph side gives it. */
async function loadNodes(paths) {
	const { nodes } = await readNodeTable(paths);
	for (const node of Object.values(nodes)) node.mode = normalizeMode(node.mode);
	return nodes;
}
/** Read one cell's material and claim (`CellMaterial`): two presence questions (`fs-helpers.isFileThere`), no record read. */
async function materialOf(root, cycleId, nodeId) {
	const paths = recordPaths(root);
	return {
		prompt_on_disk: isFileThere(launchPromptPath(paths, cycleId, nodeId)),
		started: isFileThere(startedMarkerPath(paths, cycleId, nodeId))
	};
}
/** Read one cell's state (`CellState`): the material and the claim, plus the ticket. */
async function cellState(root, cycleId, nodeId) {
	return {
		...await materialOf(root, cycleId, nodeId),
		ticket: await readHandoffTicket(recordPaths(root), cycleId, nodeId)
	};
}
/**
* The one gate of "is there a verdict to settle": a ticket that is absent, or one still stating
* `pending` (the mark a re-run leaves), has said nothing — and this is also the one sentence that says
* so. The write side folds it into its refusal (`nothing_to_settle`) and the plan folds it into a
* `wait`; the criterion, the sentence and the reading of what an open gate carries are not written a
* second time on either side.
*/
function settleGate(cycleId, nodeId, ticket) {
	if (ticket.kind === "present") return {
		ok: true,
		ticket: ticket.ticket
	};
	return {
		ok: false,
		reason: `${short$1(nodeId)} has not handed in a verdict yet (signals/${cycleId}/${short$1(nodeId)}….json is absent, or still pending) -- there is nothing to settle`
	};
}
/** The node's own `mode`, a missing key meaning `auto`; an unrecognised word is read as it is (only the write side refuses it). */
function normalizeMode(mode) {
	return (typeof mode === "string" ? mode : "") || "auto";
}
/**
* The single running line by default: the explicit pointer first (`state.json`'s top-level
* `current`), the single line holding nodes underneath it; a named line that is not on the account
* hands back null.
*/
function findCycle(ledger, cycleId) {
	if (cycleId !== null) return ledger.cycles.find((cycle) => cycle.id === cycleId) ?? null;
	const pick = resolveDefaultCycle(ledger);
	return pick.kind === "one" ? pick.cycle : null;
}
/** {node: line}: one node appears on only one line's roster at a time (the first to register keeps it). */
function nodeHolders(cycles) {
	const holders = /* @__PURE__ */ new Map();
	for (const cycle of cycles) for (const node of cycleHoldingIds(cycle)) if (!holders.has(node)) holders.set(node, String(cycle.id));
	return holders;
}
/** The quoted spelling of one string: single quotes by default; when the string already has a single quote and no double one, double quotes are used instead. */
function pyQuote(text) {
	const quote = text.includes("'") && !text.includes("\"") ? "\"" : "'";
	return `${quote}${text.split("\\").join("\\\\").split(quote).join(`\\${quote}`).split("\n").join("\\n").split("\r").join("\\r").split("	").join("\\t")}${quote}`;
}
/** The spelling of a list of words (or an empty table): `['a', 'b']` / `[]`. The one escaping rule for every list a sentence carries — the plan body, the run doc's holding list, and the word layer's lines (`words/out` cites this) print the same bytes. */
function pyList(items) {
	return `[${items.map(pyQuote).join(", ")}]`;
}
/**
* The ready set, ordered by the graph's ordering: the graph layer's one ready criterion (`nodeReady`)
* with the closing moment's `assumeCompleted`, and — this is all this layer adds — the named
* exclusions.
*
* The holding and the subgraph deletions are left to the three readers below, each deleting its
* own rows: one ordering serves three uses (what can be picked, what the subgraph keeps out, what
* another line holds), and the ordering is computed once, from the node table already in hand.
*/
function readyRows(nodes, options = {}) {
	const assumed = new Set((options.assumeCompleted ?? []).filter((id) => id !== ""));
	const scores = rankScores(nodes);
	const drop = new Set(options.excludeMany ?? []);
	if (options.exclude !== void 0 && options.exclude !== null) drop.add(options.exclude);
	const rows = [];
	for (const [uid, node] of Object.entries(nodes)) {
		if (drop.has(uid)) continue;
		if (!nodeReady(uid, nodes, { assumeCompleted: assumed })) continue;
		rows.push({
			id: uid,
			title: node.title ?? "",
			mode: normalizeMode(node.mode)
		});
	}
	const byId = new Map(rows.map((row) => [row.id, row]));
	return eisenhowerOrder(rows.map((row) => row.id), scores).map((id) => byId.get(id));
}
/**
* The ready set this line can pick right now, ordered by the graph's order.
*
* Four deletions, none of them touching the ordering: the readiness criteria (`nodeReady`), the named
* exclusions, **nodes another line holds right now** (that line has it, so this one cannot pick it),
* and everything outside this line's own subgraph (which only deletes rows, never reorders).
* `limit` counts slots: it cuts a stretch as wide as the slots this line can occupy at once (the
* line's own `parallel`), and the graph's order still runs from the top.
*/
function rankedReady(nodes, cycles, options = {}) {
	const ready = readyRows(nodes, options);
	if (ready.length === 0) return [];
	const drop = new Set(options.excludeMany ?? []);
	if (options.exclude !== void 0 && options.exclude !== null) drop.add(options.exclude);
	const scope = new Set(options.scope ?? []);
	const holders = nodeHolders(cycles);
	const visible = ready.filter((row) => scope.has(row.id) && (drop.has(row.id) || !holders.has(row.id)));
	return options.limit === void 0 ? visible : visible.slice(0, options.limit);
}
/**
* How many cells this line may still pin: the width the chain answers for (`cycleParallel`) minus what it
* holds right now. A line wider than that cap (a record edited by hand) answers 0 rather than a negative.
*/
async function freeSlots(root, cycle, options = {}) {
	const cap = await cycleParallel(root, {
		...options,
		cycle: String(cycle.id)
	});
	return Math.max(cap - cycleHoldingIds(cycle).length, 0);
}
/**
* The nodes this line should pin right now, in the graph's ordering: as many as it has **free slots**,
* one per slot — the same reading the plan's `open_node` carries, asked of a line that may already hold
* cells (a close that freed one slot, a line that started on a sparse graph).
*
* Read-only: the caller claims them (`ledger.cycles.hold`). The nodes a line already holds do not come
* back here (the claim table drops them), and neither does a node another line holds, nor one outside
* the line's picking range, nor one whose dependencies are not delivered.
*/
async function pinSlots(root, cycle, options = {}) {
	const slots = await freeSlots(root, cycle, options);
	if (slots === 0) return [];
	const view = await readLedger(recordPaths(root));
	const line = view.cycles.find((row) => String(row.id) === String(cycle.id)) ?? cycle;
	const whenShelved = await cycleWhenShelved(root, {
		...options,
		cycle: String(line.id)
	});
	if (lineStopGate(line, view.nodes, whenShelved) !== null) return [];
	if (cycleScheduleBlock(line, view.nodes) !== null) return [];
	return rankedReady(view.nodes, view.cycles, {
		limit: slots,
		scope: cycleNodesOf(line)
	});
}
/** The ready nodes another line holds right now: this one cannot pick them, whatever its own subgraph says. */
function holdingReady(nodes, cycles, options = {}) {
	const holders = nodeHolders(cycles);
	return readyRows(nodes, options).filter((row) => holders.has(row.id));
}
/** The reading of one node's graph row (the row carries the id); when it is not on the graph, an empty row with only the id. */
function nodeRow(nodes, nodeId) {
	const row = nodes[nodeId];
	return row === void 0 ? { id: nodeId } : {
		...row,
		id: nodeId
	};
}
function lineStopGate(cycle, nodes, whenShelved) {
	const path = Array.isArray(cycle.path) ? cycle.path : [];
	const last = path[path.length - 1];
	const effectiveWhenShelved = whenShelved ?? (cycle.policies?.when_shelved === "continue" ? "continue" : "stop");
	if (last !== void 0 && typeof last.node === "string" && last.node !== "") {
		const node = nodes[last.node];
		if (last.result === "completed" && node !== void 0 && node.status === "completed" && normalizeMode(node.mode) === "checkpoint" && !deliveryApproved(node)) return {
			kind: "checkpoint",
			nodeId: last.node,
			reason: `node mode=checkpoint (${short$1(last.node)}): this round is done, and the next node opens only once you approve it; to carry on: dag approve ${last.node}, then advance --cycle ${cycle.id}`
		};
		if (last.result !== "completed" && effectiveWhenShelved !== "continue" && node !== void 0 && node.status === "shelved") return {
			kind: "shelved",
			nodeId: last.node,
			reason: `node ${short$1(last.node)} did not deliver (${last.result}) and is shelved; to carry on: dag revive ${last.node}, then advance --cycle ${cycle.id}`
		};
	}
	return null;
}
/**
* Derived state word of a cycle — on disk there is none of it. Checked in this order: the explicit
* pause bit (`paused` dominates: a paused line claims nothing new, whatever else is true), the
* derived archive (its subgraph is fully delivered and nothing is held), holding nodes (`running`),
* a human gate (`waiting`), and `idle` underneath.
*/
function cycleDerivedState(cycle, nodes, whenShelved) {
	if (cyclePaused(cycle)) return "paused";
	if (cycleArchived(cycle, nodes)) return "archived";
	if (cycleHoldingIds(cycle).length > 0) return "running";
	if (lineStopGate(cycle, nodes, whenShelved) !== null) return "waiting";
	return "idle";
}
/** Whether closing this node ends the round, and why: only the node's own `mode` speaks here. */
function stopCriterion(node) {
	if (normalizeMode(node?.mode) === "checkpoint") return [true, "node mode=checkpoint: this round is done, and the next node opens only once you say continue"];
	return [false, ""];
}
/**
* One cell read as a string, with "not there" reading as the empty string: a missing key and an empty
* string mean the same thing on every read side. The one reader of such a cell — the planner's own
* sentences and the closing reason both come through it.
*/
function stringCellOf(value) {
	return typeof value === "string" ? value : "";
}
/** The "stop" action bag: the reason it stopped is for a reader, and `attention` is what a person should look at on this sheet. */
function stopAction(nodes, cycle, reason, options = {}) {
	const stopLine = options.stopLine ?? true;
	return {
		action: "stop_pipeline",
		cycle: String(cycle.id),
		node_id: options.nodeId ?? null,
		reason,
		note: stopLine ? "cycle parked; nothing more to do without a human" : "the line stays in service: the nodes still in hand carry it on when their own closes run",
		attention: attentionItems(nodes, cycle, options.shelvedNodes ?? []),
		settling: true
	};
}
/**
* The loose ends a person should look at: the nodes this action is about to shelve, plus the ones already
* shelved on the graph.
*
* The node just closed is still todo on disk (the command that marks the graph has not run), so it is named in
* by the caller — otherwise the one sheet that should explain this stop the most would be the only place not
* mentioning it. Delivered nodes **deliberately stay off this sheet**: the sheet reads as "go look at these",
* and naming a success would send the reader off to revive work that is already done.
*/
function attentionItems(nodes, cycle, shelvedNodes) {
	const shelved = [];
	for (const id of [...shelvedNodes, ...Object.keys(nodes).filter((uid) => nodes[uid].status === "shelved")]) {
		if (id === "" || shelved.includes(id)) continue;
		shelved.push(id);
	}
	return shelved.map((uid) => ({
		kind: "node_shelved",
		cycle: String(cycle.id),
		node_id: uid,
		node_title: nodes[uid]?.title ?? "",
		hint: `dag revive ${uid} puts it back to todo (shelved → todo), or handle it by hand and restart the cycle`
	}));
}
/** Ask a person: the state cannot explain itself, or there is no line to push at all. */
function askAction(question, extra = {}) {
	return {
		action: "ask_user",
		cycle: null,
		question,
		...extra
	};
}
/** The two lines of "no line to push": none at all, and lines that exist but none is currently holding a node. */
function noLineAction(cycles) {
	const running = cycles.filter((cycle) => cycleHoldingIds(cycle).length > 0).map((cycle) => String(cycle.id));
	if (running.length > 1) return askAction(severalRunningCyclesSentence(running), { candidates: running });
	if (cycles.length === 0) return {
		action: "no_cycle",
		cycle: null,
		note: "no cycle yet. Creating one needs human intent (which nodes, unattended or not); this planner will not invent it.",
		known_cycles: []
	};
	const idle = cycles.map((cycle) => String(cycle.id));
	if (idle.length === 1) {
		const only = idle[0];
		return askAction(`no cycle is currently running; name ${pyQuote(only)} with --cycle to continue it`, {
			requested: only,
			candidates: idle,
			known_cycles: idle,
			hint: `advance --cycle ${only}`
		});
	}
	return askAction(`no cycle is currently running; known cycles: ${pyList(idle)}`, {
		candidates: idle,
		known_cycles: idle,
		hint: "advance --cycle <cycle>"
	});
}
/** The one line handed to the session at dispatch: `/sw-conduct <node id> [pipeline]`, with nothing after it. */
function promptTextOf(nodeId) {
	return `/sw-conduct ${nodeId} [pipeline]\n`;
}
/** One node's cell in one dispatch: id, title, mode, the prompt's location and its body. */
function nodeEntry(paths, cycle, row) {
	return {
		node_id: row.id,
		node_title: row.title,
		mode: normalizeMode(row.mode),
		prompt: launchPromptPath(paths, String(cycle.id), row.id),
		prompt_text: promptTextOf(row.id)
	};
}
/**
* The answer when nodes are in hand and their sessions are not open yet: as many cells as the line is wide, one
* node per cell.
*
* On a multi-node line every cell has its own prompt file, its own session and its own close; a single-node line
* gets the same shape, with only one cell in `nodes`.
*/
function dispatchAction(paths, cycle, nodeIds, nodes) {
	const entries = nodeIds.map((nodeId) => nodeEntry(paths, cycle, {
		id: nodeId,
		title: nodes[nodeId]?.title ?? "",
		mode: normalizeMode(nodes[nodeId]?.mode)
	}));
	const head = entries[0];
	return {
		action: "dispatch",
		cycle: String(cycle.id),
		node_id: head.node_id,
		node_title: head.node_title,
		nodes: entries,
		mode: head.mode,
		prompt: entries.length === 1 ? head.prompt : "",
		prompt_text: entries.length === 1 ? head.prompt_text : "",
		steps: [`write each node's prompt text to its own prompt.txt under ${launchDir(paths, String(cycle.id))}`, "DSH: spawn one session per node (`dispatch <cycle>` does all of them; `advance --cycle <cycle>` is the one-shot spelling: pin the free slots, then dispatch)"]
	};
}
/**
* Pinning: when the line holds no node, the first few nodes the ordering picked (as many as the line is wide)
* are handed to `apply` to pin down.
*
* Several ready rows are arbitrated by the ordering directly: the ordering decides unattended at every close (it
* takes the first row), and the first pick when a line opens uses the same ordering. The line fills the slots
* `parallel` allows — one pin per slot, in ordering order.
*/
function openAction(cycle, chosen) {
	const head = chosen[0];
	const titles = chosen.map((row) => row.title || row.id).join(", ");
	return {
		action: "open_node",
		cycle: String(cycle.id),
		node_id: head.id,
		node_title: head.title ?? "",
		nodes: chosen.map((row) => row.id),
		note: `the next pick is ${titles}`,
		settling: true
	};
}
/**
* The tail a wait sentence or a stop reason ends with when the line still has other nodes in hand:
* `closed` says whether those nodes' own closes are what will collect their notes (the ticket is on disk
* and the node is being closed) or whether their sessions simply keep running. One wording, one pair of
* brackets, one home.
*/
function holdingTail(others, closed) {
	if (others.length === 0) return "";
	const state = closed ? "their notes are collected as they arrive" : "they keep running";
	return ` (still holding ${others.map(short$1).join(", ")}, ${state})`;
}
/**
* The one sentence for "these nodes of the subgraph are ready, but another line holds them": one line per
* row, naming the line holding it. The plan's stop reason (`pickNext`) and the close's answer
* (`settleAnswers`) both read it, so one situation reads one way.
*/
function blockedByOtherCycles(rows, holders) {
	return "These nodes of this line's subgraph are ready, but another cycle already occupies them, so this line cannot pick them:\n" + rows.map((row) => `  - ${row.title || "(untitled)"} (${row.id}): cycle ${holders.get(row.id) ?? "?"} is holding it`).join("\n") + "\nTo get them, wait for that line to run them out (another line being busy is not a fault of this line).";
}
/**
* The one sentence for "these nodes of the subgraph are still waiting on their dependencies": the
* count and the ids, and then whatever tail the caller's own situation adds — the plan names what
* unblocks the pick (`pickNext`), the close just stops at the sentence (`settleAnswers`). One body,
* one home: the plan's stop reason and the close's answer cannot drift into two wordings.
*/
function unfinishedReason(ids, tail = "") {
	const body = `this cycle's subgraph still has ${ids.length} unfinished node(s) waiting on their dependencies: ${ids.map(short$1).join(", ")}.`;
	return tail === "" ? body : `${body} ${tail}`;
}
/**
* The node's work is handed back and the close has not run — that stable state.
*
* It always has to be a path with an exit: whoever lands here takes the closing command from `note` (and
* `close_with`), and asking any number of times answers the same line. The step that opens the next session is
* deliberately left outside `close_with`: closing the node and opening the next session are two steps, and the
* session doing the work still has to commit and push first — only after the push does the next session start
* on the same tree.
*/
function ticketWait(cycle, nodeId, holding) {
	const settleCommand = `settle ${nodeId}`;
	const tail = holdingTail(holding.filter((id) => id !== nodeId), true);
	return {
		action: "wait",
		cycle: String(cycle.id),
		node_id: nodeId,
		close_with: settleCommand,
		note: `The note for ${short$1(nodeId)} is already on disk, but this node has not been closed out yet -- do not poll, and do not move the state yourself. Closing it out is one command: ${settleCommand} (the tool reads this node's note, records it in the line and on the graph, and runs the close-time plugin seam; it pins nothing and opens nothing).${tail} The next session comes after this run's commit and push: \`advance --cycle ${cycle.id}\` pins the free slots and dispatches them (the host does that by itself when it runs this line).`
	};
}
/** Every cell in hand already has its session open: there is nothing to dispatch, so wait for their tickets — never poll. */
function sessionsWait(cycle, nodeIds, holding) {
	const tail = holdingTail(holding.filter((id) => !nodeIds.includes(id)), false);
	const names = nodeIds.map(short$1).join(", ");
	return {
		action: "wait",
		cycle: String(cycle.id),
		node_id: nodeIds[0],
		note: `${names}: their sessions are already open (the \`started\` stamp is on disk) -- there is nothing to dispatch, so wait for their notes and never poll. Their own closes: settle <node id>.${tail}`
	};
}
/** A ticket still `pending` is a blocker: wait, and name the commands that unwind it. */
function retryWait(cycle, nodeId, holding) {
	const tail = holdingTail(holding.filter((id) => id !== nodeId), false);
	return {
		action: "wait",
		cycle: String(cycle.id),
		node_id: nodeId,
		note: `The note for ${short$1(nodeId)} is still pending (no verdict yet, or somebody cleared the note to retry); do not poll. Three commands unwind it: cycle retry ${cycle.id} ${nodeId} --drop --summary "retry", then hold ${nodeId} --cycle ${cycle.id}, then dispatch ${cycle.id}.${tail}`
	};
}
/** Read the two records on disk in one go (graph, lines; tickets are read per node when needed). */
async function readLedger(paths) {
	const ledger = await readStateLedger(paths);
	return {
		nodes: await loadNodes(paths),
		cycles: ledger.cycles,
		ledger
	};
}
/**
* When the line holds no node: name the next one (or several), or stop at a place whose reason can be read.
*
* The ordering decides unattended at every close, so a line's first pick and its slot-filling use the same rows.
* The reading answers only within the line's own subgraph: the pause and archive bits stop first with their own
* sentence, then whatever is ready inside the subgraph, then — nothing ready — the two honest reasons left:
* another line holds the ready ones, or the unfinished ones still wait on their dependencies.
*/
async function pickNext(cycle, view, parallel, whenShelved) {
	const blocked = cycleScheduleBlock(cycle, view.nodes);
	if (blocked !== null) return stopAction(view.nodes, cycle, blocked);
	const gate = lineStopGate(cycle, view.nodes, whenShelved);
	if (gate !== null) return stopAction(view.nodes, cycle, gate.reason, { nodeId: gate.nodeId });
	const scope = cycleNodesOf(cycle);
	if (scope.length === 0) return stopAction(view.nodes, cycle, cycleEmptySubgraphReason(cycle));
	const slots = parallel;
	const ready = rankedReady(view.nodes, view.cycles, {
		limit: slots,
		scope
	});
	if (ready.length > 0) return openAction(cycle, ready);
	const holders = nodeHolders(view.cycles);
	const holding = holdingReady(view.nodes, view.cycles).filter((row) => scope.includes(row.id));
	if (holding.length > 0) return stopAction(view.nodes, cycle, blockedByOtherCycles(holding, holders));
	const unfinished = cycleUnfinished(cycle, view.nodes).filter((id) => !holders.has(id));
	if (unfinished.length > 0) return stopAction(view.nodes, cycle, unfinishedReason(unfinished, "Deliver the blockers (on this line or another) and it picks again."));
	return stopAction(view.nodes, cycle, "the DAG has no ready node left");
}
async function settleClose(root, cycle, nodeId, signal, options = {}) {
	return settleAnswers(cycle, nodeId, signal, await readLedger(recordPaths(root)), await cycleParallel(root, {
		...options,
		cycle: String(cycle.id)
	}), await cycleWhenShelved(root, {
		...options,
		cycle: String(cycle.id)
	}));
}
/**
* The body of the settlement criteria: the deciding block exists only here — `closeOwnNode` folds it into an
* action bag (the closing rehearsal of the plan), `conductor.settle` folds it into mechanical steps on the
* records, and neither side copies a second one.
*/
async function settleAnswers(cycle, nodeId, signal, view, parallel, whenShelved) {
	const nodes = view.nodes;
	const delivered = signal.status === "completed";
	const policyCarries = whenShelved === "continue";
	const carryOn = delivered || policyCarries;
	const others = cycleHoldingIds(cycle).filter((id) => id !== nodeId);
	let decision = carryOn ? "continue" : "stop";
	const scope = cycleNodesOf(cycle);
	const slots = Math.max(parallel - others.length, 0);
	const several = parallel > 1;
	const assumed = delivered ? [nodeId] : [];
	let filled = [];
	if (carryOn && decision === "continue" && slots > 0) filled = rankedReady(nodes, view.cycles, {
		limit: slots,
		exclude: nodeId,
		excludeMany: others,
		assumeCompleted: assumed,
		scope
	});
	let stopWhy = "";
	if (carryOn) {
		const [mustStop, why] = stopCriterion(nodeRow(nodes, nodeId));
		if (mustStop) {
			decision = "stop";
			stopWhy = why;
			filled = [];
		}
	}
	const outcome = delivered ? "completed" : String(signal.status ?? "failed");
	if (decision === "stop" || filled.length === 0) {
		const openNotes = decision === "stop" ? holdingTail(others, true) : "";
		let reason;
		if (!delivered && !policyCarries) reason = `this node did not deliver (${outcome}): ${stringCellOf(signal.summary) || "(no reason written)"}`;
		else if (stopWhy !== "") {
			reason = stopWhy;
			if (normalizeMode(nodes[nodeId]?.mode) === "checkpoint") reason += `; to carry on: dag approve ${nodeId}, then advance --cycle ${cycle.id}`;
		} else if (filled.length === 0 && carryOn) {
			if (others.length > 0) reason = `${short$1(nodeId)} is closed; still holding ${others.map(short$1).join(", ")}, their notes are collected as they arrive (settle <node id>) -- the remaining held nodes carry this line on when their own closes run.`;
			else {
				const assumedForBlocked = several ? [] : assumed;
				const holding = holdingReady(nodes, view.cycles, {
					exclude: nodeId,
					excludeMany: others,
					assumeCompleted: assumedForBlocked
				}).filter((row) => scope.includes(row.id));
				if (holding.length > 0) reason = blockedByOtherCycles(holding, nodeHolders(view.cycles));
				else {
					const unfinished = cycleUnfinished(cycle, nodes, delivered ? nodeId : void 0);
					reason = unfinished.length > 0 ? unfinishedReason(unfinished) : "the graph has no ready node left";
				}
			}
		} else reason = "stopping at the close";
		if (openNotes !== "") reason += openNotes;
		return {
			cycleId: String(cycle.id),
			nodeId,
			outcome,
			delivered,
			decision: "stop",
			filled: [],
			reason
		};
	}
	return {
		cycleId: String(cycle.id),
		nodeId,
		outcome,
		delivered,
		decision: "continue",
		filled: filled.map((row) => ({
			id: row.id,
			title: row.title
		})),
		reason: ""
	};
}
async function closeOwnNode(cycle, nodeId, signal, view, parallel, whenShelved) {
	const settle = await settleAnswers(cycle, nodeId, signal, view, parallel, whenShelved);
	const nodes = view.nodes;
	const several = parallel > 1;
	const others = cycleHoldingIds(cycle).filter((id) => id !== nodeId);
	if (settle.decision === "stop" || settle.filled.length === 0) return stopAction(nodes, cycle, settle.reason, {
		nodeId,
		shelvedNodes: settle.delivered ? [] : [nodeId],
		stopLine: others.length === 0
	});
	const head = settle.filled[0];
	const opening = several ? settle.filled.map((row) => row.title || row.id).join(", ") : head.title ?? "";
	return {
		action: "open_node",
		cycle: String(cycle.id),
		node_id: head.id,
		node_title: head.title ?? "",
		...several ? { nodes: settle.filled.map((row) => row.id) } : {},
		note: `${short$1(nodeId)} closed; opening ${opening}`,
		follow: {
			action: "dispatch",
			cycle: String(cycle.id),
			node_id: head.id,
			node_title: head.title ?? ""
		},
		settling: true
	};
}
/**
* The one entry of planning: read the records and hand back "what the next step is", writing not one byte.
*
* Two entries, two things:
* - without `after`: the reading that drives the next step — with a node in hand, dispatch it / wait for its
*   ticket; with an empty hand, pick the next one off the graph, and if nothing can be picked, say clearly why it
*   stopped.
* - with `after`: **the closing rehearsal** — that node's work is already handed back (its ticket is on disk), and
*   settling on it, where would this line go. This is only computation; settling and dispatching still belong to
*   the write side (`conductor.close` / `conductor.dispatch`).
*
* Both paths answer with the same action bag (the closing rehearsal goes through another read-only pure function,
* and the caller is the one hooking it onto the closing action).
*/
async function planNext(root, query = {}, options = {}) {
	const paths = recordPaths(root);
	const view = await readLedger(paths);
	const requested = query.cycle ?? null;
	const cycle = findCycle(view.ledger, requested);
	if (cycle === null) {
		if (requested !== null) return askAction(`no cycle named ${pyQuote(requested)}; known cycles: ${pyList(view.cycles.map((row) => String(row.id)))}`, { requested });
		return noLineAction(view.cycles);
	}
	const selfVerified = query.after !== void 0 && query.after !== null;
	const holding = cycleHoldingIds(cycle);
	if (cyclePaused(cycle) && !selfVerified) return stopAction(view.nodes, cycle, cycleScheduleBlock(cycle, view.nodes) ?? "");
	const parallel = options.parallel ?? await cycleParallel(root, {
		homeDir: options.homeDir,
		cycle: String(cycle.id)
	});
	const whenShelved = options.whenShelved ?? await cycleWhenShelved(root, {
		homeDir: options.homeDir,
		cycle: String(cycle.id)
	});
	if (holding.length === 0) return pickNext(cycle, view, parallel, whenShelved);
	if (selfVerified) {
		const closing = query.after ?? (holding.length === 1 ? holding[0] : null);
		if (closing === null || !holding.includes(closing)) return {
			action: "wait",
			cycle: String(cycle.id),
			note: `${closing === null ? "(unnamed)" : short$1(closing)} is not in the hand of ${cycle.id} (it is holding ${holding.map(short$1).join(", ")}) -- there is nothing to settle.`
		};
		const cell = await cellState(root, String(cycle.id), closing);
		const gate = settleGate(String(cycle.id), closing, cell.ticket);
		if (!gate.ok) return {
			action: "wait",
			cycle: String(cycle.id),
			node_id: closing,
			note: `${gate.reason}.`
		};
		return closeOwnNode(cycle, closing, gate.ticket, view, parallel, whenShelved);
	}
	const cells = /* @__PURE__ */ new Map();
	for (const nodeId of holding) cells.set(nodeId, await cellState(root, String(cycle.id), nodeId));
	const terminal = holding.filter((nodeId) => {
		const ticket = cells.get(nodeId).ticket;
		if (ticket.kind !== "present") return false;
		const status = ticket.ticket.status;
		return status !== void 0 && status !== null && status !== "pending";
	});
	if (terminal.length > 0) return ticketWait(cycle, terminal[0], holding);
	const fresh = holding.filter((nodeId) => cells.get(nodeId).ticket.kind === "absent");
	const waiting = fresh.filter((nodeId) => !cells.get(nodeId).started);
	if (waiting.length > 0) return dispatchAction(paths, cycle, waiting, view.nodes);
	if (fresh.length > 0) return sessionsWait(cycle, fresh, holding);
	return retryWait(cycle, holding[0], holding);
}
// src/listing.ts
/**
* The one shape a listing of records takes: a status group's header with its count, and the rows
* under it, each row a few cells joined by two spaces. The rule lives here rather than in each word
* because two records (`dag list`, `issue list`) answer the same question — "what is in here" — and
* a reader should not have to learn two shapes; what a row's cells are stays the record's own.
*/
/** The two-space gap between one row's cells, and the indent that puts a row under its header. */
const CELL_GAP = "  ";
const ROW_INDENT = "  ";
/**
* One listing as text: each non-empty group's header with its count, then its rows. A group with no
* rows leaves nothing at all — an empty heading would say a status exists here when nothing carries
* it. Nothing to print answers the empty string, so the word that called this decides what a caller
* reads instead of being handed a heading it did not ask for.
*/
function renderListing(groups) {
	const lines = [];
	for (const group of groups) {
		if (group.rows.length === 0) continue;
		if (group.header !== "") lines.push(`${group.header} (${group.rows.length})`);
		for (const row of group.rows) {
			const cells = row.filter((cell) => cell !== "");
			if (cells.length === 0) continue;
			lines.push(`${ROW_INDENT}${cells.join(CELL_GAP)}`);
		}
	}
	return lines.length === 0 ? "" : `${lines.join(EOL)}${EOL}`;
}
// src/plugins/types.ts
/** The (timing, action) cells the core really serves; a declaration outside this table is a declaration problem. */
const TIMING_ACTION_CELLS = [
	["close", "insert"],
	["cycle_drain", "insert"],
	["dispatch", "block"]
];
/** The reading source the core ships with: the number a worker reports under outputs.reading of its ticket. Other sources are the ones a declaration claims. */
const CORE_READING_SOURCES = ["ticket"];
/** The closed set of top-level declaration keys; a key outside this set is a declaration problem (an unknown key is refused). */
const DECLARATION_KEYS = [
	"name",
	"summary",
	"enable_knob",
	"requires",
	"timing",
	"action",
	"commands",
	"sources",
	"files",
	"knobs",
	"readings",
	"metrics",
	"guides",
	"merge"
];
/** The closed set of keys of a knob cell (an unknown key is refused). `default` is on the list and is always stated: `null` is the one spelling for "no factory value". `floor` is a count knob's own smallest whole number. */
const KNOB_CELL_KEYS = [
	"kind",
	"default",
	"values",
	"layers",
	"floor",
	"summary"
];
/** The closed set of keys of a reading cell. */
const READING_CELL_KEYS = [
	"source",
	"ask",
	"when_knob"
];
/** The closed set of keys of a metric cell. */
const METRIC_CELL_KEYS = ["line", "method"];
/**
* The closed set of keys of a guide cell: the path of one document the plugin ships beside itself
* (`{lang}` is the one placeholder the words layer resolves by language), the knob whose value in
* force gates the guide, who reads it, and the one-line description `config describe` prints beside
* the path under `--verbose`.
*/
const GUIDE_CELL_KEYS = [
	"path",
	"when_knob",
	"reader",
	"summary"
];
/** The readers a guide cell may state, in the order the refusal lists them. */
const GUIDE_READERS = ["main", "subagent"];
/** What a guide cell's `reader` reads as: the stated reader, or `main` when the cell states none. */
function guideReaderOf(cell) {
	return cell.reader === "subagent" ? "subagent" : "main";
}
/** The closed set of keys of a source cell: a claimed source names the implementation function that computes this number. */
const SOURCE_CELL_KEYS = ["by"];
/**
* The closed set of keys of the merge cell: the strategy this plugin's own record needs when two machines' records
* are brought back together. The vocabulary is the driver's, not this layer's: `MERGE_STRATEGIES` in
* `src/ledgermerge/generic.ts` lists the rules that driver implements, and a declaration may name one of those and
* nothing else — a strategy nothing implements is refused at declaration time, because at merge time there is no
* plugin context to run it in.
*/
const MERGE_CELL_KEYS = ["strategy"];
/** The closed set of keys of a command cell: the one line printed by `--help`, and whether the command word travels with argv. */
const COMMAND_CELL_KEYS = ["summary", "keep_name"];
// src/plugins/cells.ts
/**
* The small pieces every reader of a declaration shares: the folder ordering, the cell readers (one name
* group, one cell, one word, one closed kind set), and the kind gates a cell's default goes through.
*
* These live apart from the readers that use them so that a second reader — the doctor's stand-in, for
* one — reads a declared cell the same way the registry does, instead of spelling a second reading of
* "what a knob cell is".
*/
/** The one ordering every folder scan keeps: by name, byte order, so two readers list a directory the same way. */
function byName(a, b) {
	return a < b ? -1 : a > b ? 1 : 0;
}
/** The declaration of one folder (null when it could not be read). */
function declOf(folder) {
	return folder.decl;
}
/** The switch a declaration enables (`enable_knob`); undefined when it states none and is always on. */
function enableKnobOf(decl) {
	const key = decl.enable_knob;
	return typeof key === "string" && key !== "" ? key : void 0;
}
/** One name group of a declaration, tidied into a mapping (an absent or malformed one counts as an empty table). */
function group(decl, key) {
	const value = decl[key];
	return isJsonObject(value) ? value : {};
}
/** One cell of a declaration group, or null when the entry is not an object at all. */
function cellOf(raw) {
	return isJsonObject(raw) ? raw : null;
}
/** Whether a declared value counts as one word: non-empty, no whitespace, not opening with a dash (a leading dash is how an option is spelled, and neither table talks about options). */
function isOneWord(value) {
	return typeof value === "string" && value.length > 0 && !/\s/.test(value) && !value.startsWith("-");
}
/** The usable source claims of one declaration: the name is one word, it is not one the core already occupies, and `by` is one word. */
function sourceCells(decl) {
	const out = {};
	for (const [key, raw] of Object.entries(group(decl, "sources"))) {
		const cell = cellOf(raw);
		if (cell === null) continue;
		if (!isOneWord(key) || CORE_READING_SOURCES.includes(key)) continue;
		const by = cell.by;
		if (!isOneWord(by)) continue;
		out[key] = { by };
	}
	return out;
}
/** The sources a reading of one declaration may use: the core's own, plus the ones it claims itself. */
function servedSources(decl) {
	return [...CORE_READING_SOURCES, ...Object.keys(sourceCells(decl))];
}
/** Whether one knob cell's kind is among the six the core knows (`routes` included: a plugin may carry its own host-keyed route table). */
function isKnownKind(kind) {
	return kind === "number" || kind === "integer" || kind === "count" || kind === "word" || kind === "switch" || kind === "routes";
}
/** The three timings the seam serves, in the order the vocabulary states them. */
const PLUGIN_TIMINGS = [
	"close",
	"cycle_drain",
	"dispatch"
];
/** The two actions the seam serves, in the order the vocabulary states them. */
const PLUGIN_ACTIONS = ["insert", "block"];
/** The membership check of the closed timing set (absent does not count as a member; whether an absent one is named is up to the caller). */
function isKnownTiming(timing) {
	return typeof timing === "string" && PLUGIN_TIMINGS.includes(timing);
}
/** The membership check of the closed action set (the same as above). */
function isKnownAction(action) {
	return typeof action === "string" && PLUGIN_ACTIONS.includes(action);
}
/** A declaration's layers cell folded by chain order; a non-empty table naming something outside the chain does not fold, and null comes back (the cell falls back to the whole chain). */
function layerCell(value) {
	if (!Array.isArray(value) || value.length === 0 || !value.every((v) => typeof v === "string")) return null;
	if (value.some((v) => !CHAIN_LAYERS.includes(v))) return null;
	return CHAIN_LAYERS.filter((layer) => value.includes(layer));
}
/** The entries of a declared files list that point inside its own folder (an absolute path, one with a root or a drive letter, and one with `..` do not count). */
function usableFiles(files) {
	if (!Array.isArray(files)) return [];
	const out = [];
	for (const entry of files) {
		if (typeof entry !== "string" || entry.trim() === "") continue;
		if (/^[a-zA-Z]:/.test(entry) || entry.startsWith("/") || entry.startsWith("\\")) continue;
		if (entry.split(/[\\/]/).includes("..")) continue;
		out.push(entry);
	}
	return out;
}
/** The sentences for a cell that left its closed key set: name the unknown keys and report the keys this cell knows. */
function unknownKeyProblems(label, cell, keys) {
	const offenders = Object.keys(cell).filter((key) => !keys.includes(key));
	if (offenders.length === 0) return [];
	return [`${label}: unknown key(s) ${offenders.map((k) => JSON.stringify(k)).join(", ")} (known: ${keys.join(", ")})`];
}
/** The words of a knob's `values` cell, when it is a non-empty list of words (the shape `declarationProblems` reports on). */
function wordsCell(value) {
	return Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === "string") ? value : void 0;
}
/** A knob cell's `floor` as a declared count's smallest whole number: a whole number 1 and up; `undefined` for absence (`null` included) or a shape that is not one — the shape is a declaration problem (`declare.ts` names it). */
function floorCell(value) {
	return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : void 0;
}
/**
* Whether a declared default can be honoured: `null` keeps the plugin door's "no factory value at
* all"; a cell that states nothing does not fit (a knob cell always carries one, and the absence is
* its own declaration problem); any other default has to pass the same kind gate a value on the
* chain passes. A default that cannot be honoured is a broken cell — it does not enter the spec
* list, and doctor says which plugin and which knob (see `declarationProblems`).
*/
function defaultFits(kind, stated, values) {
	if (stated === null) return true;
	if (stated === void 0) return false;
	return parseConfigValue(kind, stated, values) !== null;
}
// src/plugins/scan.ts
/**
* The load scan: reading the plugin directory, and loading an implementation entry into this process.
*
* - the directory is one folder per plugin; a folder starting with a dot or with `__` does not count
*   (build output and odds and ends), and one bad folder does not affect its neighbours;
* - the implementation is loaded into this process by dynamic import, one module object per file
*   (register + reuse), and a load failure is recorded in the runtime problem table for doctor to
*   report, never thrown into the main flow.
*
* **The scan is not cached**: the folder on disk is the only answer, so a plugin installed or removed
* is visible on the next call. What one call shares is the assembly's business (`assembly.ts`), not
* this module's.
*/
/** The file names of the implementation entry: a declaration and an implementation entry are the two things that must be in a plugin folder. */
const PLUGIN_DECLARATION_NAME = "plugin.json";
const PLUGIN_IMPL_NAME = "impl.mjs";
/**
* The location of the plugin directory: the option the call hands in, then `SUPERWORKER_PLUGINS_DIR`, then
* `<root>/plugins` — one folder per plugin. The option wins over the switch, so a caller that names
* a folder reads that folder whatever the environment says.
*/
function pluginsDirOf(root, pluginsDir) {
	return pluginsDir ?? envPluginsDir() ?? join(root, "plugins");
}
function sortedNames(dir) {
	const names = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !entry.name.startsWith("__")).map((entry) => entry.name);
	names.sort(byName);
	return names;
}
/**
* Load one plugin directory: one cell per folder (the name, the path, the declaration, the problems of reading the
* declaration).
*/
async function loadPlugins(dir, disabledPlugins) {
	let stat;
	try {
		stat = statSync(dir);
	} catch (error) {
		if (isMissingPath(error)) return {
			folders: [],
			problems: []
		};
		return {
			folders: [],
			problems: [scanSentence(dir, error)]
		};
	}
	if (!stat.isDirectory()) return {
		folders: [],
		problems: [`${dir} is not a directory (the plugins directory holds one folder per plugin)`]
	};
	let names;
	try {
		names = sortedNames(dir);
	} catch (error) {
		return {
			folders: [],
			problems: [scanSentence(dir, error)]
		};
	}
	const disabled = disabledPlugins instanceof Set ? disabledPlugins : Array.isArray(disabledPlugins) && disabledPlugins.length > 0 ? new Set(disabledPlugins) : null;
	const folders = [];
	for (const name of names) {
		if (disabled !== null && disabled.has(name)) continue;
		const folder = join(dir, name);
		const declarationPath = join(folder, PLUGIN_DECLARATION_NAME);
		let decl = null;
		const problems = [];
		try {
			const read = await readJsonFile(declarationPath, `${name}/${PLUGIN_DECLARATION_NAME}`);
			if (read.kind === "missing") problems.push(`plugin ${JSON.stringify(name)}: no ${PLUGIN_DECLARATION_NAME} (a plugin is a folder with a declaration in it)`);
			else if (!isJsonObject(read.value)) problems.push(`plugin ${JSON.stringify(name)}: ${PLUGIN_DECLARATION_NAME} must be a JSON object (one declaration per plugin)`);
			else decl = read.value;
		} catch (error) {
			problems.push(`plugin ${JSON.stringify(name)}: ${PLUGIN_DECLARATION_NAME} could not be read: ${messageOf(error)}`);
		}
		folders.push({
			name,
			folder,
			decl,
			problems
		});
	}
	return {
		folders,
		problems: []
	};
}
function scanSentence(dir, error) {
	return `${dir} cannot be scanned: ${messageOf(error)}`;
}
/** The sentence of a runtime load failure, recorded by the implementation entry's absolute path; cleared once loading succeeds. */
const runtimeProblems = /* @__PURE__ */ new Map();
/** The implementation modules already loaded, one per entry path. */
const implCache = /* @__PURE__ */ new Map();
/** The implementation entry path of one plugin. */
function implPathOf(folder) {
	return join(folder.folder, PLUGIN_IMPL_NAME);
}
/**
* The implementation module of one plugin, or null when it cannot be loaded: the failure is written into the
* runtime problem table (reported by doctor) and never thrown into the main flow. A module already loaded is
* reused by path; a failed load leaves no cache behind — the next call really tries the file again.
*/
async function implOf(folder) {
	const path = implPathOf(folder);
	const cached = implCache.get(path);
	if (cached !== void 0) try {
		return await cached;
	} catch {
		return null;
	}
	const loading = import(pathToFileURL(path).href).then((module) => module);
	implCache.set(path, loading);
	try {
		const module = await loading;
		runtimeProblems.delete(path);
		return module;
	} catch (error) {
		implCache.delete(path);
		runtimeProblems.set(path, `plugin ${JSON.stringify(folder.name)}: ${PLUGIN_IMPL_NAME} failed to load: ${messageOf(error)}`);
		return null;
	}
}
/** The load failures recorded so far, keyed by implementation entry path: what doctor reads, narrowed to its own batch. */
function runtimeProblemsSeen() {
	return runtimeProblems;
}
/** Where the word column opens. */
const MARGIN = 2;
const SECTION_TITLES = {
	positional: "positional arguments:",
	option: "options:"
};
/**
* One text as the lines it prints in `width` columns: greedy, whitespace-split, and a chunk that is
* wider than the whole column goes on a line of its own rather than being cut (the wrapper never cuts
* a word it printed).
*/
function wrap(text, width) {
	const words = String(text).replace(/\s+/gu, " ").trim().split(" ").filter((word) => word !== "");
	const lines = [];
	let line = "";
	for (const word of words) {
		if (line === "") {
			line = word;
			continue;
		}
		if ([...line].length + 1 + [...word].length <= width) {
			line += ` ${word}`;
			continue;
		}
		lines.push(line);
		line = word;
	}
	if (line !== "") lines.push(line);
	return lines.length === 0 ? [""] : lines;
}
/**
* One option spelled with its value cell: the flags a caller names it by, then its metavar — and a
* repeated option (`nargs` `*` / `+`) prints that metavar twice (`--status {a} [{a} ...]`). The usage
* line and the listing's word column both spell an option through this one rule; they differ only in
* the flag string they hand in (a section lists every spelling, the usage line names the first).
*/
function optionCell(flags, action) {
	if (action.metavar === void 0) return flags;
	if (action.nargs === "*" || action.nargs === "+") return `${flags} ${action.metavar} [${action.metavar} ...]`;
	return `${flags} ${action.metavar}`;
}
/** One option's usage spelling: its first flag and its value cell. */
function optionUsage(action) {
	return optionCell(action.usageFlag ?? action.flags[0], action);
}
/**
* The pieces one command's usage line is laid out from, in the order the actions were declared. A
* mutually exclusive cell's members stand next to each other: they print as one bracketed run with
* ` | ` between the members and the brackets on the outsides.
*/
function usagePieces(actions) {
	const pieces = [];
	let index = 0;
	while (index < actions.length) {
		const action = actions[index];
		if (action.exclusive !== void 0) {
			const run = [];
			while (index < actions.length && actions[index].exclusive?.title === action.exclusive.title) {
				run.push(actions[index]);
				index += 1;
			}
			const texts = run.map((cell) => optionUsage(cell));
			texts[0] = `[${texts[0]}`;
			for (let at = 0; at < texts.length - 1; at += 1) texts[at] += " |";
			texts[texts.length - 1] += "]";
			pieces.push({
				positional: false,
				texts
			});
			continue;
		}
		index += 1;
		if (action.kind === "option") {
			const body = optionUsage(action);
			pieces.push({
				positional: false,
				texts: [action.required === true ? body : `[${body}]`]
			});
			continue;
		}
		if (action.kind === "subparsers") {
			pieces.push({
				positional: true,
				texts: [`${action.metavar} ...`]
			});
			continue;
		}
		const meta = action.metavar;
		if (action.nargs === "*") pieces.push({
			positional: true,
			texts: [`[${meta} ...]`]
		});
		else if (action.nargs === "+") pieces.push({
			positional: true,
			texts: [`${meta} [${meta} ...]`]
		});
		else pieces.push({
			positional: true,
			texts: [action.required === true ? meta : `[${meta}]`]
		});
	}
	return pieces;
}
/** Lay pieces out under one indent, the first line carrying `prefix` when one is given. */
function wrapPieces(pieces, indent, prefix) {
	const lines = [];
	let line = [];
	let lineLength = (prefix === void 0 ? indent.length : prefix.length) - 1;
	for (const piece of pieces) {
		if (lineLength + 1 + [...piece].length > 78 && line.length > 0) {
			lines.push(indent + line.join(" "));
			line = [];
			lineLength = indent.length - 1;
		}
		line.push(piece);
		lineLength += [...piece].length + 1;
	}
	if (line.length > 0) lines.push(indent + line.join(" "));
	if (prefix !== void 0 && lines.length > 0) lines[0] = prefix + lines[0].slice(indent.length);
	return lines;
}
/** One command's usage block, as printed (no trailing blank line). */
function usageBlock(spec) {
	const prefix = "usage: ";
	const all = usagePieces(spec.actions());
	const optionalPieces = all.filter((cell) => !cell.positional).flatMap((cell) => cell.texts);
	const positionalPieces = all.filter((cell) => cell.positional).flatMap((cell) => cell.texts);
	const flat = [
		spec.prog,
		...optionalPieces,
		...positionalPieces
	].join(" ");
	if ([...prefix].length + [...flat].length <= 78) return `${prefix}${flat}`;
	const indent = " ".repeat(7 + spec.prog.length + 1);
	const lines = wrapPieces([spec.prog, ...optionalPieces], indent, prefix);
	lines.push(...wrapPieces(positionalPieces, indent));
	return lines.join("\n");
}
/** The invocation printed in the word column: flags, then the metavar, as the listing spells it. */
function invocationOf(action) {
	if (action.kind === "positional") return action.metavar;
	return optionCell(action.flags.join(", "), action);
}
/** A help page's own geometry: two spaces in, 78 columns wide, a sense column between 2 and 24. */
const SECTION_GEOMETRY = {
	margin: MARGIN,
	width: 78,
	gap: 2,
	floor: MARGIN,
	ceiling: 24
};
/**
* One section: the word column and the sense column, one row per action; a sense that does not fit the
* row wraps under itself. `senseColumn` is fixed for the whole section so every row lines up, and a
* nested row (a group's verbs) opens two columns further in.
*/
function listingBlock(rows, senseColumn, geometry = SECTION_GEOMETRY) {
	const width = Math.max(geometry.width - senseColumn, 11);
	const lines = [];
	for (const row of rows) {
		const indent = row.indent ?? geometry.margin;
		const actionWidth = senseColumn - indent - geometry.gap;
		const invocation = row.invocation;
		const sense = row.sense ?? "";
		if (sense === "") {
			lines.push(`${" ".repeat(indent)}${invocation}`);
			continue;
		}
		const wrapped = wrap(sense, width);
		if ([...invocation].length <= actionWidth) {
			lines.push(`${" ".repeat(indent)}${invocation}${" ".repeat(actionWidth - [...invocation].length)}${" ".repeat(geometry.gap)}${wrapped[0]}`);
			for (const line of wrapped.slice(1)) lines.push(" ".repeat(senseColumn) + line);
		} else {
			lines.push(`${" ".repeat(indent)}${invocation}`);
			for (const line of wrapped) lines.push(" ".repeat(senseColumn) + line);
		}
	}
	return lines;
}
/** The sense column of one listing: the widest word of that listing, inside the geometry's bounds. */
function senseColumnOf(rows, geometry = SECTION_GEOMETRY) {
	let widest = 0;
	for (const row of rows) widest = Math.max(widest, [...row.invocation].length + (row.indent ?? geometry.margin));
	return Math.max(geometry.floor, Math.min(widest + geometry.gap, geometry.ceiling));
}
/** One titled section of a help page. */
function sectionBlock(title, rows, senseColumn) {
	return [title, ...listingBlock(rows, senseColumn)];
}
/** One command's full help text, as printed. */
function helpText(spec) {
	const blocks = [usageBlock(spec)];
	if (typeof spec.description === "string" && spec.description !== "") blocks.push(spec.description);
	const positionalRows = [];
	const widest = [];
	for (const action of spec.actions()) {
		if (action.kind === "positional") {
			positionalRows.push({
				invocation: action.metavar,
				sense: action.help,
				indent: MARGIN
			});
			widest.push({
				invocation: action.metavar,
				indent: MARGIN
			});
		}
		if (action.kind === "subparsers") {
			positionalRows.push({
				invocation: action.metavar,
				sense: "",
				indent: MARGIN
			});
			widest.push({
				invocation: action.metavar,
				indent: MARGIN
			});
			for (const command of action.commands ?? []) {
				positionalRows.push({
					invocation: command.word,
					sense: command.help,
					indent: 4
				});
				widest.push({
					invocation: command.word,
					indent: 4
				});
			}
		}
	}
	const optionRows = spec.actions().filter((action) => action.kind === "option").map((action) => ({
		invocation: invocationOf(action),
		sense: action.help,
		indent: MARGIN
	}));
	for (const row of optionRows) widest.push(row);
	const column = senseColumnOf(widest);
	if (positionalRows.length > 0) blocks.push(sectionBlock(SECTION_TITLES.positional, positionalRows, column).join("\n"));
	if (optionRows.length > 0) blocks.push(sectionBlock(SECTION_TITLES.option, optionRows, column).join("\n"));
	if (typeof spec.epilog === "string" && spec.epilog !== "") blocks.push(spec.epilog);
	return `${blocks.join("\n\n")}\n`;
}
const LONG_FLAG = /^--[^=]+/u;
/**
* Whether one token is a flag spelling rather than a value: `--name`, a `-x` short spelling — and a
* negative number (`-1`, `-.5`) is a value, as it is everywhere in this engine's lines. The one
* reading behind the core's own parser (`parse` below) and a plugin command surface's
* (`plugins/verb-surface.ts`), cited from there rather than written a second time.
*/
function looksLikeFlag(token) {
	return LONG_FLAG.test(token) || /^-[A-Za-z]/u.test(token) && !/^-\d/u.test(token);
}
/** The flag spelling of one token: `--limit=5` → `--limit`; a short spelling is handed back as it stands (folding it is a surface's own step). */
function flagSpellingOf(token) {
	if (!token.startsWith("--")) return token;
	const at = token.indexOf("=");
	return at < 0 ? token : token.slice(0, at);
}
/** The text a token carries inline after its first `=` (`--limit=5` → `5`), or undefined when it carries none. */
function inlineValueOf(token) {
	const at = token.indexOf("=");
	return at < 0 ? void 0 : token.slice(at + 1);
}
/**
* The one reading of one token of a line: `--` ends the flags (every word after it is a value), a
* negative number is a value and not a flag, and a value glued to a flag by `=` travels inline. Both
* parsers in this engine start here — the core's own (`parse` below) and a plugin command surface's
* (`plugins/verb-surface.ts`) — so the two cannot disagree about where a line's flags stop or what a
* token is. The shapes built on this reading — subparsers and positional counts on one side, the
* short-spelling fold on the other — stay each caller's own.
*/
function tokenOf(word) {
	if (word === "--") return { kind: "end" };
	if (!looksLikeFlag(word)) return {
		kind: "value",
		word
	};
	return {
		kind: "flag",
		flag: flagSpellingOf(word),
		inline: inlineValueOf(word)
	};
}
/** One option's value cell: how many words it takes (`null` is "all the rest"). */
function valueCells(option) {
	if (option.nargs === "*" || option.nargs === "+") return null;
	return 1;
}
/** The destination name an option / positional writes to. */
function destOf(flags) {
	return (flags.find((flag) => flag.startsWith("--")) ?? flags[0]).replace(/^--?/u, "").replace(/-/gu, "_");
}
/**
* The one sentence a line gets for a word outside the choices a cell declares: the same text whether
* the cell takes one value, a repeatable list, or positional words — a repeated option refuses an
* illegal word word by word, exactly as a single one does.
*/
function invalidChoice(name, word, choices) {
	return `argument ${name}: invalid choice: '${word}' (choose from ${choices.map((choice) => `'${choice}'`).join(", ")})`;
}
/**
* Parse one line of words against one table row.
*
* Returns `{ help: true }` for a help word, `{ error }` for a line the row refuses, and `{ values,
* positionals }` otherwise. Options are matched by their flags; a value-taking option takes the next
* word (or the text after `=`); a subparser group takes its verb from the first positional word.
*/
function parse(spec, argv) {
	const actions = spec.actions();
	const byFlag = /* @__PURE__ */ new Map();
	const byWord = /* @__PURE__ */ new Map();
	for (const action of actions) if (action.kind === "option") for (const flag of action.flags) byFlag.set(flag, action);
	const subparsers = actions.find((action) => action.kind === "subparsers");
	if (subparsers !== void 0) for (const command of subparsers.commands ?? []) byWord.set(command.word, command);
	const values = {};
	const positionalWords = [];
	const seenExclusive = /* @__PURE__ */ new Map();
	let i = 0;
	let help = false;
	while (i < argv.length) {
		const word = argv[i];
		const token = tokenOf(word);
		if (token.kind === "end") {
			positionalWords.push(...argv.slice(i + 1));
			break;
		}
		if (token.kind === "flag") {
			const flag = token.flag;
			const inline = token.inline;
			const action = byFlag.get(flag);
			if (action === void 0) return { error: `unrecognized arguments: ${word}` };
			if (action.flags.includes("-h") || action.flags.includes("--help")) {
				help = true;
				i += 1;
				continue;
			}
			const dest = action.dest ?? destOf(action.flags);
			if (action.exclusive !== void 0) {
				const other = seenExclusive.get(action.exclusive.title);
				if (other !== void 0 && other !== flag) return { error: `argument ${flag}: not allowed with argument ${other}` };
				seenExclusive.set(action.exclusive.title, flag);
			}
			if (valueCells(action) === null) {
				const collected = [];
				let j = i + 1;
				if (inline !== void 0) collected.push(inline);
				else while (j < argv.length && tokenOf(argv[j]).kind === "value") {
					collected.push(argv[j]);
					j += 1;
				}
				for (const word of collected) if (action.choices !== void 0 && !action.choices.includes(word)) return { error: invalidChoice(flag, word, action.choices) };
				values[dest] = collected;
				i = j;
				continue;
			}
			if (action.metavar === void 0) {
				values[dest] = true;
				i += 1;
				continue;
			}
			const raw = inline ?? argv[i + 1];
			if (raw === void 0) return { error: `argument ${flag}: expected one argument` };
			if (action.choices !== void 0 && !action.choices.includes(raw)) return { error: invalidChoice(flag, raw, action.choices) };
			values[dest] = raw;
			i += inline === void 0 ? 2 : 1;
			continue;
		}
		positionalWords.push(word);
		i += 1;
	}
	const positionals = [];
	let wordAt = 0;
	const positionSpecs = actions.filter((action) => action.kind === "positional");
	for (const action of positionSpecs) {
		if (action.nargs === "*" || action.nargs === "+") {
			const collected = positionalWords.slice(wordAt);
			wordAt = positionalWords.length;
			positionals.push(collected);
			continue;
		}
		const word = positionalWords[wordAt];
		wordAt += 1;
		positionals.push(word === void 0 ? [] : [word]);
	}
	if (subparsers !== void 0) {
		const rest = positionalWords.slice(wordAt);
		const verb = rest[0];
		if (verb === void 0) {
			if (help) return {
				help: true,
				values
			};
			return { error: `the following arguments are required: ${subparsers.cellName}` };
		}
		const command = byWord.get(verb);
		if (command === void 0) return { error: `argument ${subparsers.dest ?? subparsers.cellName}: invalid choice: '${verb}' (choose from ${[...byWord.keys()].map((w) => `'${w}'`).join(", ")})` };
		return {
			...parse(command, rest.slice(1)),
			verb,
			subcommand: command
		};
	}
	if (help) return {
		help: true,
		values
	};
	for (const [index, action] of positionSpecs.entries()) {
		const words = positionals[index] ?? [];
		if (action.required === true && words.length === 0) return { error: `the following arguments are required: ${action.metavar}` };
		if (action.choices !== void 0) {
			for (const word of words) if (!action.choices.includes(word)) return { error: invalidChoice(String(action.dest ?? action.metavar), word, action.choices) };
		}
	}
	const requiredOptions = actions.filter((action) => action.kind === "option" && action.required === true);
	for (const option of requiredOptions) if (values[option.dest ?? destOf(option.flags)] === void 0) return { error: `the following arguments are required: ${option.flags.join("/")}` };
	const extras = positionalWords.slice(wordAt);
	if (extras.length > 0 && positionSpecs.every((action) => action.nargs !== "*" && action.nargs !== "+")) return { error: `unrecognized arguments: ${extras.join(" ")}` };
	for (const option of actions) {
		if (option.kind !== "option" || option.choices === void 0) continue;
		const given = values[option.dest ?? destOf(option.flags)];
		if (typeof given === "string" && !option.choices.includes(given)) return { error: invalidChoice(option.flags[0], given, option.choices) };
	}
	return {
		values,
		positionals
	};
}
/** The usage error a refused line prints, with the program's own name. */
function usageError(spec, message) {
	return `${usageBlock(spec)}\n${spec.prog}: error: ${message}\n`;
}
// src/plugins/verb-surface.ts
/**
* The text a command hands back to a person: one JSON answer in this platform's line ending, and one
* number spelled the way a reader meets it. Both live here — beside the surface that prints them —
* because a command surface's two output pieces are as much the engine's one copy as its parser.
*/
/**
* One JSON answer as a command hands it back: the text a person reads through their own platform's
* line ending, plus the one line ending a printed answer ends with. `indent` 2 (the default) is the
* two-space-indented spelling; `indent` 0 is the compact one, with a structural comma folded into
* `", "` (a comma inside a string is not: it is followed by some other character, which is what makes
* the fold exact).
*/
function jsonText(value, indent = 2) {
	if (indent > 0) return `${JSON.stringify(value, null, indent).replace(/\n/gu, EOL)}${EOL}`;
	return `${JSON.stringify(value, null, 1).split(/,\r?\n\s*/u).join(", ").split(/\r?\n\s*/u).join("")}${EOL}`;
}
/**
* One number, spelled the way a reader meets it in a title and in a body: six significant digits,
* trailing zeros dropped; the fixed spelling wherever it stays readable, `e±NN` outside -4…5.
*
* The carry is spelled in the same branch as the number it came from: a reading that rounds up into
* a new decade (999999.7 → seven digits, six of them carrying to 1000000) prints `1000000`, not
* `1e+06`, so one number is written one way in every title and every spec body.
*/
function numberText(value) {
	if (!Number.isFinite(value)) return String(value);
	if (value === 0) return "0";
	const exponent = Math.floor(Math.log10(Math.abs(value)));
	if (exponent < -4 || exponent >= 6) {
		let [mantissa, power] = value.toExponential(5).split("e");
		if (mantissa.includes(".")) mantissa = mantissa.replace(/0+$/u, "").replace(/\.$/u, "");
		const sign = power.startsWith("-") ? "-" : "+";
		return `${mantissa}e${sign}${power.replace(/^[+-]/u, "").padStart(2, "0")}`;
	}
	let fixed = value.toFixed(Math.max(0, 5 - exponent));
	if (fixed.includes(".")) fixed = fixed.replace(/0+$/u, "").replace(/\.$/u, "");
	return fixed;
}
/** A refusal about how the line was written, not about what the record holds: `code = 2`, answered with the usage page. */
var UsageError = class extends Error {
	/** The one code the plugin-command seam carries for a refused line; every other failure carries none. */
	code = 2;
	constructor(head, sentence) {
		super(`${head}${EOL}${EOL}${sentence}`);
		this.name = "UsageError";
	}
};
/**
* The shell of each word's own tables, assembled once per tables object: a word hands its (frozen)
* tables in on every call and gets the same assembled surface back. The cache is keyed by the tables
* themselves — the word's own object — never by a name in a process-wide table, so two words never
* share a shell and one word built from different tables assembles its own; nothing of the first
* project a process served is baked into it, because the only project-dependent words of a page (its
* blurb) are rendered at every render.
*/
const shells = /* @__PURE__ */ new WeakMap();
/**
* Assemble one plugin command surface from its own tables: the parsing, the usage rendering, the
* help handling and the writing-verb locking are this layer's one copy; the tables are the
* plugin's own words. `writingVerbs` without `withWrite` is an assembly mistake and is refused
* here — a writing verb that could not take its lock would be a silent writer.
*/
function createVerbSurface(tables) {
	const hit = shells.get(tables);
	if (hit !== void 0) return hit;
	const flags = tables.flags;
	const aliases = tables.aliases ?? {};
	if ((tables.writingVerbs?.length ?? 0) > 0 && typeof tables.withWrite !== "function") throw new TypeError(`the command surface of ${JSON.stringify(tables.name)} names writing verbs but hands in no withWrite`);
	const writingVerbs = new Set(tables.writingVerbs ?? []);
	const eol = tables.eol ?? EOL;
	const refusalHead = tables.refusalHead ?? true;
	for (const [word, spec] of Object.entries(tables.specs)) if (spec.positional.min > 0 && spec.positional.label === void 0) throw new TypeError(`the command surface of ${JSON.stringify(tables.name)}: ${JSON.stringify(word)} takes positional arguments but names no placeholder word`);
	/** This surface's refusal: the usage head is the surface's own, the caller spells only the sentence. */
	class SurfaceUsageError extends UsageError {
		constructor(sentence) {
			super(tables.head, sentence);
			if (!refusalHead) this.message = sentence;
			else if (eol !== EOL) this.message = `${tables.head}${eol}${eol}${sentence}`;
		}
	}
	const usageErrorOf = (sentence) => new SurfaceUsageError(sentence);
	/** Short spellings are folded into long ones first (`-v` -> `--verbose`, `-n5` -> `--limit=5`). */
	function normalizeShortFlags(argv, spec) {
		const shorts = /* @__PURE__ */ new Map();
		const takingValue = [];
		for (const key of spec.options) {
			const cell = flags[key];
			if (cell.short === void 0) continue;
			shorts.set(cell.short, cell);
			if (cell.kind !== "flag") takingValue.push(cell);
		}
		const out = [];
		let positionalOnly = false;
		for (let index = 0; index < argv.length; index += 1) {
			const token = argv[index];
			if (token === "--") {
				positionalOnly = true;
				out.push(token);
				continue;
			}
			if (positionalOnly) {
				out.push(token);
				continue;
			}
			const exact = shorts.get(token);
			if (exact !== void 0) {
				const previous = index > 0 ? shorts.get(argv[index - 1]) : void 0;
				out.push(previous !== void 0 && previous.kind !== "flag" ? token : exact.long);
				continue;
			}
			const attached = attachedShortValue(token, takingValue);
			if (attached !== null) {
				out.push(attached);
				continue;
			}
			out.push(token);
		}
		return out;
	}
	/** The fold of the attached form: `-n5` / `-n=5` -> `--limit=5` (the value is carried over as it is). */
	function attachedShortValue(token, takingValue) {
		for (const cell of takingValue) {
			if (cell.short === void 0 || !token.startsWith(cell.short)) continue;
			const rest = token.slice(cell.short.length);
			if (rest === "") continue;
			const value = rest.startsWith("=") ? rest.slice(1) : rest;
			return `${cell.long}=${value}`;
		}
		return null;
	}
	/**
	* Which known flag one flag spelling lands on; `null` when it is none. The spelling's own reading
	* (`--limit=5` → `--limit`) is the core parser's (`words/argparse.ts`), so this only looks it up.
	*/
	function flagNameOf(spelling, spec) {
		if (!spelling.startsWith("--")) return null;
		for (const key of spec.options) if (flags[key].long === spelling) return key;
		return null;
	}
	function positionalWanted(spec) {
		if (spec.positional.max === Number.POSITIVE_INFINITY) return `at least ${spec.positional.min}`;
		if (spec.positional.min === spec.positional.max) return `${spec.positional.min}`;
		return `${spec.positional.min} to ${spec.positional.max}`;
	}
	function parseArgs(argv, spec) {
		const options = {};
		const positional = [];
		for (let index = 0; index < argv.length; index += 1) {
			const token = tokenOf(argv[index]);
			if (token.kind === "end") {
				positional.push(...argv.slice(index + 1));
				break;
			}
			if (token.kind === "value") {
				positional.push(token.word);
				continue;
			}
			const name = flagNameOf(token.flag, spec);
			if (name === null) throw usageErrorOf(`unrecognized argument: ${argv[index]} (run \`${tables.name} help\` for the flags this verb takes)`);
			const cell = flags[name];
			const inline = token.inline;
			if (cell.kind === "flag") {
				if (inline !== void 0) throw usageErrorOf(`argument ${cell.long}: takes no value`);
				options[name] = true;
				continue;
			}
			if (cell.kind === "list") {
				const values = [];
				if (inline !== void 0) values.push(inline);
				else while (index + 1 < argv.length && tokenOf(argv[index + 1]).kind === "value") values.push(argv[index += 1]);
				options[name] = values;
				continue;
			}
			let raw = inline;
			if (raw === void 0) {
				index += 1;
				raw = argv[index];
			}
			if (raw === void 0) throw usageErrorOf(`argument ${cell.long}: expected one value`);
			if (cell.kind === "int") {
				if (!/^[+-]?\d+$/.test(raw)) throw usageErrorOf(`argument ${cell.long}: invalid int value: '${raw}'`);
				options[name] = Number(raw);
				continue;
			}
			if (cell.choices !== void 0 && !cell.choices.includes(raw)) throw usageErrorOf(`invalid ${name} "${raw}", valid: ${[...cell.choices].sort().join(", ")}`);
			options[name] = raw;
		}
		const count = positional.length;
		if (count < (spec.positional.suppliedBy !== void 0 && options[spec.positional.suppliedBy] !== void 0 ? 0 : spec.positional.min) || count > spec.positional.max) throw usageErrorOf(`this verb wants ${positionalWanted(spec)} positional argument(s), got ${count} (run \`${tables.name} help\`)`);
		for (const key of spec.required ?? []) if (options[key] === void 0) throw usageErrorOf(`argument ${flags[key].long}: is required (run \`${tables.name} help\`)`);
		return {
			options,
			positional
		};
	}
	/** The usage spelling of one flag (help and parsing use the same table). */
	function flagUsage(key) {
		const cell = flags[key];
		const short = cell.short === void 0 ? "" : `${cell.short}|`;
		const tail = cell.kind === "flag" ? "" : cell.kind === "int" ? " <n>" : " <value>";
		return `[${short}${cell.long}${tail}]`;
	}
	function usage(ctx) {
		const blurb = typeof tables.blurb === "function" ? tables.blurb(ctx) : tables.blurb;
		const rows = Object.keys(tables.specs).map((word) => {
			const spec = tables.specs[word];
			const positional = spec.positional.min === 0 ? "" : ` ${spec.positional.label}`;
			const flagCells = spec.options.map(flagUsage).join(" ");
			const alias = Object.keys(aliases).find((spoken) => aliases[spoken] === word);
			return `  ${word}${positional}${flagCells.length > 0 ? ` ${flagCells}` : ""}${alias === void 0 ? "" : `   (also answers as \`${alias}\`)`}`;
		});
		const lines = [tables.head, ""];
		if (blurb !== void 0 && blurb.length > 0) lines.push(...blurb, "");
		lines.push(...rows, "");
		return lines.join(eol);
	}
	async function main(argv, ctx) {
		const args = [...argv];
		if (args.length === 0) {
			if (tables.emptyArgv === "refuse") throw usageErrorOf(usage(ctx).replace(/(?:\r?\n)+$/u, ""));
			return usage(ctx);
		}
		const spoken = args[0];
		if (spoken === "help" || spoken === "--help" || spoken === "-h") return usage(ctx);
		const word = aliases[spoken] ?? spoken;
		const runner = tables.runners[word];
		if (runner === void 0) throw usageErrorOf(`unrecognized command "${spoken}" (run \`${tables.name} help\`)`);
		if (args.length > 1 && (args[args.length - 1] === "--help" || args[args.length - 1] === "-h")) return usage(ctx);
		const spec = tables.specs[word];
		const parsed = parseArgs(normalizeShortFlags(args.slice(1), spec), spec);
		const target = tables.contextOf === void 0 ? ctx : tables.contextOf(parsed, ctx);
		if (writingVerbs.has(word)) {
			tables.lineChecks?.[word]?.(parsed, target);
			return tables.withWrite(target, async () => runner(parsed, target));
		}
		return runner(parsed, target);
	}
	const surface = {
		main,
		usage,
		UsageError: SurfaceUsageError,
		parseArgs,
		usageError: (sentence) => usageErrorOf(sentence)
	};
	shells.set(tables, surface);
	return surface;
}
// src/plugins/base.ts
/**
* The declarations already read, one per declaration path: a plugin folder's declaration is a static
* fact of that folder, so it is parsed at most once per process — the same read-once its implementation
* module gets from `plugins/scan.ts`. Shared by every base instance; it holds nothing of a round.
*/
const declarations = /* @__PURE__ */ new Map();
/**
* One declaration path's reading: the parsed object, or `null` for every way it is not one (absent,
* unreadable, unparsable, not an object). The failure is not thrown: a declaration problem is
* `doctor`'s to report, and a plugin asking for its own names only has to not stop a round.
*
* A reading that came back `null` leaves no entry behind — the folder is re-scanned every round, so a
* declaration installed or repaired between two calls is seen on the next one (the same policy
* `plugins/scan.ts` keeps for an implementation entry that failed to load). A parsed one is kept: the
* file is a static fact of its folder, and one parse is what one process needs.
*/
function declarationAt(path) {
	const cached = declarations.get(path);
	if (cached !== void 0) return cached;
	const reading = (async () => {
		try {
			const read = await readJsonFile(path, `${basename(dirname(path))}/${PLUGIN_DECLARATION_NAME}`);
			const value = read.kind === "present" ? read.value : null;
			return isJsonObject(value) ? value : null;
		} catch {
			return null;
		}
	})();
	declarations.set(path, reading);
	reading.then((value) => {
		if (value === null) declarations.delete(path);
	});
	return reading;
}
/** The one spelling of the base, shared by every context: stateless cells over the engine's own modules. */
function pluginBase() {
	return Object.freeze({
		EOL,
		recordDir: (root) => recordPaths(root).recordDir,
		worktreeDir: (root, nodeId) => {
			const id = typeof nodeId === "string" ? nodeId : "";
			return id === "" ? null : join(recordPaths(root).worktreesDir, short$1(id));
		},
		projectSettings: async (root) => {
			const path = recordPaths(root).configJson;
			let read;
			try {
				read = await readJsonFile(path, "config.json");
			} catch {
				return null;
			}
			if (read.kind !== "present") return null;
			const value = read.value;
			return isJsonObject(value) ? value : null;
		},
		nowMicro: () => nowMicro(),
		nowSeconds: () => nowSeconds(),
		jsonBytes: (value, options) => jsonBytes(value, options),
		readJson: (path, label) => readJsonFile(path, label),
		jsonText: (value, indent) => jsonText(value, indent),
		numberText: (value) => numberText(value),
		listing: (groups) => renderListing(groups),
		readGraph: (root) => readGraphSnapshot(recordPaths(root)),
		readCycles: async (root) => {
			return (await readStateLedger(recordPaths(root))).cycles.map(canonicalCycleRecord);
		},
		hostCapability: async (root) => {
			const path = hostCapabilityPath(recordPaths(root));
			let value = null;
			try {
				const read = await readJsonFile(path, "host capability");
				if (read.kind === "present") value = read.value;
			} catch {
				value = null;
			}
			return {
				path,
				fork: (isJsonObject(value) ? value : {}).fork === true
			};
		},
		readRouteSession: async (root, cycleId) => {
			return {
				path: routeSessionPath(recordPaths(root), cycleId),
				session: await readRouteSession(root, cycleId)
			};
		},
		declaration: async (moduleUrl) => {
			let path;
			try {
				path = join(dirname(fileURLToPath(moduleUrl)), PLUGIN_DECLARATION_NAME);
			} catch {
				return null;
			}
			return declarationAt(path);
		},
		atomicWrite: (path, bytes) => atomicWriteBytes(path, bytes),
		writeJson: (path, value, options) => atomicWriteJson(path, value, options),
		withLock: (lockPath, body, options) => withRecordLock(lockPath, body, options),
		verbSurface: (tables) => createVerbSurface(tables)
	});
}
// src/plugins/doors.ts
/**
* The timing door's contract, in one place: which door each action asks (`offer` / `check`, and the
* rehearsal each owes beside it), what "nothing to say this round" means, and the sentences a failure
* leaves.
*
* Three readers ask the same question — the real timing, a rehearsal, and doctor's stand-in question —
* so they read this one table and this one tolerance. A door name spelled twice, or a tolerance written
* three times, is how the runtime and the check-up drift apart: a plugin answering an empty table would
* be green in doctor and a WARNING at the real timing.
*/
/** The doors of the two actions: the real one and the rehearsal that owes beside it. */
const DOORS = {
	insert: {
		door: "offer",
		preview: "offer_preview"
	},
	block: {
		door: "check",
		preview: "check_preview"
	}
};
/**
* The migration's own door: the one a folder answers when a record it owns carries pointers into the
* record directory (`plan_paths_moved(change, ctx)`, see `PluginImplModule`). The name lives beside the
* timing doors so the plugin contract and the migration read one spelling; the reader is
* `words/verbs.ts`'s `poolPlanPathsOf`, which asks every usable folder for this cell. It is not one
* action's timing and owes no rehearsal (`migrate` has either run or not), so it is not in `DOORS`.
*/
const PLAN_PATHS_MOVED_DOOR = "plan_paths_moved";
/** The door of one action: the real one, or its rehearsal. A declaration of any other action has no door to ask. */
function doorOf(action, preview = false) {
	return preview ? DOORS[action].preview : DOORS[action].door;
}
/** The door a declared action names, read off the same table: null when the declaration names no action the core serves (validation has already reported it). */
function doorForAction(action) {
	if (typeof action !== "string" || !Object.keys(DOORS).includes(action)) return null;
	return DOORS[action].door;
}
/** The rehearsal a door owes beside it: the same name with `_preview` (see PluginImplModule). */
function previewDoorOf(door) {
	return `${door}_preview`;
}
/**
* "None this round" — the one tolerance the three readers share: an absent answer (null / undefined),
* `false`, `0`, an empty string, an object with no own keys and an empty table all mean "I have nothing
* to say this round", and none of them is a warning. Anything else is an answer the door's own timing
* reads (an offer object, a reason sentence), and the shape check is the caller's.
*/
function noneThisRound(answer) {
	if (!answer) return true;
	if (Array.isArray(answer)) return answer.length === 0;
	return typeof answer === "object" && Object.keys(answer).length === 0;
}
/** The door a declaration names is not in its implementation entry: the timing it declares can never be served. */
function noDoor(door, action, preview, plugin) {
	if (preview) return {
		what: `has no ${door}()`,
		detail: `a rehearsal cannot say what it would ${action === "insert" ? "insert" : "hold back"} this round`,
		sentence: `plugin ${JSON.stringify(plugin)}: ${door}() is missing, so a rehearsal skips it`
	};
	return {
		what: `has no ${door}()`,
		detail: "the timing it declares cannot be served",
		sentence: `plugin ${JSON.stringify(plugin)}: has no ${door}(), so the ${JSON.stringify(action)} timing it declares can never be served`
	};
}
/** A door that raises: doctor asks it on a stand-in project, the timing asks it on the real scene. */
function raisedDoor(door, error) {
	const detail = messageOf(error);
	return {
		what: `${door}() raised on a stand-in project`,
		detail,
		sentence: `${door}() raised on a stand-in project: ${detail}`
	};
}
/** A door that answers a shape its timing cannot read: a reason is prose, an offer is an object. */
function wrongAnswer(door, answer) {
	const said = Array.isArray(answer) ? "array" : typeof answer;
	const reads = door.startsWith("check") ? "a reason string or nothing" : "an offer object or nothing";
	return {
		what: `${door}() answered ${said}`,
		detail: `that timing reads ${reads}`,
		sentence: `${door}() answered ${said}, and that timing reads ${reads}`
	};
}
/**
* The one spelling of the WARNING line on the tolerant path: `WARNING: plugin <name> <what went wrong>: <detail>`.
* It lives here, beside the failure renderings, because a door's line and the context's line are the
* same line — `doorWarningLine` below is this function, not a second construction of it, so the real
* timing and the rehearsal cannot leave two formats for the same fault. `context.ts` re-exports it for
* the readers that already look for the line on that layer.
*/
function warnLine(name, what, detail) {
	return `WARNING: plugin ${name} ${what}: ${messageOf(detail)}`;
}
/** The one line the tolerant path leaves for one failure (data, not stderr). */
function doorWarningLine(plugin, failure) {
	return warnLine(plugin, failure.what, failure.detail);
}
// src/plugins/guides.ts
/**
* A declared guide's one resolution: the `{lang}` placeholder in a declaration's path cell, the two
* shipped fallback languages underneath, and the first language whose file is really on disk. The
* wanted language comes first when a caller states one (the host hands its own default), then the
* fallbacks in their own order — so a guide declared `docs/{lang}/code.md` resolves to the wanted
* language's copy when it exists, and to the fallbacks' otherwise; a path without the placeholder is
* one file, there or not. Every reader of a declared guide asks here, so the missing-file sentence
* (`folderProblems`, which doctor reports) and the words layer's resolved paths cannot disagree
* about what `{lang}` means.
*/
/** The languages a `{lang}` path falls back through, in the order they are tried. */
const GUIDE_LANGUAGES = ["zh", "en"];
/** The languages one resolution tries: the caller's wanted language first when it states one, then the fallbacks, without a repeat. */
function guideLanguages(wanted) {
	const order = [...wanted === void 0 || wanted === "" ? [] : [wanted], ...GUIDE_LANGUAGES];
	return [...new Set(order)];
}
/** The relative paths one declaration path names, every fallback spelled: what the doctor's sentence lists when none is on disk. */
function guideRelativeCandidates(path) {
	const segments = path.split(/[\\/]/);
	if (!segments.includes("{lang}")) return [segments.join("/")];
	return GUIDE_LANGUAGES.map((lang) => segments.map((segment) => segment === "{lang}" ? lang : segment).join("/"));
}
/** The absolute path of one declared guide, wanted language first; undefined when no language of it is on disk. */
function resolveGuidePath(folder, path, wanted) {
	const segments = path.split(/[\\/]/);
	if (!segments.includes("{lang}")) {
		const candidate = join(folder, ...segments);
		return isFileThere(candidate) ? candidate : void 0;
	}
	for (const lang of guideLanguages(wanted)) {
		const candidate = join(folder, ...segments.map((segment) => segment === "{lang}" ? lang : segment));
		if (isFileThere(candidate)) return candidate;
	}
}
// src/plugins/tables.ts
/**
* The merged tables: the declarations read the same way by every reader — command words, metric method
* names, knobs, readings, and the listing. The merged settings list and the listing walk the same
* `knobSpecOf` gate, so the two never disagree about which cells are really knobs.
*/
/** The command words one plugin declares, with both shape and description in place, in declaration order. */
function commandsOf(folder) {
	const decl = declOf(folder);
	if (decl === null) return [];
	const out = [];
	for (const [key, raw] of Object.entries(group(decl, "commands"))) {
		const cell = cellOf(raw);
		if (cell === null) continue;
		const summary = cell.summary;
		if (isOneWord(key) && typeof summary === "string" && summary.trim() !== "" && !out.includes(key)) out.push(key);
	}
	return out;
}
/** The skill method names the metrics of a declaration name, in declaration order. */
function methodsOf(folder) {
	const decl = declOf(folder);
	if (decl === null) return [];
	const out = [];
	for (const raw of Object.values(group(decl, "metrics"))) {
		const method = cellOf(raw)?.method;
		if (typeof method === "string" && method.trim() !== "" && !out.includes(method)) out.push(method);
	}
	return out;
}
/**
* One declared knob cell folded into a settings cell, or null when it cannot be honoured — kind outside
* the known kinds, or a default not of its own kind or under its own floor. The one gate both the merged
* table and the listing go through.
*/
function knobSpecOf(raw) {
	const cell = cellOf(raw);
	if (cell === null) return null;
	const kind = cell.kind;
	if (!isKnownKind(kind)) return null;
	const values = wordsCell(cell.values);
	if (!defaultFits(kind, cell.default, values)) return null;
	const floor = kind === "count" ? floorCell(cell.floor) : void 0;
	if (floor !== void 0 && typeof cell.default === "number" && cell.default < floor) return null;
	const spec = {
		kind,
		default: cell.default,
		summary: typeof cell.summary === "string" ? cell.summary : "",
		...floor !== void 0 ? { floor } : {}
	};
	if (values !== void 0) spec.values = values;
	const layers = layerCell(cell.layers);
	if (layers !== null) spec.layers = layers;
	return spec;
}
/**
* The declared knobs, merged into one table in folder order: on a name collision the first one is kept,
* and a broken cell does not enter. A broken cell is a declaration problem, so the plugin it belongs to
* is not usable and takes no part at all; doctor says which cell and why.
*/
function declaredKnobSpecs(folders) {
	const out = {};
	for (const folder of folders) {
		const decl = declOf(folder);
		if (decl === null) continue;
		for (const [key, raw] of Object.entries(group(decl, "knobs"))) {
			if (Object.hasOwn(out, key)) continue;
			const spec = knobSpecOf(raw);
			if (spec === null) continue;
			out[key] = spec;
		}
	}
	return out;
}
function knobOwnerOf(folders, knob) {
	for (const folder of folders) if (Object.hasOwn(group(declOf(folder) ?? {}, "knobs"), knob)) return folder.name;
	return "?";
}
/** A declared knob colliding with a built-in setting name: the built-in cell stays in place and the declared one can never be read — doctor says this out loud. */
function shadowedKnobs(folders) {
	const out = [];
	for (const name of Object.keys(declaredKnobSpecs(folders))) if (Object.hasOwn(BUILTIN_KNOBS, name)) {
		const owner = knobOwnerOf(folders, name);
		out.push(`plugin ${JSON.stringify(owner)} declares the knob ${JSON.stringify(name)}, which is already a built-in setting: the built-in cell stays in force, so the declared one can never be read -- give it a name of its own`);
	}
	return out;
}
/**
* The reading sources one declaration claims, as the name plus the implementation function that computes
* it, in declaration order. The usable claims only (the same table `readingsOf` draws on): the doctor names
* the rest, and a claim it names is not a source here either.
*/
function sourcesOf(folder) {
	const decl = declOf(folder);
	if (decl === null) return [];
	return Object.entries(sourceCells(decl)).map(([name, cell]) => ({
		name,
		by: cell.by
	}));
}
function knobLine(name, spec) {
	const details = [];
	if (spec.values !== void 0 && spec.values.length > 0) details.push(`one of ${spec.values.join(" / ")}`);
	if (spec.kind === "count" && (spec.floor ?? 0) > 0) details.push(`${spec.floor} and up`);
	const stated = spec.default;
	if (stated !== null && stated !== void 0 && stated !== "" && typeof stated !== "function") details.push(`default ${String(stated)}`);
	return `${name} (${`${spec.kind}${details.length > 0 ? `: ${details.join(", ")}` : ""}`})${spec.summary === "" ? "" : ` — ${spec.summary}`}`;
}
/**
* The listing of the installed plugins, one block per folder in folder order. A knob whose cell cannot be
* honoured never enters (the one `knobSpecOf` gate, as in the merged settings list), and a name an earlier
* folder already holds is not printed twice. Everything shown is data the declaration owns, which is why a
* listing answers "how does this plugin work" without running any of it.
*/
function pluginListing(folders, skillsOf) {
	const out = [];
	const held = /* @__PURE__ */ new Set();
	for (const folder of folders) {
		const decl = declOf(folder);
		const summary = typeof decl?.summary === "string" ? decl.summary.trim() : "";
		out.push(`  · ${folder.name}${summary === "" ? "" : ` — ${summary}`}`);
		if (decl !== null) {
			let lead = "      knobs: ";
			for (const [key, raw] of Object.entries(group(decl, "knobs"))) {
				if (held.has(key)) continue;
				const spec = knobSpecOf(raw);
				if (spec === null) continue;
				held.add(key);
				out.push(lead + knobLine(key, spec));
				lead = "             ";
			}
		}
		const requires = decl?.requires;
		if (Array.isArray(requires) && requires.length > 0) out.push(`      requires: ${requires.filter((word) => typeof word === "string").join(", ")}`);
		const methods = methodsOf(folder);
		if (methods.length > 0) out.push(`      methods: ${methods.join(", ")}`);
		const sources = sourcesOf(folder);
		if (sources.length > 0) out.push(`      sources: ${sources.map((cell) => `${cell.name} (computed by ${cell.by}())`).join(", ")}`);
		const commands = commandsOf(folder);
		if (commands.length > 0) out.push(`      commands: ${commands.join(", ")}`);
		const skills = skillsOf(folder);
		if (skills.length > 0) out.push(`      skills: ${skills.join(", ")}`);
	}
	return out;
}
/**
* Every reading key some declaration names, served or not — the raw side of `readingsOf`, which keeps only
* the usable ones. The ticket fallback needs both sides: an undeclared key is the ticket's own number, while
* a declared key whose source nobody serves is no number at all (`doctor` reports the claim).
*/
function declaredReadingKeys(folders) {
	const out = /* @__PURE__ */ new Set();
	for (const folder of folders) {
		const decl = declOf(folder);
		if (decl === null) continue;
		for (const key of Object.keys(group(decl, "readings"))) out.add(key);
	}
	return out;
}
/** The merged reading table: declaration order, folder order; a reading whose source is neither the core's nor one it claims is taken off (doctor reports it). */
function readingsOf(folders) {
	const out = [];
	for (const folder of folders) {
		const decl = declOf(folder);
		if (decl === null) continue;
		const claims = sourceCells(decl);
		const served = servedSources(decl);
		for (const [key, raw] of Object.entries(group(decl, "readings"))) {
			const cell = cellOf(raw);
			if (cell === null) continue;
			const source = cell.source;
			if (typeof source !== "string" || !served.includes(source)) continue;
			out.push({
				plugin: folder.name,
				key,
				source,
				by: claims[source]?.by ?? "",
				ask: typeof cell.ask === "string" ? cell.ask : "",
				whenKnob: typeof cell.when_knob === "string" ? cell.when_knob : ""
			});
		}
	}
	return out;
}
/**
* The declared guides of one folder, usable paths only (the same `usableFiles` gate `files` goes through):
* a path that leaves the folder is the declaration's problem to name, and no reader of this table sees it.
* `whenKnob` keeps its word as written, because the gate that judges it lives with the resolved settings chain.
*/
function guidesOf(folder) {
	const decl = declOf(folder);
	if (decl === null) return [];
	const out = [];
	for (const [key, raw] of Object.entries(group(decl, "guides"))) {
		const cell = cellOf(raw);
		if (cell === null) continue;
		const path = cell.path;
		if (typeof path !== "string" || !usableFiles([path]).includes(path)) continue;
		out.push({
			plugin: folder.name,
			key,
			path,
			whenKnob: typeof cell.when_knob === "string" ? cell.when_knob : "",
			reader: guideReaderOf(cell),
			summary: typeof cell.summary === "string" ? cell.summary : ""
		});
	}
	return out;
}
// src/ledgermerge/generic.ts
/**
* The shared foundation of the three-way merge: the three-way decision, the field-by-field walk of one record, the
* entry-by-entry walk of one table, the union rules of append-style records, and the two questions "which record is
* this" and "how does a decision get said out loud".
*
* Nothing here knows the fields of any one record; the engines beside it are the ones that recognise fields.
* The one table of every record the driver handles (`RECORD_KINDS`) lives here, so "which record is this", "what is
* it called" and "where does it land" are read from one row each, not spelled out again in every arm that asks.
*
* The decision reading (fixed point by point):
*
*   ours == theirs          both sides agree, take it, not a problem
*   ours == base            only the other side changed it, take the other side
*   theirs == base          only this side changed it, take this side
*   both changed, differently  `UNDECIDED`, the engine sets the rule, and with no rule it records a conflict for a
*                              person to judge
*
* A record becomes a problem only when both sides changed the same field to two different values: a field only one
* side touched is asked about by nobody.
*/
/**
* The file name of the one record the driver merges that this engine no longer owns: the standing user
* instruction account belongs to its own plugin folder (`plugins/instruction/`), which writes it and keeps
* its lock, so the engine's own layout module does not name it. The driver still has to recognise the file
* it is called on, and that spelling lives here, beside the kind table that reads it.
*/
const INSTRUCTIONS_FILE_NAME = "instructions.json";
/** The kind words of a record: graph (nodes) / lines / instructions / handoff ticket. */
const KIND_IDEAS = "ideas";
const KIND_STATE = "state";
const KIND_INSTRUCTIONS = "instructions";
const KIND_SIGNAL = "signal";
/**
* The fifth kind, and the one rule it carries: a record nobody named, recognised by the one shape the driver
* can merge without knowing whose record it is — one collection key, every entry carrying its own `id` — joined
* on that id.
*
* The word is also the merge strategy a plugin may state in its declaration (`plugins/types.ts`): the two are
* one rule seen from two sides, so the declaration vocabulary reads this constant instead of spelling it again.
*/
const KIND_BY_ENTRY = "by-entry";
/**
* The merge strategies this driver implements, in the order they are named to a person. A plugin declaration
* may name one of these and nothing else; a strategy that is not here is one the driver has no rule for.
*/
const MERGE_STRATEGIES = [KIND_BY_ENTRY];
const RECORD_KINDS = [
	{
		kind: KIND_IDEAS,
		fileName: IDEAS_FILE_NAME,
		collectionKey: "nodes",
		entryLabel: (key) => `Node ${key.slice(0, 8)}`,
		shapedLike: (data) => "nodes" in data
	},
	{
		kind: KIND_STATE,
		fileName: STATE_FILE_NAME,
		collectionKey: "cycles",
		entryLabel: (key) => `cycle '${key}'`,
		shapedLike: (data) => "cycles" in data
	},
	{
		kind: KIND_INSTRUCTIONS,
		fileName: INSTRUCTIONS_FILE_NAME,
		collectionKey: "instructions",
		entryLabel: (key) => `instruction ${key}`,
		shapedLike: (data) => "instructions" in data
	},
	{
		kind: KIND_SIGNAL,
		fileName: null,
		collectionKey: null,
		entryLabel: () => "note",
		shapedLike: (data) => Boolean(data["status"]) && ("timestamp" in data || "outputs" in data)
	},
	{
		kind: KIND_BY_ENTRY,
		fileName: null,
		collectionKey: null,
		entryLabel: (key) => `entry ${key}`,
		shapedLike: (data) => entryTableKey(data) !== null
	}
];
/** The row of one kind; every `MergeKind` has one (a missing row is a programming error, not a record a person wrote). */
function kindRow(kind) {
	const row = RECORD_KINDS.find((each) => each.kind === kind);
	if (row === void 0) throw new Error(`merge-ledger: no table row for ${String(kind)}`);
	return row;
}
/** This key is not in the record at all. JSON's null is a legitimate value (`cycle` and `resolved_at` are null most of the time). */
const MISSING = Symbol("superworker.merge.missing");
/** One side deleted this entry: it only appears as a value on a conflict line. */
const DELETED = Symbol("superworker.merge.deleted");
/** The "cannot tell" the three-way decision hands back. It, too, must not be mixed up with null. */
const UNDECIDED = Symbol("superworker.merge.undecided");
/**
* Which record a path is, recognised by file name.
*
* `name` is git's `%P` (the path in the repository, carried as the fourth argument by the driver configuration) or
* the real path when a person runs it by hand. Handoff tickets are kept in `signals/<line>/<node>.json`, recognised
* by directory name.
*/
function kindOf(name) {
	if (name === null || name === void 0 || name === "") return null;
	const parts = splitPosixSlashes(String(name));
	const base = parts[parts.length - 1] ?? "";
	for (const row of RECORD_KINDS) if (row.fileName !== null && base === row.fileName) return row.kind;
	if (base.endsWith(".json") && parts.slice(0, -1).includes("signals")) return KIND_SIGNAL;
	return null;
}
/**
* The record's own shape, for the occasions when there is no file name to recognise.
*
* Under git there often is no name: `%O`/`%A`/`%B` are its temporary files. The three collection files each carry
* that collection key, so they cannot be mistaken; a handoff ticket is the record that "has a status and no
* collection underneath"; and the last row is the shape the driver can merge without knowing whose record it is
* (one collection key of `id`-carrying entries, see `entryTableKey`). Everything else is refused, not guessed.
*
* The tables are asked first: a collection key is a stronger signature than a ticket's own shape, so a ticket-shaped
* side does not name a record that another side says is a table. The fallback is asked last of all: a shape somebody
* else's own row recognises is never merged as an anonymous table.
*/
function kindFromShape(...sides) {
	for (const data of sides) {
		if (!isRecord(data)) continue;
		for (const row of RECORD_KINDS) if (row.collectionKey !== null && row.shapedLike(data)) return row.kind;
	}
	for (const data of sides) {
		if (!isRecord(data)) continue;
		for (const row of RECORD_KINDS) if (row.collectionKey === null && row.shapedLike(data)) return row.kind;
	}
	return null;
}
/**
* The one collection key of a record the four named kinds do not recognise, or null when its shape is not the one
* this driver merges anonymously.
*
* The shape: a JSON object with one key holding a **collection of entries, and every entry carrying its own `id`**
* (a non-empty string). Either spelling of a collection is this shape — a list of entries, or a table keyed by the
* id that each entry repeats under it (the issue pool is laid down as a table). That is as far as the driver can
* see: which table it is, what an entry means and whether a missing entry was deleted are all things only the
* record's owner knows, and this rule asks about none of them (see `entries.ts`).
*
* One collection does not read as this shape when its table key is not the `id` the entry carries: the file then
* names one row twice and differently, and the driver cannot tell which of the two its owner addresses rows by.
*
* Two collections do not read as this shape either (which table would the record be?), and neither does an empty
* one (nothing in the file says what it is): the driver refuses those, it does not guess.
*/
function entryTableKey(data) {
	if (!isRecord(data)) return null;
	let found = null;
	for (const [key, value] of Object.entries(data)) {
		if (!isEntryTable(value)) continue;
		if (found !== null) return null;
		found = key;
	}
	return found;
}
function entryShapeOf(base, ours, theirs) {
	const reading = {
		key: null,
		base: entryTableKey(base),
		ours: entryTableKey(ours),
		theirs: entryTableKey(theirs)
	};
	const named = [.../* @__PURE__ */ new Set([
		reading.base,
		reading.ours,
		reading.theirs
	])].filter((key) => key !== null);
	return {
		...reading,
		key: named.length === 1 ? named[0] : null
	};
}
/** The `id` one entry carries (a non-empty string), or null when it carries none this driver could join on. */
function entryIdOf(entry) {
	if (!isRecord(entry)) return null;
	const id = entry["id"];
	return typeof id === "string" && id !== "" ? id : null;
}
/**
* Whether one field is a collection of entries that each carry their own `id`: a list, or a table keyed by that id.
*
* A table key repeats the entry's own `id`, so the two are one identity said twice. When they disagree the file
* states two identities for one row; keying the merged result by the entry's `id` would then rename a row of a
* record the driver does not own, so that shape is not this one at all and is refused with the rest.
*/
function isEntryTable(value) {
	if (Array.isArray(value)) return value.length > 0 && value.every((entry) => entryIdOf(entry) !== null);
	if (!isRecord(value)) return false;
	const rows = Object.entries(value);
	return rows.length > 0 && rows.every(([key, entry]) => entryIdOf(entry) === key);
}
/** The verdict of one merge: the decisions said to a person (the ones `--dry-run` prints) and the conflict lines (which always go to stderr). */
var MergeReport = class {
	kind;
	path;
	decisions = [];
	conflicts = [];
	constructor(kind, path) {
		this.kind = kind;
		this.path = displayPath(path);
	}
	/**
	* The record's own file name, taken off the path git gave. The named records answer with the name the kind
	* table holds; a record recognised by its shape alone has none, and a conflict line still has to say which file
	* a person should open.
	*/
	get name() {
		const parts = this.path.split("/");
		return parts[parts.length - 1] ?? "?";
	}
	decide(what) {
		this.decisions.push(`  ${what}`);
	}
	conflict(entry, field, ours, theirs, note = "") {
		const tail = note ? ` (${note})` : "";
		this.conflicts.push(`merge-ledger: conflict [${this.path}] ${entry} field ${field}: ours=${fmt(ours)} theirs=${fmt(theirs)}${tail}`);
	}
};
/** How a path is spelled in the verdict: forward slashes, a question mark by default. */
function displayPath(path) {
	return path ? toPosixSlashes(String(path)) : "?";
}
/** How a value is said on a conflict line: a missing key, a deletion, or its JSON. */
function fmt(value) {
	if (value === MISSING) return "<no such field>";
	if (value === DELETED) return "<deleted on this side>";
	const text = JSON.stringify(value) ?? String(value);
	return text.length <= 120 ? text : `${text.slice(0, 117)}...`;
}
/** The name of one record on a conflict line. */
function entryLabel(kind, key) {
	return kindRow(kind).entryLabel(key);
}
/** A JSON object: records and entries both look like this (arrays and null are counted separately). */
function isRecord(value) {
	return isJsonObject(value);
}
/** Use a record as a dictionary: hand back an empty record when there is no object in hand. */
function asRecord(value) {
	return isRecord(value) ? value : {};
}
/** Take one field; when the key is not there it is `MISSING` (an explicit null is a legitimate value). */
function get(obj, key) {
	if (!isRecord(obj)) return MISSING;
	return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : MISSING;
}
/** Whether two on-disk values are equal: objects and arrays are compared by content, and key order is not a difference. */
function sameValue(a, b) {
	if (a === b) return true;
	if (a === MISSING || b === MISSING || a === DELETED || b === DELETED) return false;
	if (Array.isArray(a) || Array.isArray(b)) {
		if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
		return a.every((item, index) => sameValue(item, b[index]));
	}
	if (isRecord(a) && isRecord(b)) {
		const aKeys = Object.keys(a);
		if (aKeys.length !== Object.keys(b).length) return false;
		return aKeys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && sameValue(a[key], b[key]));
	}
	return false;
}
/**
* The first half every engine shares: `UNDECIDED` means the two sides really did change the same field to two
* values. A field only one side changed is asked about by nobody.
*/
function threeWay(baseValue, oursValue, theirsValue) {
	if (sameValue(oursValue, theirsValue)) return oursValue;
	if (sameValue(oursValue, baseValue)) return theirsValue;
	if (sameValue(theirsValue, baseValue)) return oursValue;
	return UNDECIDED;
}
/** Text comparison: timestamps and ids are ASCII, so comparing by code point is comparing as strings. */
function compareText(left, right) {
	if (left === right) return 0;
	return left < right ? -1 : 1;
}
/** The merged key order: this side's order, followed by the keys only the other side has. */
function keyOrder(...objs) {
	const out = [];
	for (const obj of objs) {
		if (!isRecord(obj)) continue;
		for (const key of Object.keys(obj)) if (!out.includes(key)) out.push(key);
	}
	return out;
}
/**
* The union of two list-shaped cells: ours kept whole and in order, then every entry of theirs that
* ours does not already hold. `same` is the one judgement of "already holds" the caller states — a
* set of ids compares by identity, a list of arbitrary values compares by value (`sameValue`) — so
* the rule "ours all stay, theirs appends what is new" is written once instead of once per record.
*/
function unionList(ours, theirs, same) {
	const out = [...ours];
	for (const entry of theirs) if (!out.some((kept) => same(kept, entry))) out.push(entry);
	return out;
}
/**
* One record, field by field.
*
* `resolve` judges one ordinary field; a field it answers `MISSING` for is absent by design: either one side
* deleted the key, or the rule declined to judge it.
*/
function mergeMapping(base, ours, theirs, resolve) {
	const out = Object.create(null);
	for (const key of keyOrder(ours, theirs)) {
		const value = resolve(key, get(base, key), get(ours, key), get(theirs, key));
		if (value !== MISSING) out[key] = value;
	}
	return out;
}
/**
* One table read as "identity → entry".
*
* `identity` says how one entry's own identity is taken — the one cell each record fills in (lines and instructions
* read `id`, the graph also accepts a hand-written `uuid`). An entry with no identity (`undefined`, `null` or the
* empty string) is left out: an identity that addresses nothing must not land in the merged result as a row keyed by
* nothing. A hand-written mapping is taken as it is, its own keys being the identities.
*/
function indexBy(items, identity) {
	const out = /* @__PURE__ */ new Map();
	if (isRecord(items)) {
		for (const [key, entry] of Object.entries(items)) out.set(key, entry);
		return out;
	}
	if (Array.isArray(items)) for (const entry of items) {
		if (!isRecord(entry)) continue;
		const id = identity(entry);
		if (id === void 0 || id === null || id === "") continue;
		out.set(String(id), entry);
	}
	return out;
}
/**
* One table, three-way merged entry by entry: the union of keys, keeping this side's order.
*
* A key only one side has is taken whole from that side — there is no field on the other side to compare.
*
* `propagateDelete` decides **what an absence means**. With it off (the anonymous `by-entry` fallback) an
* absence is "this side never had it": the entry comes back, because the generic driver cannot know whether
* the record's owner has a delete command, so reviving it costs nothing. With it on (the graph, lines, and
* instructions: `dag rm`, `cycle rm`, `instruction rm`) base decides:
*
*   base has it, one side deleted it, the other left it alone   -> deleted (not in the result)
*   base has it, one side deleted it, the other edited it       -> a conflict (delete vs edit)
*   base never had it                                           -> the side that has it added it
*   both sides deleted it                                       -> deleted
*/
function mergeEntries(base, ours, theirs, report, resolveEntry, indexOf, propagateDelete = false) {
	const baseIndex = indexOf(base);
	const oursIndex = indexOf(ours);
	const theirsIndex = indexOf(theirs);
	const merged = /* @__PURE__ */ new Map();
	const keys = [...oursIndex.keys()];
	for (const key of theirsIndex.keys()) if (!oursIndex.has(key)) keys.push(key);
	for (const key of keys) {
		const label = entryLabel(report.kind, key);
		if (oursIndex.has(key) && theirsIndex.has(key)) merged.set(key, resolveEntry(label, baseIndex.get(key), oursIndex.get(key), theirsIndex.get(key), report));
		else if (oursIndex.has(key)) keepOrDelete(merged, key, label, baseIndex, oursIndex.get(key), report, propagateDelete, true);
		else keepOrDelete(merged, key, label, baseIndex, theirsIndex.get(key), report, propagateDelete, false);
	}
	if (propagateDelete) {
		for (const key of baseIndex.keys()) if (!oursIndex.has(key) && !theirsIndex.has(key)) report.decide(`${entryLabel(report.kind, key)}: both sides deleted it -> drop it from the result`);
	}
	return merged;
}
/** An entry only one side has: either an addition, or a deletion the other side has to answer. */
function keepOrDelete(merged, key, label, baseIndex, survivor, report, propagateDelete, oursSide) {
	const side = oursSide ? "ours" : "theirs";
	const other = oursSide ? "theirs" : "ours";
	const fromBase = baseIndex.get(key);
	if (!propagateDelete || fromBase === void 0) {
		report.decide(`${label}: only ${side} has it -> take ${side}`);
		merged.set(key, survivor);
		return;
	}
	if (sameValue(survivor, fromBase)) {
		report.decide(`${label}: ${other} deleted it, ${side} left it alone -> deleted (drop it from the result)`);
		return;
	}
	report.conflict(label, "(the whole record)", survivor, DELETED, `${other} deleted it, ${side} edited it: delete vs edit collided`);
	merged.set(key, survivor);
}
function mergeCollection(base, ours, theirs, report, options) {
	const label = kindRow(report.kind).fileName ?? report.name;
	const out = Object.create(null);
	for (const field of keyOrder(ours, theirs)) {
		const slot = options.slots.find((each) => each.key === field);
		if (slot !== void 0) {
			const entries = mergeEntries(get(base, field), get(ours, field), get(theirs, field), report, slot.resolveEntry, slot.indexOf, slot.propagateDelete === true);
			out[field] = slot.asList === true ? [...entries.values()] : Object.fromEntries(entries);
		} else out[field] = plainField(label, field, get(base, field), get(ours, field), get(theirs, field), report);
	}
	const merged = Object.create(null);
	for (const [key, value] of Object.entries(out)) if (value !== MISSING) merged[key] = value;
	options.after?.(merged, ours, theirs, report);
	return merged;
}
/** A field the rule table gives no rule for: only one side changed it, take that side; both changed it, and a person has to judge. */
function plainField(label, key, baseValue, oursValue, theirsValue, report) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	const note = baseValue === MISSING ? "both sides added this entry, with different content" : "both sides changed this field and the rule table has no basis for trimming it";
	report.conflict(label, key, oursValue, theirsValue, note);
	return MISSING;
}
/** A metadata timestamp (`updated_at` / `created_at`): the other side's value must not be lost, so the later or the earlier one is taken. */
function stampField(label, key, baseValue, oursValue, theirsValue, report, pick) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	if (typeof oursValue !== "string" || typeof theirsValue !== "string") {
		report.conflict(label, key, oursValue, theirsValue, "the timestamp is not a string; cannot pick one");
		return MISSING;
	}
	return (pick === "max" ? oursValue >= theirsValue : oursValue <= theirsValue) ? oursValue : theirsValue;
}
/** One moment read off a record: a non-empty string is a moment, anything else means that side carries none. */
function stampOf(value) {
	return typeof value === "string" && value !== "" ? value : null;
}
function newerSideWins(label, key, baseValue, oursValue, theirsValue, entries, report, options) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	const moments = {
		ours: options.stampOf(entries.ours),
		theirs: options.stampOf(entries.theirs)
	};
	const oursStamp = typeof moments.ours === "string" ? moments.ours : null;
	const theirsStamp = typeof moments.theirs === "string" ? moments.theirs : null;
	if (oursStamp !== null && theirsStamp !== null && oursStamp !== theirsStamp) {
		const side = oursStamp > theirsStamp ? "ours" : "theirs";
		const winner = {
			side,
			later: side === "ours" ? oursStamp : theirsStamp,
			moments
		};
		report.decide(options.winnerNote(label, key, winner));
		return side === "ours" ? oursValue : theirsValue;
	}
	const at = oursStamp !== null && theirsStamp !== null ? "same" : moments.ours === null && moments.theirs === null ? "none" : moments.ours === null ? "ours" : moments.theirs === null ? "theirs" : "other";
	report.conflict(label, key, oursValue, theirsValue, options.cannotOrderNote(label, key, at, moments));
	return MISSING;
}
function extendOrUnion(label, key, baseValue, oursValue, theirsValue, report, options) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	if (!Array.isArray(oursValue) || !Array.isArray(theirsValue)) {
		report.conflict(label, key, oursValue, theirsValue, "not a list, cannot trim");
		return MISSING;
	}
	const ours = oursValue;
	const theirs = theirsValue;
	let shared = 0;
	while (shared < ours.length && shared < theirs.length && sameValue(ours[shared], theirs[shared])) shared += 1;
	if (shared === ours.length || shared === theirs.length) {
		const longer = ours.length >= theirs.length ? ours : theirs;
		report.decide(`${label}: ${key} one side is a prefix of the other -> take the longer one (${longer.length} items)`);
		return longer;
	}
	const seen = /* @__PURE__ */ new Map();
	for (const mark of [...ours.slice(shared), ...theirs.slice(shared)]) {
		if (!isRecord(mark)) {
			report.conflict(label, key, oursValue, theirsValue, `an item in ${key} is not an object; cannot trim`);
			return MISSING;
		}
		const tag = String(options.identity(mark));
		const previous = seen.get(tag);
		if (previous !== void 0 && !options.sameAct(previous, mark)) {
			report.conflict(label, key, previous, mark, options.sameNote ? options.sameNote(tag, previous, mark) : "the same item has different content on the two sides");
			return MISSING;
		}
		if (previous === void 0) seen.set(tag, mark);
	}
	const tail = [...seen.values()].sort((left, right) => compareText(options.orderBy(left), options.orderBy(right)));
	report.decide(`${label}: ${key} both sides appended after the common prefix -> union ordered by stamp (${tail.length} items)`);
	return [...ours.slice(0, shared), ...tail];
}
// src/plugins/declare.ts
/**
* The closed-set validation of one declaration, and the names across plugins: what a declaration may
* say (every cell's keys go through their own closed set, an unknown key is one declaration problem),
* which folders may act at all (`folderProblems` / `usable`), and which names two plugins may not
* share (`conflicts`).
*
* A declaration is a pure data file: this reader asks no disk except in `folderProblems`, which asks
* whether the implementation entry, the listed files and the declared guides are really there.
*/
/**
* The problems of one declaration itself: the shape of each cell and the references between cells. Whether the
* implementation entry is there is not asked here — words belong to the declaration, so a folder with no code
* still lists and still routes the words it claims; a missing file belongs to `folderProblems` (both doctor and
* runtime usability look there).
*/
function declarationProblems(folder) {
	const name = folder.name;
	const out = [...folder.problems];
	const decl = declOf(folder);
	if (decl === null) return out;
	const record = decl;
	for (const key of Object.keys(record)) if (!DECLARATION_KEYS.includes(key)) out.push(`plugin ${JSON.stringify(name)}: unknown key ${JSON.stringify(key)} in ${PLUGIN_DECLARATION_NAME} (known: ${DECLARATION_KEYS.join(", ")})`);
	const declaredName = record.name;
	if (declaredName !== void 0 && declaredName !== name) out.push(`plugin ${JSON.stringify(name)} declares the name ${JSON.stringify(declaredName)}: the folder is its identity, so the two have to agree`);
	const timing = record.timing;
	const action = record.action;
	const spared = Object.keys(group(decl, "commands")).length > 0 || timing === void 0 && action === void 0;
	if (spared && timing === void 0 !== (action === void 0)) out.push(`plugin ${JSON.stringify(name)}: timing and action travel together -- ${JSON.stringify(timing ?? null)} and ${JSON.stringify(action ?? null)} state only one of the two (state both, or neither)`);
	if (!isKnownTiming(timing) && !(spared && timing === void 0)) out.push(`plugin ${JSON.stringify(name)}: timing ${JSON.stringify(timing ?? null)} is not one of [${PLUGIN_TIMINGS.join(", ")}]`);
	if (!isKnownAction(action) && !(spared && action === void 0)) out.push(`plugin ${JSON.stringify(name)}: action ${JSON.stringify(action ?? null)} is not one of [${PLUGIN_ACTIONS.join(", ")}]`);
	if (typeof timing === "string" && typeof action === "string" && PLUGIN_TIMINGS.includes(timing) && PLUGIN_ACTIONS.includes(action) && !TIMING_ACTION_CELLS.some(([t, a]) => t === timing && a === action)) {
		const served = TIMING_ACTION_CELLS.map(([t, a]) => `${a} at ${t}`).join(", ");
		out.push(`plugin ${JSON.stringify(name)}: ${JSON.stringify(action)} at ${JSON.stringify(timing)} is not a cell this core serves (${served})`);
	}
	const files = record.files;
	if (files !== void 0) {
		if (!Array.isArray(files)) out.push(`plugin ${JSON.stringify(name)}: files must be a list of paths relative to its own folder, got ${typeof files}`);
		else for (const entry of files) if (typeof entry !== "string" || entry.trim() === "") out.push(`plugin ${JSON.stringify(name)}: files holds ${JSON.stringify(entry ?? null)}, which is not a path`);
		else if (!usableFiles([entry]).includes(entry)) out.push(`plugin ${JSON.stringify(name)}: files holds ${JSON.stringify(entry)}, which is not inside its own folder`);
	}
	const requires = record.requires;
	if (requires !== void 0 && requires !== null) {
		if (!Array.isArray(requires) || requires.some((word) => typeof word !== "string" || word.trim() === "")) out.push(`plugin ${JSON.stringify(name)}: requires must be a non-empty list of plugin names, got ${JSON.stringify(requires ?? null)}`);
		else {
			if (requires.length === 0) out.push(`plugin ${JSON.stringify(name)}: requires is an empty list: a plugin that depends on nothing is never asked about a dependency -- drop the cell`);
			if (requires.filter((word) => word === name).length > 0) out.push(`plugin ${JSON.stringify(name)}: requires names itself: the gate asks this plugin before any parent could be on, so the dependency could never hold -- name the other plugin`);
		}
	}
	const knobs = group(decl, "knobs");
	const readings = group(decl, "readings");
	const metrics = group(decl, "metrics");
	const commands = group(decl, "commands");
	const sources = group(decl, "sources");
	const served = servedSources(decl);
	for (const [key, raw] of Object.entries(knobs)) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} must be an object (${KNOB_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)}`, cell, KNOB_CELL_KEYS));
		const kind = cell.kind;
		if (cell.default === void 0) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} states no default: every knob cell carries one -- write the factory value, or null for "no factory value at all"; until the cell states one the whole plugin takes no part (its close-time work is skipped)`);
		if (!isKnownKind(kind)) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} has kind ${JSON.stringify(kind ?? null)}, which is not one of [number, integer, count, word, routes, switch]`);
		else if (cell.default !== void 0 && !defaultFits(kind, cell.default, wordsCell(cell.values))) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} has a default that is not a ${kind}: ${JSON.stringify(cell.default)} -- the knob stays out of the settings list and the whole plugin takes no part (its close-time work is skipped) until the cell is fixed, so state a default of its own kind, or null for "no factory value at all"`);
		const floor = isKnownKind(kind) && kind === "count" ? floorCell(cell.floor) : void 0;
		if (isKnownKind(kind) && cell.floor !== void 0 && cell.floor !== null) {
			if (kind !== "count") out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} takes \`floor\` on a count knob only, and its kind is ${kind}`);
			else if (floor === void 0) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} takes \`floor\` as a whole number 1 and up (absent keeps the kind's own floor of 0)`);
		}
		if (floor !== void 0 && typeof cell.default === "number" && cell.default < floor) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} has a default ${JSON.stringify(cell.default)} below its floor of ${floor} -- the knob stays out of the settings list and the whole plugin takes no part (its close-time work is skipped) until the cell is fixed, so state a default at or above the floor`);
		if (kind === "word" && cell.values !== void 0 && cell.values !== null) {
			if (wordsCell(cell.values) === void 0) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} takes \`values\` as a non-empty list of words`);
		}
		const layers = cell.layers;
		if (layers !== void 0 && layers !== null && layerCell(layers) === null) out.push(`plugin ${JSON.stringify(name)}: knob ${JSON.stringify(key)} takes \`layers\` as a non-empty list of layer names (${CHAIN_LAYERS.join(", ")})`);
	}
	for (const [key, raw] of Object.entries(readings)) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: reading ${JSON.stringify(key)} must be an object (${READING_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: reading ${JSON.stringify(key)}`, cell, READING_CELL_KEYS));
		const source = cell.source;
		if (typeof source !== "string" || !served.includes(source)) out.push(`plugin ${JSON.stringify(name)}: reading ${JSON.stringify(key)} has source ${JSON.stringify(source ?? null)}, which is neither one of the core's ([${CORE_READING_SOURCES.join(", ")}]) nor a source this plugin claims (its sources: [${Object.keys(sourceCells(decl)).join(", ")}])`);
		const when = cell.when_knob;
		if (typeof when === "string" && when !== "" && !(when in knobs)) out.push(`plugin ${JSON.stringify(name)}: reading ${JSON.stringify(key)} is narrowed by ${JSON.stringify(when)}, which the plugin does not declare as a knob`);
	}
	for (const [key, raw] of Object.entries(metrics)) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: metric ${JSON.stringify(key)} must be an object (${METRIC_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: metric ${JSON.stringify(key)}`, cell, METRIC_CELL_KEYS));
		if (!(key in readings)) out.push(`plugin ${JSON.stringify(name)}: metric ${JSON.stringify(key)} names a reading the plugin does not declare`);
		const line = cell.line;
		if (!(typeof line === "string" && line in knobs)) out.push(`plugin ${JSON.stringify(name)}: metric ${JSON.stringify(key)} is judged against ${JSON.stringify(line ?? null)}, which the plugin does not declare as a knob`);
		const method = cell.method;
		if (typeof method !== "string" || method.trim() === "") out.push(`plugin ${JSON.stringify(name)}: metric ${JSON.stringify(key)} needs a method (the name of the skill that does this pass; it is also the node's dedupe identity)`);
	}
	for (const [key, raw] of Object.entries(sources)) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: source ${JSON.stringify(key)} must be an object (${SOURCE_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: source ${JSON.stringify(key)}`, cell, SOURCE_CELL_KEYS));
		if (!isOneWord(key)) out.push(`plugin ${JSON.stringify(name)}: source ${JSON.stringify(key)} is not a name (one word, no blanks, not opening with a dash)`);
		if (CORE_READING_SOURCES.includes(key)) out.push(`plugin ${JSON.stringify(name)}: source ${JSON.stringify(key)} is one of the core's own ([${CORE_READING_SOURCES.join(", ")}]) and cannot be claimed: a second home for that meaning is what this cell exists to avoid`);
		const by = cell.by;
		if (!isOneWord(by)) out.push(`plugin ${JSON.stringify(name)}: source ${JSON.stringify(key)} needs a by (the implementation function that computes the number, named in ${PLUGIN_IMPL_NAME})`);
	}
	for (const [key, raw] of Object.entries(commands)) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: command ${JSON.stringify(key)} must be an object (${COMMAND_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: command ${JSON.stringify(key)}`, cell, COMMAND_CELL_KEYS));
		if (!isOneWord(key)) out.push(`plugin ${JSON.stringify(name)}: command ${JSON.stringify(key)} is not a word the core could be given (one word, no blanks, not opening with a dash)`);
		const summary = cell.summary;
		if (typeof summary !== "string" || summary.trim() === "") out.push(`plugin ${JSON.stringify(name)}: command ${JSON.stringify(key)} needs a summary (the one line printed beside the word)`);
		const keep = cell.keep_name;
		if (keep !== void 0 && keep !== null && typeof keep !== "boolean") out.push(`plugin ${JSON.stringify(name)}: command ${JSON.stringify(key)} takes keep_name as true or false (whether the word goes along in the argv)`);
	}
	const guides = record.guides;
	if (guides !== void 0 && guides !== null && !isJsonObject(guides)) out.push(`plugin ${JSON.stringify(name)}: guides must be a table of guide cells, got ${typeof guides}`);
	for (const [key, raw] of Object.entries(group(decl, "guides"))) {
		const cell = cellOf(raw);
		if (cell === null) {
			out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} must be an object (${GUIDE_CELL_KEYS.join(", ")})`);
			continue;
		}
		out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)}`, cell, GUIDE_CELL_KEYS));
		if (!isOneWord(key)) out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} is not a name (one word, no blanks, not opening with a dash)`);
		const path = cell.path;
		if (typeof path !== "string" || path.trim() === "") out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} needs a path (where the document sits inside its own folder; \`{lang}\` is the one placeholder the words layer resolves)`);
		else if (!usableFiles([path]).includes(path)) out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} takes its path inside its own folder, got ${JSON.stringify(path)}`);
		const when = cell.when_knob;
		if (when !== void 0 && when !== null && !isOneWord(when)) out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} takes when_knob as the name of one knob, whose value in force gates the guide`);
		const reader = cell.reader;
		if (reader !== void 0 && reader !== null && !GUIDE_READERS.includes(reader)) out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} takes reader as ${GUIDE_READERS.join(" or ")} (who the document is for; absent reads as ${GUIDE_READERS[0]})`);
		const summary = cell.summary;
		if (summary !== void 0 && summary !== null && (typeof summary !== "string" || summary.trim() === "")) out.push(`plugin ${JSON.stringify(name)}: guide ${JSON.stringify(key)} takes summary as one line of description (drop the cell when the path alone says enough)`);
	}
	const enable = record.enable_knob;
	if (enable !== void 0 && enable !== null && enable !== "") {
		const cell = cellOf(knobs[enable]);
		if (cell === null) out.push(`plugin ${JSON.stringify(name)}: switches on ${JSON.stringify(enable)}, which the plugin does not declare as a knob`);
		else if (cell.kind !== "switch") out.push(`plugin ${JSON.stringify(name)}: switches on ${JSON.stringify(enable)}, whose kind is ${JSON.stringify(cell.kind ?? null)}; only a switch names on/off`);
	}
	const merge = record.merge;
	if (merge !== void 0 && merge !== null) {
		const cell = cellOf(merge);
		if (cell === null) out.push(`plugin ${JSON.stringify(name)}: merge must be an object (${MERGE_CELL_KEYS.join(", ")}) naming a strategy, one of [${MERGE_STRATEGIES.join(", ")}]`);
		else {
			out.push(...unknownKeyProblems(`plugin ${JSON.stringify(name)}: merge`, cell, MERGE_CELL_KEYS));
			const strategy = cell.strategy;
			if (strategy === void 0 || strategy === null || strategy === "") out.push(`plugin ${JSON.stringify(name)}: merge names no strategy -- this core implements [${MERGE_STRATEGIES.join(", ")}]`);
			else if (typeof strategy !== "string" || !MERGE_STRATEGIES.includes(strategy)) out.push(`plugin ${JSON.stringify(name)}: merge strategy ${JSON.stringify(strategy)}: the driver does not implement that rule yet -- it implements [${MERGE_STRATEGIES.join(", ")}], and a merge is one process call with no plugin loaded, so no declaration can add one`);
		}
	}
	return out;
}
/** The complete problems of one folder: the declaration's problems, plus whether the implementation entry, the files and the guides the declaration names are there (this one asks the disk). */
function folderProblems(folder) {
	const out = declarationProblems(folder);
	if (declOf(folder) === null) return out;
	if (!isFileThere(join(folder.folder, PLUGIN_IMPL_NAME))) out.push(`plugin ${JSON.stringify(folder.name)}: no ${PLUGIN_IMPL_NAME} in ${folder.folder}`);
	for (const entry of usableFiles(declOf(folder).files)) if (!isFileThere(join(folder.folder, ...entry.split(/[\\/]/)))) out.push(`plugin ${JSON.stringify(folder.name)}: ${entry} is not in its folder, and its declaration lists it under "files"`);
	for (const guide of guidesOf(folder)) {
		if (resolveGuidePath(folder.folder, guide.path) !== void 0) continue;
		const looked = guideRelativeCandidates(guide.path).join(", ");
		out.push(`plugin ${JSON.stringify(folder.name)}: guide ${JSON.stringify(guide.key)} names ${guide.path}, and no language of it is in its folder (looked for ${looked})`);
	}
	return out;
}
/** Whether this plugin may act: the declaration reads and it has no problems of its own. A broken one is skipped at runtime and reported by doctor. */
function usable(folder) {
	return declOf(folder) !== null && folderProblems(folder).length === 0;
}
/**
* The parent plugin names a declaration's `requires` cell states, as words: an absent or misshapen cell
* names none (the shape is `declarationProblems`' to name, and the gates stay tolerant of it), an empty
* word inside the list is dropped the same way. One reader, because the host's door walks this cell
* transitively and the ticket template asks the same question of a reading's declaring plugin.
*/
function requiresOf(folder) {
	const requires = folder.decl?.requires;
	return Array.isArray(requires) ? requires.filter((word) => typeof word === "string" && word !== "") : [];
}
/**
* Whether a plugin's gate reads on with one switch reading: the literal word `off` reads off, every
* other reading — `0`, `null`, an unstated one — reads on. The one named reading both gate walks share
* (the runtime door in `host.ts` and the ticket walk in `prepare.ts` `mayAsk`), so "is the plugin
* switched on" has exactly one spelling.
*
* Not `config.ts`'s `knobInForce`: that one asks whether a slot is in force *now* (`off`, `0`, and an
* unstated value all sleep it — the `when_knob`/guides/describe reading); this one asks only whether
* the plugin is on. Two different questions, and neither may stand in for the other.
*/
function pluginGateOn(value) {
	return value !== "off";
}
/**
* The one transitive `requires` walk: the visited set ends a hand-written cycle after one pass, and
* every visited folder must be installed, usable, and on through its own `enable_knob` read by the
* caller's `knobOf` and judged by `pluginGateOn`. An absent or broken parent is a break, not a
* warning; the caller decides what a break means for its question.
*/
async function requiresBreakOf(folder, options) {
	const judge = async (name, candidate) => {
		if (!usable(candidate)) return {
			kind: "broken",
			name
		};
		const key = enableKnobOf(candidate.decl);
		if (key === void 0) return void 0;
		let value;
		try {
			value = await options.knobOf(key);
		} catch (error) {
			return {
				kind: "unreadable",
				name,
				key,
				error
			};
		}
		if (!pluginGateOn(value)) return {
			kind: "off",
			name,
			key
		};
	};
	const visited = /* @__PURE__ */ new Set([folder.name]);
	if (options.includeSelf === true) {
		const own = await judge(folder.name, folder);
		if (own !== void 0) return own;
	}
	const pending = [...requiresOf(folder)];
	while (pending.length > 0) {
		const name = pending.pop();
		if (visited.has(name)) continue;
		visited.add(name);
		const parent = options.folders.get(name);
		if (parent === void 0) return {
			kind: "missing",
			name
		};
		const broken = await judge(name, parent);
		if (broken !== void 0) return broken;
		pending.push(...requiresOf(parent));
	}
}
function claimedNames(folders, groupKey, field) {
	const out = [];
	for (const folder of folders) {
		const decl = declOf(folder);
		if (decl === null) continue;
		for (const [key, raw] of Object.entries(group(decl, groupKey))) {
			const cell = cellOf(raw);
			const value = field === void 0 ? key : cell === null ? void 0 : cell[field];
			if (typeof value === "string" && value.trim() !== "") out.push([value, folder.name]);
		}
	}
	return out;
}
function firstClaims(label, values) {
	const out = [];
	const seen = /* @__PURE__ */ new Map();
	for (const [value, owner] of values) {
		const first = seen.get(value);
		if (first !== void 0 && first !== owner) out.push(`${label} ${JSON.stringify(value)} is claimed by both ${JSON.stringify(first)} and ${JSON.stringify(owner)}: two plugins may not share it`);
		else if (first === void 0) seen.set(value, owner);
	}
	return out;
}
/** Name conflicts across plugins: knobs, readings, sources, dedupe methods, commands. A plugin name is the folder's own name (`readdir`), so it is unique before any of this runs and is not judged here. */
function conflicts(folders) {
	return [
		...firstClaims("knob", claimedNames(folders, "knobs")),
		...firstClaims("reading", claimedNames(folders, "readings")),
		...firstClaims("source", claimedNames(folders, "sources")),
		...firstClaims("method", claimedNames(folders, "metrics", "method")),
		...firstClaims("command", claimedNames(folders, "commands"))
	];
}
// src/plugins/commands.ts
/**
* The guard on a caller that forgot the core's own words: an empty set would let every plugin word
* shadow a core one — `plan`, `cycle list` — with nothing said about it, so the omission is refused
* here, by name, at the point the routing table is built. A caller that really answers no words of
* its own says so with `NO_CORE_WORDS`, which is a decision rather than a default.
*/
function requiredCoreWords(caller, coreWords) {
	if (coreWords === void 0) throw new TypeError(`${caller}: the core's own words are not in hand — a plugin routing table built without them would let an installed plugin shadow a word the core answers, silently. Hand the set in (\`NO_CORE_WORDS\` when this caller answers no words of its own).`);
	return coreWords;
}
/**
* The commands every plugin declares with a sound declaration surface, in folder order (the first to claim one
* keeps it). Words belong to the declaration: whether code exists does not shake this cell (listing is never
* executing).
*/
function commandTable(folders) {
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	for (const folder of folders) {
		const decl = folder.decl;
		if (decl === null || declarationProblems(folder).length > 0) continue;
		const commands = decl.commands;
		const cells = isJsonObject(commands) ? commands : {};
		for (const key of commandsOf(folder)) {
			if (seen.has(key)) continue;
			seen.add(key);
			const cell = cells[key];
			const keep = cell.keep_name;
			out.push({
				name: key,
				plugin: folder.name,
				keepName: keep === void 0 || keep === null ? true : keep === true,
				summary: typeof cell.summary === "string" ? cell.summary.trim() : ""
			});
		}
	}
	return out;
}
/** The commands that collide with a core word: the core wins, the plugin's word does not route, and doctor says one line. */
function commandClashes(folders, coreWords) {
	return commandTable(folders).filter((entry) => coreWords.has(entry.name)).map((entry) => `plugin ${JSON.stringify(entry.plugin)}: command ${JSON.stringify(entry.name)} is a word this core already answers, so the core keeps it and this one never routes`);
}
/** The routing table: commands colliding with a core word are taken off (the core wins), and when two plugins collide the first one keeps the word. */
function routableCommands(folders, coreWords) {
	return commandTable(folders).filter((entry) => !coreWords.has(entry.name));
}
/**
* The entry one word routes to: the routing table's one lookup. "Is this word a plugin's at all" (the
* router's question, which decides between running the word and answering the listing) and "which
* plugin answers it" (`context.routeCommand`, inside the run) are the same question asked of the same
* table, so the table answers it here once and both readers take that answer.
*/
function commandEntryOf(routable, word) {
	return routable.find((entry) => entry.name === word);
}
// src/plugins/context.ts
/**
* The record base, handed to every context as `ctx.base`: stateless cells over the engine's own
* record IO, so a plugin's own record layer takes its mechanics from here — one foundation, no
* per-plugin copy.
*/
const BASE$1 = pluginBase();
/** Turn a reading into a number: a number is a number — a boolean is a decision JSON spells out, and strings are not guessed at. */
function asNumber(value) {
	return typeof value === "number" && !Number.isNaN(value) ? value : null;
}
/**
* Whether one reading crosses the line in force: the line is the last number still acceptable, so
* reading exactly the line is a crossing (`>=`). A half that is not a number is not a crossing — a
* string is never guessed into a number and a boolean is a decision JSON spells out, the same
* reading `asNumber` applies. One comparison in one place: the plugins that judge a metric against
* its knob's line ask the context cell instead of each carrying a comparison of its own. Exported
* pure so the stand-in context hands the very same comparison.
*/
function crossesLine(value, line) {
	return typeof value === "number" && !Number.isNaN(value) && typeof line === "number" && !Number.isNaN(line) && value >= line;
}
/**
* The one copy of a maintenance node's generated spec: the sections and the layout are the engine's,
* the words that differ from one metric to the next are handed in by the plugin whose close judged
* the crossing. The judgement never rides on the node: the spec says why the node was inserted, the
* scope of the one pass, which skill owns it, and how done is counted — written by the tool, not by
* the session that will run it later. No project function name, file path or line number appears
* here beyond the landing path appended below: which files to touch is the node's own business, and
* a guessed template is a template that lies. Exported pure so the stand-in context renders the very
* same skeleton.
*/
function maintenanceSpecText(words, specPath) {
	const reading = `${BASE$1.numberText(words.value)}${words.unit}`;
	const line = `${BASE$1.numberText(words.line)}${words.unit}`;
	return `# Maintenance node (generated by the tool)
This node's spec is generated by a conduct plugin and copied verbatim; it says **why this node was inserted**, **the scope of this one pass**, **how to do it**, and **the completion rule fixed from the start**.

## Why this node was inserted

- metric: ${words.subject}\n- where this number comes from: ${words.where}\n- read at the close: **${reading}**\n- the line in force for this close: **${line}** (the \`${words.lineKnob}\` knob; it may be stated on the line, the project, the machine or a node, and the value the close read is the one that counts)
- this plugin is project-level: maintenance debt belongs to no line and has no edge in the graph, so the ranking always pushes it to the bottom; the close therefore inserts it against the line in force for that close.

## Scope

- **this pass does one thing only**: pull this one metric back under the line. No adding plugins on the side, no refactoring on the side, no cleanup unrelated to this metric.
- another metric crossing its line, or other work in the graph being more urgent, is outside this node's scope -- whoever crosses comes in for a pass of their own.
- the size of the change follows the criterion: keep going while it fails, stop when it passes.

## How to do it

- \`method: ${words.method}\` (how to run it: \`<dshHome>/skills/${words.method}/SKILL.md\`, the skill root this tree places into, \`~/.dsh/skills\` unless the deployment pins \`DSH_HOME\`; that skill declares who runs it, and this spec only points at it)
` + (words.howExtras ?? []).map((extra) => `${extra}\n`).join("") + `
## Completion rule (mechanically judgeable)

- ${words.criterion} ${line}.\n- how to see this number: ${words.remedy}.\n- if the criterion fails, do **not** report \`completed\`; report \`failed\` and write the number you read in \`-s\`, leaving this debt out in the open for a human.

## Closing out

Follow the "closing out" section of sw-conduct: get a freshly printed note form, then hand the ticket in -> \`settle\` the node -> commit and push -> \`dispatch\` the next cell.
` + words.closingReading + `\n(this spec lands at: ${specPath})\n`;
}
/** The number reported inside a ticket (the outputs of a handoff ticket). */
function fromSig(sig, key) {
	if (!isJsonObject(sig)) return null;
	const outputs = sig.outputs;
	if (!isJsonObject(outputs)) return null;
	const reading = outputs.reading;
	if (!isJsonObject(reading)) return null;
	return asNumber(reading[key]);
}
/**
* The exit code a thrown plugin refusal asks for: `code: 2` is the one code this seam carries (a
* usage error answers 2, the code the core's own parser answers a refused line with). Any other
* thrown refusal, and any other number on it, asks for none — which folds to `main failed` at 1.
* A number on a thrown error is not a general exit-code channel.
*/
function refusalCodeOf(error) {
	if (!isJsonObject(error)) return null;
	return error.code === 2 ? 2 : null;
}
/**
* Route one plugin command in this process: the word picks the owning plugin out of the routing table, its
* `main` runs here, and the answer comes back in the four cells above. Every failure leaves one WARNING line
* and reads as "it did not run"; a command that ran to its end ran even when it answered no text at all.
* A thrown refusal may say how the run ended, and this seam carries exactly one code: `code: 2`, the code
* a refused line of the core's own answers with; every other refusal carries no code and folds to 1.
*
* `routable` is the routing table itself, handed in: the core's words are its caller's fact (a word the
* core answers never routes to a plugin), so this layer is told which words are on the table, and does
* not work the judgement out again.
*/
async function routeCommand(argv, folders, ctx, warnings, routable) {
	const neverRan = {
		plugin: null,
		ran: false,
		text: null,
		code: null,
		error: null
	};
	if (argv.length === 0 || typeof argv[0] !== "string") return neverRan;
	const word = argv[0];
	const entry = commandEntryOf(routable, word);
	if (entry === void 0) return neverRan;
	const folder = folders.find((f) => f.name === entry.plugin);
	const impl = folder === void 0 ? null : await implOf(folder);
	const main = impl === null ? void 0 : impl.main;
	if (typeof main !== "function") {
		const error = `plugin ${JSON.stringify(entry.plugin)} declares the command ${JSON.stringify(word)} but has no main() to run it`;
		warnings.push(warnLine(entry.plugin, "has no main()", `the command ${JSON.stringify(word)} cannot run`));
		return {
			plugin: entry.plugin,
			ran: false,
			text: null,
			code: null,
			error
		};
	}
	const callArgv = entry.keepName ? argv : argv.slice(1);
	try {
		const answered = await main(callArgv, ctx);
		return {
			plugin: entry.plugin,
			ran: true,
			text: typeof answered === "string" ? answered : null,
			code: typeof answered === "number" ? answered : null,
			error: null
		};
	} catch (error) {
		warnings.push(warnLine(entry.plugin, `failed to run ${JSON.stringify(word)}`, error));
		return {
			plugin: entry.plugin,
			ran: false,
			text: null,
			code: refusalCodeOf(error),
			error: messageOf(error)
		};
	}
}
/** The merged tables one context reads: from the round's assembly when it was handed in, worked out from the folders in hand otherwise. */
async function tablesOf(options) {
	if (options.assembly !== void 0) return {
		knobs: await options.assembly.knobs(),
		readings: await options.assembly.readings(),
		declared: await options.assembly.declaredReadings(),
		routable: await options.assembly.routable()
	};
	return {
		knobs: declaredKnobSpecs(options.folders),
		readings: readingsOf(options.folders),
		declared: declaredReadingKeys(options.folders),
		routable: routableCommands(options.folders, requiredCoreWords("createContext", options.coreWords))
	};
}
function createContext(options) {
	const { root, folders, warnings } = options;
	const paths = recordPaths(root);
	const cycle = options.cycle ?? {};
	const nodeId = options.nodeId ?? null;
	if (options.assembly === void 0) requiredCoreWords("createContext", options.coreWords);
	const tables = tablesOf(options);
	let chain = null;
	const readChain = () => {
		if (chain === null) chain = tables.then((merged) => resolveConfig(root, {
			homeDir: options.homeDir,
			declaredKnobs: merged.knobs,
			cycle: typeof cycle.id === "string" ? cycle.id : void 0,
			node: nodeId ?? void 0
		})).then((readings) => {
			const out = {};
			for (const [key, reading] of Object.entries(readings)) out[key] = reading.value;
			return out;
		}).catch((error) => {
			warnings.push(warnLine("<context>", "could not read the knob chain", error));
			return {};
		});
		return chain;
	};
	const computed = /* @__PURE__ */ new Map();
	const computing = /* @__PURE__ */ new Set();
	const cellFor = async (key) => (await tables).readings.find((entry) => entry.key === key);
	const computedValue = async (key) => {
		if (computed.has(key)) return computed.get(key) ?? null;
		const cell = await cellFor(key);
		const by = cell?.by ?? "";
		const plugin = cell?.plugin ?? "?";
		let value = null;
		if (by !== "") {
			if (computing.has(key)) warnings.push(warnLine(plugin, `asked for ${JSON.stringify(key)} while computing it`, "the number stays unknown this pass"));
			else {
				computing.add(key);
				try {
					const folder = folders.find((f) => f.name === plugin);
					const impl = folder === void 0 ? null : await implOf(folder);
					const call = impl === null ? void 0 : impl[by];
					if (folder === void 0 || impl === null) warnings.push(warnLine(plugin, "has no usable implementation", `${PLUGIN_IMPL_NAME} is missing or will not load`));
					else if (typeof call !== "function") warnings.push(warnLine(plugin, `has no ${by}()`, `its source for ${JSON.stringify(key)} cannot be computed`));
					else value = asNumber(await call(context));
				} catch (error) {
					warnings.push(warnLine(plugin, `failed to compute ${JSON.stringify(key)}`, error));
					value = null;
				} finally {
					computing.delete(key);
				}
			}
		}
		computed.set(key, value);
		return value;
	};
	const context = {
		root,
		...options.preview === true ? { preview: true } : {},
		cycle,
		nodeId,
		sig: options.sig ?? null,
		dag: options.dag ?? { nodes: {} },
		target: options.target ?? null,
		projectRootOf,
		async knob(name) {
			if (name === "") return null;
			return (await readChain())[name] ?? null;
		},
		async reading(key) {
			if (key === "") return null;
			const cell = await cellFor(key);
			if (cell === void 0) return (await tables).declared.has(key) ? null : fromSig(options.sig ?? null, key);
			if (cell.source === "ticket") return fromSig(options.sig ?? null, key);
			return computedValue(key);
		},
		nodesInsertedBy(identity) {
			const out = [];
			for (const [id, node] of Object.entries(context.dag.nodes)) {
				if (!isJsonObject(node) || node.status !== "todo" && node.status !== "shelved") continue;
				if (node.inserted_by === identity) out.push(id);
			}
			return out.sort();
		},
		crossesLine,
		maintenanceSpec: (nodeId, words) => maintenanceSpecText(words, nodeSpecPath(paths, nodeId)),
		capture: async (argv) => (await routeCommand(argv, folders, context, warnings, (await tables).routable)).text,
		run: options.preview === true ? async (argv) => {
			warnings.push(`WARNING: a rehearsal cannot run \`${argv.map(String).join(" ")}\`: the command's effect belongs to the timing itself`);
			return false;
		} : async (argv) => (await routeCommand(argv, folders, context, warnings, (await tables).routable)).ran,
		specPath: (nodeIdIn) => nodeSpecPath(paths, nodeIdIn),
		...options.reviewForkBlock === void 0 ? {} : { reviewForkBlock: options.reviewForkBlock },
		base: BASE$1
	};
	return context;
}
// src/plugins/host.ts
/**
* The two timings each ask their own question:
*
*     insertions(timing, ctx)   "is there anything to put into the graph now?" → a table of offers
*     gates(timing, ctx)        "may the next step go?"                        → a table of reason sentences
*
* Tolerant at runtime, strict in doctor: a plugin that throws is not allowed to stop somebody else's
* project — every failure turns into one WARNING line, that plugin produces nothing this round, and the
* pipeline goes on as usual. `enable_knob` is gated here in one place: a switch that resolves to off skips
* this plugin, and an unreadable switch counts as off — a plugin whose own switch is broken is not a
* plugin that should be acting.
*
* `requires` is the dependency, gated in the same place, and it is transitive: a parent that is absent
* (a disabled parent is not loaded, so it reads as absent), broken, or off holds the door on the child,
* and the same question is walked up the whole chain, with a visited set so a hand-written `requires`
* cycle ends after one pass. The gate is silent — the shape of the workspace is not a fault of the
* plugin; only a parent switch that cannot be read leaves a line. The parent question is asked before the
* plugin's own switch, so a child whose dependency already fails never triggers its own switch warning.
*
* An offer's shape is checked here, before the graph edit happens: a half offer that got into the edit
* would only blow up in the edit once the close has landed, which is the one moment the pipeline cannot
* take back. Each wrong cell spends this plugin's round (one warning naming the cell), on the same
* footing as throwing.
*
* "None this round" is read from the door contract (`doors.ts`) — the same tolerance doctor's stand-in
* question applies.
*/
/** Whether a plugin is on this round: a plugin without an enable_knob is always on. */
async function enabled(folder, ctx, warnings) {
	const key = folder.decl?.enable_knob;
	if (typeof key !== "string" || key === "") return true;
	try {
		return pluginGateOn(await ctx.knob(key));
	} catch (error) {
		warnings.push(warnLine(folder.name, `could not read its switch ${JSON.stringify(key)}`, error));
		return false;
	}
}
/**
* Whether this plugin's dependencies hold this round: the whole transitive `requires` chain must be in
* the folder table (installed), usable, and on with its own `enable_knob` at the level in force. The
* walk carries a visited set, so a mutual `requires` between two declarations (the closed-set check
* refuses a self-reference, not a pair) ends after one pass instead of looping the round to death.
*/
async function dependenciesHold(folder, byName, ctx, warnings) {
	const broken = await requiresBreakOf(folder, {
		folders: byName,
		knobOf: (key) => ctx.knob(key)
	});
	if (broken === void 0) return true;
	if (broken.kind === "unreadable") warnings.push(warnLine(folder.name, `could not read its parent's switch ${JSON.stringify(broken.key)}`, broken.error));
	return false;
}
/** Turn a shape-valid offer into the host's internal shape; one wrong cell spends this plugin's round (one warning). */
function normalizeOffer(plugin, offer, warnings) {
	if (!isJsonObject(offer)) {
		warnings.push(warnLine(plugin, "returned an unusable offer", `an offer is an object, got ${describe$1(offer)}`));
		return null;
	}
	const cell = offer;
	const title = cell.title;
	if (typeof title !== "string" || title.trim() === "") {
		warnings.push(warnLine(plugin, "returned an unusable offer", `\`title\` must be a non-empty string, got ${JSON.stringify(title ?? null)}`));
		return null;
	}
	const specOf = cell.spec_of;
	if (typeof specOf !== "function") {
		warnings.push(warnLine(plugin, "returned an unusable offer", "`spec_of` must be a function that builds the node's text"));
		return null;
	}
	const rawIdentity = cell.identity;
	const identity = typeof rawIdentity === "string" && rawIdentity.trim() !== "" ? rawIdentity.trim() : plugin;
	const note = cell.note === void 0 || cell.note === null ? "" : cell.note;
	if (typeof note !== "string") {
		warnings.push(warnLine(plugin, "returned an unusable offer", `\`note\` must be a string, got ${JSON.stringify(note)}`));
		return null;
	}
	const why = cell.why === void 0 || cell.why === null ? "" : cell.why;
	if (typeof why !== "string") {
		warnings.push(warnLine(plugin, "returned an unusable offer", `\`why\` must be a string, got ${JSON.stringify(why)}`));
		return null;
	}
	return {
		plugin,
		title,
		identity,
		specOf,
		note,
		why
	};
}
function describe$1(value) {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	return typeof value;
}
/**
* The names that may act this round: the usable plugins, worked out once per round. A caller that hands in
* its assembly shares one answer for the whole round (the same picture its own folder scan gave); without
* one, this answers from the folders in hand, once per call.
*/
async function availableNames(folders, assembly) {
	if (assembly !== void 0) return new Set((await assembly.available()).map((folder) => folder.name));
	return new Set(folders.filter((folder) => usable(folder)).map((folder) => folder.name));
}
/**
* The entry the two questions share: filter plugins by timing and action, ask the dependencies and then
* the switch, get the implementation, call the door, and leave one line per failure.
*
* A rehearsal (`preview`) asks the door's own preview instead (`offer_preview` / `check_preview`). A plugin that
* declares a timing but ships no preview is skipped for this round with one WARNING: it still runs at the real
* timing, and the rehearsal says out loud which plugin it could not picture.
*/
async function askDoors(timing, action, ctx, folders, warnings, preview, available) {
	const answers = [];
	const door = doorOf(action, preview);
	const byName = new Map(folders.map((folder) => [folder.name, folder]));
	for (const folder of folders) {
		const decl = folder.decl;
		if (decl === null || !available.has(folder.name)) continue;
		const record = decl;
		if (record.timing !== timing || record.action !== action) continue;
		if (!await dependenciesHold(folder, byName, ctx, warnings)) continue;
		if (!await enabled(folder, ctx, warnings)) continue;
		const impl = await implOf(folder);
		if (impl === null) continue;
		const call = impl[door];
		if (typeof call !== "function") {
			warnings.push(doorWarningLine(folder.name, noDoor(door, action, preview, folder.name)));
			continue;
		}
		try {
			answers.push({
				folder,
				answer: await call(ctx)
			});
		} catch (error) {
			warnings.push(warnLine(folder.name, "failed", error));
		}
	}
	return answers;
}
/** The insertions every plugin wants at this timing, in registry order; the shape was checked here and the graph edit is landed by the caller. */
async function collectOffers(timing, ctx, folders, warnings, preview = false, assembly) {
	const offers = [];
	const answers = await askDoors(timing, "insert", ctx, folders, warnings, preview, await availableNames(folders, assembly));
	for (const { folder, answer } of answers) {
		if (noneThisRound(answer)) continue;
		const normalized = normalizeOffer(folder.name, answer, warnings);
		if (normalized !== null) offers.push(normalized);
	}
	return offers;
}
/** One reason sentence per plugin saying "not now"; an empty table is the green light. The gates combine with "and": any one saying no means no. */
async function collectGates(timing, ctx, folders, warnings, preview = false, assembly) {
	const reasons = [];
	const answers = await askDoors(timing, "block", ctx, folders, warnings, preview, await availableNames(folders, assembly));
	for (const { folder, answer } of answers) {
		if (noneThisRound(answer)) continue;
		if (typeof answer !== "string") {
			warnings.push(warnLine(folder.name, "returned an unusable reason", `a reason is prose, got ${describe$1(answer)}`));
			continue;
		}
		reasons.push(answer);
	}
	return reasons;
}
// src/plugins/assembly.ts
/** Assemble the plugin directory of one project (or of one named plugin directory) for one use. */
function pluginAssemblyOf(root, pluginsDir, coreWords, disabledPlugins) {
	let scan = null;
	const scanned = () => {
		if (scan === null) scan = loadPlugins(pluginsDirOf(root, pluginsDir), disabledPlugins);
		return scan;
	};
	const memo = (read) => {
		let held = null;
		return () => {
			if (held === null) held = scanned().then((loaded) => read(loaded.folders));
			return held;
		};
	};
	return {
		async folders() {
			return (await scanned()).folders;
		},
		async scanProblems() {
			return (await scanned()).problems;
		},
		knobs: memo((folders) => declaredKnobSpecs(folders)),
		readings: memo((folders) => readingsOf(folders)),
		declaredReadings: memo((folders) => declaredReadingKeys(folders)),
		routable: memo((folders) => routableCommands(folders, requiredCoreWords("pluginAssemblyOf", coreWords))),
		available: memo((folders) => folders.filter((folder) => usable(folder)))
	};
}
// src/slot-store.ts
/**
* Record one slot: the ledger lock held through the whole read → count+1 → atomic write, the
* previous slot's own parse judging what it reads (a shape that is not this record's is no
* previous), the caller's construction building the record that lands and is handed back.
*/
async function recordSlot(paths, file, parse, construct) {
	return withLedgerLock(paths, async () => {
		let previousCount = 0;
		try {
			const read = await readJsonFile(file);
			const existing = read.kind === "present" ? parse(read.value) : null;
			if (existing !== null) previousCount = existing.count;
		} catch {}
		const next = construct(previousCount);
		await atomicWriteJson(file, next, jsonOptionsForRecord(file));
		return next;
	});
}
/**
* Clear one slot. Fast-paths when no slot exists so a clean round takes no ledger lock, and the
* removal under the lock is the foundation's own removal protocol (see the module head).
*/
async function clearSlot(paths, file) {
	if (!isFileThere(file)) return;
	await withLedgerLock(paths, async () => {
		await unlinkWithRetry(file);
	});
}
/**
* Read every valid slot under one directory, in name order, keyed by the file name with its
* suffix cut (the slot's key). Missing directories read as empty; corrupted individual files are
* skipped silently. The parse takes the key beside the raw value — a store that binds a slot to
* its own name (the relay faults' per-node binding) checks it there.
*/
async function readSlotDir(dir, suffix, parse) {
	let entries;
	try {
		entries = await readdir(dir);
	} catch {
		return [];
	}
	const out = [];
	for (const name of entries.sort()) {
		if (!name.endsWith(suffix)) continue;
		const key = name.slice(0, -suffix.length);
		if (key === "") continue;
		try {
			const read = await readJsonFile(join(dir, name));
			const parsed = read.kind === "present" ? parse(read.value, key) : null;
			if (parsed !== null) out.push(parsed);
		} catch {}
	}
	return out;
}
// src/relay-faults.ts
const FAULT_VERSION = 1;
const FAULT_SUFFIX = ".json";
/** The hard ceiling of one relay-fault `detail` line: beyond this the account is cut, not kept. */
const RELAY_FAULT_DETAIL_LIMIT = 240;
/**
* The one shape a `detail` lands in: flattened to a single line — every newline, control
* character or whitespace run collapsed to one space — then hard-truncated to the limit.
*/
function flattenRelayFaultDetail(detail) {
	const flat = detail.replace(/[\p{C}\s]+/gu, " ").trim();
	const chars = Array.from(flat);
	return chars.length > 240 ? chars.slice(0, 240).join("") : flat;
}
function parseFault(raw, expectedNode) {
	if (!isJsonObject(raw)) return null;
	const record = raw;
	if (record.v !== FAULT_VERSION) return null;
	const node = record.node;
	const cycle = record.cycle;
	const code = record.code;
	const source = record.source;
	const at = record.at;
	if (typeof node !== "string" || node === "") return null;
	if (expectedNode !== void 0 && node !== expectedNode) return null;
	if (typeof cycle !== "string" || cycle === "") return null;
	if (typeof code !== "string" || code === "") return null;
	if (typeof source !== "string" || source === "") return null;
	if (typeof at !== "string" || at === "") return null;
	const count = typeof record.count === "number" && Number.isInteger(record.count) && record.count > 0 ? record.count : 1;
	return {
		v: FAULT_VERSION,
		node,
		cycle,
		code,
		...typeof record.detail === "string" && record.detail !== "" ? { detail: record.detail } : {},
		source,
		...typeof record.host === "string" && record.host !== "" ? { host: record.host } : {},
		count,
		at
	};
}
/**
* Overwrite the node's single relay-fault slot with the latest failure, incrementing `count`.
* The ledger lock, the counter read and the atomic landing are the slot store's one protocol.
*/
async function recordRelayFault(projectRoot, input) {
	const paths = recordPaths(projectRoot);
	const file = relayFaultPath(paths, input.node);
	const detail = input.detail === void 0 ? void 0 : flattenRelayFaultDetail(input.detail);
	return recordSlot(paths, file, (raw) => parseFault(raw, input.node), (previousCount) => ({
		v: FAULT_VERSION,
		node: input.node,
		cycle: input.cycle,
		code: input.code,
		...detail === void 0 || detail === "" ? {} : { detail },
		source: input.source,
		...input.host !== void 0 && input.host !== "" ? { host: input.host } : {},
		count: previousCount + 1,
		at: nowSeconds()
	}));
}
/**
* Wash out the node's relay-fault slot once a dispatch succeeds or the node settles. Fast-paths
* when no fault file exists so normal dispatches take no ledger lock; the removal is the slot
* store's clear (the foundation's `unlinkWithRetry` under the ledger lock).
*/
async function clearRelayFault(projectRoot, nodeId) {
	const paths = recordPaths(projectRoot);
	await clearSlot(paths, relayFaultPath(paths, nodeId));
}
/**
* The wash a success rides, in its never-failing spelling: a clear the disk refuses (a brief
* Windows standoff past the retry cadence) folds into one WARNING line on the warnings the caller
* is already carrying — the slot is machine-local observability beside the receipt or the settled
* record, never a failure of the call that succeeded, and the next clean trigger of the same node
* washes it. The one construction behind the dispatch's wash and the settle's, so a wording change
* lands once.
*/
async function washRelayFault(root, nodeId, warnings) {
	try {
		await clearRelayFault(root, nodeId);
	} catch (error) {
		warnings.push(`WARNING: relay fault clear for ${short$1(nodeId)} failed: ${messageOf(error)}`);
	}
}
/**
* Read every valid relay-fault file under `<record>/meta/relay-faults/`, keyed by node id.
* Missing directories or corrupted individual files are skipped silently.
*/
async function readRelayFaults(projectRoot) {
	const faults = await readSlotDir(recordPaths(projectRoot).relayFaultsDir, FAULT_SUFFIX, parseFault);
	const out = {};
	for (const fault of faults) out[fault.node] = fault;
	return out;
}
// src/words/table.ts
/**
* The words table: one row per word, and every cell states that word's shape -- the usage line's
* required / repeated / exclusive shapes, the two section listings, each option's invocation and its
* help. The parser, the help printer and the router all read this one table, so a word cannot be
* routable and unprintable at the same time.
*
* Frozen: edit a row only together with the surface it describes. This is the one copy: the
* transport layer in front of the engine reads it from here.
*/
const TOP = {
	"prog": "superworker",
	"verbs": [
		"init",
		"register",
		"migrate",
		"plan",
		"hold",
		"settle",
		"advance",
		"dispatch",
		"clean-temp",
		"handoff",
		"hosts",
		"merge-ledger"
	],
	"groups": [
		"cycle",
		"dag",
		"config",
		"roster",
		"session"
	]
};
const COMMANDS = {
	"init": {
		"word": "init",
		"prog": "init",
		"summary": "put the ledger in place (run once per project)",
		"description": "Write `.superworker/.gitignore`, `.superworker/.gitattributes`, `.superworker/AGENTS.md` and `.superworker/config.json` (the last only when absent), and write one line into the repository's `info/exclude` -- a per-clone file, so no teammate ever sees a line about a directory that does not exist for them -- so the records never enter the project repository. A `config.json` this run lays down carries the workspace's starter preset fields explicitly (`--preset code|general`; default: the machine's `starter_preset` setting, factory `general`), so the project is decoupled from the global starter preset from birth and later switching it never reaches back into this project. `--no-own-repo` leaves `.superworker/` as plain ignored files; otherwise it gets a repository of its own. A record directory the project's git tracks is an error, not a mode: taking records back out of a repository's history is a person's decision, and the error says to consult an agent. Idempotent: re-running it never does anything twice, and an existing `config.json` is never overwritten.",
		"positionals": [],
		"options": [
			{ "flags": ["--project"] },
			{
				"flags": ["--own-repo"],
				"help": "Give `.superworker/` a repository of its own (the default)"
			},
			{
				"flags": ["--no-own-repo"],
				"help": "Leave `.superworker/` as plain ignored files"
			},
			{
				"flags": ["--preset"],
				"metavar": "PRESET",
				"choices": [...STARTER_PRESET_NAMES],
				"help": "Which starter preset a fresh config.json carries: the code-engineering starter (`code`) or the general one (`general`). Default: the machine's `starter_preset` setting (factory `general`); an existing config.json is never overwritten"
			}
		]
	},
	"register": {
		"word": "register",
		"prog": "register",
		"summary": "write the ledger's git merge driver into this project",
		"description": "Set `merge.superworker.name` and `merge.superworker.driver` in the project's git config. `init` already does this as part of its one setup act; the verb is here so a project can be brought forward, or a moved checkout re-pointed, without re-running setup. `register` calls exactly this.",
		"positionals": [],
		"options": [{ "flags": ["--project"] }]
	},
	"migrate": {
		"word": "migrate",
		"prog": "migrate",
		"summary": "move a 0.1.x workspace's records into `.superworker/`",
		"description": "Move this workspace's records from the old record directory into `.superworker/`, and nothing else: the directory is renamed, the repository's ignore line switches to the new name, the record directory's `.gitattributes` is brought to the current driver, the driver is re-registered in git's config, the machine layer's settings are copied to the new home (never moved; a file already there is kept), and the issue pool's `plan_path` values follow the directory -- handed to the pool's own writer, which repoints them under the pool's lock (the engine reads no byte of the pool; the report says how many were still naming the old directory and how many were repointed). A workspace that cannot be moved is refused with the reason and nothing is written -- the refusals read the same preconditions `doctor` grades its cells by, and each one says to consult an agent rather than edit anything by hand. With no generation named, the known generations are printed and nothing happens; with an unknown one, the call is refused and the known ones listed. Idempotent: a workspace that has already been migrated is empty work.",
		"positionals": [{
			"name": "generation",
			"metavar": "GENERATION",
			"required": false,
			"help": "Which generation of records this workspace holds: `0.1.0` labels the records 0.1.x wrote. With none named, the known generations are printed and nothing is done"
		}],
		"options": [{ "flags": ["--project"] }, { "flags": ["--json"] }]
	},
	"plan": {
		"word": "plan",
		"prog": "plan",
		"summary": "read what the next step is, and write nothing",
		"description": "Read-only: what the next step is, writing not one byte. The answer is one action -- `dispatch` (a node is claimed: send it out, and it lands the cell's material when the claim left none), `open_node` (the line holds no node: the head of the ranking is what a claim would pick -- `hold` names it), `stop_pipeline` (nothing left, or the line was stopped), `wait` (a ticket is owed or a session is already out: read `note` / `close_with`, never poll), `ask_user`, `no_cycle` -- plus the cells a reader acts on. `--after <node>` asks the closing question instead: that node's ticket is on disk, and settling it, where would the line go. Carrying any of it out is `dispatch` (the single op) or `advance` (claim, material and session in one word).",
		"positionals": [],
		"options": [
			{
				"flags": ["-h", "--help"],
				"help": "Print `plan`'s help (the tail carries the full set of actions)"
			},
			{
				"flags": ["--cycle"],
				"metavar": "CYCLE",
				"help": "Cycle id (default: the single running cycle)"
			},
			{ "flags": ["--project"] },
			{
				"flags": ["--after"],
				"metavar": "NODE_ID",
				"help": "The closing rehearsal: this node has handed in its ticket, and settling it, where would the line go. Read-only all the same -- the writing half is `settle`"
			},
			{ "flags": ["--json"] }
		],
		"epilog": "the full set of actions `plan` returns (the discriminant is the `action` field):\n  dispatch        a node is claimed -- `dispatch <cycle>` lands its material if the claim left none and opens its session\n  open_node       the line holds no node and the ranking's head is what a claim would pick -- `hold <node>` claims it, then `dispatch <cycle>` opens it\n  stop_pipeline   nothing left to do, the line was stopped, or nothing is left in its picking range -- read `reason`\n  wait            it is not yet time to act -- read `note` / `close_with`, never poll\n  ask_user        the state cannot explain itself -- ask a human\n  no_cycle        there is no line yet -- opening one takes a human's intent\n\nthe standard flow is one word per operation: `plan` reads, `hold` claims, `dispatch` opens; a node's end is `handoff` then `settle`. `advance` is those three moves as one word (claim, material, session) for the host that drives the line by itself.\n\nInvariant: the action is a reading of the records. The words that write are `settle`, `hold`, `dispatch` and `advance`."
	},
	"hold": {
		"word": "hold",
		"prog": "hold",
		"summary": "put the named nodes in this line's hand (the claim)",
		"description": "Put nodes into this line's hand: the claim that makes `dispatch` send them out. One node belongs to one line at a time -- a node another line holds stops the whole call before one byte is written. It writes the line's `holding` and nothing else: no material, no session, no path step. The line is named with `--cycle`; without it the single running line is taken.",
		"positionals": [{
			"name": "node",
			"metavar": "node",
			"required": true,
			"nargs": "+"
		}],
		"options": [
			{
				"flags": ["-h", "--help"],
				"help": "Print `hold`'s help"
			},
			{
				"flags": ["--cycle"],
				"metavar": "CYCLE",
				"help": "Cycle id (default: the single running cycle)"
			},
			{ "flags": ["--project"] }
		],
		"epilog": "the claim step of the standard flow: `plan` names the head of the ranking, `hold <node>` puts it in the line's hand, `dispatch <cycle>` lands its material and opens its session. Several ids in one line are one write, all or none. An id already in that hand is not an error (nothing is written twice); an id another line holds is refused with nothing written."
	},
	"settle": {
		"word": "settle",
		"prog": "settle",
		"summary": "record one node's end: the verdict, the graph mark, the close-time seam",
		"description": "Record one node's end: read its handoff ticket, put the verdict into the line's `path`, lay the claim down, mark the graph node `completed` / `shelved`, and run the close-time plugin seam (an offer may put a node into the graph, wired in front of the node this close would have opened next). It claims nothing, lands no prompt, opens no session and stops no line -- the next claim is `hold`'s, the session is `dispatch`'s, and the plan printed underneath says who they touch. A missing ticket, or one still `pending`, is refused with nothing written. `--dry-run` is the same gates and criteria with the effect shaped away: it reports the step, the graph mark and what the seam would insert, and writes not one byte (a plugin that ships no close preview is skipped, with one WARNING line).",
		"positionals": [{
			"name": "node",
			"metavar": "NODE",
			"required": true,
			"help": "The node whose ticket is on disk. The line holding it is read off the claim table unless --cycle names one"
		}],
		"options": [
			{
				"flags": ["--cycle"],
				"metavar": "CYCLE",
				"help": "Cycle id (default: the line holding the node)"
			},
			{ "flags": ["--project"] },
			{
				"flags": ["--dry-run"],
				"help": "Rehearse it: the path step, the graph mark and the close-time seam, with not one byte written"
			},
			{ "flags": ["--json"] }
		],
		"epilog": "settle is the write half of a worker's close, and the whole of it: the line's hand does not move. To name the next node: `hold <node> --cycle <cycle>`. To read what happens next without doing it: `plan --after <node>`; to read what this settle itself would write, `--dry-run`."
	},
	"advance": {
		"word": "advance",
		"prog": "advance",
		"summary": "carry the line one step: claim the free slots and open their sessions",
		"description": "The composed word, and nothing new: claim the nodes the line has free slots for (the head of the graph's ranking, as many as `parallel` allows), land each one's prompt and run doc, then open one session per cell in hand. Every move in it is a word of its own (`hold`, `dispatch`), so the same work can always be done one reading at a time. It settles nothing -- a node whose work ended is recorded by `settle` -- and it never moves a node's status.",
		"positionals": [],
		"options": [
			{
				"flags": ["--cycle"],
				"metavar": "CYCLE",
				"help": "Cycle id (default: the single running cycle)"
			},
			{ "flags": ["--project"] },
			{
				"flags": ["--model"],
				"metavar": "ROUTE",
				"help": "The model route these sessions open with (`provider/model`). Default: the line's own `model` policy, then the machine's `DSH_CONDUCT_MODEL`, then the host's default."
			},
			{ "flags": ["--json"] }
		],
		"epilog": "the composed step: claim (`hold`), material (the dispatch preparation) and session (`dispatch`), in that order, for whatever the plan says. It is never required -- `plan` -> `hold` -> `dispatch` is the same work with a reading between the moves -- and it is what the host runs when it drives a line with nobody in between."
	},
	"dispatch": {
		"word": "dispatch",
		"prog": "dispatch",
		"summary": "start the session for the nodes the cycle holds",
		"description": "Open the sessions of the nodes this cycle holds, and nothing else: land each cell's material when it is not on disk yet (the prompt at .superworker/meta/launch/<cycle>/<node>/prompt.txt, the run doc), hand it to the executor, and stamp the cell `started`. It never claims a node -- that is `hold` -- and it never settles one; that makes \"commit and push first, then open the next session\" expressible as two commands. `--dry-run` is the same gates with the effect shaped away: it reports the cells it would hand over, where each material stands, the model route, and the lines a dispatch-time gate would refuse with -- writing nothing, claiming nothing and opening nothing (so a process without an opener can rehearse too). DSH_CONDUCT_SPAWN_DRY_RUN=1 is the machine-wide drill of the same call: it goes through the executor, which answers it without opening a session.",
		"positionals": [{
			"name": "id",
			"metavar": "id",
			"required": true,
			"help": "Cycle id"
		}],
		"options": [
			{ "flags": ["--project"] },
			{ "flags": ["--json"] },
			{
				"flags": ["--dry-run"],
				"help": "Rehearse it: the cells, their material and route, and the lines a dispatch-time gate would refuse with -- nothing written, nothing claimed, no session opened"
			},
			{
				"flags": ["--model"],
				"metavar": "ROUTE",
				"help": "The model route this session opens with (`provider/model`). Default: the line's own `model` policy, then the machine's `DSH_CONDUCT_MODEL`, then the host's default."
			}
		]
	},
	"clean-temp": {
		"word": "clean-temp",
		"prog": "clean-temp",
		"summary": "list (or remove) every node's temp/ directory",
		"description": null,
		"positionals": [],
		"options": [
			{ "flags": ["--project"] },
			{
				"flags": ["--node"],
				"metavar": "NODE",
				"help": "Only this node id (prefix is enough)"
			},
			{
				"flags": ["--yes"],
				"help": "Actually delete; without it, only list"
			},
			{
				"flags": ["--force"],
				"help": "Also clear a node a cycle is holding right now (its session is gone and the claim was never released)"
			}
		]
	},
	"handoff": {
		"word": "handoff",
		"prog": "handoff",
		"summary": "a worker's own closing call for the line it just ran",
		"description": "Write one node's signal and hand the baton on (one command for a worker).",
		"positionals": [
			{
				"name": "cycle",
				"metavar": "cycle",
				"required": true
			},
			{
				"name": "node",
				"metavar": "node",
				"required": false,
				"help": "The DAG node this session was working on"
			},
			{
				"name": "{completed,failed,stopped}",
				"dest": "status",
				"metavar": "{completed,failed,stopped}",
				"required": false,
				"help": "",
				"choices": [
					"completed",
					"failed",
					"stopped"
				]
			}
		],
		"options": [
			{
				"flags": ["-s", "--summary"],
				"metavar": "SUMMARY",
				"help": "One line: what this run did, in the worker's own words"
			},
			{
				"flags": ["-o", "--outputs"],
				"metavar": "OUTPUTS",
				"help": "JSON object of key outputs. `@path` reads it from a file and `-` from the caller's own input source: an inline object keeps its quotes only where the shell leaves them alone, and the Windows `.cmd` shim does not"
			},
			{
				"flags": ["--form"],
				"help": "Print the ticket shape this line asks for, and stop (writes nothing)"
			},
			{
				"flags": ["--project"],
				"help": "Project root (default: cwd)"
			}
		]
	},
	"doctor": {
		"word": "doctor",
		"prog": "doctor",
		"description": "Read the health of this tree and this project, cell by cell.",
		"options": [{
			"flags": ["--fix"],
			"help": "run `init` once afterwards, to fill in the layout files a red cell named"
		}]
	},
	"version": {
		"word": "version",
		"prog": "version",
		"description": "Print which package this is, its version, and the directory it was read from.",
		"options": []
	},
	"hosts": {
		"word": "hosts",
		"prog": "hosts",
		"summary": "list online local hosts and their model format",
		"description": "Probe live local superworker host doors through /health and report each host's name, model format, current default model, capabilities and explicit-model requirement. --models <host> sends GET /models to that one host only and lists its live model routes (degrading to the /health default and format hint when the host lacks /models). Use this before configuring per-node or per-cycle host and model settings.",
		"positionals": [],
		"options": [{ "flags": ["--json"] }, {
			"flags": ["--models"],
			"metavar": "HOST",
			"help": "Fetch the live model list of one named host (targeted GET /models)"
		}]
	},
	"merge-ledger": {
		"word": "merge-ledger",
		"prog": "merge-ledger",
		"summary": "the three-way merge driver git calls",
		"description": "Three-way merge of one superworker ledger file (a git merge driver: %O %A %B [%P]).",
		"positionals": [
			{
				"name": "base",
				"metavar": "base",
				"required": true,
				"help": "git's %O -- the common ancestor"
			},
			{
				"name": "ours",
				"metavar": "ours",
				"required": true,
				"help": "git's %A -- the merged result is written HERE"
			},
			{
				"name": "theirs",
				"metavar": "theirs",
				"required": true,
				"help": "git's %B -- the other branch"
			},
			{
				"name": "path",
				"metavar": "path",
				"required": false,
				"help": "git's %P -- the ledger's path in the repo, which is what names it (under git, %O/%A/%B are temp files)"
			}
		],
		"options": [{
			"flags": ["--dry-run"],
			"help": "Print the decisions and write nothing"
		}]
	}
};
const GROUPS = {
	"cycle": {
		"word": "cycle",
		"prog": "cycle",
		"summary": "one line of work",
		"description": "A cycle is one line of work over an explicitly colored subgraph: the nodes it owns live in its `nodes` set, it schedules only inside that set by DAG dependency order, and it records each step it walks. This group owns the line itself -- its identity, its policies, and the path it has walked. Which nodes it holds is the `hold` word's business; which nodes it owns is `cycle add` and `dag add --cycle`.",
		"dest": "cycle_command",
		"commands": [
			{
				"word": "create",
				"prog": "cycle create",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}],
				"options": [{
					"flags": ["--title"],
					"metavar": "TITLE",
					"help": "Cycle title (auto-generated if omitted)"
				}],
				"group": "cycle",
				"summary": "Create a new cycle (an empty subgraph; color work in with cycle add / dag add --cycle)"
			},
			{
				"word": "start",
				"prog": "cycle start",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}],
				"options": [
					{
						"flags": ["--title"],
						"metavar": "TITLE",
						"help": "The user's words, verbatim"
					},
					{
						"flags": ["--nodes"],
						"metavar": "NODES",
						"help": "Comma-separated node ids to color into this line at birth (the line's first subgraph); the ready ones are pinned as the opening cells. Required -- a start pins, and nothing to pin refuses"
					},
					{
						"flags": ["--parallel"],
						"metavar": "PARALLEL",
						"help": "How many nodes this line holds and runs at once: pin that many of the ready set right here, and write it down as the line's `parallel` knob (the line layer; `config set parallel <n> --cycle <id>` writes the same slot). A positive integer, or `off` to leave the slot unset -- then the chain answers: the project layer, the machine layer, and the factory 1 underneath"
					}
				],
				"group": "cycle",
				"summary": "Create a cycle, color its opening nodes in, and pin the ready ones (one command for the launcher). Also writes the default-line pointer"
			},
			{
				"word": "add",
				"prog": "cycle add",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true,
					"help": "Cycle id"
				}, {
					"name": "node",
					"metavar": "node",
					"required": true,
					"nargs": "+",
					"help": "Node id(s) to color into this line's subgraph"
				}],
				"options": [],
				"group": "cycle",
				"summary": "Color nodes into a cycle's subgraph (the way an `unassigned` node is taken in; coloring into an archived cycle is the explicit un-archive)"
			},
			{
				"word": "pause",
				"prog": "cycle pause",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}],
				"options": [],
				"group": "cycle",
				"summary": "Pause a line: it claims and opens nothing new until cycle resume (what it holds keeps settling)"
			},
			{
				"word": "resume",
				"prog": "cycle resume",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}],
				"options": [],
				"group": "cycle",
				"summary": "Take a paused line off its pause bit"
			},
			{
				"word": "rename",
				"prog": "cycle rename",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}],
				"options": [{
					"flags": ["--title"],
					"metavar": "TITLE",
					"required": true,
					"help": "New title"
				}],
				"group": "cycle",
				"summary": "Rename an existing cycle"
			},
			{
				"word": "list",
				"prog": "cycle list",
				"description": null,
				"positionals": [],
				"options": [],
				"group": "cycle",
				"summary": "Show all cycles (state.json)"
			},
			{
				"word": "current",
				"prog": "cycle current",
				"description": null,
				"positionals": [],
				"options": [],
				"group": "cycle",
				"summary": "Show cycles currently running or waiting on a human gate"
			},
			{
				"word": "show",
				"prog": "cycle show",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}, {
					"name": "node",
					"metavar": "node",
					"required": true
				}],
				"options": [],
				"group": "cycle",
				"summary": "One node's standing in a cycle: signal + path step"
			},
			{
				"word": "close",
				"prog": "cycle close",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}, {
					"name": "node",
					"metavar": "node",
					"required": true
				}],
				"options": [{
					"flags": ["--result"],
					"metavar": "{completed,failed,stopped}",
					"required": true,
					"choices": [
						"completed",
						"failed",
						"stopped"
					],
					"help": "completed | failed | stopped (what the worker reported)"
				}],
				"group": "cycle",
				"summary": "Record the step on the cycle's path and let the node go"
			},
			{
				"word": "retry",
				"prog": "cycle retry",
				"description": null,
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true
				}, {
					"name": "node",
					"metavar": "node",
					"required": true
				}],
				"options": [{
					"flags": ["--summary"],
					"metavar": "SUMMARY",
					"help": "Why the node was restarted"
				}, {
					"flags": ["--drop"],
					"help": "Leave no ticket at all. A `pending` ticket is a red light: `next` waits on it forever, so dropping it is what lets the retry be dispatched"
				}],
				"group": "cycle",
				"summary": "Take a node signal out of the way (retries): rewrite it as pending, or --drop to leave no ticket at all"
			},
			{
				"word": "rm",
				"prog": "cycle rm",
				"description": "Remove one or more unstarted cycles from `state.json` (all-or-nothing batch). Refuses any cycle holding nodes, carrying walked `path` history, or already `archived`. Colored-but-unstarted nodes return to `unassigned`, `current` is cleared if pointed at a removed cycle, and removed ids may be reused.",
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": true,
					"nargs": "+",
					"help": "Cycle id(s) to remove"
				}],
				"options": [],
				"group": "cycle",
				"summary": "Remove unstarted cycle(s) from state.json"
			},
			{
				"word": "preflight",
				"prog": "cycle preflight",
				"description": "Read-only preflight over all unfinished nodes in a cycle, grouped by effective host. Checks host reachability, workspace registration, execution policy, and obvious config mismatches without starting any session or background probe.",
				"positionals": [{
					"name": "id",
					"metavar": "id",
					"required": false,
					"help": "Cycle id (default: the single running cycle)"
				}],
				"options": [{ "flags": ["--json"] }],
				"group": "cycle",
				"summary": "Read-only preflight over unfinished cycle nodes by effective host"
			}
		]
	},
	"dag": {
		"word": "dag",
		"prog": "dag",
		"summary": "the graph",
		"description": "Manage a dependency graph (DAG) of project ideas/plugins. Prefer targeted queries (`dag search <regex>`, `dag info <id>`, `dag context <id>`) over full `dag list` when the graph is large.",
		"dest": "dag_command",
		"commands": [
			{
				"word": "add",
				"prog": "dag add",
				"description": null,
				"positionals": [{
					"name": "title",
					"metavar": "title",
					"required": false,
					"help": "Node title"
				}],
				"options": [
					{
						"flags": ["--depends-on"],
						"metavar": "DEPENDS_ON",
						"help": "Comma-separated dependency UUIDs"
					},
					{
						"flags": ["--mode"],
						"metavar": "{manual,auto,checkpoint}",
						"choices": [
							"manual",
							"auto",
							"checkpoint"
						],
						"help": "Node execution mode: manual/checkpoint/auto (default: auto). manual = a discussion node, no execute-review- fix loop; checkpoint = the loop runs, then stops for your go-ahead; auto = the loop runs and the line carries on by itself"
					},
					{
						"flags": ["--weight"],
						"metavar": "{light,standard}",
						"choices": ["light", "standard"],
						"help": "Node weight: light/standard (default: standard; the key is written only for light). light = the conductor implements it itself and dispatches review alone; standard = it dispatches Execute as usual"
					},
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Color the fresh node into this cycle's subgraph right at birth (its `nodes` set). With a title: two serial writes, the graph first -- a refused coloring (an unknown cycle id, or the node already belonging to another line) leaves the node on the graph, reading `unassigned`, taken in later with `cycle add`. With `--from-file`: the whole batch, one lock, the graph first, and an unknown cycle id refuses the batch with not one byte written. A node added without the flag stays `unassigned` too: visible in `dag list`, scheduled by nothing"
					},
					{
						"flags": ["--from-file"],
						"metavar": "FILE",
						"help": "Register a batch from a JSON file instead of a title: one node per row. A row may carry a `ref` that this batch's own `depends_on` can name, plus an optional `config` object of node-layer settings (e.g. `{\"host\": \"dsh\", \"model\": \"provider/model\", \"node_review_rounds\": 1}`); the whole batch is one graph write, and any bad row, unknown dependency, invalid config key/value or cycle refuses all of it. `--cycle` colors the whole batch into one line's subgraph (the line is the call's, never a row's cell). Store temporary batch files under `.superworker/meta/batch/` and delete them after running"
					}
				],
				"group": "dag",
				"summary": "Add a new idea node"
			},
			{
				"word": "split",
				"prog": "dag split",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID (the node being replaced)"
				}],
				"options": [{
					"flags": ["--from-file"],
					"metavar": "FILE",
					"help": "The replacement subgraph as a JSON file: one row per node in the same shape `dag add --from-file` takes (a row may carry a `ref` this file's own `depends_on` can name, ids already on the graph for anything else, and an optional `config` object of node-layer settings such as `{\"host\": \"dsh\", \"model\": \"provider/model\", \"node_review_rounds\": 1}`). Only a node that has not started yet can be replaced (todo or shelved, held by no line, walked in no line's path): the rows that wait on no other row of the file inherit the old node's upstreams, the rows nothing in the file waits on take over its downstreams, the rows land with the old node's status, and a line that colored the old node in colors the batch in instead. The node being replaced leaves the graph the way `dag rm` takes a node: its node directory and its `spec.md` (when one was written) are removed with it, and no spec.md is written for the new nodes. One graph write and one line-account write under the one lock; any bad row, unknown dependency, invalid config key/value or cycle refuses the whole call with not one byte written. Store temporary subgraph files under `.superworker/meta/batch/` and delete them after running"
				}],
				"group": "dag",
				"summary": "Replace one not-yet-started node with a subgraph"
			},
			{
				"word": "rm",
				"prog": "dag rm",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [{
					"flags": ["--force"],
					"help": "Force removal even if depended on"
				}],
				"group": "dag",
				"summary": "Remove an idea node"
			},
			{
				"word": "update",
				"prog": "dag update",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [
					{
						"flags": ["--title"],
						"metavar": "TITLE",
						"help": "New title"
					},
					{
						"flags": ["--mode"],
						"metavar": "{auto,checkpoint,manual}",
						"choices": [
							"auto",
							"checkpoint",
							"manual"
						],
						"help": "New execution mode: manual/checkpoint/auto"
					},
					{
						"flags": ["--weight"],
						"metavar": "{light,standard}",
						"choices": ["light", "standard"],
						"help": "New weight: light/standard (standard drops the key)"
					}
				],
				"group": "dag",
				"summary": "Update the title, mode or weight"
			},
			{
				"word": "depend",
				"prog": "dag depend",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID that depends on --on"
				}],
				"options": [{
					"flags": ["--on"],
					"metavar": "ON",
					"required": true,
					"help": "Comma-separated dependency ids: `--on a,b,c` (one batch, one write)"
				}],
				"group": "dag",
				"summary": "Add a dependency edge"
			},
			{
				"word": "undepend",
				"prog": "dag undepend",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}, {
					"name": "dep",
					"metavar": "dep",
					"required": false,
					"help": "Dependency UUID to remove (positional)"
				}],
				"options": [{
					"flags": ["--from"],
					"metavar": "FROM_",
					"help": "Dependency UUID to remove (flag, alternative to positional)"
				}],
				"group": "dag",
				"summary": "Remove a dependency edge"
			},
			{
				"word": "status",
				"prog": "dag status",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}, {
					"name": "{todo,shelved,completed}",
					"dest": "status",
					"metavar": "{todo,shelved,completed}",
					"required": true,
					"help": "New status: todo | shelved | completed. todo = in play, not delivered (a node a cycle is working on is still todo); shelved = out of play, waiting for a human (never ready, never recommended; release with status <uuid> todo); completed = delivered",
					"choices": [
						"todo",
						"shelved",
						"completed"
					]
				}],
				"options": [],
				"group": "dag",
				"summary": "Set node status"
			},
			{
				"word": "approve",
				"prog": "dag approve",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [{
					"flags": ["--at"],
					"metavar": "AT",
					"help": "The moment of the approval (default: now). Written as given, in the record timestamp shape: 2026-10-16T15:13:44.160813Z"
				}],
				"group": "dag",
				"summary": "Record that a human approved one node's delivery"
			},
			{
				"word": "revive",
				"prog": "dag revive",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [],
				"group": "dag",
				"summary": "Put a shelved node back to todo so it can run again"
			},
			{
				"word": "list",
				"prog": "dag list",
				"description": "What is on the graph, one line per node under a status heading: the id a verb takes, the title, and the marks that change what you would do with it — `unassigned` (no line owns this work), `in flight` (a line holds it and its session is out), `light`, `manual`, `checkpoint`. The default listing is the unfinished graph (`todo` and `shelved`, ranked by urgency × importance inside each heading); `completed` nodes are history and stay out of it unless `--all` asks for them, and an explicit `--status` lists whatever it names (`--status completed` is how an unfamiliar UUID in `deps` is checked before it is treated as a dangling ref). `--verbose` is the other answer: the whole structured row per node, dependencies and dependents included, for a caller that means to compute rather than look.",
				"positionals": [],
				"options": [
					{
						"flags": ["--ready"],
						"help": "Only show ready nodes (todo, with every dependency completed)"
					},
					{
						"flags": ["--status"],
						"metavar": "{todo,shelved,completed}",
						"nargs": "*",
						"choices": [
							"todo",
							"shelved",
							"completed"
						],
						"help": "Filter by status(es): --status todo shelved completed"
					},
					{
						"flags": ["--all", "-a"],
						"help": "Include `completed` nodes; without it the listing is the unfinished graph (`todo`, `shelved`). An explicit `--status` outranks this flag and the default"
					},
					{
						"flags": ["--verbose", "-v"],
						"help": "The whole structured row per node, dependencies and dependents included, instead of the thin lines"
					},
					{
						"flags": ["--limit", "-n"],
						"metavar": "LIMIT",
						"help": "Max items to output (0 = unlimited)"
					}
				],
				"group": "dag",
				"summary": "List the graph as thin lines under status headings"
			},
			{
				"word": "info",
				"prog": "dag info",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [{
					"flags": ["--verbose"],
					"help": "Extended fields"
				}],
				"group": "dag",
				"summary": "Show node details"
			},
			{
				"word": "context",
				"prog": "dag context",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [],
				"group": "dag",
				"summary": "Show full upstream/downstream context of a node"
			},
			{
				"word": "search",
				"prog": "dag search",
				"description": "Two tiers. The default tier matches the title only, in memory: nothing under the node directories is opened, so no spec.md is read. `--verbose` is the deep tier: each candidate's spec.md is read too, every hit says which cell matched (`match: 'title'` / `match: 'spec'`), and a body hit carries a short excerpt around the match — not the whole spec, reading it in full is `dag open`'s business. A candidate whose spec.md is not written yet is skipped in the deep tier, not an error. Both tiers answer in the graph's own order, with the same limit.",
				"positionals": [{
					"name": "query",
					"metavar": "query",
					"required": true,
					"help": "Regex pattern (case-insensitive). Always quote: search 'IYL|loading'"
				}],
				"options": [
					{
						"flags": ["--limit", "-n"],
						"metavar": "LIMIT",
						"help": "Max results (0 = unlimited)"
					},
					{
						"flags": ["--verbose"],
						"help": "Deep tier: also read each candidate's spec.md and match its body; hits say where they matched (title / spec) and body hits carry an excerpt. The default tier matches titles only and opens no file under the node directories"
					},
					{
						"flags": ["--active-only"],
						"help": "Exclude completed nodes from results"
					}
				],
				"group": "dag",
				"summary": "Search nodes by regex; titles by default, spec bodies with --verbose"
			},
			{
				"word": "open",
				"prog": "dag open",
				"description": null,
				"positionals": [{
					"name": "uuid",
					"metavar": "uuid",
					"required": true,
					"help": "Node UUID"
				}],
				"options": [],
				"group": "dag",
				"summary": "Print absolute spec.md path"
			},
			{
				"word": "validate",
				"prog": "dag validate",
				"description": null,
				"positionals": [],
				"options": [],
				"group": "dag",
				"summary": "Validate graph integrity"
			},
			{
				"word": "help",
				"prog": "dag help",
				"description": null,
				"positionals": [],
				"options": [],
				"group": "dag",
				"summary": "Show the full usage reference"
			}
		]
	},
	"config": {
		"word": "config",
		"prog": "config",
		"summary": "this machine's and this project's settings",
		"description": "Every setting is a knob with a kind, and one chain: this node -> this line -> this project -> this machine -> factory default. Narrower layers cover wider ones, and the same name may be stated on several layers at once: the resolution is deterministic, and `list` says which layer each value in force came from -- one layer word for a scalar, and one per host for the one host-keyed kind (`model`), because its entries can come from different layers at once; `describe <key>` says the same for one knob, and `get` prints the value alone. The table is the built-in settings plus every knob the installed plugins declare -- `list` prints it as one JSON document, and a name nobody declares is refused. Not every knob takes every layer: `max_agents` takes the two wide layers (`project`, `global`); `starter_preset` takes `global` alone; `when_shelved`, `parallel`, and `worktree_mode` take `cycle`, `project`, `global`; `node_review_rounds` and `on_review_limit` take all four (`node`, `cycle`, `project`, `global`); `model` takes all four (`node`, `cycle`, `project`, `global` -- unset everywhere follows the host's own default); `host` takes only the two narrow layers (`--node <id>`, `--cycle <id>`). A plugin's knob takes all four by default unless its declaration narrows it. The `model` cell is a bound selection per host: the route, with an optional thinking effort beside it (`{\"dsh\": {\"model\": \"provider/model\", \"effort\": \"high\"}}` -- `config set model <route> --host dsh --effort high` writes the same thing, and a bare route string reads as the model at its default effort). The effort is bound to its model: restating a host's model without an effort resets that host to the new model's default effort, and an effort without a model is refused -- switching models never silently carries an old effort across. The two file layers are `~/.superworker/config.json` (global: travels with the person and the machine, never generated for you) and `<project>/.superworker/config.json` (travels with the project; `init` lands the starter preset's fields there); the two narrow ones ride on the cycle record and on one node's own `config.json`. `set` stores a value and `unset` drops that one layer's entry -- a switch is turned off by setting `off`, while dropping its entry is `unset`; for a number / integer / word whose vocabulary excludes `off`, `off` is not a value, and `unset` is the only way off. `set` / `unset` write exactly one layer: the project layer unless --global / --cycle / --node says otherwise.",
		"dest": "config_command",
		"commands": [
			{
				"word": "list",
				"prog": "config list",
				"description": null,
				"positionals": [],
				"options": [
					{ "flags": ["--project"] },
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Read this line's layer too (a cycle id): what that line sees, its own policies included"
					},
					{
						"flags": ["--node"],
						"metavar": "NODE",
						"help": "Read this node's layer too (a node id): what that node's run sees"
					},
					{
						"flags": ["--global"],
						"help": "Read the machine layer alone (~/.superworker/config.json): the person's own default, before any project states anything"
					}
				],
				"group": "config",
				"summary": "Every knob's effective value and its source, as one JSON document"
			},
			{
				"word": "get",
				"prog": "config get",
				"description": null,
				"positionals": [{
					"name": "key",
					"dest": "key",
					"required": true,
					"help": ""
				}],
				"options": [
					{ "flags": ["--project"] },
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Read this line's layer too (a cycle id)"
					},
					{
						"flags": ["--node"],
						"metavar": "NODE",
						"help": "Read this node's layer too (a node id)"
					},
					{
						"flags": ["--host"],
						"metavar": "HOST",
						"help": "For a host-keyed knob (`model`), resolve the route this host would open on; without it the whole map prints"
					},
					{
						"flags": ["--global"],
						"help": "Read the machine layer alone (~/.superworker/config.json)"
					}
				],
				"group": "config",
				"summary": "Print one effective value, and nothing else"
			},
			{
				"word": "set",
				"prog": "config set",
				"description": "Write one value into exactly one layer: the project layer by default, or --global / --cycle <id> / --node <id>. The `key` choices shown here reflect that target layer -- narrow-only knobs such as `host` require `--node <id>` or `--cycle <id>`, and global-only knobs such as `starter_preset` require `--global`.",
				"positionals": [{
					"name": "key",
					"dest": "key",
					"required": true,
					"help": ""
				}, {
					"name": "value",
					"metavar": "value",
					"required": true
				}],
				"options": [
					{
						"flags": ["--global"],
						"help": "Write the global layer (~/.superworker/config.json) instead of the project one"
					},
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Write this line's layer instead (a cycle id): the value rides on the cycle record, whose one writer takes it"
					},
					{
						"flags": ["--node"],
						"metavar": "NODE",
						"help": "Write this node's layer instead (a node id): `.superworker/nodes/<id>/config.json`"
					},
					{
						"flags": ["--host"],
						"metavar": "HOST",
						"help": "For a host-keyed knob (`model`), which host's entry this value states: the other hosts' entries are kept. Default: the harness running this command"
					},
					{
						"flags": ["--effort"],
						"metavar": "EFFORT",
						"help": "For a host-keyed knob (`model`), the thinking effort bound to the model just named (a host's own reasoning-level word): it lands beside that model and never without one. Refused on a scalar knob, a whole-map value, and every verb but `set`"
					},
					{ "flags": ["--project"] }
				],
				"exclusive": [[
					"--global",
					"--cycle",
					"--node"
				]],
				"group": "config",
				"summary": "Write one value into exactly one layer (the project layer by default)"
			},
			{
				"word": "describe",
				"prog": "config describe",
				"description": "One scope's knobs in force, and the guides that hold here. With no keys: every knob active in the named scope -- its kind and legal values, factory default, accepted layers, and the value in force with the layer it came from. A knob's one-line meaning is the half a caller asking for a value already has (the skill that sent the read carries it), so the default answer leaves it out and `--verbose` adds it back, with the summaries beside the guides. Dormant knobs stay out of it (a host-disabled plugin's: its knobs are known but dormant, answered by name or listed with --all under the mark, never printed unprompted; a plugin whose `requires` parent is off, so `code = off` hides `test_tier` / `doc_sync`; `on_review_limit` under `node_review_rounds = 0`), while the top switch itself (`code`, `node_review_rounds`, `worktree_mode`) stays listed whatever it reads. Naming keys answers exactly those, and every knob the named scope's chain carries can be named -- `--node` takes all four layers, `--cycle` three, a wide read the two the write verbs reach; an unknown key is refused, and a named key dormant here prints marked `(inactive: ...)` -- a host-disabled plugin's knob answers the same way, the reason naming the disabled plugin. `--all` lists every known knob. The `guides:` block at the end names the absolute paths of the guides in force for the session reading them (a role card declared for a subagent is not among them); none in force, no block.",
				"positionals": [{
					"name": "key",
					"dest": "key",
					"required": false,
					"nargs": "*",
					"help": "The knob(s) to describe; unknown names are refused"
				}],
				"options": [
					{ "flags": ["--project"] },
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Read this line's layer too (a cycle id): what that line sees, its own policies included"
					},
					{
						"flags": ["--node"],
						"metavar": "NODE",
						"help": "Read this node's layer too (a node id): what that node's run sees"
					},
					{
						"flags": ["--global"],
						"help": "Read the machine layer alone (~/.superworker/config.json): the person's own default, before any project states anything"
					},
					{
						"flags": ["--all"],
						"help": "List every known knob, the dormant ones marked (inactive: ...)"
					},
					{
						"flags": ["--verbose"],
						"help": "Add each knob's one-line meaning, and the summaries beside the guides"
					}
				],
				"exclusive": [[
					"--global",
					"--cycle",
					"--node"
				]],
				"group": "config",
				"summary": "One scope's knobs in force (type, default, layers, value and source), plus the guides that hold; --verbose adds the meanings"
			},
			{
				"word": "unset",
				"prog": "config unset",
				"description": "Drop one override from exactly one layer: the project layer by default, or --global / --cycle <id> / --node <id>. The `key` choices shown here reflect that target layer -- narrow-only knobs such as `host` require `--node <id>` or `--cycle <id>`, and global-only knobs such as `starter_preset` require `--global`.",
				"positionals": [{
					"name": "key",
					"dest": "key",
					"required": true,
					"help": ""
				}],
				"options": [
					{
						"flags": ["--global"],
						"help": "Drop it from the global layer instead of the project one"
					},
					{
						"flags": ["--cycle"],
						"metavar": "CYCLE",
						"help": "Drop it from this line's layer instead (a cycle id)"
					},
					{
						"flags": ["--node"],
						"metavar": "NODE",
						"help": "Drop it from this node's layer instead (a node id)"
					},
					{
						"flags": ["--host"],
						"metavar": "HOST",
						"help": "For a host-keyed knob (`model`), drop only this host's entry: the other hosts keep the routes they were given"
					},
					{ "flags": ["--project"] }
				],
				"exclusive": [[
					"--global",
					"--cycle",
					"--node"
				]],
				"group": "config",
				"summary": "Drop one override, letting the next wider layer take over again"
			}
		]
	},
	"session": {
		"word": "session",
		"prog": "session",
		"summary": "a node's own conversations, which live on this machine",
		"description": "A session id is machine-local -- a conversation lives on the machine that opened it -- so the ids live in `.superworker/meta/sessions/<node id>.json` instead of on the record: guaranteed dead on another machine, and impossible to tell apart from \"that session was deleted here\". `show` reads one node's note, and `list` reads every note this machine holds (keyed by node id, for a panel).",
		"dest": "session_command",
		"commands": [{
			"word": "show",
			"prog": "session show",
			"description": null,
			"positionals": [{
				"name": "node",
				"metavar": "node",
				"required": true,
				"help": "Node id, or as much of its start as names one node"
			}],
			"options": [{ "flags": ["--json"] }, { "flags": ["--project"] }],
			"group": "session",
			"summary": "One node's note: its discussion, and the sessions that ran it"
		}, {
			"word": "list",
			"prog": "session list",
			"description": null,
			"positionals": [],
			"options": [{ "flags": ["--json"] }, { "flags": ["--project"] }],
			"group": "session",
			"summary": "Every note this machine holds, keyed by node id"
		}]
	},
	"roster": {
		"word": "roster",
		"prog": "roster",
		"summary": "global model routing notes",
		"description": "Manage the machine-level model routing roster (`~/.superworker/roster.json`), shared across hosts. Holds an optional one-line policy and up to 20 `(host, model) -> note` entries (each text single-line, display width <= 200 where CJK/fullwidth=2 and ASCII=1). Edit only when the user explicitly asks to save or update a preference, confirm the exact wording first, and replace whole entries instead of appending.",
		"dest": "roster_command",
		"commands": [
			{
				"word": "list",
				"prog": "roster list",
				"description": null,
				"positionals": [],
				"options": [{ "flags": ["--json"] }],
				"group": "roster",
				"summary": "Print the saved global routing policy and model notes"
			},
			{
				"word": "set",
				"prog": "roster set",
				"description": "Add or replace one `(host, model)` entry whole (never append). Single-line note, display width <= 200 (CJK/fullwidth=2, ASCII=1), max 20 entries. Confirm the exact note with the user before writing.",
				"positionals": [],
				"options": [
					{
						"flags": ["--host"],
						"metavar": "HOST",
						"required": true,
						"help": "Host id (e.g. from `hosts`)"
					},
					{
						"flags": ["--model"],
						"metavar": "MODEL",
						"required": true,
						"help": "Model id (e.g. from `hosts --models <host>`)"
					},
					{
						"flags": ["--note"],
						"metavar": "TEXT",
						"required": true,
						"help": "One-line note replacing any existing text for this `(host, model)`"
					},
					{ "flags": ["--json"] }
				],
				"group": "roster",
				"summary": "Add or replace one `(host, model)` note (whole-entry replace)"
			},
			{
				"word": "rm",
				"prog": "roster rm",
				"description": null,
				"positionals": [],
				"options": [
					{
						"flags": ["--host"],
						"metavar": "HOST",
						"required": true,
						"help": "Host id"
					},
					{
						"flags": ["--model"],
						"metavar": "MODEL",
						"required": true,
						"help": "Model id"
					},
					{ "flags": ["--json"] }
				],
				"group": "roster",
				"summary": "Remove one `(host, model)` entry from the global roster"
			},
			{
				"word": "policy",
				"prog": "roster policy",
				"description": "Read, replace, or clear the optional one-line global routing policy (single-line, display width <= 200). Confirm the exact wording with the user before writing.",
				"positionals": [],
				"options": [
					{
						"flags": ["--text"],
						"metavar": "TEXT",
						"help": "One-line global routing policy (replaces existing policy)"
					},
					{
						"flags": ["--clear"],
						"help": "Clear the global routing policy"
					},
					{ "flags": ["--json"] }
				],
				"group": "roster",
				"summary": "Read, replace, or clear the optional one-line global routing policy"
			}
		]
	}
};
const commandRows = COMMANDS;
const groupRows = GROUPS;
const tableTop = TOP;
/** Every leaf row, keyed the way a line spells it: a top-level verb by its word, a group's verb as `"<group> <verb>"`. */
const everyRow = {
	...commandRows,
	...Object.fromEntries(Object.entries(groupRows).flatMap(([group, row]) => (row.commands ?? []).map((command) => [`${group} ${command.word}`, command])))
};
// src/words/core-words.ts
/**
* The words the core answers itself, worked out from the one word table instead of copied: the verbs
* and group names the table's top carries, the two words about this process (`doctor`, `version`),
* and the help word.
*
* A second copy of this list is how a plugin word the core really answers (`plan`, `cycle`) could
* stay in the routing table while the router's own table answers it first — swallowed in silence,
* never reported by doctor. One reader, one answer.
*
* Only the table's top is read here, never a single row: a row carries prose (descriptions, help), and
* the host build inlines this layer into its own product — the words of the set are wanted, the prose
* of four hundred rows is not.
*/
/** The words about this checkout itself, as the listing prints them: word, its `--help` form, one line of sense. */
const CORE_SELF_VERBS = [[
	"doctor",
	"doctor [--fix]",
	"read the health of this checkout and this project"
], [
	"version",
	"version",
	"print the version and where this checkout lives"
]];
/** The words this layer answers before it consults any table: the listing and the two help flags. */
const CORE_HELP_WORDS = [
	"-h",
	"--help",
	"help"
];
/** The words the core answers itself: the table's verbs and groups, the two words about this process, and the help word. */
const CORE_COMMAND_WORDS = /* @__PURE__ */ new Set([
	...TOP.verbs,
	...TOP.groups,
	...CORE_SELF_VERBS.map(([word]) => word),
	"help"
]);
// src/conductor/warnings.ts
/**
* The exit for WARNING lines on the tolerant path: close / dispatch hang each line a broken plugin
* folds into on the **return value** (a module-level WeakMap, the record object itself keeps every
* byte), and `warningsOf` reads it back out. The frozen surface has no warning channel (the return
* types may not change), and this is the way to get warnings out to the caller without touching the
* types.
*/
const warningsByResult = /* @__PURE__ */ new WeakMap();
function warningsOf(result) {
	return warningsByResult.get(result) ?? [];
}
/** Hang one result's WARNING lines on the returned record (the write side of the WeakMap). */
function setWarnings(result, warnings) {
	warningsByResult.set(result, warnings);
}
// src/plugins/insertion.ts
/** The record base every landing in this layer goes through: the same stateless object `ctx.base` is. */
const BASE = pluginBase();
/**
* The core mechanism that turns an offer into a real node on the graph: set the node up, write its text, wire the
* edges — "the declaration says what it wants, the mechanism says how it lands":
*
* 1. **the uuid**: `ledger.dag.add` mints and returns it in this process (no subprocess printing a uuid back: the
*    dag namespace here is in the same process, and the return value carries the id directly). The node carries
*    the offer's dedupe identity as its `inserted_by` cell — the one marker dedupe reads, one live node per
*    identity;
* 2. **the spec**: the generated text is written into the new node's `spec.md` — the node's session opens much
*    later, and the text lands in the same step as the node;
* 3. **the edges**: `after` (the node being closed) → the new node; and `before` (the node originally picked) is
*    re-hung onto the new node. The old edge of `before` is taken off first (without tearing it the graph would
*    cycle and the graph namespace would refuse), and that is exactly how an insertion voids this close's pick.
*
* **The spec text travels one way**: it is written into the new node's `spec.md` and nowhere else. The node's
* record carries no cell for it, so nothing is handed to the graph namespace beside the title and the identity.
* Coloring the node into its line's subgraph is the caller's step (the cycles namespace owns that record).
*
* The spec.md location is not spelled here: `paths.nodeSpecPath` is the one home of that spelling, so the
* path an offer is told about and the path the text lands on cannot drift apart.
*
* An insertion is a graph edit and nothing more: it opens no session, does not move the line's hand and pins no
* node. Every offer lands on its own and is contained on its own: one exploding offer spends only itself (one
* WARNING line) and the rest still enter the graph.
*/
/** The placeholder in the spec text before the uuid exists. */
const NEW_NODE = "%DUID%";
/**
* The config.json cells one route spells: the host as the plain word, the model as the one-host map
* it was resolved for — the bound entry object when the selection states an effort, the bare route
* string when it does not (the model at its default effort, the shape every older reader takes). A
* cell that resolved to nothing writes nothing — this is the "only a non-empty override lands" half
* of the rule, kept beside the writer so the two cannot drift.
*/
function routeCellsOf(route) {
	if (route === void 0) return {};
	const cells = {};
	if (route.host !== void 0 && route.host !== "") cells["host"] = route.host;
	if (route.model !== void 0 && route.model !== "" && route.modelHost !== void 0 && route.modelHost !== "") cells["model"] = { [route.modelHost]: route.modelEffort === void 0 || route.modelEffort === "" ? route.model : {
		model: route.model,
		effort: route.modelEffort
	} };
	return cells;
}
/**
* The whole landing of one offer: `add` (the text is evaluated first, so a builder that explodes leaves
* nothing behind) → writing spec.md → the edges. `closed` names what the insertion hangs behind: the close
* seam names the one node being closed (with `targetId`, the node this close would have opened next, the
* insertion splices itself in front of it); the drain seam names every sink of the subgraph it re-opens, so
* the landed node reads as the line's downstream rather than a stray nothing owes.
*/
async function applyInsertion(root, dag, offer, closed, targetId, options = {}) {
	const paths = recordPaths(root);
	const described = await offer.specOf(NEW_NODE);
	if (typeof described !== "string") throw new TypeError(`\`spec_of\` must return the node's text as a string, got ${typeof described}`);
	const added = await dag.add({
		title: offer.title,
		inserted_by: offer.identity
	});
	options.onAdded?.(added.id);
	const behind = closed === null ? [] : Array.isArray(closed) ? [...closed] : [closed];
	if (behind.length > 0) await dag.link(added.id, behind);
	if (behind.length === 1 && targetId !== null) {
		await dag.unlink(targetId, behind[0]);
		await dag.link(targetId, added.id);
	}
	const text = await offer.specOf(added.id);
	if (typeof text !== "string") throw new TypeError(`\`spec_of\` must return the node's text as a string, got ${typeof text}`);
	const specPath = nodeSpecPath(paths, added.id);
	await BASE.atomicWrite(specPath, recordTextBytes(text));
	const routeCells = routeCellsOf(options.route);
	let landedRoute;
	if (Object.keys(routeCells).length > 0) {
		const configPath = nodeConfigPath(paths, added.id);
		const read = await readJsonFile(configPath);
		const data = read.kind === "present" && isJsonObject(read.value) ? { ...read.value } : {};
		Object.assign(data, routeCells);
		await atomicWriteJson(configPath, data);
		landedRoute = options.route;
	}
	return {
		plugin: offer.plugin,
		nodeId: added.id,
		title: offer.title,
		identity: offer.identity,
		specPath,
		why: offer.why,
		note: offer.note,
		...landedRoute === void 0 ? {} : { route: landedRoute }
	};
}
// src/plugins/routing.ts
/** The three policy words, in the order the declaration's vocabulary states them. */
const OFFLINE_POLICIES = [
	"skip",
	"fallback",
	"wait"
];
const HOST_SUFFIX = "_host";
const MODEL_SUFFIX = "_model";
const OFFLINE_SUFFIX = "_on_offline";
/** One knob cell's raw shape out of a declaration, or null when the name is not a knob of the folder. */
function knobCellOf(folder, key) {
	return cellOf(group(declOf(folder) ?? {}, "knobs")[key]);
}
/**
* The routing trio one declaration carries, or null when it states none: the `*_host` cell has to be
* a word, the `*_model` cell a route map, and the `*_on_offline` cell a word whose vocabulary holds
* all three policies (a knob that cannot spell the policy is not the policy knob). A trio missing a
* cell is honored cell by cell — the absent cell simply contributes nothing. The first knob of each
* suffix wins, in declaration order.
*/
function routeKnobsOf(folder) {
	const knobs = group(declOf(folder) ?? {}, "knobs");
	const ending = (suffix) => Object.keys(knobs).find((key) => key.endsWith(suffix));
	const host = ending(HOST_SUFFIX);
	const model = ending(MODEL_SUFFIX);
	const offline = ending(OFFLINE_SUFFIX);
	if (host === void 0 && model === void 0 && offline === void 0) return null;
	const shape = (key, want, every) => {
		if (key === void 0) return false;
		const cell = knobCellOf(folder, key);
		if (cell === null || cell.kind !== want) return false;
		if (every === void 0) return true;
		const values = wordsCell(cell.values);
		return values !== void 0 && every.every((word) => values.includes(word));
	};
	return {
		host: shape(host, "word") ? host : "",
		model: shape(model, "routes") ? model : "",
		offline: shape(offline, "word", OFFLINE_POLICIES) ? offline : ""
	};
}
/** A word value that is really a word, or undefined. */
function wordOf(value) {
	return typeof value === "string" && value.trim() !== "" ? value : void 0;
}
/** The policy word in force, read tolerantly: anything but the two named answers is the factory `skip`. */
function policyOf(value, key) {
	return {
		policy: value === "fallback" ? "fallback" : value === "wait" ? "wait" : "skip",
		key
	};
}
/** The bound selection one map states for one host — the model, and the effort bound to it — or undefined when it states none for it. */
function selectionFor(map, host, drivingHost) {
	return selectionForHostOf(map, host, drivingHost);
}
/**
* One offer's route verdict. `apply` carries only the cells that actually resolved — a landing with
* nothing to write is spelled `none` here, so the caller never passes an empty override down. The
* offline question runs only for a target that is neither absent nor the driving host itself.
*/
async function resolveInsertRoute(input) {
	const { root, cycleId, folder, ctx, declaredKnobs, homeDir, drivingHost, probe, warnings } = input;
	const knobs = routeKnobsOf(folder);
	if (knobs === null) return { kind: "none" };
	const pluginHost = knobs.host === "" ? void 0 : wordOf(await ctx.knob(knobs.host));
	const pluginModel = knobs.model === "" ? null : await ctx.knob(knobs.model);
	const offline = knobs.offline === "" ? {
		policy: "skip",
		key: ""
	} : policyOf(await ctx.knob(knobs.offline), knobs.offline);
	const chain = await resolveConfig(root, {
		homeDir,
		declaredKnobs,
		cycle: cycleId
	});
	const genericHost = wordOf(chain["host"]?.value);
	const genericModel = chain["model"]?.value ?? null;
	const target = pluginHost ?? genericHost;
	const modelHost = target ?? drivingHost;
	const selection = modelHost === void 0 ? void 0 : selectionFor(pluginModel, modelHost, drivingHost) ?? selectionFor(genericModel, modelHost, drivingHost);
	const model = selection?.model;
	if (target !== void 0 && target !== drivingHost && probe !== void 0) {
		if ((await hostOfflineOf(probe, target, root, model, warnings, folder.name)).offline) {
			if (offline.policy === "skip") return {
				kind: "skip",
				target,
				key: offline.key
			};
			if (offline.policy === "fallback") {
				const fallbackSelection = drivingHost === void 0 ? void 0 : selectionFor(pluginModel, drivingHost, drivingHost) ?? selectionFor(genericModel, drivingHost, drivingHost);
				return {
					kind: "fallback",
					target,
					key: offline.key,
					route: {
						...drivingHost === void 0 ? {} : { host: drivingHost },
						...fallbackSelection === void 0 || drivingHost === void 0 ? {} : {
							modelHost: drivingHost,
							model: fallbackSelection.model,
							...fallbackSelection.effort === void 0 ? {} : { modelEffort: fallbackSelection.effort }
						}
					}
				};
			}
		}
	}
	const route = {
		...target === void 0 ? {} : { host: target },
		...selection === void 0 || modelHost === void 0 ? {} : {
			modelHost,
			model: selection.model,
			...selection.effort === void 0 ? {} : { modelEffort: selection.effort }
		}
	};
	if (route.host === void 0 && route.model === void 0) return { kind: "none" };
	return {
		kind: "apply",
		route
	};
}
/** Whether the target host answers: any `block` check is offline; a probe that raised is a seam fault, judged usable, and named on the warnings. */
async function hostOfflineOf(probe, host, root, model, warnings, plugin) {
	try {
		return { offline: (await probe({
			host,
			workspaceRoot: root,
			...model === void 0 ? { models: [] } : { models: [model] },
			nodeIds: [],
			unselected: []
		})).some((check) => check.severity === "block") };
	} catch (error) {
		warnings.push(warnLine(plugin, "could not probe its target host", error));
		return { offline: false };
	}
}
/** The policy cell a line names: the knob that stated it, or the factory word when none did. */
function policyCellOf(key, policy) {
	return key === "" ? `policy ${policy} (factory default)` : `${key}=${policy}`;
}
/** The recognizable line a skipped round leaves: the plugin, the offline host, the policy word. */
function offlineSkipLine(plugin, verdict) {
	return warnLine(plugin, "skipped this round's insert", `target host ${JSON.stringify(verdict.target)} is offline (${policyCellOf(verdict.key, "skip")})`);
}
/** The recognizable line a fallback leaves: the offline host, the policy word, and where the node really opens. */
function offlineFallbackLine(plugin, verdict) {
	const route = verdict.route;
	const model = route.model === void 0 ? "" : ` with model ${JSON.stringify(route.model)}`;
	return warnLine(plugin, "fell back to the driving host", `target host ${JSON.stringify(verdict.target)} is offline (${policyCellOf(verdict.key, "fallback")}); the node opens on ${JSON.stringify(route.host ?? "")}${model}`);
}
// src/plugin-events.ts
const EVENT_VERSION = 1;
const EVENT_SUFFIX = ".json";
function parseEvent(raw) {
	if (!isJsonObject(raw)) return null;
	const record = raw;
	if (record.v !== EVENT_VERSION) return null;
	const kind = record.kind;
	const cycle = record.cycle;
	const plugin = record.plugin;
	const targetHost = record.targetHost;
	const reason = record.reason;
	const node = record.node;
	const at = record.at;
	if (kind !== "skipped" && kind !== "fallback") return null;
	if (typeof cycle !== "string" || cycle === "") return null;
	if (typeof plugin !== "string" || plugin === "") return null;
	if (typeof targetHost !== "string" || targetHost === "") return null;
	if (reason !== "host_offline") return null;
	if (typeof node !== "string") return null;
	if (typeof at !== "string" || at === "") return null;
	const actualHost = typeof record.actualHost === "string" && record.actualHost !== "" ? record.actualHost : void 0;
	if (kind === "skipped" && actualHost !== void 0) return null;
	const count = typeof record.count === "number" && Number.isInteger(record.count) && record.count > 0 ? record.count : 1;
	return {
		v: EVENT_VERSION,
		kind,
		cycle,
		plugin,
		targetHost,
		...actualHost === void 0 ? {} : { actualHost },
		reason: "host_offline",
		node,
		count,
		at
	};
}
/**
* Overwrite the (cycle, plugin) slot with the latest degradation, incrementing `count` and
* refreshing `at`; the kind may change between events, the slot is the same one either way. The
* ledger lock, the counter read and the atomic landing are the slot store's one protocol.
*/
async function recordPluginEvent(projectRoot, input) {
	const paths = recordPaths(projectRoot);
	return recordSlot(paths, pluginEventPath(paths, input.cycle, input.plugin), parseEvent, (previousCount) => ({
		v: EVENT_VERSION,
		kind: input.kind,
		cycle: input.cycle,
		plugin: input.plugin,
		targetHost: input.targetHost,
		...input.kind === "fallback" && input.actualHost !== void 0 && input.actualHost !== "" ? { actualHost: input.actualHost } : {},
		reason: "host_offline",
		node: input.node,
		count: previousCount + 1,
		at: nowSeconds()
	}));
}
/**
* Wash out one (cycle, plugin) slot — the auto-clear a clean trigger rides and the explicit
* dismiss primitive a consumer calls. The fast path and the locked removal are the slot store's
* clear (`clearSlot`): a clean round takes no ledger lock, and the removal is the foundation's
* own retry protocol.
*/
async function dismissPluginEvent(projectRoot, cycleId, plugin) {
	const paths = recordPaths(projectRoot);
	await clearSlot(paths, pluginEventPath(paths, cycleId, plugin));
}
/**
* Read every valid degradation-event slot under `<record>/meta/plugin-events/`, sorted by cycle
* then plugin. Missing directories or corrupted individual files are skipped silently. The
* per-cycle directory reading is the slot store's enumeration; this loop is only the store's
* second axis (one directory of slots per cycle).
*/
async function readPluginEvents(projectRoot) {
	const paths = recordPaths(projectRoot);
	let cycles;
	try {
		cycles = (await readdir(paths.pluginEventsDir)).sort();
	} catch {
		return [];
	}
	const out = [];
	for (const cycle of cycles) {
		const events = await readSlotDir(join(paths.pluginEventsDir, cycle), EVENT_SUFFIX, parseEvent);
		out.push(...events);
	}
	return out;
}
// src/conductor/seam.ts
/** Build the seam landing one conductor context lands its offers through. */
function createSeamLanding(deps) {
	const { root, dag, cycles, options } = deps;
	async function landOffers(cycleId, offers, anchors, ctx, folders, warnings, onInserted) {
		const declaredKnobs = declaredKnobSpecs(folders);
		const byName = new Map(folders.map((folder) => [folder.name, folder]));
		for (const offer of offers) {
			const landed = [];
			try {
				const folder = byName.get(offer.plugin);
				let route;
				let degraded = false;
				if (folder !== void 0) {
					const verdict = await resolveInsertRoute({
						root,
						cycleId,
						folder,
						ctx,
						declaredKnobs,
						homeDir: options.homeDir,
						...options.drivingHost === void 0 ? {} : { drivingHost: options.drivingHost },
						...options.preflightHost === void 0 ? {} : { probe: options.preflightHost },
						warnings
					});
					if (verdict.kind === "skip") {
						warnings.push(offlineSkipLine(offer.plugin, verdict));
						await notePluginEvent({
							kind: "skipped",
							cycle: cycleId,
							plugin: offer.plugin,
							targetHost: verdict.target,
							node: eventNodeOf(anchors)
						});
						continue;
					}
					if (verdict.kind === "fallback") {
						warnings.push(offlineFallbackLine(offer.plugin, verdict));
						degraded = true;
						await notePluginEvent({
							kind: "fallback",
							cycle: cycleId,
							plugin: offer.plugin,
							targetHost: verdict.target,
							...verdict.route.host === void 0 ? {} : { actualHost: verdict.route.host },
							node: eventNodeOf(anchors)
						});
					}
					if (verdict.kind === "apply" || verdict.kind === "fallback") route = verdict.route;
				}
				const applied = await applyInsertion(root, dag, offer, anchors.closed, anchors.target, {
					onAdded: (id) => {
						onInserted();
						landed.push(id);
					},
					...route === void 0 ? {} : { route }
				});
				await cycles.attach(cycleId, applied.nodeId);
				if (!degraded) await washPluginEvent(cycleId, offer.plugin);
			} catch (error) {
				for (const id of landed) try {
					await cycles.attach(cycleId, id);
				} catch (attachError) {
					warnings.push(`WARNING: coloring landed node ${short$1(id)} into cycle "${cycleId}" failed: ${messageOf(attachError)}`);
				}
				warnings.push(warnLine(offer.plugin, "failed", error));
			}
		}
	}
	/**
	* The degradation-event write as the landing rides it: a refusal of the machine-local slot is
	* never the settle's own error — the recognizable WARNING line is the round's account, and the
	* slot is bounded observability beside it.
	*/
	async function notePluginEvent(input) {
		try {
			await recordPluginEvent(root, input);
		} catch {}
	}
	/** The slot wash a clean trigger rides, under the same never-throwing reading. */
	async function washPluginEvent(cycleId, plugin) {
		try {
			await dismissPluginEvent(root, cycleId, plugin);
		} catch {}
	}
	/**
	* The node whose close asked one offer, as the event's `node` cell names it: the close seam's
	* single closed node, or — the drain seam hangs its insertions behind every sink — the first
	* sink in the reading's order.
	*/
	function eventNodeOf(anchors) {
		if (typeof anchors.closed === "string") return anchors.closed;
		return anchors.closed?.[0] ?? "";
	}
	return { landOffers };
}
// src/conductor/observe.ts
/** Build the observer one conductor context records its dispatch failures through. */
function createFaultObserver(root, drivingHost) {
	async function noteDispatchFault(cycleId, nodeId, error, source = "advance") {
		try {
			await recordRelayFault(root, {
				node: nodeId,
				cycle: cycleId,
				code: isRecordError(error) ? error.code : "dispatch-failed",
				detail: messageOf(error),
				source,
				...drivingHost === void 0 ? {} : { host: drivingHost }
			});
		} catch {}
	}
	return { noteDispatchFault };
}
// src/conductor/review-fork.ts
const records = pluginBase();
/** One decision for preflight, drain, and dispatch of a host-bound review. */
async function reviewForkBlock(root, cycle, options, dispatch) {
	const route = await readRouteSessionAnchor(root, cycle);
	if (route?.host === void 0 && (options.drivingHost === "dsh" || options.drivingHost === void 0 && options.reviewFork === void 0)) {
		const target = dispatch?.targetHost ?? await cycleHost(root, {
			cycle,
			homeDir: options.homeDir
		});
		if (target === void 0 || target === "dsh") {
			if (dispatch) return null;
			const legacy = await records.hostCapability(root);
			if (!(options.reviewFork ?? legacy.fork)) return `no host on this machine stated it can fork a review session (${legacy.path} is absent or carries fork:false)`;
			return route ? null : "no route-session anchor is on record for this line";
		}
	} else if (route?.host !== void 0 && options.reviewFork === true && options.drivingHost === route.host) {
		if ((dispatch?.targetHost ?? await cycleHost(root, {
			cycle,
			homeDir: options.homeDir
		}) ?? options.drivingHost) === route.host) return null;
	}
	return "the driving host cannot fork the local planning session for this line on the selected review host";
}
// src/conductor/context.ts
/**
* Whether a pid names a process this machine still has: signal 0 asks existence, not permission —
* a process that answers at all (even one this one may not signal) keeps its claim.
*/
function holderAlive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return errorCodeOf(error) !== "ESRCH";
	}
}
/**
* Whether a `dispatching` placeholder names a holder still able to finish its claim. The first
* word of the content is the holder's pid (`claimDispatch`'s own landing): a pid this machine no
* longer finds is a dispatcher that died between winning the placeholder and landing its claim,
* and content without a readable pid has no one a liveness probe could clear — both read as a
* leftover a person would have had to delete by hand. On read errors, only `ENOENT` (the
* placeholder vanished before it could be read) reads as gone; any other read failure (`EBUSY`,
* `EACCES`, `EPERM`, ...) fails closed and keeps the claim so a transient disk error cannot open
* a duplicate session.
*/
async function placeholderHolderGone(file) {
	let text;
	try {
		text = utf8Text(await readFile(file));
	} catch (error) {
		return errorCodeOf(error) === "ENOENT";
	}
	const pid = Number.parseInt(text.trim().split(/\s+/u)[0] ?? "", 10);
	if (!Number.isInteger(pid) || pid <= 0) return true;
	return !holderAlive(pid);
}
function placeholderOwner(path) {
	const file = lstatSync(path, {
		bigint: true,
		throwIfNoEntry: false
	});
	return file?.isFile() ? `${file.dev}:${file.ino}:${file.ctimeNs}:${file.size}` : void 0;
}
function holdOrdinal(cycle, nodeId) {
	if (!cycleHoldingIds(cycle).includes(nodeId)) return void 0;
	return (cycle.path ?? []).filter((step) => step?.node === nodeId).length;
}
/**
* Validate and trim an explicit call-time `(model, effort)` selection: whitespace-only `effort`
* is refused, and `effort` without a non-empty `model` is refused so it cannot be orphaned from
* its route. Returns `undefined` when the call names neither (leaving the chain to decide).
*/
function normalizeNamedSelection(path, named, namedEffort) {
	const trimmedModel = named === void 0 ? void 0 : named.trim();
	const trimmedEffort = namedEffort === void 0 ? void 0 : namedEffort.trim();
	if (namedEffort !== void 0 && trimmedEffort === "") throw new RecordError("invalid_value", path, "effort must be a non-empty string when provided (omit it to use the model's default effort)");
	if (trimmedEffort !== void 0 && (trimmedModel === void 0 || trimmedModel === "")) throw new RecordError("invalid_value", path, `effort ${JSON.stringify(trimmedEffort)} requires a model: pass model beside effort, or omit effort`);
	if (trimmedModel !== void 0 && trimmedModel !== "") return {
		model: trimmedModel,
		...trimmedEffort === void 0 ? {} : { effort: trimmedEffort }
	};
}
/** Build the per-root context the conductor verb groups are wired over. */
function createConductorContext(root, executor, options, paths, dag, cycles) {
	const chainOptions = { homeDir: options.homeDir };
	const { landOffers } = createSeamLanding({
		root,
		dag,
		cycles,
		options
	});
	const { noteDispatchFault } = createFaultObserver(root, options.drivingHost);
	async function resolveCycle(targetCycle) {
		const ledger = await readStateLedger(paths);
		if (targetCycle !== void 0) return cycleRecordOrRefuse(paths, ledger, targetCycle);
		const pick = resolveDefaultCycle(ledger);
		if (pick.kind === "none") throw new RecordError("cycle_not_found", paths.stateJson, "no running cycle to act on (name one with { cycle }); nothing was changed");
		if (pick.kind === "several") throw new RecordError("cycle_not_found", paths.stateJson, `${severalRunningCyclesSentence(pick.ids)} (name one with { cycle }); nothing was changed`);
		return pick.cycle;
	}
	async function heldNodeId(cycle, targetNode) {
		if (targetNode !== void 0 && targetNode !== "") {
			const { nodes } = await readNodeTable(paths);
			return resolveNodeKey(targetNode, nodes) ?? targetNode;
		}
		const [first] = cycleHoldingIds(cycle);
		if (first !== void 0) return first;
		throw new Error(`cycle "${String(cycle.id ?? "")}" holds no node to act on; name one with { node }`);
	}
	function nothingToSettle(cycleId, nodeId, reason) {
		return new RecordError("nothing_to_settle", signalPath(paths, cycleId, nodeId), `${reason}; nothing was changed.`);
	}
	async function writeStartedMarker(cycleId, nodeId) {
		const text = `${process.pid} started ${nowSeconds()}\n`;
		await atomicWriteBytes(startedMarkerPath(paths, cycleId, nodeId), textBytes(text));
	}
	function claimMissingError(nodeId, session, error) {
		const reason = messageOf(error);
		const opened = session.sessionId === void 0 ? "the session" : `session ${session.sessionId}`;
		return new Error(`the \`started\` claim for ${short$1(nodeId)} could not be written (${reason}). ${opened} is out already, but the claim that says so is missing: dispatching this cell again would open a second session. Write the claim before anything else.`, { cause: error });
	}
	async function claimDispatch(cycle, nodeId) {
		const cycleId = cycle.id;
		const settled = holdOrdinal(cycle, nodeId);
		if (settled === void 0) return;
		const marker = startedMarkerPath(paths, cycleId, nodeId);
		const placeholder = dispatchingMarkerPath(paths, cycleId, nodeId);
		return withLedgerLock(paths, async () => {
			if (isFileThere(marker)) return;
			if (holdOrdinal(await resolveCycle(cycleId), nodeId) !== settled) return;
			if (isFileThere(placeholder)) {
				if (!await placeholderHolderGone(placeholder)) return;
				await unlinkWithRetry(placeholder);
			}
			try {
				await exclusiveCreateBytes(placeholder, textBytes(`${process.pid} dispatching ${nowSeconds()}\n`));
			} catch (error) {
				if (isExistingPath(error)) return;
				throw error;
			}
			try {
				const owner = placeholderOwner(placeholder);
				if (owner === void 0) throw new Error(`dispatching placeholder missing for ${nodeId}`);
				return {
					cycleId,
					nodeId,
					owner,
					settled
				};
			} catch (error) {
				await tryUnlinkWithRetry(placeholder);
				throw error;
			}
		});
	}
	async function finishDispatch(claim, opened) {
		const { cycleId, nodeId, owner, settled } = claim;
		const placeholder = dispatchingMarkerPath(paths, cycleId, nodeId);
		return withLedgerLock(paths, async () => {
			const current = placeholderOwner(placeholder);
			if (current !== void 0 && current !== owner) return false;
			try {
				if (opened === null) return current === owner && holdOrdinal(await resolveCycle(cycleId), nodeId) === settled;
				if (holdOrdinal(await resolveCycle(cycleId), nodeId) !== settled) return false;
				if (current === void 0) {
					if (isFileThere(startedMarkerPath(paths, cycleId, nodeId))) return false;
					throw new Error(`dispatching placeholder missing for ${nodeId}`);
				}
				await writeStartedMarker(cycleId, nodeId);
				await washRelayFault(root, nodeId, opened.warnings);
				return true;
			} finally {
				if (current === owner) await tryUnlinkWithRetry(placeholder);
			}
		});
	}
	async function dispatchScene(input) {
		const cycle = await resolveCycle(input?.cycle);
		const cycleId = String(cycle.id ?? "");
		const nodeId = await heldNodeId(cycle, input?.node);
		const known = await dag.get(nodeId);
		if (known === null) throw new Error(`node ${nodeId} not found`);
		return {
			cycle,
			cycleId,
			nodeId,
			known,
			material: await materialOf(root, cycleId, nodeId)
		};
	}
	async function refuseBlockedSchedule(cycle) {
		const block = cycleScheduleBlock(cycle, (await readGraphSnapshot(paths)).nodes);
		if (block !== null) throw new RecordError("dispatch_blocked", paths.stateJson, `${block}; nothing was opened`);
	}
	async function settleScene(input) {
		assertLedgerInitialized(paths);
		const { cycle, cycleId, nodeId } = await dispatchScene(input);
		if (!cycleHoldingIds(cycle).includes(nodeId)) throw notHoldingError(paths, cycle, nodeId, "; there is nothing to settle");
		const gate = settleGate(cycleId, nodeId, await readHandoffTicket(paths, cycleId, nodeId));
		if (!gate.ok) throw nothingToSettle(cycleId, nodeId, gate.reason);
		return {
			cycle,
			cycleId,
			nodeId,
			sig: gate.ticket
		};
	}
	const reviewBlock = (cycleId, dispatch) => reviewForkBlock(root, cycleId, {
		...options,
		reviewFork: executor?.reviewFork
	}, dispatch);
	async function pluginContext(scene, assembly = pluginAssemblyOf(root, options.pluginsDir, CORE_COMMAND_WORDS, options.disabledPlugins)) {
		const warnings = [];
		const folders = await assembly.folders();
		const cycleId = scene.cycle?.id;
		return {
			assembly,
			folders,
			ctx: createContext({
				root,
				folders,
				assembly,
				homeDir: options.homeDir,
				warnings,
				cycle: scene.cycle ?? {},
				nodeId: scene.nodeId,
				sig: scene.sig ?? null,
				dag: await readGraphSnapshot(paths),
				target: null,
				...typeof cycleId === "string" ? { reviewForkBlock: () => reviewBlock(cycleId) } : {},
				...scene.preview === true ? { preview: true } : {}
			}),
			warnings
		};
	}
	function prepareOptions(assembly) {
		return {
			homeDir: options.homeDir,
			pluginsDir: options.pluginsDir,
			disabledPlugins: options.disabledPlugins,
			...assembly === void 0 ? {} : { assembly },
			...options.drivingHost === void 0 ? {} : { drivingHost: options.drivingHost }
		};
	}
	const settleNode = async (input, onSettledNode) => {
		const { cycleId, nodeId } = await settleScene(input);
		onSettledNode?.(nodeId);
		return withLedgerLock(paths, async () => {
			const line = await resolveCycle(cycleId);
			const ticket = await readHandoffTicket(paths, cycleId, nodeId);
			const gate = settleGate(cycleId, nodeId, ticket);
			if (!gate.ok) throw nothingToSettle(cycleId, nodeId, gate.reason);
			const settle = await settleClose(root, line, nodeId, gate.ticket, { homeDir: options.homeDir });
			const target = settle.filled[0]?.id ?? null;
			return recordTransaction({
				files: [paths.stateJson, paths.ideasJson],
				dirs: [paths.nodesDir],
				discard: (id) => discardNodeArtifacts(paths, id)
			}, async () => {
				await cycles.close(cycleId, {
					node: nodeId,
					result: settle.outcome
				});
				await dag.setStatus(nodeId, settle.delivered ? "completed" : "shelved");
				let warnings = [];
				let inserted = 0;
				let current = await cycles.show(cycleId);
				const seam = await pluginContext({
					cycle: current,
					nodeId,
					sig: gate.ticket
				});
				{
					warnings = seam.warnings;
					const offers = await collectOffers("close", seam.ctx, seam.folders, seam.warnings, false, seam.assembly);
					await landOffers(cycleId, offers, {
						closed: nodeId,
						target
					}, seam.ctx, seam.folders, warnings, () => {
						inserted += 1;
					});
				}
				current = await cycles.show(cycleId);
				if (inserted === 0) {
					const nodesNow = (await readGraphSnapshot(paths)).nodes;
					if (cycleDrainReady(current, nodesNow)) {
						const sinks = cycleSinkIds(current, nodesNow);
						const drain = await pluginContext({
							cycle: current,
							nodeId: null
						}, seam.assembly);
						const drainOffers = await collectOffers("cycle_drain", drain.ctx, drain.folders, drain.warnings, false, drain.assembly);
						warnings = [...warnings, ...drain.warnings];
						await landOffers(cycleId, drainOffers, {
							closed: sinks,
							target: null
						}, drain.ctx, drain.folders, warnings, () => {
							inserted += 1;
						});
						current = await cycles.show(cycleId);
					}
				}
				setWarnings(current, warnings);
				return current;
			});
		});
	};
	async function selectionOf(line, nodeId, named, namedEffort, host) {
		const explicit = normalizeNamedSelection(paths.stateJson, named, namedEffort);
		if (explicit !== void 0) return explicit;
		const target = host ?? options.drivingHost;
		const bound = await cycleSelection(root, {
			homeDir: options.homeDir,
			cycle: String(line.id ?? ""),
			node: nodeId,
			...target === void 0 ? {} : { host: target },
			...options.drivingHost === void 0 ? {} : { drivingHost: options.drivingHost }
		});
		if (bound !== void 0) return {
			model: bound.model,
			...bound.effort === void 0 ? {} : { effort: bound.effort }
		};
		const fromEnv = envModel();
		if (fromEnv === void 0) return {};
		return target === void 0 || options.drivingHost === void 0 || target === options.drivingHost ? { model: fromEnv } : {};
	}
	async function hostOf(line, nodeId, named) {
		if (named !== void 0 && named !== "") return named;
		return cycleHost(root, {
			homeDir: options.homeDir,
			cycle: String(line.id ?? ""),
			node: nodeId
		});
	}
	async function selectionWarnings(host, selection) {
		const model = selection.model;
		const target = host ?? options.drivingHost;
		if (model === void 0 || target === void 0) return [];
		const read = options.modelsCatalog;
		if (read === void 0) return [];
		let catalog;
		try {
			catalog = await read(target);
		} catch {
			return [];
		}
		if (catalog === null) return [];
		const warnings = [];
		if (catalog.supported && catalog.complete && !modelListedIn(catalog, model)) warnings.push(`host "${target}" does not list model ${JSON.stringify(model)} in the catalog it serves; the route is unconfirmed here (a prefixed route must spell the model the way this host lists it)`);
		if (selection.effort !== void 0) {
			const efforts = effortsOf(catalog, model);
			if (efforts !== void 0 && !efforts.includes(selection.effort)) warnings.push(`host "${target}" serves ${JSON.stringify(model)} without the configured effort ${JSON.stringify(selection.effort)} (its catalog lists: ${efforts.join(", ")})`);
		}
		return warnings;
	}
	async function applySteps(cycleId, steps) {
		const line = await resolveCycle(cycleId);
		const pinned = [];
		for (const pick of await pinSlots(root, line, chainOptions)) {
			await cycles.hold(cycleId, pick.id);
			pinned.push(pick.id);
		}
		const plan = await planNext(root, { cycle: cycleId }, chainOptions);
		const dispatches = [];
		const failures = [];
		if (plan.action === "dispatch" && steps.openSessions && steps.dispatch !== void 0) for (const cell of plan.nodes) {
			let faultHandled = false;
			try {
				if (plan.nodes.length > 1 && !cycleHoldingIds(await resolveCycle(cycleId)).includes(cell.node_id)) continue;
				dispatches.push({
					node_id: cell.node_id,
					receipt: await steps.dispatch(cell.node_id, () => {
						faultHandled = true;
					})
				});
			} catch (error) {
				const message = messageOf(error);
				failures.push({
					node_id: cell.node_id,
					error: message
				});
				if (!faultHandled) await noteDispatchFault(cycleId, cell.node_id, error);
			}
		}
		const after = await planNext(root, { cycle: cycleId }, chainOptions);
		return {
			cycle: cycleId,
			pinned,
			dispatches,
			...failures.length > 0 ? { failures } : {},
			plan: after
		};
	}
	return {
		root,
		paths,
		executor,
		options,
		dag,
		cycles,
		chainOptions,
		resolveCycle,
		heldNodeId,
		nothingToSettle,
		claimMissingError,
		claimDispatch,
		finishDispatch,
		noteDispatchFault,
		dispatchScene,
		refuseBlockedSchedule,
		settleScene,
		pluginContext,
		reviewForkBlock: reviewBlock,
		prepareOptions,
		landOffers,
		settleNode,
		selectionOf,
		selectionWarnings,
		hostOf,
		applySteps
	};
}
// src/prepare.ts
/**
* The field sheet of a handoff ticket: the three cells every ticket carries — `deliverable` /
* `acceptance` / `touched` — then one `reading` cell per named slot, in declaration order (nothing
* to measure means no `reading` cell). The one spelling of the sheet: `handoffTemplate` prints it
* inside its `outputs:` line, and the `handoff --form` word prints the same bytes inside the `-o`
* argument of the command line it shows.
*/
function handoffFieldSheet(readings = []) {
	return "\"deliverable\":\"<path to the thing this node is meant to produce>\",\"acceptance\":[\"<key acceptance point 1>\",\"<key acceptance point 2>\"],\"touched\":[\"<files you changed under this node>\"]" + (readings.length > 0 ? ",\"reading\":{" + readings.map((slot) => `"${slot.key}":<${slot.ask !== "" ? slot.ask : slot.key}>`).join(",") + "}" : "");
}
/**
* The handoff template: the fields this line wants and the verdict words, as one block of text.
*
* The fields and verdict words follow the shape `handoff --form` prints, word for word (the three cells
* `deliverable` / `acceptance` / `touched`, the verdicts `completed | failed | stopped`); nothing in
* this library prints a command line (the engine has none), so the same sheet is written as text here
* from the library's three
* inputs (the verdict, a one-line account, the outputs object). `readings` are the cells this line is
* configured to measure (a plugin-declared reading with `source: ticket`, whose declaring plugin may ask
* this round — its own switch and every `requires` ancestor in force — and whose `when_knob` has a value
* in force on the chain); when there are any, one more
* cell `"reading"` is carried at the end in declaration order — nothing to measure means nobody reports a
* number (`_reading_slots`: the question in the cell comes from the declaration's own `ask`, and the key
* name is used when it states none).
*/
function handoffTemplate(cycleId, nodeId, readings = []) {
	const outputs = handoffFieldSheet(readings);
	return `the ticket this line (${cycleId}) asks for${nodeId ? ` (${nodeId})` : ""}:\n\nstatus: completed | failed | stopped
summary: "<one-line summary>"
outputs: {${outputs}}\n`;
}
/**
* The cells this line is configured to measure: the readings declared with `source: ticket` (only the
* session that ran the verification can measure those), in declaration order, that pass two gates on
* one resolved chain.
*
* - **The declaring plugin may ask this round.** The same judgment the plugin host's door makes, read
*   off the chain instead of a live context: the declaring plugin's own switch is on, and every parent
*   its `requires` names — transitively, with a visited set so a hand-written cycle costs one pass —
*   is installed, usable, and on with its own switch. A workspace whose kit is off asks nobody to
*   measure a code-engineering number: the slot's question would hang in a template no plugin of this
*   line can judge, so `code = off` silences it with the rest.
* - **The value is in force.** The `when_knob` gate reads the settings chain's one in-force rule
*   (`config.ts` `knobInForce`): `off`, `0`, and an unstated value — no layer says anything and no
*   factory default stands under it — all leave the slot out, because measuring it would be judged
*   by no one.
*
* `chain` is the whole-chain reading the caller already resolved (a dispatch preparation reads the chain
* once for all its slots): handed in, the chain is not read again here and only the named node's own layer
* — the one layer that differs per slot — is laid on top (`withNodeLayer`); without it the whole chain is
* read here, as before.
*/
async function ticketReadings(root, folders, options) {
	const entries = readingsOf(folders).filter((entry) => entry.source === "ticket");
	if (entries.length === 0) return [];
	const byName = new Map(folders.map((folder) => [folder.name, folder]));
	const declaredKnobs = declaredKnobSpecs(folders);
	const effective = options.chain === void 0 ? await resolveConfig(root, {
		homeDir: options.homeDir,
		declaredKnobs,
		cycle: options.cycle,
		node: options.node
	}) : options.node === void 0 ? options.chain : await withNodeLayer(root, options.chain, {
		homeDir: options.homeDir,
		declaredKnobs,
		node: options.node
	});
	const holds = /* @__PURE__ */ new Map();
	const mayAsk = async (name) => {
		const known = holds.get(name);
		if (known !== void 0) return known;
		const folder = byName.get(name);
		const answer = folder !== void 0 && await requiresBreakOf(folder, {
			folders: byName,
			knobOf: (key) => effective[key]?.value,
			includeSelf: true
		}) === void 0;
		holds.set(name, answer);
		return answer;
	};
	const out = [];
	for (const entry of entries) {
		if (!await mayAsk(entry.plugin)) continue;
		if (entry.whenKnob !== "") {
			if (!knobInForce(effective[entry.whenKnob]?.value)) continue;
		}
		out.push({
			key: entry.key,
			ask: entry.ask
		});
	}
	return out;
}
/** The `method: <skill name>` line in the spec text; a missing or unreadable file has no such line to cite. */
async function readSpecMethod(specPath) {
	let text;
	try {
		text = utf8Text(await readFile(specPath));
	} catch {
		return null;
	}
	const match = /^[ \t]*method:[ \t]*(\S[^\r\n]*)$/m.exec(text);
	return match === null ? null : match[1].trim();
}
/**
* The body of the run doc: four fixed sections, "verified facts" filled from the record readings, the
* other three left for this round's session.
*
* **Nothing here restates a setting.** The values in force are the settings chain's to answer, and a
* copy written into this document would be the second spelling of them: it carries no source layer,
* so a stale copy and a live one are the same bytes, and the session reads it back beside the record
* it could have asked. The section therefore carries what no command can answer — which node this is,
* where its spec sits, which `method:` line it declares, and the line's own policy folded into one
* sentence — and the reading a setting needs is asked of `config` by whoever needs it, in the scope
* it is asked from.
*/
function buildRunDoc(input) {
	const { cycle, node, nodeId, specPath, method } = input;
	const title = typeof node?.title === "string" ? node.title : "";
	const mode = typeof node?.mode === "string" ? node.mode : "auto";
	const weight = node?.weight ?? "standard";
	const policyText = Object.entries({
		...cyclePolicy(cycle),
		when_shelved: input.whenShelved,
		parallel: input.parallel,
		...input.model === void 0 ? {} : {
			model: input.model,
			...input.effort === void 0 ? {} : { model_effort: input.effort }
		}
	}).map(([key, value]) => `${key}=${String(value)}`).join(", ");
	const holding = cycleHoldingIds(cycle).map(short$1);
	return `${[
		`# run.md — node ${short$1(nodeId)} (cycle ${cycle.id}: ${title})`,
		"",
		"## What I did",
		"",
		"## Autonomous decisions",
		"",
		"## Known unresolved",
		"",
		"## Facts checked",
		"",
		`- node: ${short$1(nodeId)} (mode=${mode}, weight=${weight})`,
		`- spec: ${specPath}`,
		...method === null ? [] : [`- method: ${method}`],
		`- cycle ${cycle.id}: Policy: ${policyText}, holding=${pyList(holding)}`
	].join("\n")}\n`;
}
/**
* The one plan read and slot pick a preparation runs, shared by the preparation itself and the
* readiness reading above: the dispatch plan, narrowed to the named node (the whole list when none
* is named). Its two refusals are the preparation's own sentences — a plan that is not a dispatch,
* and a node that is not on the one it names.
*/
async function dispatchPlanSlots(root, target, options) {
	const declaredKnobs = declaredKnobSpecs(await (options.assembly ?? pluginAssemblyOf(root, options.pluginsDir, void 0, options.disabledPlugins)).folders());
	const earlyChain = target.cycle === void 0 || target.cycle === null ? null : await resolveConfig(root, {
		homeDir: options.homeDir,
		declaredKnobs,
		cycle: target.cycle
	});
	const plan = await planNext(root, { cycle: target.cycle }, {
		homeDir: options.homeDir,
		...earlyChain === null || typeof earlyChain["parallel"]?.value !== "number" ? {} : { parallel: earlyChain["parallel"].value },
		...earlyChain === null ? {} : { whenShelved: earlyChain["when_shelved"]?.value === "continue" ? "continue" : "stop" }
	});
	if (plan.action !== "dispatch") throw new Error(`the preparation of conductor.dispatch only accepts a dispatch plan; the plan hands back ${plan.action} right now. Read the answer of conductor.next first: the line has to have pinned nodes and no session opened yet, and only then is there material to prepare.`);
	const slots = target.node === void 0 || target.node === null ? plan.nodes : plan.nodes.filter((entry) => entry.node_id === target.node);
	if (slots.length === 0) throw new Error(`node ${JSON.stringify(String(target.node))} is not on the list of this dispatch: it is not on the dispatch cell the plan names (not in hand, its session was already opened, or its handoff ticket is already in).`);
	return {
		plan,
		slots
	};
}
/**
* The readiness reading of one dispatch: the eligibility block
* ({@link dispatchPlanSlots}) run as a question instead of a refusal. `ready: false` carries the
* real dispatch's own refusal sentence in `reason` — the same words the preparation throws — so a
* rehearsal can report the block and a caller can read it without catching anything.
*/
async function dispatchReadinessOf(root, target = {}, options = {}) {
	try {
		await dispatchPlanSlots(root, target, options);
		return { ready: true };
	} catch (error) {
		return {
			ready: false,
			reason: messageOf(error)
		};
	}
}
/**
* Prepare the material of one dispatch. It reads a read-only plan first: only when the plan hands back a
* dispatch does it land the prompt of every node in hand that has no session open yet at that prompt's
* location (atomic write, the same bytes on a repeated preparation, no second copy), set up this round's run
* doc in the node directory (the first preparation writes it, and once written it belongs to the session),
* and hand the handoff template back with the material. When the plan hands back something other than a
* dispatch it says so on the spot with nothing written — read `conductor.next`'s answer first.
*/
async function prepareDispatch(root, target = {}, options = {}) {
	const paths = recordPaths(root);
	const { plan, slots } = await dispatchPlanSlots(root, target, options);
	const folders = await (options.assembly ?? pluginAssemblyOf(root, options.pluginsDir, void 0, options.disabledPlugins)).folders();
	const declaredKnobs = declaredKnobSpecs(folders);
	assertLedgerInitialized(paths);
	const { nodes } = await readNodeTable(paths);
	const cycle = cycleViewFromLedger(paths, await readStateLedger(paths), plan.cycle);
	const chain = await resolveConfig(root, {
		homeDir: options.homeDir,
		declaredKnobs,
		cycle: plan.cycle
	});
	const prepared = [];
	for (const entry of slots) {
		const record = nodeFromTable(nodes, entry.node_id);
		const specPath = nodeSpecPath(paths, entry.node_id);
		const method = await readSpecMethod(specPath);
		const nodeChain = await withNodeLayer(root, chain, {
			homeDir: options.homeDir,
			declaredKnobs,
			node: entry.node_id
		});
		const selection = selectionForHostOf(nodeChain["model"]?.value, typeof nodeChain["host"]?.value === "string" && nodeChain["host"].value !== "" ? nodeChain["host"].value : options.drivingHost, options.drivingHost);
		const doc = buildRunDoc({
			cycle,
			node: record,
			nodeId: entry.node_id,
			specPath,
			method,
			whenShelved: nodeChain["when_shelved"]?.value === "continue" ? "continue" : "stop",
			parallel: typeof nodeChain["parallel"]?.value === "number" ? nodeChain["parallel"].value : 1,
			model: selection?.model,
			effort: selection?.effort
		});
		const runDocPath = nodeRunDocPath(paths, entry.node_id);
		try {
			await exclusiveCreateBytes(runDocPath, textBytes(doc));
		} catch (error) {
			if (!isExistingPath(error)) throw error;
		}
		const promptPath = launchPromptPath(paths, plan.cycle, entry.node_id);
		await atomicWriteBytes(promptPath, textBytes(promptTextOf(entry.node_id)));
		const readings = await ticketReadings(root, folders, {
			homeDir: options.homeDir,
			cycle: plan.cycle,
			chain: nodeChain
		});
		prepared.push({
			node_id: entry.node_id,
			node_title: entry.node_title,
			mode: entry.mode,
			prompt: promptPath,
			prompt_text: entry.prompt_text,
			run_doc: runDocPath,
			handoff_template: handoffTemplate(plan.cycle, entry.node_id, readings)
		});
	}
	return {
		cycle: plan.cycle,
		nodes: prepared
	};
}
// src/conductor/dispatch.ts
/** The planning and dispatch-side verbs: the next plan, material preparation, dispatch and its rehearsal, and started-claim reads. */
function conductorDispatchVerbs(ctx) {
	const { root, paths, options, executor } = ctx;
	const reviewBlock = async (identity, cycle, host) => identity === "review" ? ctx.reviewForkBlock(cycle, { targetHost: host }) : null;
	async function dispatchWithFault(input, fault) {
		const { cycle, cycleId, nodeId, known, material: cell } = await ctx.dispatchScene(input);
		const nodeTitle = String(known.title ?? "");
		if (cell.started) return {
			action: "already_open",
			cycle: cycleId,
			node_id: nodeId,
			node_title: nodeTitle,
			prompt: launchPromptPath(paths, cycleId, nodeId),
			prompt_text: promptTextOf(nodeId)
		};
		await ctx.refuseBlockedSchedule(cycle);
		const host = await ctx.hostOf(cycle, nodeId, input?.host);
		const reviewReason = await reviewBlock(known.inserted_by, cycleId, host);
		if (reviewReason !== null) throw new RecordError("dispatch_blocked", paths.stateJson, reviewReason);
		const { assembly, folders, ctx: pluginContextValue, warnings } = await ctx.pluginContext({
			cycle,
			nodeId
		});
		const reasons = await collectGates("dispatch", pluginContextValue, folders, warnings, false, assembly);
		if (reasons.length > 0) throw new RecordError("dispatch_blocked", paths.stateJson, `dispatch of node "${nodeId}" is blocked by plugin gate(s):\n` + reasons.map((reason) => `  - ${reason}`).join("\n"));
		if (executor === void 0) throw new Error("conductor.dispatch needs an injected executor (RecordOpenOptions.executor)");
		const promptPath = launchPromptPath(paths, cycleId, nodeId);
		let material;
		if (cell.prompt_on_disk) material = {
			prompt: promptPath,
			prompt_text: promptTextOf(nodeId)
		};
		else {
			const slot = (await prepareDispatch(root, {
				cycle: cycleId,
				node: nodeId
			}, ctx.prepareOptions(assembly))).nodes[0];
			if (slot === void 0 || slot.node_id !== nodeId) throw new Error(`node ${nodeId} is not on this dispatch's list (not in hand, its session is already out, or it already filed a ticket); nothing was prepared`);
			material = slot;
		}
		const selection = await ctx.selectionOf(cycle, nodeId, input?.model, input?.effort, host);
		warnings.push(...await ctx.selectionWarnings(host, selection));
		const dryRun = envSpawnDryRun();
		const request = {
			cycle: cycleId,
			node: nodeId,
			role: "execute",
			...known.inserted_by === void 0 ? {} : { inserted_by: known.inserted_by },
			prompt: material.prompt_text,
			...selection.model === void 0 ? {} : { model: selection.model },
			...selection.effort === void 0 ? {} : { effort: selection.effort },
			...host === void 0 ? {} : { host },
			...dryRun ? { dryRun: true } : {}
		};
		const claim = dryRun ? void 0 : await ctx.claimDispatch(cycle, nodeId);
		if (!dryRun && !claim) return {
			action: "already_open",
			cycle: cycleId,
			node_id: nodeId,
			node_title: nodeTitle,
			prompt: launchPromptPath(paths, cycleId, nodeId),
			prompt_text: promptTextOf(nodeId)
		};
		let session;
		try {
			session = await executor.dispatch(request);
		} catch (error) {
			if (claim) {
				if (await ctx.finishDispatch(claim, null).catch(() => false)) await ctx.noteDispatchFault(cycleId, nodeId, error, fault?.source ?? "dispatch");
				fault?.handled();
			} else if (dryRun) fault?.handled();
			throw error;
		}
		if (claim) try {
			await ctx.finishDispatch(claim, { warnings });
		} catch (error) {
			throw ctx.claimMissingError(nodeId, session, error);
		}
		const receipt = {
			action: "opened",
			cycle: cycleId,
			node_id: nodeId,
			node_title: nodeTitle,
			prompt: material.prompt,
			prompt_text: material.prompt_text,
			session
		};
		setWarnings(receipt, warnings);
		return receipt;
	}
	return {
		next: async (input) => {
			const plan = await planNext(root, input ?? {}, { homeDir: options.homeDir });
			const faults = await readRelayFaults(root);
			const faultNodeId = ["node_id" in plan && typeof plan.node_id === "string" ? plan.node_id : void 0, ..."nodes" in plan && Array.isArray(plan.nodes) ? plan.nodes.map((item) => typeof item === "object" && item !== null && "node_id" in item && typeof item.node_id === "string" ? item.node_id : void 0).filter((id) => id !== void 0) : []].find((id) => id !== void 0 && faults[id] !== void 0);
			if (faultNodeId !== void 0) return {
				...plan,
				last_relay_fault: faults[faultNodeId]
			};
			return plan;
		},
		prepare: async (input) => {
			const cycle = await ctx.resolveCycle(input?.cycle);
			const cycleId = String(cycle.id ?? "");
			return prepareDispatch(root, {
				cycle: cycleId,
				...input?.node === void 0 || input.node === "" ? {} : { node: input.node }
			}, ctx.prepareOptions());
		},
		dispatch: (input) => dispatchWithFault(input),
		dispatchWithFault,
		/**
		* The rehearsal of one dispatch: the same gates (a dispatch-time block is reported, not thrown) and the same
		* eligibility reads (a dispatch-time block and the plan's own refusal are reported in `blocked`,
		* not thrown; a cell whose session is already out reads like the `already_open` the real call
		* answers) and the same resolution chains, with the material only *named*. Nothing is claimed,
		* nothing is landed, and the executor is not asked for a session — a rehearsal is a reading of
		* what the real call would hand over, and `ready` says whether it would hand anything at all.
		*/
		dispatchPreview: async (input) => {
			const { cycle, cycleId, nodeId, known, material: cell } = await ctx.dispatchScene(input);
			await ctx.refuseBlockedSchedule(cycle);
			const { assembly, folders, ctx: pluginContextValue, warnings } = await ctx.pluginContext({
				cycle,
				nodeId,
				preview: true
			});
			const blocked = await collectGates("dispatch", pluginContextValue, folders, warnings, true, assembly);
			const prompt = launchPromptPath(paths, cycleId, nodeId);
			const host = await ctx.hostOf(cycle, nodeId, input?.host);
			const reviewReason = await reviewBlock(known.inserted_by, cycleId, host);
			if (reviewReason !== null && !cell.started) blocked.push(reviewReason);
			const selection = await ctx.selectionOf(cycle, nodeId, input?.model, input?.effort, host);
			if (cell.started) blocked.push(`${short$1(nodeId)} already has its session out (the started claim is on disk): the real dispatch answers already_open and opens nothing`);
			else if (cell.prompt_on_disk && !cycleHoldingIds(cycle).includes(nodeId)) blocked.push(`cycle "${cycleId}" is no longer holding ${nodeId}; the prompt cannot be dispatched again`);
			else if (!cell.prompt_on_disk) {
				const readiness = await dispatchReadinessOf(root, {
					cycle: cycleId,
					node: nodeId
				}, ctx.prepareOptions(assembly));
				if (!readiness.ready && readiness.reason !== void 0) blocked.push(readiness.reason);
			}
			const routeWarnings = await ctx.selectionWarnings(host, selection);
			return {
				action: "dispatch",
				dry_run: true,
				cycle: cycleId,
				node_id: nodeId,
				node_title: String(known.title ?? ""),
				prompt,
				prompt_text: promptTextOf(nodeId),
				material: cell.prompt_on_disk ? "on_disk" : "to_land",
				ready: blocked.length === 0,
				...selection.model === void 0 ? {} : { model: selection.model },
				...selection.effort === void 0 ? {} : { effort: selection.effort },
				...host === void 0 ? {} : { host },
				blocked,
				warnings: [...warnings, ...routeWarnings]
			};
		},
		startedHolding: async (input) => {
			assertLedgerInitialized(paths);
			const cycle = await ctx.resolveCycle(input?.cycle);
			const cycleId = String(cycle.id ?? "");
			return cycleHoldingIds(cycle).filter((nodeId) => isFileThere(startedMarkerPath(paths, cycleId, nodeId)));
		}
	};
}
// src/conductor/settle.ts
/** The settlement verbs: `settle` (one node's end), `settlePreview` (its rehearsal) and `close` (settle then the applier's steps with no session). */
function conductorSettleVerbs(ctx) {
	const { root, options, cycles } = ctx;
	return {
		settle: async (input) => {
			let settledNodeId;
			const settled = await ctx.settleNode(input, (nodeId) => {
				settledNodeId = nodeId;
			});
			if (settledNodeId !== void 0) {
				const warnings = [...warningsOf(settled)];
				await washRelayFault(root, settledNodeId, warnings);
				setWarnings(settled, warnings);
			}
			return settled;
		},
		settlePreview: async (input) => {
			const { cycle, cycleId, nodeId, sig } = await ctx.settleScene(input);
			const { assembly, folders, ctx: pluginContextValue, warnings } = await ctx.pluginContext({
				cycle,
				nodeId,
				sig,
				preview: true
			});
			const settle = await settleClose(root, cycle, nodeId, sig, { homeDir: options.homeDir });
			const target = settle.filled[0]?.id ?? null;
			const offers = await collectOffers("close", pluginContextValue, folders, warnings, true, assembly);
			const plan = await planNext(root, {
				cycle: cycleId,
				after: nodeId
			}, { homeDir: options.homeDir });
			return {
				action: "settle",
				dry_run: true,
				cycle: cycleId,
				node_id: nodeId,
				result: settle.outcome,
				delivered: settle.delivered,
				graph: settle.delivered ? "completed" : "shelved",
				target,
				filled: settle.filled.map((row) => row.id),
				seam: offers.map((offer) => ({
					plugin: offer.plugin,
					title: offer.title,
					identity: offer.identity,
					note: offer.note,
					why: offer.why
				})),
				warnings,
				plan
			};
		},
		close: async (input) => {
			let settledNodeId;
			const settled = await ctx.settleNode(input, (nodeId) => {
				settledNodeId = nodeId;
			});
			const warnings = [...warningsOf(settled)];
			if (settledNodeId !== void 0) await washRelayFault(root, settledNodeId, warnings);
			const cycleId = String(settled.id ?? "");
			await ctx.applySteps(cycleId, { openSessions: false });
			const after = await cycles.show(cycleId);
			setWarnings(after, warnings);
			return after;
		}
	};
}
// src/conductor/handoff.ts
/** The ticket verbs: writing one handoff ticket and reading the ticket shape this line asks for. */
function conductorHandoffVerbs(ctx) {
	const { root, paths, options } = ctx;
	return {
		handoff: async (input) => {
			assertLedgerInitialized(paths);
			const cycleId = input?.cycle;
			const nodeId = input?.node;
			if (typeof cycleId !== "string" || cycleId === "" || typeof nodeId !== "string" || nodeId === "") throw new TypeError("conductor.handoff needs { cycle, node, status, summary } (outputs optional)");
			const status = input.status;
			if (!VALID_NODE_RESULTS.includes(status)) throw new Error(`a ticket's status must be one of ${JSON.stringify([...VALID_NODE_RESULTS].sort())}; a \`pending\` ticket is the mark a retry leaves behind (ledger.cycles.retry), not one a session files`);
			const summary = input.summary;
			if (typeof summary !== "string") throw new TypeError("conductor.handoff needs a one-line summary (a string)");
			const outputs = input.outputs ?? {};
			if (!isJsonObject(outputs)) throw new TypeError("conductor.handoff outputs must be a JSON object");
			const cycle = await ctx.resolveCycle(cycleId);
			const resolvedNodeId = await ctx.heldNodeId(cycle, nodeId);
			if (!cycleHoldingIds(cycle).includes(resolvedNodeId)) throw notHoldingError(paths, cycle, resolvedNodeId, "; nothing was written. A node this line already closed out is the usual reason: put it back in play and pin the line on it again.");
			return withLedgerLock(paths, async () => {
				const line = await ctx.resolveCycle(cycleId);
				if (!cycleHoldingIds(line).includes(resolvedNodeId)) throw notHoldingError(paths, line, resolvedNodeId, "; nothing was written. A node this line already closed out is the usual reason: put it back in play and pin the line on it again.");
				return writeHandoffTicket(paths, cycleId, resolvedNodeId, {
					status,
					summary,
					outputs
				});
			});
		},
		handoffForm: async (input) => {
			const cycle = await ctx.resolveCycle(input?.cycle);
			const cycleId = String(cycle.id ?? "");
			const nodeId = input?.node === void 0 || input.node === "" ? void 0 : String(input.node);
			const folders = await pluginAssemblyOf(root, options.pluginsDir, void 0, options.disabledPlugins).folders();
			return {
				cycle: cycleId,
				readings: (await ticketReadings(root, folders, {
					homeDir: options.homeDir,
					cycle: cycleId,
					...nodeId === void 0 ? {} : { node: nodeId }
				})).map((slot) => ({
					key: slot.key,
					ask: slot.ask
				}))
			};
		}
	};
}
// src/legacy.ts
/**
* The one module that still knows the old record directory: a workspace that ran the pipeline before
* the rename holds its records under `.pf`, and this module is the only place that spelling is
* written — the three readers that must act on it ask here rather than spelling the directory
* themselves:
*
* - the wake (`src/host/wake.ts`), because a workspace with only the old directory has to reach
*   `migrate` and `doctor` before it can reach anything else;
* - the panel's record read (`src/host/records.ts`), because "there is an old directory here" is a
*   reading of its own and not a blank panel;
* - `doctor` and `migrate` themselves, which are the only two words allowed to name it back to a
*   person.
*
* Nothing here reads a record, and nothing here writes one. This module answers three questions
* about a workspace root — is there one, can it be recognised, may it be moved — and carries the
* sentence the panel's link hands to a person.
*/
/**
* The record directory as it was spelled before the rename. This is the only copy of that literal
* in the tree: a second copy is a second answer to "which directory is the old one".
*/
const LEGACY_DIR_NAME = ".pf";
/** The old record directory of one workspace root. */
function legacyRecordDir(root) {
	return join(root, ".pf");
}
/**
* Whether this root holds a directory under the old name at all. A path that cannot be stat-ed is
* not one: a root that is not there answers as the workspace that never had a record (a directory
* that is there but cannot be read is thrown — the foundation's one reading, `isDirectoryThere`).
*/
function hasLegacyRecord(root) {
	return isDirectoryThere(legacyRecordDir(root));
}
/**
* Whether the old directory is one `init` laid down: the same marks every record directory carries,
* `.gitignore` and `.gitattributes`. A `.pf` that is not marked is somebody else's directory that
* happens to share the name, and the pipeline treats it as absent every place but `migrate`, which
* says so rather than guessing.
*
* The marks are asked by the layout's one reading (`carriesInitMarks`, over the table's `INIT_MARKERS`),
* not restated here: the day a third mark lands, both readings learn it at once.
*/
function isRecognizableLegacyRecord(root) {
	return hasLegacyRecord(root) && carriesInitMarks(legacyRecordDir(root));
}
/**
* The one sentence per refusal, beside the type it is exhaustive over: `migrate` folds it into the
* error a refused move throws, and `doctor`'s record-directory cell says the same fact — one table,
* so a sixth refusal lands in both at once instead of falling quietly into two privately-written
* fallback sentences. Each entry spells its fact with the two record directories of the workspace
* it refused; the caller adds its own half (what to do next, what did not happen).
*/
const MIGRATION_REFUSAL_SENTENCES = {
	absent: () => "there is nothing to move here",
	"both-present": ({ oldDir, newDir }) => `both ${oldDir} and ${newDir} are here, and which records are the true ones is a judgement no word can make`,
	unrecognizable: ({ oldDir }) => `${oldDir} is here but does not carry the marks an init lays down, so it may not be a record directory of this pipeline at all`,
	"tracked-by-git": ({ oldDir }) => `${oldDir} is tracked by this project's git, and renaming it would half-remove it from the repository's history`,
	locked: ({ oldDir }) => `${oldDir} holds the record lock, so a run is in flight and the records must not move under it`,
	worktrees: ({ oldDir }) => `${oldDir} holds a parallel-mode worktree, and a worktree's git metadata carries absolute paths`
};
/** The sentence one refusal is said with, spelled with this workspace's two record directories. */
function migrationRefusalSentence(refusal, dirs) {
	return MIGRATION_REFUSAL_SENTENCES[refusal](dirs);
}
/**
* Whether one record directory an `init` laid down holds a worktree of the parallel mode. The
* directory is the record tree's own, not a repository's: an empty `worktrees/` is a worktree
* reading of zero. The location comes from `paths.ts` (`worktreesIn`), the one module that spells it.
*/
function holdsWorktrees(recordDir) {
	const dir = worktreesIn(recordDir);
	return isDirectoryThere(dir) && readdirSync(dir, { withFileTypes: true }).length > 0;
}
/** Whether the cross-process lock is present: a run that holds it is a run that must not be moved. */
function lockHeld(recordDir) {
	return isFileThere(ledgerLockIn(recordDir));
}
/**
* Whether the project's git tracks the old record directory. Asked through the injected runner and
* nothing else: the engine starts no process, the argv and the reading of the answer come from the
* one git-facts table (`initledger.trackedDirArgs` / `saysTracked`), and a git that cannot answer is
* read as "not tracked" — the migration then proceeds and the tracked-directory check `init` performs
* catches the mistake before a byte lands.
*/
async function trackedByProjectGit(root, git) {
	if (git === void 0) return false;
	try {
		return saysTracked(await git.run(root, trackedDirArgs(".pf")));
	} catch {
		return false;
	}
}
/**
* The one reading of "may this workspace's records be moved", shared by `doctor` and `migrate`.
*
* The order is the order a person needs: what is here, whether it is ours, whether git or a running
* process is holding it. A refusal says which of those it was and stops; there is no partial
* readiness.
*/
async function migrationPreconditions(root, git) {
	const legacyDir = legacyRecordDir(root);
	const recordDir = join(root, RECORD_DIR_NAME);
	if (!hasLegacyRecord(root)) return {
		ready: false,
		refusal: "absent"
	};
	if (!isRecognizableLegacyRecord(root)) return {
		ready: false,
		refusal: "unrecognizable"
	};
	if (isOccupied(recordDir)) return {
		ready: false,
		refusal: "both-present"
	};
	if (await trackedByProjectGit(root, git)) return {
		ready: false,
		refusal: "tracked-by-git"
	};
	if (lockHeld(legacyDir)) return {
		ready: false,
		refusal: "locked"
	};
	if (holdsWorktrees(legacyDir)) return {
		ready: false,
		refusal: "worktrees"
	};
	return {
		ready: true,
		legacyDir,
		recordDir
	};
}
/**
* The first thing the panel's link sends into a new session: a person clicks "let an agent finish
* this", and the agent arrives already knowing which directory moved and what it is being asked to
* do with it. It is a fixed sentence rather than a composed one — a prompt assembled from the
* workspace would be a second place that spells both directories.
*/
const CONSULT_PROMPT = "/sw-route 本工作区的记录目录已由 .pf 更名为 .superworker。请先解释这次变更的影响，再完成迁移。";
/**
* The standing corner's unassigned-classification sentence, spelled here beside the migration
* consult's so the panel carries no copy of it: one fixed instruction the host hands a fresh
* session when the overview's unassigned gate is pressed, naming the tool and the two reading
* words it may run. It judges nothing here — proposing how each unassigned node is handled is the
* session's own conversation with its reader.
*/
const UNASSIGNED_PROMPT = "Inspect the unassigned nodes in this workspace using the `superworker` tool (run `dag --help` / `cycle --help` if needed, then `dag list` and `cycle list`). Review their titles, dependencies, and existing cycles, and propose to the user how to handle each unassigned node — assign into an existing cycle, open a new cycle, or shelve/remove it — and wait for user confirmation before mutating the record.";
// src/doctor.ts
/**
* The three-cell check-up of the record face: the records are complete, no reference dangles, nothing cycles.
*
* A project with no `.superworker/` does not count as red — a new project has not set up a record directory yet, and
* this cell only says it should run `init` once. While the record directory is there, one missing file of
* `init`'s layout is named (the names come from the one layout table, `LAYOUT_FILE_NAMES`, so the doctor
* and `init` cannot disagree about what the layout is); the graph goes through the criteria of
* `ledger.dag.validate` (cycles, dangling dependencies); and the nodes a line holds must still be on the
* graph, with unrecognised ones named.
*/
async function recordChecks(paths, dag) {
	const gaps = [];
	const initialized = isDirectoryThere(paths.recordDir);
	if (initialized) {
		for (const name of LAYOUT_FILE_NAMES) if (!isFileThere(join(paths.recordDir, name))) gaps.push(`${RECORD_DIR_NAME}/${name} is missing`);
	}
	const graph = await dag.validate();
	const snapshot = await readGraphSnapshot(paths);
	const cycles = (await readStateLedger(paths)).cycles;
	const dangling = [];
	for (const cycle of cycles) {
		for (const id of cycleHoldingIds(cycle)) if (!ownsKey(snapshot.nodes, id)) dangling.push(`cycle "${cycle.id}" holds ${id}, which is not on the graph`);
		for (const id of cycleNodesOf(cycle)) if (!ownsKey(snapshot.nodes, id)) dangling.push(`cycle "${cycle.id}" colors ${id}, which is not on the graph`);
	}
	return [
		{
			name: "records",
			ok: gaps.length === 0,
			detail: !initialized ? `there is no ${RECORD_DIR_NAME} here yet (a new project runs ledger.init)` : gaps.length === 0 ? `the layout (${LAYOUT_FILE_NAMES.join(", ")}) is all in place` : gaps.join("\n")
		},
		{
			name: "graph",
			ok: graph.ok,
			detail: graph.ok ? `${graph.total} node(s), no cycles and no dangling references` : graph.problems.map((problem) => problem.text).join("\n")
		},
		{
			name: "cycles",
			ok: dangling.length === 0,
			detail: dangling.length === 0 ? cycles.length === 0 ? "no cycles yet" : `${cycles.length} cycle(s), every held node is on the graph` : dangling.join("\n")
		}
	];
}
/**
* One question put to git with a bound on the wait: the answer, or `null` when nothing came back in time.
*
* The bound cancels nothing — a git is left to run to its own end, this call merely stops waiting on it,
* which is the whole point: the check-up must be able to come back even when a git does not. The
* milliseconds really waited are handed back so the red cell can say how long it was.
*/
function boundedGitAnswer(git, root, args, timeoutMs) {
	return new Promise((resolve, reject) => {
		const startedAt = Date.now();
		let settled = false;
		const timer = setTimeout(() => {
			if (settled) return;
			settled = true;
			resolve({
				result: null,
				waitedMs: Date.now() - startedAt
			});
		}, timeoutMs);
		git.run(root, args).then((result) => {
			clearTimeout(timer);
			if (settled) return;
			settled = true;
			resolve({
				result,
				waitedMs: Date.now() - startedAt
			});
		}, (error) => {
			clearTimeout(timer);
			if (settled) return;
			settled = true;
			reject(error);
		});
	});
}
/**
* The red cell of a git question that stayed unanswered within the bound: which question it was and how
* long was waited, why that reds this cell, and what to do about it. A registration that was never read
* is not certified as there — certifying it would tell a person to keep a line nothing has confirmed.
*/
function unansweredCell(args, waitedMs, timeoutMs) {
	return {
		name: "merge-driver",
		ok: false,
		detail: `git did not answer within ${timeoutMs} ms (waited ${waitedMs} ms) for \`git ${args.join(" ")}\`: the registration of the merge driver cannot be read here, and a registration that was never read is not certified as there, so this cell is red -- two branches that both changed a record may still come back as a plain git conflict; find out what git is waiting on in this project and run ledger.register`
	};
}
/**
* The merge-driver cell of the check-up: git's `merge.superworker.driver` is registered, and the
* registration is one this machine can actually answer.
*
* - not a git checkout, or no git handed in: **not red** — a project outside git has nowhere to
*   register a driver, and a reading that cannot be taken is never read as zero.
* - one of the questions put to git unanswered within `timeoutMs`: **red** — the registration is not
*   certified on a reading that never came back, and the cell names the question and the wait.
* - `merge.superworker.driver` absent: **red**, the same tier as an incomplete layout — merges of records
*   come back as plain git conflicts until it is registered. The driver is the key git runs.
* - `merge.superworker.driver` there but `merge.superworker.name` absent: **not red** — `merge.superworker.name` is only the
*   label git shows for the driver, so a merge is driven all the same; the detail still says the
*   pair `ledger.register` writes is incomplete.
* - registered in the absolute form (the quoted node path plus the quoted built entry), and both
*   those paths are files here: **not red**, but said out loud — the two paths it names are here,
*   and a moved checkout or another machine breaks them, so it should be re-registered then.
* - registered in that absolute form but pointing at paths that are not here (a moved checkout):
*   **red**, and the sentence names the paths that are gone.
* - registered as anything else — that is, a string this tree no longer writes at all, including the
*   command forms an older release wrote: **red**, with the value named and the re-register advice,
*   because nothing answers it and a merge of records still comes back as a plain git conflict.
*/
async function mergeDriverCheck(root, git, timeoutMs) {
	if (git === void 0) return {
		name: "merge-driver",
		ok: true,
		detail: "not asked: no git was handed in, so where the driver is registered cannot be read"
	};
	try {
		const checkout = await boundedGitAnswer(git, root, CHECKOUT_PROBE_ARGS, timeoutMs);
		if (checkout.result === null) return unansweredCell(CHECKOUT_PROBE_ARGS, checkout.waitedMs, timeoutMs);
		if (!isCheckoutAnswer(checkout.result)) return {
			name: "merge-driver",
			ok: true,
			detail: "not a git checkout: there is nowhere to register a merge driver, so nothing is missing"
		};
		const nameArgs = configKeyArgs("merge.superworker.name");
		const nameRead = await boundedGitAnswer(git, root, nameArgs, timeoutMs);
		if (nameRead.result === null) return unansweredCell(nameArgs, nameRead.waitedMs, timeoutMs);
		const driverArgs = configKeyArgs("merge.superworker.driver");
		const driverRead = await boundedGitAnswer(git, root, driverArgs, timeoutMs);
		if (driverRead.result === null) return unansweredCell(driverArgs, driverRead.waitedMs, timeoutMs);
		const name = configValueOf(nameRead.result);
		const driver = configValueOf(driverRead.result);
		if (driver === null) return {
			name: "merge-driver",
			ok: false,
			detail: `the merge driver is not registered (${name === null ? "merge.superworker.driver and merge.superworker.name" : "merge.superworker.driver"} missing): two branches that both changed a record come back as a plain git conflict -- run ledger.register`
		};
		const incompletePair = name === null ? ". The pair ledger.register writes is incomplete: merge.superworker.name (the label git shows for the driver, not what drives a merge) is not set -- run ledger.register to write the pair" : "";
		if (driverRunsHere(driver)) return {
			name: "merge-driver",
			ok: true,
			detail: `registered in the absolute form (${driver}): both quoted paths are here, but a moved checkout or another machine breaks that, and then a merge of records comes back as a plain git conflict -- re-register with ledger.register after a move${incompletePair}`
		};
		const absolute = readAbsoluteForm(driver);
		if (absolute.shaped) return {
			name: "merge-driver",
			ok: false,
			detail: `registered as ${driver}: the absolute form points at ${absolute.missing.join(" and ")}, which ${absolute.missing.length === 1 ? "is" : "are"} not on this machine any more (a moved checkout leaves its paths behind), so nothing answers a merge of records -- re-register it with ledger.register`
		};
		return {
			name: "merge-driver",
			ok: false,
			detail: `registered as ${driver}: that is not the absolute form this package writes (the quoted node path, the quoted built entry, then git's arguments), so nothing answers it and a merge of records comes back as a plain git conflict -- re-register it with ledger.register`
		};
	} catch {
		return {
			name: "merge-driver",
			ok: true,
			detail: "not asked: git answered nothing this time, so the registration is not judged"
		};
	}
}
/**
* The cells about which directory holds this workspace's records, and whether a move is possible.
*
* A workspace that has not been
* moved forward is not broken — its records are all there — but this plugin reads one directory only,
* so the panel is blank and the agent's words answer about records that are not the ones on disk. The
* cell says which of the two situations the workspace is in and what moves it forward.
*
* A move is a judgement, not a button, and the doctor is not the place that makes it: the refusals
* come from the same reading `migrate` uses (`migrationPreconditions`), so the two words cannot
* disagree about whether this workspace can be moved. A directory under the older name that this
* pipeline never laid down is not ours to judge and gets no cell at all — the reading treats it as
* absent everywhere.
*
* The second cell is red: a record directory tracked by the project's own git is a state `init`
* refuses and no word can undo, because taking it back out of history is a person's decision.
*/
async function migrationChecks(root, git, timeoutMs) {
	const cells = [];
	if (hasLegacyRecord(root) && isRecognizableLegacyRecord(root)) {
		const reading = await migrationPreconditions(root, git);
		if (!reading.ready) cells.push({
			name: "record-directory",
			ok: true,
			detail: `${migrationRefusalSentence(reading.refusal, {
				oldDir: legacyRecordDir(root),
				newDir: join(root, RECORD_DIR_NAME)
			})} — consult an agent`
		});
		else cells.push({
			name: "record-directory",
			ok: true,
			detail: `the records are still under the older directory name, and this plugin reads ${RECORD_DIR_NAME}/ only: run \`migrate 0.1.0\` to move them forward`
		});
	}
	if (git !== void 0 && isOccupied(join(root, ".superworker"))) {
		const tracked = await boundedGitAnswer(git, root, trackedDirArgs(RECORD_DIR_NAME), timeoutMs);
		if (tracked.result !== null && saysTracked(tracked.result)) cells.push({
			name: "record-tracked",
			ok: false,
			detail: `this project's git tracks ${RECORD_DIR_NAME}/: the records belong to the machine that runs the pipeline and must not be in the repository -- consult an agent, since taking them back out of history is not this plugin's call`
		});
	}
	return cells;
}
/**
* The migration hint a line record carries when it still names the retired per-line kit kind. The
* sentence is fixed (the one wording every reader of this state hands over); the cell is a hint, not
* a red — an old record is read fine (unknown keys are skipped), it just says something the engine no
* longer writes back.
*/
const LEGACY_CYCLE_KIND_HINT = "Legacy cycle field \"kind\" detected; cycle.kind has been retired — manage code-engineering plugins via the \"code\" knob.";
/**
* The migration hint for a project config that states no explicit `code` setting. Fixed sentence,
* and again a hint: the chain answers from the factory cells until the project states its own.
*/
const MISSING_CODE_HINT = "Project config has no explicit \"code\" setting; set \"code\" (on/off) or apply a starter preset to decouple from global defaults.";
/**
* The two starter-preset migration cells, each present only when the state it names is here:
*
* - `cycle-kind` — a line record in `state.json` still carries a `kind` key (a field the engine
*   retired). The record is read fine, so the cell is green and its detail is the fixed hint.
* - `config-code` — the project config states no explicit `code` setting. Same shape: green, fixed
*   hint, and the host's one-click apply is what moves it forward. A config this standing cannot
*   take — a file that is there but reads no document — earns no such hint: "no explicit code" is
*   then a guess over bytes nobody read, and the hint's advice names writes that cannot land while
*   the file stays unparsable. The settings verbs are what name that state, not this cell.
*
* Both cells stay out of the report until the record directory is there at all: a project that never
* ran `init` has no project config to speak of, and the `records` cell is the one that says to run
* it. A `state.json` this reading cannot take is no cell here either — the cells that own those
* files name them.
*/
async function presetChecks(root, options = {}) {
	const cells = [];
	const paths = recordPaths(root);
	if (!isDirectoryThere(paths.recordDir)) return cells;
	try {
		if ((await readStateLedger(paths)).cycles.some((record) => Object.hasOwn(record, "kind"))) cells.push({
			name: "cycle-kind",
			ok: true,
			detail: LEGACY_CYCLE_KIND_HINT
		});
	} catch {}
	if ((await starterPresetStanding(root, { homeDir: options.homeDir })).hintApplies) cells.push({
		name: "config-code",
		ok: true,
		detail: MISSING_CODE_HINT
	});
	return cells;
}
/** The hint a settings layer carries while its route is still stored in the one-word shape. */
const LEGACY_MODEL_STRING_HINT = "A model route is stored as one bare word, from before routes were keyed by host. It is still read — as the route of the host reading it, and of no other — so this project keeps working. Rewrite it once with `config set model <route> --host <host>` (adding --cycle / --node / --global for that layer) to say whose word it is.";
/** The hint a route stored under a host that will never read it earns. */
const MODEL_HOST_MISMATCH_HINT = "A model route is stored under a host key this cell does not open on. Nothing fails — the host that really runs the work finds no route and opens on its own default — but the entry is doing no work. State it under the host that runs that work.";
/** Read one layer file for this check-up: `null` when it is absent or unreadable (another cell owns that). */
async function modelCellOfFile(path) {
	try {
		const read = await readJsonFile(path);
		if (read.kind !== "present") return null;
		const data = read.value;
		return isJsonObject(data) ? data : null;
	} catch {
		return null;
	}
}
/** The host names one `model` map states, in the order the file lists them: a bare route string or a bound entry object (model, optional effort) both count — an entry the map gate would read is an entry this check-up sees. */
function routeHostsOf(value) {
	if (!isJsonObject(value)) return [];
	return Object.entries(value).filter(([, route]) => {
		if (typeof route === "string") return route.trim().length > 0;
		if (!isJsonObject(route)) return false;
		const model = route["model"];
		return typeof model === "string" && model.trim().length > 0;
	}).map(([host]) => host);
}
/**
* The two model-shape cells, each present only when the state it names is here:
*
* - `model-legacy-string` — a settings layer still stores `model` as one bare word. The value is read
*   fine (as the route of the host reading the record, and of no other — `routeForHostOf`), so the cell
*   is green and its detail is the fixed hint. That reading *is* the whole compatibility promise: an old
*   file never crashes and never hands one harness another's word, and the person is told how to move it on.
* - `model-host-mismatch` — a `model` map names hosts, and none of them is a host its cells open on.
*   This one is red, not because anything breaks (the real host opens on its own default, which is the
*   designed answer) but because a route somebody wrote is silently doing no work — the one mistake the
*   per-host shape makes possible, and therefore the one worth a red cell.
*
* Both criteria are local: a stored key against the host names this project's own records resolve to.
* Neither asks any harness what a route means; a route is an opaque word here.
*/
async function modelChecks(root, options = {}) {
	const cells = [];
	const paths = recordPaths(root);
	if (!isDirectoryThere(paths.recordDir)) return cells;
	const found = [];
	const take = async (where, cycle, path, isGlobal = false) => {
		const data = await modelCellOfFile(path);
		if (data === null || !Object.hasOwn(data, "model")) return;
		found.push({
			where,
			cycle,
			isGlobal,
			value: data["model"]
		});
	};
	await take(`${RECORD_DIR_NAME}/config.json`, null, paths.configJson);
	await take("~/.superworker/config.json", null, globalConfigPath(options.homeDir), true);
	try {
		const { nodes } = await readNodeTable(paths);
		for (const id of Object.keys(nodes)) await take(`${RECORD_DIR_NAME}/nodes/${id}/config.json`, null, nodeConfigPath(paths, id));
	} catch {}
	/** The hosts one line's cells resolve to, read off the records: the line's own, and each held node's. */
	const hostsOfCycle = async (record) => {
		const hosts = /* @__PURE__ */ new Set();
		const policies = record.policies;
		if (isJsonObject(policies)) {
			const stated = policies["host"];
			if (typeof stated === "string" && stated !== "") hosts.add(stated);
		}
		try {
			for (const nodeId of cycleHoldingIds(record)) {
				const nodeHost = (await modelCellOfFile(nodeConfigPath(paths, nodeId)))?.["host"];
				if (typeof nodeHost === "string" && nodeHost !== "") hosts.add(nodeHost);
			}
		} catch {}
		return [...hosts];
	};
	const hostsByCycle = /* @__PURE__ */ new Map();
	try {
		const ledger = await readStateLedger(paths);
		for (const record of ledger.cycles) {
			const id = typeof record.id === "string" ? record.id : "";
			const policies = record.policies;
			if (policies !== void 0 && policies !== null && Object.hasOwn(policies, "model")) found.push({
				where: `${RECORD_DIR_NAME}/state.json line ${JSON.stringify(id)}`,
				cycle: id,
				isGlobal: false,
				value: policies["model"]
			});
			hostsByCycle.set(id, await hostsOfCycle(record));
		}
	} catch {}
	for (const cell of found) {
		if (typeof cell.value === "string") {
			if (cell.value.trim().length > 0) cells.push({
				name: "model-legacy-string",
				ok: true,
				detail: `${LEGACY_MODEL_STRING_HINT}\n  at ${cell.where}`
			});
			continue;
		}
		if (cell.isGlobal) continue;
		const hosts = routeHostsOf(cell.value);
		if (hosts.length === 0) continue;
		const used = cell.cycle === null ? [...new Set([...hostsByCycle.values()].flat())] : hostsByCycle.get(cell.cycle) ?? [];
		if (used.length === 0) continue;
		if (hosts.some((host) => used.includes(host))) continue;
		cells.push({
			name: "model-host-mismatch",
			ok: false,
			detail: `${MODEL_HOST_MISMATCH_HINT}\n  at ${cell.where}: stores ${hosts.join(", ")}; the cells it governs open on ${used.join(", ")}`
		});
	}
	return cells;
}
// src/plugins/skills.ts
/**
* A plugin's own skills: text that goes into the plugin folder, installed and removed with the plugin,
* changing no core. Two ways a skill and a declaration disagree are this module's: a method a metric
* names with no skill of its own, and one skill name shipped by two plugins.
*/
/** The directory convention of a plugin's own skills: `<plugin>/skills/<lang>/<method>/SKILL.md`, installed and removed with the plugin. */
const PLUGIN_SKILLS_DIR = "skills";
const PLUGIN_SKILL_FILE = "SKILL.md";
/** A skill folder a plugin ships: `skills/<lang>/<method>/`, ordered by name; a directory starting with a dot or with `__` does not count. */
function skillFolders(folder) {
	const root = join(folder.folder, PLUGIN_SKILLS_DIR);
	const out = [];
	if (!isDirectoryThere(root)) return out;
	const langs = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !e.name.startsWith("__")).map((e) => e.name).sort(byName);
	for (const lang of langs) {
		const langDir = join(root, lang);
		const methods = readdirSync(langDir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !e.name.startsWith("__")).map((e) => e.name).sort(byName);
		for (const method of methods) out.push({
			lang,
			method,
			folder: join(langDir, method)
		});
	}
	return out;
}
/**
* The skills one plugin ships, one line per method: the method name and the languages it comes in
* (`sw-conduct (en, zh)`). The doctor's listing prints these, so a plugin's block says what text it
* brings along, not only which command words and knobs it claims.
*/
function skillNamesOf(folder) {
	const byMethod = /* @__PURE__ */ new Map();
	for (const skill of skillFolders(folder)) {
		const langs = byMethod.get(skill.method) ?? [];
		langs.push(skill.lang);
		byMethod.set(skill.method, langs);
	}
	return [...byMethod.keys()].sort(byName).map((method) => `${method} (${byMethod.get(method).sort(byName).join(", ")})`);
}
/** The two ways skills and declarations disagree: a method a metric names has no skill in its own folder; or one skill name is shipped by two plugins. */
function skillProblems(folders) {
	const out = [];
	const owner = /* @__PURE__ */ new Map();
	for (const folder of folders) {
		const backed = /* @__PURE__ */ new Set();
		for (const skill of skillFolders(folder)) {
			if (isFileThere(join(skill.folder, "SKILL.md"))) backed.add(skill.method);
			const first = owner.get(skill.method);
			if (first === void 0) owner.set(skill.method, {
				plugin: folder.name,
				lang: skill.lang
			});
			else if (first.plugin !== folder.name) out.push(`skill ${JSON.stringify(skill.method)}: ${JSON.stringify(first.plugin)} ships it under ${PLUGIN_SKILLS_DIR}/${first.lang} and ${JSON.stringify(folder.name)} under ${PLUGIN_SKILLS_DIR}/${skill.lang} -- a skill belongs to one plugin`);
		}
		for (const method of methodsOf(folder)) if (!backed.has(method)) out.push(`plugin ${JSON.stringify(folder.name)}: method ${JSON.stringify(method)} has no skill of its own (no ${PLUGIN_SKILLS_DIR}/<lang>/${method}/${PLUGIN_SKILL_FILE} in its folder)`);
	}
	return out;
}
// src/plugins/standin.ts
/**
* doctor's stand-in context: the scene used when the implementation a declaration names is really asked once — a
* temporary project, a stand-in line, an empty graph. A knob the declaration configured takes the
* first usable value of its kind (number / integer / count take 1, word takes its first word, switch takes on); a declared
* reading whose source the core or the declaration itself can supply is given 1; every other reading honestly
* answers "none this round".
*
* The cells are read the way every other reader of a declaration reads them (`cells.ts`): a knob cell, its kind
* and its `values` list, and the core's own reading sources (whatever they are this round) — the stand-in only
* decides what value to put into the cell it was shown. A second reading of "what a knob cell is" would stop
* following the registry the day the core adds a kind or a reading source.
*
* **No subprocess, not one byte written.** capture answers empty text, run answers that it ran (the stand-in
* is there to answer the contract's shape, never to carry a command out), and spec_path only says
* the spelling of the location. Validation uses it to judge whether an implementation keeps the contract, never to
* change the graph or open a session.
*/
function standInContext(decl, project) {
	const knobs = group(decl, "knobs");
	const readings = group(decl, "readings");
	const values = /* @__PURE__ */ new Map();
	for (const [key, raw] of Object.entries(knobs)) {
		const cell = cellOf(raw);
		if (cell === null || Object.keys(cell).length === 0) continue;
		values.set(key, cellValue(cell));
	}
	const served = new Set(servedSources(decl));
	const numbers = /* @__PURE__ */ new Map();
	for (const [key, raw] of Object.entries(readings)) {
		const source = cellOf(raw)?.source;
		if (typeof source === "string" && served.has(source)) numbers.set(key, 1);
	}
	return {
		root: project,
		cycle: {
			id: "validator",
			title: "the validator's stand-in line",
			status: "active"
		},
		nodeId: null,
		sig: {},
		dag: { nodes: {} },
		target: null,
		projectRootOf,
		knob: (name) => Promise.resolve(values.get(name) ?? null),
		reading: (key) => Promise.resolve(numbers.get(key) ?? null),
		nodesInsertedBy: () => [],
		crossesLine,
		maintenanceSpec: (nodeId, words) => maintenanceSpecText(words, join(project, "stand-in", `${nodeId}.md`)),
		capture: () => Promise.resolve(""),
		run: () => Promise.resolve(true),
		specPath: (nodeId) => join(project, "stand-in", `${nodeId}.md`),
		base: pluginBase()
	};
}
/** The stand-in value of one declared cell: the first value this kind of cell allows (the cell itself says which kind it is), lifted to the count's own floor when it states one. */
function cellValue(cell) {
	const kind = cell.kind;
	if (!isKnownKind(kind)) return "on";
	if (kind === "number" || kind === "integer") return 1;
	if (kind === "count") return floorCell(cell.floor) ?? 1;
	if (kind === "word") {
		const words = wordsCell(cell.values);
		if (words !== void 0) return words[0];
	}
	return "on";
}
// src/plugins/doctor.ts
/**
* Doctor's strict face: every bad spot of the installed plugins, one sentence each. It throws nowhere
* along the way — a broken plugin comes back as a few lines of explanation. The tolerant side of the
* same questions lives in `host.ts`, and both read the door contract out of `doors.ts`.
*/
/**
* Every bad spot of the plugins: the shape and the references of each declaration, name conflicts, a missing
* implementation entry and load failures, the two ways skills disagree, a declared guide whose file is not on
* disk, a claimed source with no computing function, and one real question put to every implementation against a
* stand-in project.
*/
async function verifyPlugins(folders) {
	const problems = [];
	for (const folder of folders) problems.push(...folderProblems(folder));
	problems.push(...conflicts(folders));
	for (const folder of folders) if (isFileThere(implPathOf(folder))) await implOf(folder);
	const ownPaths = new Set(folders.map((f) => implPathOf(f)));
	for (const [path, sentence] of runtimeProblemsSeen()) if (ownPaths.has(path)) problems.push(sentence);
	problems.push(...skillProblems(folders));
	for (const folder of folders) {
		const decl = folder.decl;
		if (decl === null) continue;
		const impl = isFileThere(implPathOf(folder)) ? await implOf(folder) : null;
		if (impl === null) continue;
		for (const [source, cell] of Object.entries(sourceCells(decl))) if (typeof impl[cell.by] !== "function") problems.push(`plugin ${JSON.stringify(folder.name)}: source ${JSON.stringify(source)} says its number is computed by ${cell.by}() in ${PLUGIN_IMPL_NAME}, and there is no such function`);
		problems.push(...await liveCallProblems(folder, decl, impl));
	}
	return problems;
}
/**
* The rehearsal gaps doctor reports as a notice, never as a declaration problem: every plugin that declares a
* timing and ships no preview for it. The plugin still runs at the real timing; a rehearsal skips it and puts one
* WARNING line on the round, which is where the cost of the gap is paid.
*/
async function previewGaps(folders) {
	const gaps = [];
	for (const folder of folders) {
		const decl = folder.decl;
		if (decl === null || !usable(folder)) continue;
		const record = decl;
		const door = doorForAction(record.action);
		if (door === null) continue;
		const impl = isFileThere(implPathOf(folder)) ? await implOf(folder) : null;
		if (impl === null) continue;
		const cells = impl;
		if (typeof cells[door] !== "function") continue;
		if (typeof cells[previewDoorOf(door)] === "function") continue;
		gaps.push(`plugin ${JSON.stringify(folder.name)}: the ${String(record.timing ?? "?")}/${String(record.action ?? "?")} timing ships no ${previewDoorOf(door)}() -- a rehearsal skips it (one WARNING line)`);
	}
	return gaps;
}
/**
* One real question put against a stand-in project: the implementation has to answer (an offer / a reason
* sentence) or answer "none this round", and it must not throw along the way. The stand-in does no disk write and
* runs no command — validation may not prove an implementation lied by one graph edit or one session.
*
* The door contract allows asynchronous implementations (a door's signature in PluginImplModule is
* `unknown | Promise<unknown>`, and the runtime doors await it too), so the real question here waits the Promise
* inside the same try — a rejection falls into the raised branch and reports "raised", and a return value settles
* first and is judged for shape after. Without the wait, an asynchronous implementation would be wrong in all
* three directions for doctor: a rejected offer would look green (missed), a check returning a string would be
* taken as an object (false red), and a rejected Promise would be unhandled (an unhandled rejection, which inside
* the host process is ERR_UNHANDLED_REJECTION).
*/
async function liveCallProblems(folder, decl, impl) {
	const name = folder.name;
	const door = doorForAction(decl.action);
	if (door === null) return [];
	const cells = impl;
	const call = cells[door];
	const action = decl.action;
	if (typeof call !== "function") return [noDoor(door, action === "block" ? "block" : "insert", false, name).sentence];
	const standIn = mkdtempSync(join(tmpdir(), "superworker-plugin-check-"));
	try {
		const problems = await doorProblems(name, door, call, decl, standIn);
		const preview = cells[previewDoorOf(door)];
		if (typeof preview === "function") problems.push(...await doorProblems(name, previewDoorOf(door), preview, decl, standIn));
		return problems;
	} finally {
		rmSync(standIn, {
			recursive: true,
			force: true
		});
	}
}
/** One door asked on a stand-in project: the sentence it leaves when it raises, or when its answer is a shape its timing cannot read. */
async function doorProblems(name, door, call, decl, standIn) {
	let answer;
	try {
		answer = await call(standInContext(decl, standIn));
	} catch (error) {
		return [`plugin ${JSON.stringify(name)}: ${raisedDoor(door, error).sentence}`];
	}
	if (noneThisRound(answer)) return [];
	if (door.startsWith("check") && typeof answer !== "string") return [`plugin ${JSON.stringify(name)}: ${wrongAnswer(door, answer).sentence}`];
	if (door.startsWith("offer") && (typeof answer !== "object" || Array.isArray(answer))) return [`plugin ${JSON.stringify(name)}: ${wrongAnswer(door, answer).sentence}`];
	return [];
}
// src/preflight.ts
function worstSeverity(severities) {
	if (severities.includes("block")) return "block";
	if (severities.includes("warn")) return "warn";
	return "ok";
}
/**
* Read-only preflight over all unfinished nodes in a cycle, grouped by effective host.
* Never mutates records or starts sessions; external host checks run only through the
* caller-supplied `preflightHost` probe.
*/
async function preflightCycle(root, cycle, options = {}) {
	const paths = recordPaths(root);
	const cycleId = String(cycle.id ?? "");
	const graph = await readGraphSnapshot(paths);
	const chainOpts = {
		homeDir: options.homeDir,
		cycle: cycleId
	};
	const fallbackHost = options.drivingHost ?? "default";
	const groups = /* @__PURE__ */ new Map();
	for (const nodeId of cycle.nodes ?? []) {
		const node = graph.nodes[nodeId];
		if (node === void 0) continue;
		if (node.status === "completed" || node.status === "shelved") continue;
		const host = await cycleHost(root, {
			...chainOpts,
			node: nodeId
		}) ?? fallbackHost;
		let selection = selectionForHostOf((await resolveConfig(root, {
			...chainOpts,
			node: nodeId
		}))["model"]?.value, host, options.drivingHost);
		if (selection === void 0 && host === fallbackHost) {
			const fromEnv = envModel();
			if (fromEnv !== void 0) selection = { model: fromEnv };
		}
		let group = groups.get(host);
		if (group === void 0) {
			group = {
				nodeIds: [],
				models: /* @__PURE__ */ new Set(),
				selections: /* @__PURE__ */ new Map(),
				unselected: []
			};
			groups.set(host, group);
		}
		group.nodeIds.push(nodeId);
		if (selection === void 0) group.unselected.push(nodeId);
		if (selection !== void 0) {
			group.models.add(selection.model);
			const key = `${selection.model}\u0000${selection.effort ?? ""}`;
			if (!group.selections.has(key)) group.selections.set(key, selection);
		}
	}
	const hosts = [];
	for (const [host, group] of groups) {
		const models = [...group.models];
		const selections = [...group.selections.values()];
		const checks = [];
		if (options.preflightHost !== void 0) try {
			const probed = await options.preflightHost({
				host,
				workspaceRoot: root,
				models,
				...selections.length === 0 ? {} : { selections },
				nodeIds: group.nodeIds,
				unselected: group.unselected
			});
			checks.push(...probed);
		} catch (error) {
			checks.push({
				check: "probe-error",
				severity: "warn",
				summary: `host preflight probe failed for "${host}": ${messageOf(error)}`
			});
		}
		else if (host !== "default" && host !== options.drivingHost) checks.push({
			check: "host-probe-unavailable",
			severity: "warn",
			summary: `no host probe is wired in this process for "${host}"`,
			remediation: `Verify "${host}" is running and accepts this workspace before launching.`
		});
		else checks.push({
			check: "host-static",
			severity: "ok",
			summary: `static check passed for "${host}" (${group.nodeIds.length} unfinished node(s))`
		});
		if (options.modelsCatalog !== void 0) {
			let catalog = null;
			try {
				catalog = await options.modelsCatalog(host);
			} catch {
				catalog = null;
			}
			if (catalog !== null && catalog.requireExplicitModel === true && host !== fallbackHost) for (const nodeId of group.unselected) checks.push({
				check: "model-unselected",
				severity: "block",
				summary: `host "${host}" requires an explicit model, and node "${nodeId}" resolves none: no layer of the settings chain states a model for this host`,
				remediation: `Set one for this node or its line (config set model <route> --host ${host} --node ${nodeId}), or name the model in the dispatch call itself.`
			});
			if (catalog !== null) for (const selection of selections) {
				if (selection.effort === void 0) continue;
				const efforts = effortsOf(catalog, selection.model);
				if (efforts === void 0 || efforts.includes(selection.effort)) continue;
				checks.push({
					check: "model-effort-unknown",
					severity: "warn",
					summary: `host "${host}" serves "${selection.model}" without the configured effort ${JSON.stringify(selection.effort)} (its catalog lists: ${efforts.join(", ")})`,
					remediation: "Set the model without an effort to open at the model's own default, or pick one of the levels the catalog lists (`config set model ... --host ... --effort ...`)."
				});
			}
		}
		const seenChecks = /* @__PURE__ */ new Set();
		const mergedChecks = checks.filter((check) => {
			const key = JSON.stringify([
				check.check,
				check.severity,
				check.summary,
				check.remediation ?? null
			]);
			if (seenChecks.has(key)) return false;
			seenChecks.add(key);
			return true;
		});
		hosts.push({
			host,
			nodes: group.nodeIds,
			models,
			checks: mergedChecks
		});
	}
	if (hosts.length > 0) {
		const declaredKnobs = options.declaredKnobs ?? await pluginAssemblyOf(root, options.pluginsDir, void 0, options.disabledPlugins).knobs();
		const reviewBlock = (await resolveConfig(root, {
			homeDir: options.homeDir,
			cycle: cycleId,
			declaredKnobs
		}))["review_auto"]?.value === "on" ? await reviewForkBlock(root, cycleId, {
			...options,
			reviewFork: options.forkCapable
		}) : null;
		if (reviewBlock !== null) (hosts.find((entry) => entry.host === fallbackHost) ?? hosts[0]).checks.push({
			check: "review-auto-fork-unavailable",
			severity: "warn",
			summary: `review_auto is "on": ${reviewBlock}. cycle-drain auto acceptance will be skipped with a warning (single-node node_review_rounds is unaffected).`,
			remediation: `Set review_auto to "off" on this cycle (superworker config set review_auto off --cycle ${cycleId}) to clear this warning, or run from a fork-capable host.`
		});
	}
	const status = worstSeverity(hosts.flatMap((entry) => entry.checks.map((check) => check.severity)));
	return {
		cycle: cycleId,
		ok: status !== "block",
		status,
		workspaceRoot: root,
		hosts
	};
}
// src/conductor/doctor.ts
/**
* Why the check-up carries this note: nothing else in the surface says how fresh a plugin reading is, and
* a person who changed a plugin without seeing the change take effect has nowhere else to read it. (The
* string below is the note itself: implementation entries load once per process, while plugin.json is
* re-read on every scan.)
*/
const PLUGIN_LOAD_NOTE = "a plugin's implementation entry is read once, when the plugin first loads in this process, and a copy of the declaration the implementation reads for itself stays with it: an edit on disk takes effect after a restart. The declaration file (plugin.json) is not read once: every scan reads it off the folder again, so a plugin installed or removed, or a knob, a command word or a reading changed on disk, is in force on the next call without a restart";
/** The check-up and plugin-surface verbs: `doctor`, the plugin command route/listing and `preflight`. */
function conductorDoctorVerbs(ctx) {
	const { root, paths, options, executor } = ctx;
	return {
		pluginCommand: async (input) => {
			const word = String(input?.word ?? "");
			const argv = [word, ...(input?.argv ?? []).map(String)];
			const answer = {
				word,
				plugin: null,
				ran: false,
				text: null,
				code: null,
				error: null
			};
			if (word === "") {
				answer.error = "a plugin command needs a word";
				return answer;
			}
			const { assembly, folders, ctx: pluginContextValue, warnings } = await ctx.pluginContext({
				cycle: null,
				nodeId: null
			}, input?.assembly);
			const route = await routeCommand(argv, folders, pluginContextValue, warnings, await assembly.routable());
			answer.plugin = route.plugin;
			answer.ran = route.ran;
			answer.text = route.text;
			answer.code = route.code;
			answer.error = route.error;
			return answer;
		},
		pluginCommands: async () => await pluginAssemblyOf(root, options.pluginsDir, CORE_COMMAND_WORDS, options.disabledPlugins).routable(),
		doctor: async (input) => {
			const assembly = pluginAssemblyOf(root, options.pluginsDir, void 0, options.disabledPlugins);
			const folders = await assembly.folders();
			const problems = [...await assembly.scanProblems(), ...await verifyPlugins(folders)];
			const shadows = shadowedKnobs(folders);
			const clashes = commandClashes(folders, CORE_COMMAND_WORDS);
			const gaps = await previewGaps(folders);
			const pluginDetail = folders.length === 0 ? `0 installed (the scan reads ${pluginsDirOf(root, options.pluginsDir)}; one folder per plugin)` : folders.length === 1 ? "1 installed" : `${folders.length} installed`;
			const checks = [
				{
					name: "plugins",
					ok: problems.length === 0,
					detail: [
						pluginDetail,
						...pluginListing(folders, skillNamesOf),
						...problems,
						...gaps.length === 0 ? [] : [
							"",
							"rehearsal (a --dry-run skips these, one WARNING line each):",
							...gaps
						],
						PLUGIN_LOAD_NOTE
					].join("\n")
				},
				{
					name: "knobs",
					ok: shadows.length === 0,
					detail: shadows.length === 0 ? "no declared knob shadows a built-in setting" : shadows.join("\n")
				},
				{
					name: "commands",
					ok: clashes.length === 0,
					detail: clashes.length === 0 ? "no plugin command claims a core word" : clashes.join("\n")
				},
				...await recordChecks(paths, ctx.dag),
				...await presetChecks(root, { homeDir: options.homeDir }),
				...await modelChecks(root, { homeDir: options.homeDir }),
				...await migrationChecks(root, input?.git, options.gitTimeoutMs ?? 1e4),
				await mergeDriverCheck(root, input?.git, options.gitTimeoutMs ?? 1e4)
			];
			return {
				ok: checks.every((check) => check.ok),
				checks
			};
		},
		preflight: async (input) => {
			assertLedgerInitialized(paths);
			const cycle = await ctx.resolveCycle(input?.cycle);
			return preflightCycle(root, cycle, {
				homeDir: options.homeDir,
				drivingHost: options.drivingHost,
				preflightHost: options.preflightHost,
				modelsCatalog: options.modelsCatalog,
				pluginsDir: options.pluginsDir,
				disabledPlugins: options.disabledPlugins,
				forkCapable: executor?.reviewFork
			});
		}
	};
}
// src/conductor/advance.ts
/**
* The whole step: fill the line's free slots, hand the cells in hand to the executor, and park a line that
* stopped with nothing left. This is the one composed word of this namespace, and its name says so — it is
* `close`'s steps plus the session, called as one thing by a person, the relay and the shell alike.
*
* It does not settle anything: a line advances on the state it reads, and the node whose work ended is
* recorded by `settle` (or by `close`, which settles and then takes these same steps without a session).
*/
function createAdvanceVerb(ctx, dispatchWithFault) {
	return async (input) => {
		const explicit = normalizeNamedSelection(ctx.paths.stateJson, input?.model, input?.effort);
		const cycle = await ctx.resolveCycle(input?.cycle);
		const cycleId = String(cycle.id ?? "");
		const shared = {
			...explicit?.model === void 0 ? {} : { model: explicit.model },
			...explicit?.effort === void 0 ? {} : { effort: explicit.effort },
			...input?.host === void 0 ? {} : { host: input.host }
		};
		return ctx.applySteps(cycleId, {
			openSessions: input?.openSessions !== false,
			dispatch: (nodeId, skipFault) => dispatchWithFault({
				cycle: cycleId,
				node: nodeId,
				...shared
			}, {
				source: "advance",
				handled: skipFault
			})
		});
	};
}
// src/conductor.ts
/**
* Assemble the conductor namespace: how the verbs are wired.
*
* The implementation is split by verb group under `conductor/`: the planning and dispatch-side verbs
* (`conductor/dispatch.ts`), the settlement and close-time seam verbs (`conductor/settle.ts`), the
* ticket verbs (`conductor/handoff.ts`), the check-up and plugin-surface verbs (`conductor/doctor.ts`),
* and the composed `advance` (`conductor/advance.ts`), over the shared scenes and gates
* (`conductor/context.ts`) and the WARNING seam (`conductor/warnings.ts`). This entry only captures the
* project root, builds the graph and line namespaces and the context, and wires the verbs back together.
*
* - `prepare` **lands the material** of one dispatch without the session — the write-side half of the step
*   that pins a node, so the shell can land the prompt on the pinning call and open the session on the
*   next one. The line is resolved (an id that is not on the record is refused like every verb), the plan
*   is read, and only a dispatch plan has material — the prompt at its location, the run doc in the node
*   directory, the handoff template with them; any other plan is answered on the spot with not one byte
*   written.
* - `dispatch` reads the claim of an earlier dispatch first: a `started` marker already on disk for this
*   (line, node) answers `already_open` with no executor call and no write. Otherwise the line's own
*   schedule gate is asked before any plugin gate (a paused or archived line opens nothing new), then:
*   the plugin blocking seam (a blocker lists every reason and throws `dispatch_blocked`) → dispatch
*   preparation → the `DispatchRequest` (identities carried as they are, `role` carried by the request,
*   the prompt being the one line preparation handed back) → the injected executor → the `OpenedSession`
*   as the receipt → the claim (`started`) landed if this same hold is still current. A fast worker may
*   already have settled it before the opener replies. Preparation is skipped for a held cell whose prompt is **already on
*   disk**: prompt there with no `started` stamp is a dispatch of its own (the dispatch gate), so only
*   the claim is written. An executor that throws means no session was opened — no marker lands, no
*   record moves. A claim that cannot be written is **not** a warning: the call throws with the session
*   id in the message (dispatching again would open a second session).
* - `close` runs the closing settle and the applier's steps under the record tree's lock: the blockers
*   refuse first (no ticket, or one still `pending`), the criteria are shared with the plan
*   (`settleClose`) — the verdict into path, the claim laid down, the node `completed` / `shelved`, the
*   filled slots pinned one by one, a stopped line reading as parked (a derived reading; a stop records
*   nothing on the line itself); the close seams run inside that same lock, in the settle's four serial
*   steps. A broken plugin's WARNING hangs on the returned line record (read with `warningsOf`).
* - `handoff` refuses, writing nothing, unless the line exists and the node is on its claim list; the
*   ticket's six keys land in `signals/<line>/<node>.json` in a fixed shape and key order (atomic write;
*   a second ticket for the same node is legitimate and overwrites the whole file).
* - `doctor` lists the installed plugins one by one (folder name, summary, knobs with kind and default,
*   requires, methods, sources, commands — all read off the declarations), then the bad spots one by
*   one (declaration, implementation load, skills, sources, a real question against a stand-in project),
*   plus two tables — a knob shadowing a built-in name, a command claiming a core word. The **record
*   face** has four cells (`init`'s four layout files, graph cycles and dangling references, held nodes
*   still on the graph, the merge driver's two git-config keys); that last cell is asked with the git
*   handed in on this one call (`doctor({ git })`), never one kept on the handle, and every git question
*   carries a bound (`DOCTOR_GIT_TIMEOUT_MS`, narrowed through the namespace options): an unanswered
*   question reds its cell and names the question and the wait instead of holding the check-up open.
*   Between the record cells and the migration cells sit the two starter-preset hints, each present
*   only when the state it names is here.
*
* The executor is taken on the green-light path of `dispatch` only; `next` is still a read-only plan,
* and `prepare` needs no executor at all.
*/
function createConductorNamespace(root, executor, options = {}) {
	const context = createConductorContext(root, executor, options, recordPaths(root), createDagNamespace(root), createCyclesNamespace(root, { homeDir: options.homeDir }));
	const dispatch = conductorDispatchVerbs(context);
	const settle = conductorSettleVerbs(context);
	const handoff = conductorHandoffVerbs(context);
	const doctor = conductorDoctorVerbs(context);
	return {
		next: dispatch.next,
		prepare: dispatch.prepare,
		handoff: handoff.handoff,
		dispatch: dispatch.dispatch,
		dispatchPreview: dispatch.dispatchPreview,
		settle: settle.settle,
		startedHolding: dispatch.startedHolding,
		settlePreview: settle.settlePreview,
		close: settle.close,
		pluginCommand: doctor.pluginCommand,
		pluginCommands: doctor.pluginCommands,
		handoffForm: handoff.handoffForm,
		doctor: doctor.doctor,
		preflight: doctor.preflight,
		advance: createAdvanceVerb(context, dispatch.dispatchWithFault)
	};
}
// src/migrate.ts
/**
* The generations this engine moves, in the order they are printed. A second entry lands only with
* its own writer's reading — a move is judged against the generation that wrote the records, and a
* generation nobody can read is a refusal, not a guess.
*/
const KNOWN_GENERATIONS = [{
	id: "0.1.0",
	label: "the records 0.1.x wrote"
}];
/**
* Move a workspace's records from the old record directory to `.superworker/`. Without a generation
* nothing is read and nothing is written — the report only carries the known generations for the
* caller to print; with an unknown one the call throws, again without moving a byte.
*/
async function migrateLedger(root, generation, options = {}) {
	if (generation === void 0) return quietReport("", KNOWN_GENERATIONS);
	if (!KNOWN_GENERATIONS.some((entry) => entry.id === generation)) throw new Error(`unknown generation ${JSON.stringify(generation)}: this engine moves ${KNOWN_GENERATIONS.map((entry) => entry.id).join(", ")} — name one of those, or run \`migrate\` with no generation to see the list. Nothing was moved.`);
	const reading = await migrationPreconditions(root, options.git);
	if (!reading.ready) {
		if (reading.refusal === "absent") return quietReport(generation);
		throw refusalError(root, reading.refusal);
	}
	await rename(reading.legacyDir, reading.recordDir);
	const paths = recordPaths(root);
	const inside = await withLedgerLock(paths, async () => ({
		exclude: await moveExcludeLine(root, options.git),
		gitattributes: await repairDriverAttributes(paths),
		driver: await registerMigratedDriver(root, options.git)
	}));
	const warnings = [];
	for (const step of [
		inside.exclude,
		inside.gitattributes,
		inside.driver
	]) if (step.warning !== void 0) warnings.push(step.warning);
	const machineLayer = await copyMachineLayer(options.homeDir);
	if (machineLayer.warning !== void 0) warnings.push(machineLayer.warning);
	const planPaths = await handOverPlanPaths(options.poolPlanPaths);
	if (planPaths.warning !== void 0) warnings.push(planPaths.warning);
	return {
		generation,
		moved: true,
		from: reading.legacyDir,
		to: reading.recordDir,
		exclude: inside.exclude.reading,
		gitattributes: inside.gitattributes.reading,
		mergeDriver: inside.driver.reading,
		mergeDriverCommand: inside.driver.command,
		machineLayer: machineLayer.reading,
		planPathsPending: planPaths.pending,
		planPathsRewritten: planPaths.rewritten,
		warnings
	};
}
/**
* The report a run hands back when it acts on nothing: every cell skipped, no warnings, and the
* known generations for the caller that named none. A migrated workspace reads exactly this, which
* is what makes re-running a migration empty work rather than a second move.
*/
function quietReport(generation, known) {
	return {
		generation,
		moved: false,
		...known === void 0 ? {} : { known },
		exclude: "skipped",
		gitattributes: "skipped",
		mergeDriver: "skipped",
		mergeDriverCommand: null,
		machineLayer: "skipped",
		planPathsPending: 0,
		planPathsRewritten: 0,
		warnings: []
	};
}
/**
* The error a refused migration throws. Each sentence names the fact that stopped the move and hands
* the job to an agent: every one of these refusals is a judgement or a removal this engine must not
* make, and talking a person into a hand edit is how a record tree gets hurt. The fact per refusal
* is the one table `legacy.ts` keeps beside the refusal type — the same sentences the doctor's
* record-directory cell says — and this side folds in only its own closing clause.
*/
function refusalError(root, refusal) {
	const sentence = migrationRefusalSentence(refusal, {
		oldDir: legacyRecordDir(root),
		newDir: join(root, RECORD_DIR_NAME)
	});
	return /* @__PURE__ */ new Error(`${sentence} — consult an agent rather than editing anything by hand; nothing was moved.`);
}
/**
* Switch the project repository's `info/exclude` to the new directory: the old line out, the new
* line in. The reader, the splicer, the byte rules and the failure sentences are the one exclude
* flow (`initledger.updateExcludeFile`) — nothing here re-reads the file or re-encodes it by hand.
* The old spelling is taken out in both forms it is written in: the root-anchored one for a project
* at the repository root, the prefixed one for a project that sits deeper.
*/
async function moveExcludeLine(root, git) {
	const outcome = await updateExcludeFile(root, await probeCheckout(root, git), {
		lineNames: [RECORD_DIR_NAME, ".pf"],
		requiredLine: RECORD_DIR_NAME,
		rewrite: (current, lines) => {
			const withoutRootForm = withExcludeLine(current, `/.pf/`, false).text;
			const oldLine = lines[".pf"];
			return withExcludeLine(oldLine === null ? withoutRootForm : withExcludeLine(withoutRootForm, oldLine, false).text, lines[RECORD_DIR_NAME], true).text;
		},
		wording: {
			goal: `the new record directory (${RECORD_DIR_NAME}/) is not kept out of the project repository`,
			tail: "the old line is still there"
		}
	});
	return {
		reading: outcome.reading,
		...outcome.warning === void 0 ? {} : { warning: outcome.warning }
	};
}
/**
* Bring the record directory's own `.gitattributes` to the current constant bytes. The driver's
* attribute moved with the rename, and the constant body is the only spelling of the new one — the
* same repair rule `init` applies to the file: rewritten when the bytes differ, untouched when they
* match, so a migrated directory and an init-ed one carry the same file.
*/
async function repairDriverAttributes(paths) {
	try {
		return { reading: await repairLayoutFile(paths, ".gitattributes") ? "rewritten" : "unchanged" };
	} catch (error) {
		return {
			reading: "failed",
			warning: `The record directory's .gitattributes could not be rewritten (${messageOf(error)}): until it names the current driver, a merge of records between two branches comes back as a plain git conflict.`
		};
	}
}
/**
* Re-register the merge driver for the new attribute name, in the absolute form — the one form this
* package writes. The two keys are written unconditionally: a registration is kept only when this
* machine really answers it, and the registration a 0.1.x machine holds answers the old attribute's
* name, which is exactly what this step replaces.
*/
async function registerMigratedDriver(root, git) {
	if (git === void 0) return {
		reading: "skipped-no-config",
		command: null,
		warning: "The merge driver was not re-registered because no git was handed to the engine: two branches that both changed a record come back as a plain git conflict until `register` runs."
	};
	const command = mergeDriverCommand();
	try {
		const wrote = await writeMergeDriverKeys(root, git, command);
		if (!wrote.ok) return {
			reading: "skipped-no-config",
			command: null,
			warning: `The merge driver was not re-registered: ${wrote.detail}. Two branches that both changed a record come back as a plain git conflict.`
		};
		return {
			reading: "written",
			command
		};
	} catch (error) {
		return {
			reading: "skipped-no-config",
			command: null,
			warning: `The merge driver was not re-registered: git could not be run (${messageOf(error)}).`
		};
	}
}
/**
* Copy the machine layer's settings to the new home. **Copy, never move, and never onto what is
* already there**: the old machine layer keeps answering for an install that has not moved yet, and
* a settings file at the new home is somebody's newer writing, not a leftover to overwrite. The
* landing is the record foundation's exclusive creation, so two runs racing on one target cannot
* both write it.
*
* `<home>/.superworker/` is a record directory of its own, and this is its writer's step: the whole
* read → create runs under **that** directory's lock (`<home>/.superworker/meta/ledger.lock`) — the
* same protocol a project tree's writers hold, its own file, never the project tree's (the caller runs
* this after the project tree's lock is released, so the two are held in sequence, never nested).
*
* The presence gate outside the lock is a plain filesystem read: a home with nothing to copy is not
* given `<home>/.superworker/meta/` just by a migration running (the same reason `init` gates its
* config landing). The gate asks again inside the lock, so the copy acts on an answer that still holds.
*/
async function copyMachineLayer(homeDir) {
	const home = globalHomeDir(homeDir);
	const source = configIn(home, ".pf");
	const target = globalConfigPath(homeDir);
	if (isFileThere(target)) return { reading: "skipped-target-present" };
	if (!isFileThere(source)) return { reading: "skipped-no-source" };
	return withLedgerLock(recordPaths(home), async () => {
		if (isFileThere(target)) return { reading: "skipped-target-present" };
		if (!isFileThere(source)) return { reading: "skipped-no-source" };
		let bytes;
		try {
			bytes = await readFile(source);
		} catch (error) {
			return {
				reading: "failed",
				warning: `The machine layer's settings were not copied: ${source} could not be read (${messageOf(error)}). The old machine layer is untouched, and the settings fall back to the factory defaults until the copy lands.`
			};
		}
		try {
			await exclusiveCreateBytes(target, bytes);
			return { reading: "copied" };
		} catch (error) {
			if (isExistingPath(error)) return { reading: "skipped-target-present" };
			return {
				reading: "failed",
				warning: `The machine layer's settings were not copied: ${target} could not be written (${messageOf(error)}). The old machine layer is untouched, and the settings fall back to the factory defaults until the copy lands.`
			};
		}
	});
}
/**
* Hand the pool's `plan_path` step to the layer that owns that record and report what it answered:
* how many values were pending, how many were repointed (the seam's contract is `PlanPathHandover`'s
* own). When no writer was handed in or the writer failed, the answer is one warning naming what the
* workspace is like without the step (a `plan_path` still naming the old directory is a directory
* the pipeline would recreate).
*/
async function handOverPlanPaths(handover) {
	const consequence = "a plan_path still naming the old directory makes the pipeline recreate it — consult an agent.";
	if (handover === void 0) return {
		pending: 0,
		rewritten: 0,
		warning: `The issue pool was not asked about its plan paths: the pool belongs to the issue plugin, and no pool writer was handed to the migration, so nothing of it was read or written; ${consequence}`
	};
	let reading;
	try {
		reading = await handover({
			from: ".pf",
			to: RECORD_DIR_NAME
		});
	} catch (error) {
		return {
			pending: 0,
			rewritten: 0,
			warning: `The issue pool's plan paths were not repointed: its own writer failed (${messageOf(error)}); ${consequence}`
		};
	}
	const pending = Number.isFinite(reading.pending) ? reading.pending : 0;
	const rewritten = Number.isFinite(reading.rewritten) ? reading.rewritten : 0;
	if (pending <= rewritten) return {
		pending,
		rewritten
	};
	return {
		pending,
		rewritten,
		warning: `The issue pool's plan paths were only partly repointed: ${pending - rewritten} of ${pending} value(s) still name the old directory after its writer ran; ${consequence}`
	};
}
// src/tempclean.ts
/**
* Clean the leftover `temp/` directories: list or delete each node's process-artifact directory.
*
* A node named on the line reads through the engine's one id resolution (`readNodeTable` +
* `resolveNodeId`): the full id or a prefix long enough to be unique names the one node, an id the
* graph does not hold is refused, and a prefix matching several nodes is refused rather than swept —
* the graph layer's one reading, so this sweep cannot delete several nodes' temp under one name.
*/
async function cleanTemp(paths, options = {}) {
	const held = await heldNodeIds$1(paths);
	const targets = [];
	const running = [];
	const only = options.node === void 0 || options.node === "" ? null : resolveNodeId(options.node, (await readNodeTable(paths)).nodes);
	for (const name of nodeDirectoryNames(paths.nodesDir)) {
		if (only !== null && name !== only) continue;
		const dir = nodeTempDir(paths, name);
		if (!isDirectoryThere(dir)) continue;
		const entry = {
			name,
			node: name,
			dir,
			...measure(dir)
		};
		if (held.has(name) && options.force !== true) running.push(entry);
		else targets.push(entry);
	}
	const removed = [];
	if (options.remove === true) for (const entry of targets) {
		try {
			await rm(entry.dir, {
				recursive: true,
				force: true
			});
		} catch {}
		if (!isDirectoryThere(entry.dir)) removed.push(entry);
	}
	return {
		targets,
		running,
		removed
	};
}
/** The node directory names under one nodes dir, sorted. */
function nodeDirectoryNames(dir) {
	let entries;
	try {
		entries = readdirSync(dir, { withFileTypes: true });
	} catch (error) {
		if (isMissingPath(error)) return [];
		throw error;
	}
	return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}
/** The file count (recursive) and byte sum of one directory. */
function measure(dir) {
	let files = 0;
	let bytes = 0;
	const walk = (current) => {
		for (const entry of readdirSync(current, { withFileTypes: true })) {
			const full = join(current, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.isFile()) {
				files += 1;
				bytes += statSync(full).size;
			}
		}
	};
	walk(dir);
	return {
		files,
		bytes
	};
}
/**
* The node ids the lines hold right now, through the line layer's one aggregation (`holdingIdsOfAll`).
* The table comes from the engine's one reading of `state.json` (`readStateLedger`): a record that will
* not read still refuses the whole clean through that reading (`parse_failure`), the top-level shape
* gate included — refusing to read a document that is not an object is that reading's job, not a second
* judgement here — and entries that cannot be line records are dropped there too.
*/
async function heldNodeIds$1(paths) {
	return holdingIdsOfAll((await readStateLedger(paths)).cycles);
}
// src/ledger.ts
/**
* Assemble the ledger namespace: init, register, migrate, the temp sweep and the three blocks of
* graph and lines (the locations come from the caller's project root). The machine layer's home is
* shut in by the caller — the lines' chain reads go through it, and `init`'s starter-preset fallback
* reads the same home (the named `preset` wins over it).
*/
function createLedgerNamespace(root, options = {}) {
	return {
		init: (initOptions) => initLedger(root, {
			homeDir: options.homeDir,
			...initOptions
		}),
		register: (registerOptions) => registerLedger(root, registerOptions),
		migrate: (generation, migrateOptions) => migrateLedger(root, generation, migrateOptions),
		cleanTemp: (cleanOptions) => cleanTemp(recordPaths(root), cleanOptions),
		dag: createDagNamespace(root, options.declaredKnobsOf === void 0 ? {} : { declaredKnobsOf: options.declaredKnobsOf }),
		cycles: createCyclesNamespace(root, {
			...options.homeDir === void 0 ? {} : { homeDir: options.homeDir },
			...options.drivingHost === void 0 ? {} : { drivingHost: options.drivingHost }
		})
	};
}
// src/open.ts
const executors = /* @__PURE__ */ new WeakMap();
/**
* Open the superworker handle of a project.
*
* The settings namespace reads the plugin declarations of the project it is asked about: the knobs a
* `plugin.json` declares are on the same list as the built-ins, on the same chain. `open` itself still
* touches no disk — it hands the namespace a reader, and the reader scans the plugin folder on the call
* that asks, so a plugin installed or removed is in force on the next call rather than at the next open.
*/
function open(root, options = {}) {
	if (typeof root !== "string" || root.length === 0) throw new TypeError("open(root, ...) needs a non-empty project root path");
	const declaredKnobsOf = (dir) => pluginAssemblyOf(dir, options.pluginsDir, void 0, options.disabledPlugins).knobs();
	const superworker = {
		root,
		ledger: createLedgerNamespace(root, {
			...options.homeDir === void 0 ? {} : { homeDir: options.homeDir },
			...options.drivingHost === void 0 ? {} : { drivingHost: options.drivingHost },
			declaredKnobsOf
		}),
		conductor: createConductorNamespace(root, options.executor, {
			homeDir: options.homeDir,
			pluginsDir: options.pluginsDir,
			disabledPlugins: options.disabledPlugins,
			preflightHost: options.preflightHost,
			modelsCatalog: options.modelsCatalog,
			drivingHost: options.drivingHost
		}),
		config: createConfigNamespace(root, {
			homeDir: options.homeDir,
			declaredKnobsOf
		}),
		sessions: createSessionsNamespace(root, options.drivingHost),
		locations: recordLocations(root)
	};
	executors.set(superworker, options.executor);
	return superworker;
}
// src/executor.ts
/**
* The simulated executor: opens sessions with deterministic ids (`sess-1`, `sess-2`, …) and records
* every dispatch request received in `dispatched` (in arrival order, a shallow copy is stored, so
* the caller cannot change the record). The script is the way a test makes it throw or never settle.
*/
var SimulatedExecutor = class {
	/** The dispatch requests received, in arrival order. */
	dispatched = [];
	script;
	constructor(script = "open") {
		this.script = script;
	}
	async dispatch(request) {
		const index = this.dispatched.length;
		this.dispatched.push({ ...request });
		const outcome = typeof this.script === "function" ? this.script(request, index) : this.script;
		if (outcome === "throw") throw new Error(`simulated executor: dispatch #${index + 1} was told to fail and opened no session`);
		if (outcome === "hang") return new Promise(() => {});
		return { sessionId: `sess-${index + 1}` };
	}
};
// src/words/spec.ts
/**
* The bridge between the command table (`table.ts`, one row per word) and the printer / parser
* (`argparse.ts`). It turns a row into the action list both read, so nothing has to be restated: the
* usage line, the two section listings, the defaults and the routing all come off the same row.
*
* Two cells are supplied here rather than copied into every row: the help option every word carries
* (a row that states its own sense keeps that cell), and the settings verbs' knob list, which is read
* at run time — from the settings table in force, or from the wide settings when no record directory
* can be read.
*/
/** The help cell every command carries, spelled as the leaf listings spell it. */
const HELP_OPTION = {
	flags: ["-h", "--help"],
	help: "show this help message and exit",
	kind: "help"
};
/**
* The common option cells many rows carry, spelled once here: `--project` and `--json` repeat
* across the table, and only the flags differ from row to row. The row keeps the flags — it still
* declares which options it takes — and this table supplies the words the flags carry (the metavar
* and the help line); a row that states its own keeps that cell as written, the way `HELP_OPTION`
* stays where a row spells it out.
*/
const COMMON_OPTIONS = {
	"--project": {
		metavar: "PROJECT",
		help: "Project root (default: current directory)"
	},
	"--json": { help: "Print raw JSON" }
};
/**
* The settings a page lists when the run-time list could not be read: built-in knobs matching
* the verb's default scope (project-writable for `set` / `unset`, wide inheritance chain for read
* verbs), worked out from `BUILTIN_KNOBS` so no second list exists.
*/
function fallbackKnobNames(key) {
	return key === "config set" || key === "config unset" ? writableKnobNames(BUILTIN_KNOBS, "project") : readableKnobNames(BUILTIN_KNOBS);
}
/** One table row's options, with the help cell every word carries supplied here unless the row states its own. */
function optionsOf(row) {
	const options = [];
	for (const cell of row.options ?? []) {
		const shared = COMMON_OPTIONS[cell.flags[0]];
		const help = cell.help ?? shared?.help ?? "";
		const metavar = cell.metavar ?? shared?.metavar;
		const option = {
			kind: "option",
			isHelp: cell.flags.some((flag) => flag === "--help"),
			flags: cell.flags,
			help,
			...cell.dest === void 0 ? {} : { dest: cell.dest },
			...metavar === void 0 ? {} : { metavar },
			...cell.nargs === void 0 ? {} : { nargs: cell.nargs },
			...cell.required === true ? { required: true } : {},
			...cell.choices === void 0 ? {} : { choices: cell.choices },
			usageFlag: cell.flags[0]
		};
		options.push(option);
	}
	if (!options.some((option) => option.isHelp === true)) options.unshift({
		...HELP_OPTION,
		kind: "option",
		isHelp: true
	});
	for (const group of row.exclusive ?? []) {
		const title = group.join("|");
		let position = 0;
		for (const option of options) {
			if (!option.flags.some((flag) => group.includes(flag))) continue;
			option.exclusive = {
				title,
				position
			};
			position += 1;
		}
	}
	return options;
}
/**
* The settings verbs whose one positional is the knob name. The list a settings verb accepts is read
* at run time, out of the settings table in force — the core settings plus whatever an installed
* plugin declares — so a table built with a plugin installed must not be printed in a project without it.
* `config describe` takes the names as a batch and refuses an unknown one at the same gate.
*/
const CONFIG_KEY_WORDS = /* @__PURE__ */ new Set([
	"config get",
	"config set",
	"config unset",
	"config describe"
]);
/**
* One row as the printer / parser spec. `knobs` is the settings list in force for this call — handed
* in with it, never kept here: the same row printed from another project must answer another page.
*/
function specOf(row, knobs) {
	const actions = [];
	actions.push(...optionsOf(row));
	const key = row.group === void 0 ? row.word : `${row.group} ${row.word}`;
	for (const [index, cell] of (row.positionals ?? []).entries()) {
		const names = !(index === 0 && CONFIG_KEY_WORDS.has(key)) ? void 0 : knobs !== void 0 && knobs.length > 0 ? knobs : fallbackKnobNames(key);
		const metavar = names === void 0 ? cell.metavar : `{${names.join(",")}}`;
		actions.push({
			kind: "positional",
			name: names === void 0 ? cell.name : metavar,
			dest: cell.dest ?? cell.name,
			metavar,
			required: cell.required === true,
			...cell.nargs === void 0 ? {} : { nargs: cell.nargs },
			...names === void 0 && cell.choices !== void 0 ? { choices: cell.choices } : {},
			...names === void 0 ? {} : { choices: names },
			...cell.help === void 0 ? {} : { help: cell.help }
		});
	}
	if ((row.commands ?? []).length > 0) {
		const metavar = row.metavar ?? `{${row.commands.map((command) => command.word).join(",")}}`;
		actions.push({
			kind: "subparsers",
			metavar,
			cellName: metavar.replace(/^<|>$/gu, ""),
			dest: row.dest ?? metavar.replace(/^<|>$/gu, ""),
			commands: row.commands.map((command) => ({
				...specOf(command, knobs),
				word: command.word,
				help: command.help ?? command.summary ?? ""
			}))
		});
	}
	const ordered = actions;
	return {
		word: row.word,
		group: row.group,
		prog: row.prog,
		description: row.description ?? void 0,
		epilog: row.epilog ?? void 0,
		actions: () => ordered
	};
}
/** A leaf word's row (a group's verb is looked up as `"<group> <verb>"`). */
function rowFor(word) {
	return everyRow[word];
}
/** A group's row. */
function groupFor(word) {
	return groupRows[word];
}
// src/words/out.ts
/**
* The small shared cells every verb's lines are built from: the short id, the path spelling, the two
* scalar spellings the lines print, the project handle, and the one shape of a refusal. The JSON
* spellings live here too — the compact one-line form and the two-space indented form — since the
* engine hands back plain values with the key order already fixed, so the spelling is the only thing
* left to get right.
*/
/**
* The first eight characters of an id: the short form the lines print. The width is the graph layer's
* one rule (`graph.short`) and is cited from here rather than written a second time; a cell that is
* not a string yet is spelled first, which is all this wrapper adds.
*/
const short = (id) => short$1(String(id));
/**
* A path the way the listings spell it: forward slashes, on every platform. The folding itself is the
* record-IO foundation's one spelling (`fs-helpers.toPosixSlashes`), cited here rather than written a
* second time; a cell that is not a string yet is spelled first, which is all this wrapper adds.
*/
const posix = (path) => toPosixSlashes(String(path));
/** The scalar spelling: booleans spell `True` / `False`. */
function pyScalar(value) {
	if (value === true) return "True";
	if (value === false) return "False";
	if (value === null || value === void 0) return "None";
	return String(value);
}
/** One value in the compact spelling: `", "` between items, `": "` after a key. */
function pyCompact(value) {
	if (value === null || value === void 0) return "null";
	if (typeof value === "string") return JSON.stringify(value);
	if (typeof value === "boolean") return value ? "true" : "false";
	if (typeof value === "number") return Number.isFinite(value) ? String(value) : "null";
	if (Array.isArray(value)) return `[${value.map(pyCompact).join(", ")}]`;
	const held = value;
	return `{${Object.keys(held).filter((key) => held[key] !== void 0).map((key) => `${JSON.stringify(key)}: ${pyCompact(held[key])}`).join(", ")}}`;
}
function pyIndented(value) {
	return JSON.stringify(value, null, 2);
}
/** One refusal: the sentence on stderr, and the exit code a refusal answers with. */
function refuse(message, code = 1) {
	return {
		code,
		stderr: `Error: ${message}`
	};
}
/** The three numbers this layer answers with. */
const EXIT = {
	/** The word failed: a refusal with no more specific answer, a write that did not land. */
	failed: 1,
	/** This line cannot be taken: a usage refusal, or a record that refuses the line as written. */
	refused: 2,
	/** The session could not be opened (the opener failed after the word began). */
	noSession: 3
};
/** The words that answer with a code other than `failed`; a word absent here answers `failed`. */
const WORD_EXIT_CODES = {
	plan: EXIT.refused,
	settle: EXIT.refused,
	advance: EXIT.refused,
	handoff: EXIT.refused,
	dispatch: EXIT.noSession
};
/**
* The engine's named-refusal codes → the code an answer takes. A line the record cannot accept is a
* refusal like any other (`2`), even from a word whose own tier is `1`.
*/
const ERROR_EXIT_CODES = {
	unknown_key: EXIT.refused,
	invalid_value: EXIT.refused,
	layer_not_allowed: EXIT.refused,
	cycle_not_found: EXIT.refused,
	node_not_found: EXIT.refused,
	node_started: EXIT.refused,
	ambiguous_holder: EXIT.refused,
	not_a_project: EXIT.refused,
	worktree_mode_unsupported: EXIT.refused,
	dispatch_blocked: EXIT.refused,
	nothing_to_settle: EXIT.refused,
	not_holding: EXIT.refused
};
/**
* The code one failed word answers with: the engine's named-refusal code when it has one (the table
* above only tightens), else the word's own tier — a read failure of the records lands here, so
* `plan` / `settle` / `advance` answer `2` and `dispatch` `3`.
*/
function exitCodeOf(verb, error) {
	if (error instanceof RecordError) return ERROR_EXIT_CODES[error.code] ?? WORD_EXIT_CODES[verb] ?? EXIT.failed;
	return WORD_EXIT_CODES[verb] ?? EXIT.failed;
}
/**
* Wrap one word's body: the project root and the handle are opened here, once, and a refusal thrown
* anywhere inside lands as that sentence plus the exit code the table above gives it. A word writes
* only its answer.
*/
function run(verb, body) {
	return async (call) => {
		try {
			const root = projectRootOf(call.values.project, call.io.root);
			const superworker = handleOf(root, call.io);
			return await body({
				...call,
				root,
				superworker,
				at: (index) => call.positionals[index]?.[0]
			});
		} catch (error) {
			return refuse(messageOf(error), exitCodeOf(verb, error));
		}
	};
}
/** The engine handle of one project, opened on this call's own seams. */
function handleOf(root, io) {
	let discovered;
	const modelsCatalog = io.modelsCatalog ?? (io.hostsProbe === void 0 ? void 0 : async (host) => {
		try {
			if (discovered === void 0) discovered = io.hostsProbe.discover(io.homeDir);
			const target = (await discovered).find((entry) => entry.capability.host === host);
			if (target === void 0) return null;
			return await io.hostsProbe.fetchModels(target);
		} catch {
			return null;
		}
	});
	return open(root, {
		executor: io.executor,
		...io.homeDir === void 0 ? {} : { homeDir: io.homeDir },
		...io.pluginsDir === void 0 ? {} : { pluginsDir: io.pluginsDir },
		...io.disabledPlugins === void 0 ? {} : { disabledPlugins: io.disabledPlugins },
		...io.preflightHost === void 0 ? {} : { preflightHost: io.preflightHost },
		...modelsCatalog === void 0 ? {} : { modelsCatalog },
		...io.drivingHost === void 0 ? {} : { drivingHost: io.drivingHost }
	});
}
/**
* The word list of one cell that carries several words in one (`--on`, `--depends-on`, a batch row's
* ids): comma-separated, empty words dropped.
*/
function splitWords(text) {
	return String(text).split(",").map((word) => word.trim()).filter((word) => word !== "");
}
/**
* A count cell (`--parallel`): the number as written, or `undefined` for `off` — the word then leaves
* the slot unset, and the settings chain underneath answers it (`project`, `global`, factory). A
* spelling that is not a number travels as written: the engine refuses it with its own sentence.
*/
function readCount(text) {
	if (text === "off") return void 0;
	const value = Number(text);
	return Number.isFinite(value) ? value : String(text);
}
/** The answer size in UTF-8 bytes above which one of the long words carries a pointer instead of more rows. */
const LONG_RESULT_LIMIT = 4e3;
/** The pointer each long word hands back, naming the word to ask next (never a second pagination state). */
const LONG_RESULT_POINTERS = {
	"dag list": "ask `dag info <node id>` for one node in full, or rerun with `--limit <n>`",
	"dag search": "rerun with `--limit <n>` to narrow this answer, or `dag info <node id>` for one node in full",
	"issue list": "rerun with `--limit <n>`, narrow by `--status` / `--severity` / `--module`, or ask `issue top` for what to pick up",
	"issue top": "rerun with `--limit <n>`, or ask `issue status` for the counts instead of rows",
	"session list": "ask `session show <node id>` for one node's note in full"
};
/**
* The pointer one long answer carries, or `null` when it fits (or the word is not one
* of the long ones): the cap and the comparison both count UTF-8 bytes, the same measure
* `Buffer.byteLength` gives, never characters. The caller appends it as the answer's own
* last line — nothing here truncates: an oversized answer travels whole, with the pointer
* after it.
*/
function longResultPointerOf(stdout, word) {
	if (utf8Bytes(stdout).byteLength <= 4e3) return null;
	return LONG_RESULT_POINTERS[word] ?? null;
}
// src/words/verbs/pipeline.ts
/**
* The pipeline words: `init`, `register`, `migrate`, `clean-temp` and `handoff` — the words that set
* up and carry the record directory, plus the seam `migrate` uses to hand a plugin-owned record its
* move.
*/
/**
* `init`: put the record directory in place. The engine's report is the reading; the lines below
* are that reading spelled out (what was written, what was skipped and why). There is one layout:
* the records stay out of the project repository, and a tracked record directory is `init`'s own
* refusal, thrown before a byte lands. A fresh `config.json` carries the starter preset's fields
* (`--preset code|general`, else the machine's `starter_preset` setting); an existing one is never
* overwritten, so the project stays decoupled from the global starter preset once set up.
*/
const initVerb = run("init", async (call) => {
	const { values, io, superworker } = call;
	const { recordDir, configJson } = superworker.locations.paths;
	const ownRepoAsked = values.no_own_repo !== true;
	const preset = typeof values.preset === "string" ? values.preset : void 0;
	const report = await superworker.ledger.init({
		ownRepo: ownRepoAsked,
		git: io.git,
		...preset === void 0 ? {} : { preset }
	});
	const lines = [];
	lines.push(`Ledger: ${recordDir}`);
	const configFile = configJson;
	lines.push(report.written.includes("config.json") ? `Config file: ${configFile} (written with the ${report.preset.name} starter preset; \`config set\` is how to change one)` : `Config file: ${configFile} (already there, left alone; \`config set\` is how to change one)`);
	lines.push(report.preset.applied === "written" ? `Starter preset: ${report.preset.name} (landed into config.json; later changes of the global starter preset never reach back)` : `Starter preset: not landed (config.json was already there — re-init and global starter-preset changes never overwrite it)`);
	const exclude = {
		written: "the ignore line is in place in this repository's info/exclude",
		"skipped-not-a-checkout": "this project is not a git checkout: there is no ignore line to speak of",
		failed: "the ignore line could not be written"
	}[report.exclude];
	if (exclude !== void 0) lines.push(exclude);
	const ownRepo = ownRepoAsked ? {
		created: `Gave ${recordDir} a repository of its own: local history starts here, and once a remote is attached to it, it can travel to another machine on its own.`,
		present: `${recordDir} already has a repository of its own; it was left alone.`
	}[report.ownRepo] : void 0;
	if (ownRepo !== void 0) lines.push(ownRepo);
	if (report.mergeDriverCommand !== null) lines.push(`Merge driver registered: merge.superworker.driver = ${report.mergeDriverCommand}`);
	for (const warning of report.warnings) lines.push(`Warning: ${warning}`);
	return { stdout: lines.join("\n") };
});
const registerVerb = run("register", async (call) => {
	const { io, superworker } = call;
	const command = await superworker.ledger.register({ git: io.git });
	if (command === null) return { stdout: "The merge driver was not registered: there is no git config to write here (this project is not a git checkout)." };
	return { stdout: command };
});
/**
* `migrate`: move a 0.1.x workspace's records into `.superworker/`. The engine's report is the
* reading, spelled out the way `init`'s is — what moved, what was skipped and why. A refused
* migration arrives here as the engine's own thrown sentence (the word carries it as it is), and
* the listing question — no generation named — is answered from the report's own list.
*/
const migrateVerb = run("migrate", async (call) => {
	const { values, positionals, io, superworker, root } = call;
	const generation = (positionals[0] ?? [])[0];
	const poolPlanPaths = generation === void 0 ? void 0 : await poolPlanPathsOf(root, io);
	const migrateOptions = {
		git: io.git,
		...io.homeDir === void 0 ? {} : { homeDir: io.homeDir },
		...poolPlanPaths === void 0 ? {} : { poolPlanPaths }
	};
	const report = await superworker.ledger.migrate(generation, migrateOptions);
	if (values.json === true) return { stdout: pyIndented(report) };
	if (generation === void 0) return { stdout: [
		"Known generations:",
		...(report.known ?? []).map((entry) => `  ${entry.id} — ${entry.label}`),
		"",
		"Name one to move this workspace's records into `.superworker/`; with none named, nothing was done."
	].join("\n") };
	if (!report.moved) return { stdout: "Nothing to move: this workspace holds no old record directory (re-running a finished migration is empty work)." };
	const lines = [];
	lines.push(`Ledger: ${report.to} (moved from ${report.from})`);
	const exclude = {
		written: "the old ignore line is out of this repository's info/exclude and the new one is in place",
		"skipped-not-a-checkout": "this project is not a git checkout: no ignore line was touched",
		skipped: "no ignore line was touched",
		failed: "the ignore line could not be rewritten (the warning below names why)"
	}[report.exclude];
	if (exclude !== void 0) lines.push(`Exclude: ${exclude}.`);
	const gitattributes = {
		rewritten: "the record directory's .gitattributes now names the current driver",
		unchanged: "the record directory's .gitattributes already named the current driver",
		skipped: "the record directory's .gitattributes was not touched",
		failed: "the record directory's .gitattributes could not be rewritten (the warning below names why)"
	}[report.gitattributes];
	if (gitattributes !== void 0) lines.push(`Driver attribute: ${gitattributes}.`);
	if (report.mergeDriverCommand !== null) lines.push(`Merge driver registered: merge.superworker.driver = ${report.mergeDriverCommand}`);
	const machineLayer = {
		copied: "the machine layer's settings were copied to the new home; the old machine layer was left as it was",
		"skipped-target-present": "the machine layer already holds its settings; nothing was copied and the old copy was left alone",
		"skipped-no-source": "the old machine layer held no settings file; nothing was copied",
		skipped: "the machine layer was not looked at",
		failed: "the machine layer's settings could not be copied (the warning below names why)"
	}[report.machineLayer];
	if (machineLayer !== void 0) lines.push(`Machine layer: ${machineLayer}.`);
	if (report.planPathsPending > 0) lines.push(`Issue pool: ${report.planPathsPending} plan_path value(s) named the old record directory; its own writer repointed ${report.planPathsRewritten} of them under the pool's lock.`);
	for (const warning of report.warnings) lines.push(`Warning: ${warning}`);
	return { stdout: lines.join("\n") };
});
/**
* The one cross-record step of `migrate`, asked of the plugin that owns that record: the issue pool's
* `plan_path` values name paths inside the record directory, so a move has to carry them — but the
* pool belongs to the issue plugin, who alone writes it under its own lock (`rules.md`). The engine
* therefore hands the two directory names over instead of touching `issues.json`: a plugin folder that
* carries the migration's door (`PLAN_PATHS_MOVED_DOOR`, `plugins/doors.ts`) is asked, its writer counts
* the values still naming the old directory and repoints them, and the counts come back for the report.
*
* A folder without the door says nothing (an installed set that carries no pool owner leaves the step
* undone, which the report names in one warning); a folder that throws is reported the same way by the
* migration. Nothing here reads a record or writes one.
*/
async function poolPlanPathsOf(root, io) {
	const folders = await pluginAssemblyOf(root, io.pluginsDir, void 0, io.disabledPlugins).folders();
	const doors = [];
	for (const folder of folders) {
		if (!usable(folder)) continue;
		const impl = await implOf(folder);
		const door = impl === null ? void 0 : impl[PLAN_PATHS_MOVED_DOOR];
		if (typeof door === "function") doors.push(door);
	}
	if (doors.length === 0) return void 0;
	const ctx = createContext({
		root,
		folders,
		warnings: [],
		coreWords: CORE_COMMAND_WORDS,
		...io.homeDir === void 0 ? {} : { homeDir: io.homeDir }
	});
	return async (change) => {
		let pending = 0;
		let rewritten = 0;
		for (const door of doors) {
			const reading = await door(change, ctx);
			if (typeof reading?.pending === "number") pending += reading.pending;
			if (typeof reading?.rewritten === "number") rewritten += reading.rewritten;
		}
		return {
			pending,
			rewritten
		};
	};
}
const cleanTempVerb = run("clean-temp", async (call) => {
	const { values, superworker } = call;
	const report = await superworker.ledger.cleanTemp({
		...values.node === void 0 ? {} : { node: values.node },
		...values.yes === true ? { remove: true } : {},
		...values.force === true ? { force: true } : {}
	});
	const lines = [];
	if (report.targets.length === 0 && report.running.length === 0) return { stdout: "There is no temp directory to clear." };
	for (const entry of report.running) lines.push(`${short(entry.name)}  held by a cycle right now; skipped`);
	for (const entry of report.targets) lines.push(`${short(entry.name)}  ${String(entry.files).padStart(4)} files  ${(entry.bytes / 1024).toFixed(1).padStart(8)} KB`);
	lines.push(`${report.targets.length} temp directories can be cleared` + (report.running.length > 0 ? `; another ${report.running.length} are working right now and skipped.` : "."));
	if (values.yes !== true) lines.push("Add --yes to delete (no per-file judgement: the whole directory goes).");
	else lines.push(`Removed ${report.removed.length} temp directories.`);
	return { stdout: lines.join("\n") };
});
const handoffVerb = run("handoff", async (call) => {
	const { values, positionals, superworker } = call;
	const [cycle, node, status] = positionals.map((words) => words[0]);
	if (values.form === true) {
		if (cycle === void 0) return refuse("the form needs <cycle>: `handoff --form <cycle>`", EXIT.refused);
		const form = await superworker.conductor.handoffForm({
			cycle,
			...node === void 0 ? {} : { node }
		});
		const lines = [
			`the ticket this line (${form.cycle}) asks for:`,
			"",
			`handoff ${form.cycle} ${node ?? "<node id>"} completed -s "<one-line summary>" -o '{${handoffFieldSheet(form.readings)}}'`
		];
		if (form.readings.length > 0) lines.push("", "drop the key of any reading you did not measure: a missing number reads as \"this run does not know\", a 0 reads as \"measured zero\".");
		return { stdout: lines.join("\n") };
	}
	if (node === void 0 || status === void 0 || values.summary === void 0) return refuse("a ticket needs <node> <status> -s \"<one-line summary>\"; `--form <cycle>` prints the shape", EXIT.refused);
	const outputs = await readOutputs(values.outputs, call.io);
	if (outputs.error !== void 0) return refuse(outputs.error, EXIT.failed);
	const ticket = await superworker.conductor.handoff({
		cycle,
		node,
		status,
		summary: values.summary,
		outputs: outputs.value
	});
	return { stdout: `handoff: ${ticket.node} ticket written; the node is not closed yet -- record it with \`settle ${ticket.node}\` (no session is opened by that)` };
});
async function readOutputs(raw, io) {
	const text = raw === void 0 ? "{}" : String(raw);
	let payload = text;
	if (text === "-") {
		if (io.readInput === void 0) return { error: "`-o -` takes the caller's input, and this call gave no input source; name a file with `-o @path` (or give the object inline)" };
		try {
			payload = await io.readInput();
		} catch (error) {
			return { error: `\`-o -\` could not read the caller's input (${messageOf(error)}); name a file with \`-o @path\`` };
		}
	} else if (text.startsWith("@")) payload = await readFile(text.slice(1), "utf8");
	try {
		const value = JSON.parse(payload);
		if (!isJsonObject(value)) return { error: "-o must be a JSON object" };
		return { value };
	} catch (error) {
		return { error: `-o is not valid JSON: ${messageOf(error)}` };
	}
}
// src/words/verbs/cycle.ts
/**
* The cycle words: `hold` and the `cycle` group — the line of work, its claims and its path.
*/
function createdLine(record) {
	return `CREATED: cycle "${record.id}"`;
}
function policyLine(policy) {
	return Object.entries(policy).map(([name, held]) => `${name}=${pyScalar(held)}`).join(", ");
}
/**
* Note the caller's session as one line's route-session anchor: the words that create or first bind
* a line ask here with the line's id. The anchor is machine-local corroboration for the
* acceptance-review rounds — a caller that hands no session identity in (the CLI) records nothing,
* and a failed note changes no answer (the anchor is never part of a word's own work).
*/
async function noteRouteSession(call, cycleId) {
	const source = call.io.callerSession;
	if (source === void 0 || source === "") return;
	try {
		if (call.io.callerSessionHost !== void 0) {
			const left = realpathSync.native(call.root);
			const right = realpathSync.native(call.io.root);
			if (process.platform === "win32" ? left.toLowerCase() !== right.toLowerCase() : left !== right) return;
		}
		if (typeof source === "function" && await readRouteSession(call.root, cycleId) !== null) return;
		const session = typeof source === "function" ? await source() : source;
		if (!session) return;
		await recordRouteSession(call.root, cycleId, session, call.io.callerSessionHost);
	} catch {}
}
const cycleCreateVerb = run("cycle create", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const record = await superworker.ledger.cycles.create({
		id,
		...values.title === void 0 ? {} : { title: values.title }
	});
	await noteRouteSession(call, String(record.id));
	return { stdout: createdLine(record) };
});
const cycleStartVerb = run("cycle start", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const parallel = values.parallel === void 0 ? void 0 : readCount(values.parallel);
	const record = await superworker.ledger.cycles.start({
		id,
		...values.title === void 0 ? {} : { title: values.title },
		nodes: values.nodes === void 0 ? [] : splitWords(values.nodes),
		...parallel === void 0 ? {} : { parallel }
	});
	await noteRouteSession(call, String(record.id));
	const holding = Array.isArray(record.holding) ? record.holding : [];
	const pin = holding[0];
	const title = pin === void 0 ? "" : String((await superworker.ledger.dag.get(pin.id))?.title ?? "");
	return { stdout: `${createdLine(record)}\nSTARTED: cycle "${record.id}" → ${title}` + (holding.length > 1 ? `  (${holding.length} node(s) pinned)` : "") };
});
/** `cycle add`: color nodes into one line's subgraph — the way an `unassigned` node is taken in. */
const cycleAddVerb = run("cycle add", async (call) => {
	const { positionals, superworker } = call;
	const [id, nodeWords] = positionals;
	const nodes = (nodeWords ?? []).filter((node) => node !== "");
	if (nodes.length === 0) return refuse("cycle add names at least one node id. Nothing was changed.", EXIT.refused);
	const record = await superworker.ledger.cycles.attach(String(id), nodes);
	await noteRouteSession(call, record.id);
	return { stdout: `COLORED: ${record.id} ← ${nodes.map(short).join(", ")}  (its subgraph now holds ${Array.isArray(record.nodes) ? record.nodes.length : 0} node(s))` };
});
const cyclePauseVerb = run("cycle pause", async (call) => {
	const { superworker } = call;
	const id = call.at(0);
	await superworker.ledger.cycles.pause(id);
	return { stdout: `PAUSED: ${id} (it claims and opens nothing new; what it holds keeps settling)` };
});
const cycleResumeVerb = run("cycle resume", async (call) => {
	const { superworker } = call;
	const id = call.at(0);
	await superworker.ledger.cycles.resume(id);
	return { stdout: `RESUMED: ${id}` };
});
const cycleRenameVerb = run("cycle rename", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const record = await superworker.ledger.cycles.rename(id, values.title);
	return { stdout: `RENAMED: "${record.id}" → "${record.title}"` };
});
const cycleRmVerb = run("cycle rm", async (call) => {
	const { positionals, superworker } = call;
	const ids = (positionals[0] ?? []).filter((id) => id !== "");
	if (ids.length === 0) return refuse("cycle rm names at least one cycle id. Nothing was changed.", EXIT.refused);
	return { stdout: (await superworker.ledger.cycles.remove(ids)).map((record) => `REMOVED: cycle "${record.id}"`).join("\n") };
});
const cycleListVerb = run("cycle list", async (call) => {
	const { superworker, root, io } = call;
	const cycles = await superworker.ledger.cycles.list();
	if (cycles.length === 0) return { stdout: "No cycles found." };
	const { nodes } = await readNodeTable(recordPaths(root));
	const lines = [`${"ID".padEnd(22)} ${"Title".padEnd(34)} ${"State".padEnd(12)} ${"Steps".padEnd(6)} ${"Node".padEnd(10)}`, "-".repeat(88)];
	for (const cycle of cycles) {
		const holding = Array.isArray(cycle.holding) ? cycle.holding : [];
		let node = holding.length === 0 ? "-" : short(holding[0].id);
		if (holding.length > 1) node += `+${holding.length - 1}`;
		const steps = String((cycle.path ?? []).length);
		const state = cycleDerivedState(cycle, nodes, await cycleWhenShelved(root, {
			homeDir: io.homeDir,
			cycle: String(cycle.id)
		}));
		lines.push(`${String(cycle.id).padEnd(22)} ${String(cycle.title ?? "?").padEnd(34)} ${state.padEnd(12)} ${steps.padEnd(6)} ${node.padEnd(10)}`);
	}
	return { stdout: lines.join("\n") };
});
const cycleCurrentVerb = run("cycle current", async (call) => {
	const { superworker, root, io } = call;
	const cycles = await superworker.ledger.cycles.list();
	const { nodes } = await readNodeTable(recordPaths(root));
	const entries = [];
	for (const cycle of cycles) {
		const state = cycleDerivedState(cycle, nodes, await cycleWhenShelved(root, {
			homeDir: io.homeDir,
			cycle: String(cycle.id)
		}));
		if (state !== "idle" && state !== "archived") entries.push({
			cycle,
			state
		});
	}
	if (entries.length === 0) return { stdout: "No running cycles." };
	const out = [];
	for (const { cycle, state } of entries) {
		const mark = state === "running" ? "●" : "○";
		const policy = await superworker.ledger.cycles.policies(String(cycle.id));
		out.push(`${mark} ${cycle.id} — ${cycle.title ?? ""}  [${state}]`);
		out.push(`  Policy: ${policyLine(policy)}  Steps walked: ${(cycle.path ?? []).length}`);
		const holding = Array.isArray(cycle.holding) ? cycle.holding : [];
		if (holding.length === 0) out.push("  Node: (none in hand)");
		for (const item of holding) out.push(`  Node: ${item.id}  (since ${item.since ?? "?"})`);
	}
	return { stdout: out.join("\n") };
});
const cycleShowVerb = run("cycle show", async (call) => {
	const { positionals, superworker } = call;
	const [id, node] = positionals.map((words) => words[0]);
	const standing = await superworker.ledger.cycles.standing(id, node);
	const lines = [];
	if (standing.standing === "holding") lines.push(`cycle ${standing.cycle}: holding ${standing.node} since ${standing.since ?? "?"}`);
	else if (standing.standing === "walked" && standing.step !== void 0) lines.push(`cycle ${standing.cycle}: walked ${standing.node} → ${standing.step.result} (${standing.step.started_at} .. ${standing.step.ended_at})`);
	else lines.push(`cycle ${standing.cycle}: nothing about ${standing.node} (not in hand, not in the path)`);
	if (standing.signal === null) lines.push("  signal: (none)");
	else {
		lines.push(`  signal: ${standing.signal.status}  ${standing.signal.summary}`);
		if (standing.signal.outputs !== null && Object.keys(standing.signal.outputs).length > 0) lines.push(`  outputs: ${pyCompact(standing.signal.outputs)}`);
	}
	return { stdout: lines.join("\n") };
});
/**
* `hold`: the claim step. The nodes are the operand and the line is where they are held — without
* `--cycle` the single active line is taken. The words are written in one record, so a batch lands
* whole or not at all, and the answer is the line's hand after the write: the head as `CURRENT_NODE`
* (the cell a dispatch would send first) and the rest as `HOLDING`.
*/
const holdVerb = run("hold", async (call) => {
	const { values, positionals, superworker } = call;
	const nodes = (positionals[0] ?? []).filter((node) => node !== "");
	if (nodes.length === 0) return refuse("hold names at least one node. Nothing was changed.", EXIT.refused);
	let cycleId = values.cycle;
	if (cycleId === void 0) {
		const line = await superworker.ledger.cycles.current();
		if (line === null) return refuse(`hold needs the line to put ${nodes.map(short).join(", ")} in hand, and no cycle is currently running. Name one with \`--cycle <id>\`, or read them with \`cycle list\`.`, EXIT.refused);
		cycleId = String(line.id);
	}
	const record = await superworker.ledger.cycles.hold(cycleId, nodes);
	await noteRouteSession(call, cycleId);
	return { stdout: (Array.isArray(record.holding) ? record.holding : []).map((item, index) => `${index === 0 ? "CURRENT_NODE" : "HOLDING   "}: ${cycleId} → ${item.id}`).join("\n") };
});
const cycleCloseVerb = run("cycle close", async (call) => {
	const { values, positionals, superworker } = call;
	const [id, node] = positionals.map((words) => words[0]);
	const record = await superworker.ledger.cycles.close(id, {
		node,
		result: values.result
	});
	return { stdout: `NODE_CLOSED: ${id} → ${node} ${values.result} (path is now ${(record.path ?? []).length} step(s))` };
});
/** `cycle retry`: the old ticket is taken down; with `--drop`, the claim too. */
const cycleRetryVerb = run("cycle retry", async (call) => {
	const { values, positionals, superworker } = call;
	const [id, node] = positionals.map((words) => words[0]);
	await superworker.ledger.cycles.retry(id, node, {
		...values.drop === true ? { drop: true } : {},
		...values.summary === void 0 ? {} : { summary: values.summary }
	});
	const ticket = superworker.locations.signal(String(id), String(node));
	return { stdout: values.drop === true ? `Signal dropped (no ticket left): ${ticket}` : `Signal cleared and rewritten as pending: ${ticket}` };
});
/** `cycle preflight [id] [--json]`: read-only check of unfinished nodes by effective host. */
const cyclePreflightVerb = run("cycle preflight", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const report = await superworker.conductor.preflight({ ...id === void 0 || id === "" ? {} : { cycle: id } });
	if (values.json === true) return {
		...report.ok ? {} : { code: EXIT.refused },
		stdout: pyIndented(report)
	};
	const lines = [`PREFLIGHT: ${report.cycle} [${report.status}]`];
	if (report.hosts.length === 0) lines.push("  (no unfinished nodes in this cycle)");
	for (const host of report.hosts) {
		lines.push(`  host ${host.host} (${host.nodes.length} unfinished node(s)):`);
		for (const check of host.checks) {
			lines.push(`    [${check.severity}] ${check.check}: ${check.summary}`);
			if (check.remediation !== void 0 && check.remediation !== "") lines.push(`      -> ${check.remediation}`);
		}
	}
	return {
		...report.ok ? {} : { code: EXIT.refused },
		stdout: lines.join("\n")
	};
});
// src/words/verbs/dag.ts
/**
* The graph words: the `dag` group, from adding nodes to reading, validating and searching the graph.
*/
/**
* The one reading of a row file: the file resolved by the caller (against the project root), its bytes
* parsed as the JSON array of rows a batch takes. The two batch words (`dag add --from-file` and
* `dag split --from-file`) both come through here, so the three refusals — unreadable, invalid JSON,
* not an array — are one set of sentences, and a row's own shape is judged once, by the engine.
*/
async function batchRowsFrom(file) {
	let text;
	try {
		text = await readFile(file, "utf8");
	} catch (error) {
		return { refusal: refuse(`--from-file ${file} could not be read (${messageOf(error)})`) };
	}
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		return { refusal: refuse(`--from-file ${file} is not valid JSON (${messageOf(error)})`) };
	}
	if (!Array.isArray(parsed)) return { refusal: refuse(`--from-file ${file} must hold a JSON array of rows (one object per node)`) };
	return { rows: parsed };
}
/**
* The receipt one freshly created node prints: its id (and the row's `ref`, when it carried one), then
* the directory its requirements go in. `dag add` and `dag split` both spell their batch this way, so
* the two lines live here and each word adds only its own.
*/
async function nodeReceiptLines(superworker, node) {
	const specPath = await superworker.ledger.dag.specPath(node.id);
	return [node.ref === void 0 ? `Node created: ${node.id}` : `Node created: ${node.id}  (ref ${node.ref})`, `Node dir: ${posix(dirname(specPath))}`];
}
/**
* `dag add`: one node from a title, or a whole batch from a file. The file form is the same graph
* write for every row: each row prints its id (and its `ref`, when it carried one) and the node
* directory the requirements go in. `--cycle` colors into a line: a single node at birth (two serial
* writes, a refused coloring leaving the node on the graph), or the whole batch (one lock, the graph
* first; a line that is not on the account refuses the batch with not one byte written).
*/
const dagAddVerb = run("dag add", async (call) => {
	const { values, positionals, superworker, root } = call;
	const titleWords = positionals[0] ?? [];
	const title = titleWords[0] ?? "";
	if (values.from_file === void 0 && titleWords.length === 0) return {
		code: 2,
		stderr: usageError(call.spec, "the following arguments are required: title")
	};
	if (values.from_file !== void 0) {
		if (titleWords.length > 0) return refuse("give either a title or --from-file", 2);
		const alongside = [
			"mode",
			"weight",
			"depends_on"
		].filter((cell) => values[cell] !== void 0).map((cell) => `--${cell.replace(/_/gu, "-")}`);
		if (alongside.length > 0) return refuse(`--from-file takes the rows' own fields; drop ${alongside.join(", ")} (the rows carry them)`, 2);
		const read = await batchRowsFrom(resolve(root, String(values.from_file)));
		if ("refusal" in read) return read.refusal;
		const cycle = values.cycle === void 0 || values.cycle === "" ? void 0 : String(values.cycle);
		const added = await superworker.ledger.dag.addMany(read.rows, cycle === void 0 ? {} : { cycle });
		const lines = [];
		if (cycle !== void 0) lines.push(`Colored into cycle: ${cycle}  (${added.length} node(s))`);
		for (const node of added) lines.push(...await nodeReceiptLines(superworker, node));
		return { stdout: lines.join("\n") };
	}
	const node = await superworker.ledger.dag.add({
		title,
		...values.mode === void 0 ? {} : { mode: values.mode },
		...values.weight === void 0 ? {} : { weight: values.weight },
		...values.depends_on === void 0 ? {} : { depends_on: splitWords(values.depends_on) }
	});
	let colored;
	if (values.cycle !== void 0 && values.cycle !== "") {
		const line = await superworker.ledger.cycles.attach(String(values.cycle), node.id);
		colored = String(line.id);
	}
	const specPath = await superworker.ledger.dag.specPath(node.id);
	return { stdout: `Node created: ${node.id}${colored !== void 0 ? `  (cycle ${colored})` : ""}\nNode dir: ${posix(dirname(specPath))}` };
});
/**
* `dag split`: replace one not-yet-started node with a subgraph read from a row file — the same rows
* `dag add --from-file` takes. A refused target (delivered, held, or already walked) is the engine's
* own sentence, and not one byte moves.
*/
const dagSplitVerb = run("dag split", async (call) => {
	const { values, superworker, root } = call;
	const id = call.at(0);
	if (values.from_file === void 0) return refuse("dag split takes the replacement subgraph from a file: `dag split <node-id> --from-file <subgraph.json>` (a JSON array of rows, one object per node)", EXIT.refused);
	const read = await batchRowsFrom(resolve(root, String(values.from_file)));
	if ("refusal" in read) return read.refusal;
	const split = await superworker.ledger.dag.split(id, read.rows);
	const lines = [`Replaced: ${split.replaced}  (${split.replaced_title})  →  ${split.nodes.length} node(s)`];
	for (const node of split.nodes) lines.push(...await nodeReceiptLines(superworker, node));
	lines.push(split.upstream.length === 0 ? "Inherited upstream: none" : `Inherited upstream: ${split.upstream.length} node(s) → ${split.entries.length} entry node(s)`);
	lines.push(split.downstream.length === 0 ? "Took over downstream: none" : `Took over downstream: ${split.downstream.length} node(s) → ${split.exits.length} exit node(s)`);
	for (const cycle of split.cycles) lines.push(`Cycle ${cycle} colors the batch in instead`);
	return { stdout: lines.join("\n") };
});
const dagRmVerb = run("dag rm", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	await superworker.ledger.dag.remove(id, { ...values.force === true ? { force: true } : {} });
	return { stdout: `Removed ${id}` };
});
const dagUpdateVerb = run("dag update", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const patch = {};
	if (values.title !== void 0) patch.title = values.title;
	if (values.mode !== void 0) patch.mode = values.mode;
	if (values.weight !== void 0) patch.weight = values.weight;
	if (Object.keys(patch).length === 0) return refuse("No changes: provide --title, --mode and/or --weight", EXIT.refused);
	await superworker.ledger.dag.update(id, patch);
	return { stdout: `Updated ${short(id)}` };
});
/**
* `dag depend` / `dag undepend`: the edge edits. `--on` takes a comma-separated list: the whole list
* is one batch and one graph write, so a missing id refuses every edge of it. A single edge stays
* silent; a list answers with a receipt, since one write otherwise has nothing to confirm it landed.
*/
const dagDependVerb = run("dag depend", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const deps = splitWords(values.on);
	if (deps.length === 0) return refuse("dag depend needs --on with at least one dependency id: `--on a,b,c`", EXIT.refused);
	await superworker.ledger.dag.link(id, deps);
	if (deps.length === 1) return {};
	return { stdout: `Linked ${short(id)} → ${deps.length} dependencies: ${deps.map(short).join(", ")}` };
});
const dagUndependVerb = run("dag undepend", async (call) => {
	const { values, positionals, superworker } = call;
	const id = call.at(0);
	const [dep] = positionals[1] ?? [];
	const dependency = dep ?? values.from;
	if (dependency === void 0) return refuse("specify dependency to remove via positional arg or --from", EXIT.refused);
	await superworker.ledger.dag.unlink(id, dependency);
	return { stdout: `UNLINKED: ${short(id)} → ${short(dependency)}` };
});
const dagStatusVerb = run("dag status", async (call) => {
	const { positionals, superworker } = call;
	const [id, status] = positionals.map((words) => words[0]);
	await superworker.ledger.dag.setStatus(id, status);
	return { stdout: `STATUS: ${short(id)} → ${status}` };
});
const dagApproveVerb = run("dag approve", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	return { stdout: `APPROVED: ${id} at ${(await superworker.ledger.dag.approve(id, values.at)).approved_at ?? values.at}` };
});
const dagReviveVerb = run("dag revive", async (call) => {
	const { superworker } = call;
	const id = call.at(0);
	return { stdout: `REVIVED: ${(await superworker.ledger.dag.revive(id)).title ?? ""} -> todo` };
});
/**
* `dag list`: one line per node under a status heading, the shape `issue list` answers with too
* (`src/listing.ts`). The default listing keeps `completed` rows back here rather than by the
* engine's own status filter — completed nodes are history that would pour into the caller's
* context, and filtering here lets `--limit` count the rows this line shows; the hidden count is one
* sentence on stderr, never on stdout.
*
* A row is the eight-character id a verb takes, the title, and whatever changes what a reader would
* do with it: `unassigned` (no line owns this work), `in flight` (a line holds it and its session is
* out), `light` / `manual` / `checkpoint` (a non-default weight or mode). Those cells are the
* exception and stay sparse, so the common row is two cells. `--verbose` is the other answer
* entirely: the full structured rows, dependencies included, for a caller that means to compute.
*/
const dagListVerb = run("dag list", async (call) => {
	const { values, superworker } = call;
	const statuses = values.status === void 0 || values.status.length === 0 ? void 0 : values.status;
	const unfinished = statuses === void 0 && values.all !== true;
	const limit = values.limit === void 0 ? 0 : Number(values.limit);
	const filter = {};
	if (values.ready === true) filter.ready = true;
	if (statuses !== void 0) filter.status = statuses;
	if (!unfinished) filter.limit = limit;
	const listed = await superworker.ledger.dag.list(filter);
	const shown = unfinished ? listed.filter((row) => row.status !== "completed") : listed;
	const rows = unfinished && limit > 0 ? shown.slice(0, limit) : shown;
	const stdout = values.verbose === true ? pyCompact(await verboseList(superworker, rows)) : thinListing(rows, await heldNodeIds(superworker), unfinished);
	const hidden = listed.length - shown.length;
	return hidden > 0 ? {
		stdout,
		stderr: hiddenNote(hidden)
	} : { stdout };
});
/**
* The thin listing, or one sentence when it has no row to show: a caller that asked what is on the
* graph must not be left with an empty answer it cannot tell from a command that said nothing at
* all. The sentence names which view came back empty, because `--all` on a graph with nothing on it
* and the default view on a graph whose work is all delivered are two different facts.
*/
function thinListing(rows, held, unfinished) {
	const listing = renderListing(dagGroups(rows, held));
	if (listing !== "") return listing;
	return unfinished ? "No unfinished nodes." : "No nodes.";
}
/**
* The graph as the thin listing: one block per status the rows carry, `todo` first (the state a
* reader acts on), then `shelved`, then `completed` when `--all` put the history back. The order
* inside a block is the one the engine answered with — urgency × importance, or whatever filter the
* caller named — so the grouping never reorders the ranking, it only puts a heading over the rows
* that already stood together.
*/
function dagGroups(rows, held) {
	const groups = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const bucket = groups.get(row.status) ?? [];
		bucket.push([
			short(row.id),
			row.title,
			...nodeMarks(row, held)
		]);
		groups.set(row.status, bucket);
	}
	return [
		"todo",
		"shelved",
		"completed"
	].map((status) => ({
		header: status,
		rows: groups.get(status) ?? []
	}));
}
/**
* The cells a thin row carries beside its id and title: the sparse marks, in one fixed order. Each
* is its own cell — a mark is one word a reader scans for, not a sentence glued onto the row.
*/
function nodeMarks(row, held) {
	const marks = [];
	if (row.unassigned === true) marks.push("unassigned");
	if (held.has(row.id)) marks.push("in flight");
	if (row.weight === "light") marks.push("light");
	if (row.mode !== "auto") marks.push(row.mode);
	return marks;
}
/**
* The nodes some line holds right now — the claim, read through the line layer's own reader. The
* listing prints it because a node's persisted status cannot say it: a claimed node is still `todo`
* on the graph, and "is somebody already on this" is the one thing a reader must not get wrong.
*/
async function heldNodeIds(superworker) {
	return holdingIdsOfAll(await superworker.ledger.cycles.list());
}
function hiddenNote(hidden) {
	return `(${hidden} completed node(s) hidden; pass --all or --status completed, or run dag search, to see them)`;
}
async function verboseList(superworker, rows) {
	const out = [];
	for (const row of rows) {
		const one = row;
		const info = await superworker.ledger.dag.info(one.id, { verbose: true });
		out.push({
			...one,
			deps: info.depends_on.map((edge) => edge.id),
			dependents: info.depended_by.map((edge) => edge.id)
		});
	}
	return out;
}
const dagInfoVerb = run("dag info", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	return { stdout: pyCompact(await superworker.ledger.dag.info(id, { ...values.verbose === true ? { verbose: true } : {} })) };
});
const dagContextVerb = run("dag context", async (call) => {
	const { superworker } = call;
	const id = call.at(0);
	return { stdout: pyCompact(await superworker.ledger.dag.context(id)) };
});
const dagSearchVerb = run("dag search", async (call) => {
	const { values, superworker } = call;
	const query = call.at(0);
	return { stdout: pyCompact(await superworker.ledger.dag.search(query, {
		...values.limit === void 0 ? {} : { limit: Number(values.limit) },
		...values.active_only === true ? { activeOnly: true } : {},
		...values.verbose === true ? { verbose: true } : {}
	})) };
});
const dagOpenVerb = run("dag open", async (call) => {
	const { superworker } = call;
	const id = call.at(0);
	return { stdout: posix(await superworker.ledger.dag.specPath(id)) };
});
const dagValidateVerb = run("dag validate", async (call) => {
	const { superworker } = call;
	const report = await superworker.ledger.dag.validate();
	const lines = [];
	const cycleLines = report.problems.filter((problem) => problem.kind === "no_cycles");
	const danglingLines = report.problems.filter((problem) => problem.kind === "no_dangling");
	const otherLines = report.problems.filter((problem) => problem.kind !== "no_cycles" && problem.kind !== "no_dangling");
	if (cycleLines.length === 0) lines.push(`PASS  check=no_cycles  nodes=${report.total}`);
	else lines.push(...cycleLines.map((problem) => problem.text));
	if (danglingLines.length === 0) lines.push("PASS  check=no_dangling");
	else lines.push(...danglingLines.map((problem) => problem.text));
	lines.push(...otherLines.map((problem) => problem.text));
	lines.push(`Total nodes: ${report.total}`);
	for (const [status, count] of Object.entries(report.status_counts).sort(([a], [b]) => a < b ? -1 : 1)) lines.push(`  ${status}: ${count}`);
	return {
		stdout: lines.join("\n"),
		...report.ok ? {} : { code: 1 }
	};
});
const dagHelpVerb = run("dag help", async (call) => {
	return { stdout: call.helpText(call.specOf(call.groupFor("dag"))) };
});
// src/roster.ts
/**
* Global model routing roster (`<home>/.superworker/roster.json`).
*
* Stores the user's personal shortlist of `(host, model)` entries with one-line plain-language
* notes plus an optional one-line overall policy, shared across hosts via `<home>/.superworker/`.
* Ships completely empty (no built-in defaults or host stereotypes).
*
* Anti-bloat invariants are enforced on every write (shared by CLI/MCP words and UI):
* - Single-line text only (newlines refused).
* - Display width <= {@link ROSTER_MAX_WIDTH} (CJK/fullwidth/wide chars count as 2, others as 1).
* - At most {@link ROSTER_MAX_ENTRIES} entries.
* - Replace-only semantics per `(host, model)` (no append operation).
*/
const ROSTER_FILE_NAME = "roster.json";
const ROSTER_MAX_ENTRIES = 20;
const ROSTER_MAX_WIDTH = 200;
const EMPTY_ROSTER = Object.freeze({
	policy: "",
	entries: Object.freeze([])
});
/**
* East Asian / fullwidth / wide code point check for display-width accounting.
* Counts fullwidth/CJK/Hangul/Kana/emoji-presentation symbols as 2, combining marks as 0,
* and standard ASCII/Latin/other printable code points as 1.
*/
function isWideCodePoint(code) {
	return code >= 4352 && (code <= 4447 || code === 9001 || code === 9002 || code >= 11904 && code <= 42191 && code !== 12351 || code >= 44032 && code <= 55203 || code >= 63744 && code <= 64255 || code >= 65040 && code <= 65049 || code >= 65072 && code <= 65135 || code >= 65280 && code <= 65376 || code >= 65504 && code <= 65510 || code >= 127744 && code <= 129791 || code >= 131072 && code <= 196605 || code >= 196608 && code <= 262141);
}
function isZeroWidthCodePoint(code) {
	return code >= 768 && code <= 879 || code >= 8203 && code <= 8207 || code >= 65024 && code <= 65039 || code === 65279;
}
/** Compute CJK-fair display width: wide/fullwidth = 2, zero-width/combining = 0, others = 1. */
function rosterDisplayWidth(text) {
	let width = 0;
	for (const ch of text) {
		const code = ch.codePointAt(0);
		if (code === void 0) continue;
		if (isZeroWidthCodePoint(code)) continue;
		width += isWideCodePoint(code) ? 2 : 1;
	}
	return width;
}
function normalizeSingleLine(raw, field, path, allowEmpty) {
	if (typeof raw !== "string") throw new RecordError("invalid_value", path, `roster ${field} must be a string`);
	if (/[\r\n\u2028\u2029]/.test(raw)) throw new RecordError("invalid_value", path, `roster ${field} must be a single line (newlines are not allowed)`);
	if ((field === "host" || field === "model") && raw.includes("\0")) throw new RecordError("invalid_value", path, `roster ${field} must not contain NUL bytes`);
	const trimmed = raw.trim();
	if (!allowEmpty && trimmed.length === 0) throw new RecordError("invalid_value", path, `roster ${field} must not be empty`);
	return trimmed;
}
function validateTextWidth(text, field, path) {
	const width = rosterDisplayWidth(text);
	if (width > 200) throw new RecordError("invalid_value", path, `roster ${field} exceeds display width limit (${width}/200; CJK/fullwidth=2, ASCII=1). Distill into one short sentence and replace instead of appending.`);
}
function entryKey(host, model) {
	return `${host}\0${model}`;
}
function sanitizeStoredDoc(raw) {
	if (!isJsonObject(raw)) return EMPTY_ROSTER;
	const policy = typeof raw.policy === "string" && !/[\r\n\u2028\u2029]/.test(raw.policy) ? raw.policy.trim() : "";
	const safePolicy = rosterDisplayWidth(policy) <= 200 ? policy : "";
	const seen = /* @__PURE__ */ new Set();
	const entries = [];
	if (Array.isArray(raw.entries)) for (const item of raw.entries) {
		if (!isJsonObject(item)) continue;
		if (typeof item.host !== "string" || typeof item.model !== "string" || typeof item.note !== "string") continue;
		if (/[\r\n\u2028\u2029]/.test(item.host) || /[\r\n\u2028\u2029]/.test(item.model) || /[\r\n\u2028\u2029]/.test(item.note)) continue;
		if (item.host.includes("\0") || item.model.includes("\0")) continue;
		const host = item.host.trim();
		const model = item.model.trim();
		const note = item.note.trim();
		if (host.length === 0 || model.length === 0 || note.length === 0) continue;
		if (rosterDisplayWidth(note) > 200) continue;
		const key = entryKey(host, model);
		if (seen.has(key)) continue;
		seen.add(key);
		entries.push({
			host,
			model,
			note
		});
		if (entries.length >= 20) break;
	}
	return {
		policy: safePolicy,
		entries
	};
}
async function readRosterUnlocked(path) {
	const reading = await readJsonFile(path);
	return reading.kind === "missing" ? EMPTY_ROSTER : sanitizeStoredDoc(reading.value);
}
/** Read the machine-layer model routing roster. Missing or corrupt files return an empty roster. */
async function readRoster(homeDir) {
	const path = globalRosterPath(homeDir);
	try {
		return await readRosterUnlocked(path);
	} catch (error) {
		if (error instanceof RecordError && (error.code === "parse_failure" || error.code === "invalid_utf8")) return EMPTY_ROSTER;
		throw error;
	}
}
/** Add or replace (never append) one `(host, model)` entry in the machine-layer roster. */
async function setRosterEntry(input, homeDir) {
	const path = globalRosterPath(homeDir);
	const host = normalizeSingleLine(input.host, "host", path, false);
	const model = normalizeSingleLine(input.model, "model", path, false);
	const note = normalizeSingleLine(input.note, "note", path, false);
	validateTextWidth(note, "note", path);
	return withLedgerLock(recordPaths(globalHomeDir(homeDir)), async () => {
		const current = await readRosterUnlocked(path);
		const key = entryKey(host, model);
		const idx = current.entries.findIndex((entry) => entryKey(entry.host, entry.model) === key);
		if (idx === -1 && current.entries.length >= 20) throw new RecordError("invalid_value", path, `roster entry limit reached (20/20). Remove or replace an existing entry first.`);
		const nextEntries = idx === -1 ? [...current.entries, {
			host,
			model,
			note
		}] : current.entries.map((entry, i) => i === idx ? {
			host,
			model,
			note
		} : entry);
		const next = {
			policy: current.policy,
			entries: nextEntries
		};
		await atomicWriteJson(path, next);
		return next;
	});
}
/** Remove one `(host, model)` entry from the machine-layer roster. Idempotent if absent. */
async function removeRosterEntry(input, homeDir) {
	const path = globalRosterPath(homeDir);
	const host = normalizeSingleLine(input.host, "host", path, false);
	const model = normalizeSingleLine(input.model, "model", path, false);
	return withLedgerLock(recordPaths(globalHomeDir(homeDir)), async () => {
		const current = await readRosterUnlocked(path);
		const key = entryKey(host, model);
		const nextEntries = current.entries.filter((entry) => entryKey(entry.host, entry.model) !== key);
		const next = {
			policy: current.policy,
			entries: nextEntries
		};
		if (nextEntries.length !== current.entries.length) await atomicWriteJson(path, next);
		return next;
	});
}
/** Set, replace, or clear (empty string) the machine-layer one-line routing policy. */
async function setRosterPolicy(rawPolicy, homeDir) {
	const path = globalRosterPath(homeDir);
	const policy = normalizeSingleLine(rawPolicy, "policy", path, true);
	validateTextWidth(policy, "policy", path);
	return withLedgerLock(recordPaths(globalHomeDir(homeDir)), async () => {
		const current = await readRosterUnlocked(path);
		const next = {
			policy,
			entries: current.entries
		};
		await atomicWriteJson(path, next);
		return next;
	});
}
/** Compact printable lines for `config describe` / `roster list`. Returns `[]` when empty. */
function formatRosterLines(roster) {
	if (roster.policy.length === 0 && roster.entries.length === 0) return [];
	const lines = [];
	if (roster.policy.length > 0) lines.push(`  policy: ${roster.policy}`);
	for (const entry of roster.entries) lines.push(`  ${entry.host} / ${entry.model} — ${entry.note}`);
	return lines;
}
// src/words/verbs/config.ts
/**
* The settings words: the `config` group — one chain's readings, writes and the scope's description.
*/
function layerLabel(source, cycle, node) {
	if (source === "cycle") return `cycle ${typeof cycle === "string" ? cycle : cycle?.id ?? "?"}`;
	if (source === "node") return `node ${short(node ?? "?")}`;
	if (source === "builtin") return "factory default";
	if (source === "project") return "project .superworker/config.json";
	if (source === "global") return "global ~/.superworker/config.json";
	return String(source);
}
/**
* Where a reading's value came from, as prose: one layer for a scalar, and **one layer per host** for a
* host-keyed cell.
*
* A cell keyed by host is several statements that can come from several layers at once — a line stating
* its own harness's route while the project keeps the other harness's — so one layer word cannot answer
* for it. Printing the narrowest layer alone (what this used to do) is not a summary but a false claim:
* it credited the line with a route the project wrote.
*/
function sourceText(reading, cycle, node) {
	const sources = reading?.sources;
	if (sources === void 0) return layerLabel(reading?.source ?? "builtin", cycle, node);
	const hosts = Object.entries(sources);
	if (hosts.length === 0) return layerLabel(reading?.source ?? "builtin", cycle, node);
	return hosts.map(([host, source]) => `${host} from ${layerLabel(source, cycle, node)}`).join(", ");
}
/**
* One reading as a printable word. A `routes` value is a host-keyed map, printed one host per line so
* a reader can see whose word is whose: the map's meaning is exactly that the entries are not
* interchangeable, and a one-line collapse would hide it.
*/
const shownValue = (value) => {
	if (value === null || value === void 0) return "-";
	if (typeof value === "object" && !Array.isArray(value)) return pyCompact(value);
	return pyScalar(value);
};
/**
* A whole route map spelled as JSON on the command line, moved into the map it stands for; `null`
* when the word is not one.
*
* One host's route is also a legal word and may contain slashes and spaces, so the test is narrow on
* purpose: only text that starts with `{` and parses to an object of well-formed entries is a map —
* an entry is that host's bare route (the model at its default effort) or the bound entry object
* `{"model": ..., "effort": ...}` with the model required. Everything else is one host's route, which
* is what `--host` names. A word that *parses* as an object but carries a broken entry (an effort
* without its model, an empty route) is refused rather than stored as a route string: an
* object-shaped value is plainly meant as a map, and silently filing it under one host's route would
* bury the mistake in the record.
*/
function routeMapText(raw) {
	const text = raw.trim();
	if (!text.startsWith("{")) return null;
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch {
		return null;
	}
	if (!isJsonObject(parsed)) return null;
	const out = {};
	for (const [host, entry] of Object.entries(parsed)) {
		if (host.trim().length === 0) return null;
		if (typeof entry === "string") {
			if (entry.trim().length === 0) return null;
			out[host] = entry;
			continue;
		}
		if (!isJsonObject(entry)) return null;
		if (Object.keys(entry).some((field) => field !== "model" && field !== "effort")) return null;
		const model = entry["model"];
		const effort = entry["effort"];
		if (typeof model !== "string" || model.trim().length === 0) return null;
		if (effort !== void 0 && (typeof effort !== "string" || effort.trim().length === 0)) return null;
		const trimmedEffort = effort === void 0 ? void 0 : effort.trim();
		out[host] = trimmedEffort === void 0 ? { model } : {
			model,
			effort: trimmedEffort
		};
	}
	return Object.keys(out).length === 0 ? null : out;
}
function targetLayer(values) {
	if (values.global === true) return {
		layer: "global",
		at: { global: true }
	};
	if (values.cycle !== void 0) return {
		layer: "cycle",
		at: { cycle: values.cycle }
	};
	if (values.node !== void 0) return {
		layer: "node",
		at: { node: values.node }
	};
	return {
		layer: "project",
		at: { project: true }
	};
}
/** The layer cells a read names: `undefined` reads the two wide layers, `--global` the machine layer alone. */
function readLayerOf(values) {
	if (values.global === true) return { global: true };
	const at = {
		...values.cycle === void 0 ? {} : { cycle: values.cycle },
		...values.node === void 0 ? {} : { node: values.node }
	};
	return Object.keys(at).length === 0 ? void 0 : at;
}
/**
* One reading as the lines a `config describe` entry carries: the value and where it came from.
*
* A scalar is one line, spelled as it always was. A host-keyed cell is one line per host, because that
* is how many statements it holds and each of them can come from a different layer — a single line
* could only show one of them, and either choice would be a claim the record does not make. The hosts
* are aligned so the reader compares the routes rather than hunting for where each one starts.
*/
function valueLines(reading, cycle, node) {
	const value = reading?.value;
	const sources = reading?.sources;
	if (sources === void 0 || !isJsonObject(value)) return [`  value: ${shownValue(value ?? null)} (from ${layerLabel(reading?.source ?? "builtin", cycle, node)})`];
	const hosts = Object.entries(value);
	const width = hosts.reduce((wide, [host]) => Math.max(wide, host.length), 0);
	return hosts.map(([host, route], index) => {
		const lead = index === 0 ? "  value: " : "         ";
		const layer = layerLabel(sources[host] ?? reading?.source ?? "builtin", cycle, node);
		return `${lead}${host.padEnd(width)} = ${typeof route === "string" ? pyScalar(route) : pyCompact(route)} (from ${layer})`;
	});
}
/**
* One reading as the table spells it: `{"value": …, "source": …}`.
*
* `source` is spelled in the value's own shape, which is the one rule this output follows — a scalar
* cell is one statement and answers one layer word; a host-keyed cell is several statements that can
* come from several layers at once, so it answers one layer word per host, keyed exactly like the value
* beside it. Nothing here has a second spelling for a table: a knob added by a plugin, a value kind
* added by the engine, both land in this shape without an edit.
*
* A layer is spelled as the layer's own name — `project`, `cycle`, `global`, `node`, `builtin` — never
* as a path or a sentence: this output has readers that parse it, and a layer word a reader has to
* un-spell is a second vocabulary between the two halves of the product.
*/
function readingCell(reading) {
	return reading.sources === void 0 ? {
		value: reading.value,
		source: reading.source
	} : {
		value: reading.value,
		source: reading.sources
	};
}
const configListVerb = run("config list", async (call) => {
	const { values, superworker } = call;
	const at = readLayerOf(values);
	const readings = await superworker.config.list(at);
	const cells = Object.entries(readings).map(([key, reading]) => `  ${JSON.stringify(key)}: ${pyCompact(readingCell(reading))}`);
	return { stdout: cells.length === 0 ? "{}" : `{\n${cells.join(",\n")}\n}` };
});
/**
* Refuse `--host` on a knob that is not keyed by host.
*
* `--host` names one host's entry, and only a `routes` cell has entries to name. Left unrefused on
* any other knob, the flag turns a true answer into a false one: `config get max_agents --host dsh`
* printed the dash that means "nobody stated a value", a scalar `set` wrote as if the flag were not
* there, and a scalar `unset` took the whole entry off while the caller asked for one host's. The
* three verbs refuse it the way `config set model '<map>' --host x` refuses two spellings that would
* fight: the flag has nothing to say here, and saying so is cheaper than answering a question the
* record cannot answer.
*/
function refuseHostOnScalar(key, kind, values, verb) {
	if (typeof values.host !== "string" || values.host === "") return;
	if (kind === void 0 || kind === "routes") return;
	throw new Error(`config ${verb} ${key} took --host ${values.host}, but ${key} is not keyed by host: only a routes cell is (the model knobs, the core's and the plugins' own). A scalar setting is one value, the same for every host. Drop --host.`);
}
/**
* Refuse `--effort` everywhere it cannot travel: on a verb other than `config set` (a read answers
* the entry whole, and an unset drops the entry whole — neither has an effort of its own to name),
* and on a knob that is not a routes cell (an effort is bound to a model route, and a scalar has
* none to bind to). The bound spelling is refused with the routes expectation, the same sentence
* the engine's own write gate answers with.
*/
function refuseEffort(key, kind, values, verb) {
	const named = typeof values.effort === "string" && values.effort !== "" ? values.effort : "";
	if (named === "") return;
	if (verb !== "set") throw new Error(`config ${verb} ${key} took --effort ${named}, but only \`config set\` states an effort: a read answers the entry whole and an unset drops the entry whole, so there is no effort of its own to name here. Drop --effort.`);
	if (kind === void 0 || kind === "routes") return;
	throw new Error(`config set ${key} took --effort ${named}, but ${key} wants ${routesExpectation()}: an effort is bound to a model route and never lands alone. Drop --effort.`);
}
const configGetVerb = run("config get", async (call) => {
	const { values, io, superworker, root } = call;
	const key = call.at(0);
	const reading = await superworker.config.get(key, readLayerOf(values));
	if (typeof values.host === "string" && values.host !== "") {
		const kind = await knobKindOf(root, io, key);
		refuseHostOnScalar(key, kind, values, "get");
		refuseEffort(key, kind, values, "get");
		const selection = selectionForHostOf(reading.value, values.host, io.drivingHost);
		if (selection === void 0) return { stdout: "-" };
		return { stdout: selection.effort === void 0 ? selection.model : pyCompact(selection) };
	}
	return { stdout: shownValue(reading.value) };
});
/**
* One knob's kind, read off the merged table the settings chain itself uses (the built-ins plus the
* declarations of the plugins this project really loads — the same two halves `config describe`
* folds). A name the table does not own answers `undefined`, and the write goes ahead to meet the
* chain's own refusal: this reader tells the two *shapes* of write apart, it does not pre-judge a key.
*/
async function knobKindOf(root, io, key) {
	const specs = knobSpecs(declaredKnobSpecs(await pluginAssemblyOf(root, io.pluginsDir, void 0, io.disabledPlugins).folders()));
	return Object.hasOwn(specs, key) ? specs[key].kind : void 0;
}
const configSetVerb = run("config set", async (call) => {
	const { values, positionals, io, superworker, root } = call;
	const [key, raw] = positionals.map((words) => words[0]);
	const target = targetLayer(values);
	const host = typeof values.host === "string" && values.host !== "" ? values.host : io.drivingHost;
	const effort = typeof values.effort === "string" && values.effort !== "" ? values.effort : "";
	const kind = await knobKindOf(root, io, key);
	refuseHostOnScalar(key, kind, values, "set");
	refuseEffort(key, kind, values, "set");
	if (kind === "routes") {
		const whole = routeMapText(raw);
		if (whole !== null) {
			const namedHost = typeof values.host === "string" && values.host !== "" ? values.host : "";
			if (namedHost !== "") throw new Error(`config set ${key} took a whole map and --host ${namedHost} together: a map already names its hosts, so the flag has nothing left to say. Drop one of the two.`);
			if (effort !== "") throw new Error(`config set ${key} took a whole map and --effort ${effort} together: a map already names each host's effort beside its model, so the flag has nothing left to say. Put the effort in the map, or drop it.`);
			await superworker.config.set(key, whole, target.at);
			const reading = await superworker.config.get(key, target.at);
			return { stdout: `CONFIG: ${key} = ${shownValue(whole)} (written to ${layerLabel(target.layer, values.cycle, values.node)})\nCONFIG: effective ${key} = ${shownValue(reading.value)} (from ${sourceText(reading, values.cycle, values.node)})` };
		}
		if (raw.trim().startsWith("{")) throw new Error(`config set ${key} read a JSON object that is not a well-formed route map: ${key} wants ${routesExpectation()}, but read ${JSON.stringify(raw)}`);
		if (host === void 0 || host === "") throw new Error(`config set ${key} needs the host this route belongs to: pass --host <name> (a route is a word only the host that serves it can read, so one value cannot stand for every host)`);
		const stated = effort === "" ? raw : {
			model: raw,
			effort
		};
		await superworker.config.setRoute(key, host, stated, target.at);
		const reading = await superworker.config.get(key, target.at);
		return { stdout: `CONFIG: ${key}[${host}] = ${typeof stated === "string" ? pyScalar(stated) : pyCompact(stated)} (written to ${layerLabel(target.layer, values.cycle, values.node)})\nCONFIG: effective ${key} = ${shownValue(reading.value)} (from ${sourceText(reading, values.cycle, values.node)})` };
	}
	await superworker.config.set(key, raw, target.at);
	const reading = await superworker.config.get(key, target.at);
	return { stdout: `CONFIG: ${key} = ${pyScalar(raw)} (written to ${layerLabel(target.layer, values.cycle, values.node)})\nCONFIG: effective ${key} = ${shownValue(reading.value)} (from ${sourceText(reading, values.cycle, values.node)})` };
});
const configUnsetVerb = run("config unset", async (call) => {
	const { values, io, superworker, root } = call;
	const key = call.at(0);
	const target = targetLayer(values);
	const namedHost = typeof values.host === "string" && values.host !== "" ? values.host : "";
	const kind = namedHost === "" && (values.effort === void 0 || values.effort === "") ? void 0 : await knobKindOf(root, io, key);
	if (namedHost !== "") refuseHostOnScalar(key, kind, values, "unset");
	refuseEffort(key, kind, values, "unset");
	if (namedHost !== "" && kind === "routes") {
		await superworker.config.unsetRoute(key, namedHost, target.at);
		const after = await superworker.config.get(key, target.at);
		return { stdout: `CONFIG: ${key}[${namedHost}] dropped from ${layerLabel(target.layer, values.cycle, values.node)}\nCONFIG: effective ${key} = ${shownValue(after.value)} (from ${sourceText(after, values.cycle, values.node)})` };
	}
	await superworker.config.unset(key, target.at);
	const reading = await superworker.config.get(key, target.at);
	return { stdout: `CONFIG: ${key} override dropped from ${layerLabel(target.layer, values.cycle, values.node)}\nCONFIG: effective ${key} = ${shownValue(reading.value)} (from ${sourceText(reading, values.cycle, values.node)})` };
});
/** One knob's kind and legal values, spelled the way the doctor's listing does (`switch: on / off`). */
function kindText(spec) {
	return spec.values !== void 0 && spec.values.length > 0 ? `${spec.kind}: ${spec.values.join(" / ")}` : spec.kind;
}
/**
* One knob's factory default as the line spells it: a per-project default (the worktree mode) is
* worked out at the root being read, because that is what the factory promise is — and `None` is
* the plugin door's "no factory value at all".
*/
function defaultText(spec, root) {
	return pyScalar(typeof spec.default === "function" ? spec.default(root) : spec.default);
}
/**
* `config describe [key ...] [--cycle <id>] [--node <id>] [--global] [--all] [--verbose]`: one
* scope's knobs in force, and the guides that hold here.
*
* The listing walks the same merged table and the same chain reading `config list` answers from. What
* it adds is the zero-leak default: a knob whose declaring plugin is silently dormant this round stays
* out of the default listing — a host-disabled plugin's knobs (the scan does not load the folder, so
* they never reach the table), a plugin whose `requires` ancestor is missing, broken or off stays out
* with its siblings, a plugin whose own switch reads off hides everything but the switch itself, and
* the engine's `on_review_limit` reads as moot while `node_review_rounds = 0`. The top switch itself
* (`code`, `node_review_rounds`, `worktree_mode`) stays listed whatever it reads: turning a kit off is
* a fact a reader must still be able to see and name. Naming keys answers exactly those; a named key
* that is dormant prints marked `(inactive: ...)`, and `--all` lists every known knob that way. A
* host-disabled plugin's knobs are known but dormant: the default listing keeps them out entirely,
* while naming one — or asking `--all` — answers its facts with the mark and a reason naming the
* disabled plugin, visible only on purpose, never poured into a reader's context unasked.
*
* **Two depths.** A knob's own sentence — what the setting means — is the half a caller asking for a
* value already has: the skill that dispatched the read carries the meaning of the settings it reads.
* So the default answer prints the facts (kind, vocabulary, factory default, accepted layers, the value
* in force and its source) and leaves the sentence out; `--verbose` adds it back, for a person reading
* the page or an agent that really is exploring a setting for the first time. The cheap answer is the
* default because the cheap answer is what a repeated read pays for, and a missing flag may never cost
* a reader more than it saves.
*
* The `guides:` block at the end names the absolute paths of the documents the installed plugins
* declare and that are in force in this scope — the plugin itself usable and switched on, every
* `requires` ancestor holding, the guide's own `when_knob` in force, the guide's reader being this
* caller (`reader: main`; a `reader: subagent` role card belongs to a session the close dispatches,
* and is not poured into the conductor's context), and the file really on disk at the language the
* caller serves (`io.language`, wanted first). No guide in force, no block at all.
*/
const configDescribeVerb = run("config describe", async (call) => {
	const { values, positionals, io, root, superworker } = call;
	const named = (positionals[0] ?? []).filter((key) => key !== "");
	const showAll = named.length === 0 && values.all === true;
	const verbose = values.verbose === true;
	const at = readLayerOf(values);
	const folders = await pluginAssemblyOf(root, io.pluginsDir, void 0, io.disabledPlugins).folders();
	const disabledNames = new Set(io.disabledPlugins ?? []);
	const disabledFolders = disabledNames.size === 0 ? [] : (await pluginAssemblyOf(root, io.pluginsDir, void 0, void 0).folders()).filter((folder) => disabledNames.has(folder.name));
	const byName = new Map(folders.map((folder) => [folder.name, folder]));
	const declared = {
		...declaredKnobSpecs(disabledFolders),
		...declaredKnobSpecs(folders)
	};
	const specs = knobSpecs(declared);
	const owner = /* @__PURE__ */ new Map();
	for (const key of Object.keys(declared)) {
		if (Object.hasOwn(BUILTIN_KNOBS, key)) continue;
		const holder = [...folders, ...disabledFolders].find((folder) => folder.decl !== null && Object.hasOwn(group(folder.decl, "knobs"), key));
		if (holder !== void 0) owner.set(key, holder.name);
	}
	const effective = await superworker.config.list(at);
	const requiresBreakReason = (broken) => {
		if (broken.kind === "missing") return `requires ${broken.name} (not installed)`;
		if (broken.kind === "broken") return `requires ${broken.name} (broken declaration)`;
		if (broken.kind === "off") return `requires ${broken.name} = off`;
		return `requires ${broken.name} is unreadable`;
	};
	const chainReasons = /* @__PURE__ */ new Map();
	for (const folder of folders) {
		if (folder.decl === null) continue;
		const broken = await requiresBreakOf(folder, {
			folders: byName,
			knobOf: (key) => effective[key]?.value
		});
		chainReasons.set(folder.name, broken === void 0 ? void 0 : requiresBreakReason(broken));
	}
	const chainReasonOf = (folder) => chainReasons.get(folder.name);
	const dormantOf = (key) => {
		const holder = owner.get(key);
		if (holder === void 0) return mootOf(key, effective);
		if (disabledNames.has(holder)) return `plugin ${holder} disabled by the host`;
		const folder = byName.get(holder);
		if (folder === void 0 || folder.decl === null) return void 0;
		const broken = chainReasonOf(folder);
		if (broken !== void 0) return broken;
		const own = enableKnobOf(folder.decl);
		if (own !== void 0 && own !== key && !pluginGateOn(effective[own]?.value)) return `${own} = off`;
	};
	const wanted = at === void 0 || "global" in at ? ["project", "global"] : "cycle" in at ? ["cycle"] : ["node"];
	const disabledKeys = named.length > 0 || showAll ? [...owner.entries()].filter(([key, holder]) => {
		if (!disabledNames.has(holder)) return false;
		const spec = specs[key];
		return spec !== void 0 && acceptedLayers(spec).some((layer) => wanted.includes(layer));
	}).map(([key]) => key) : [];
	const disabledReadings = disabledKeys.length > 0 ? await createConfigNamespace(root, {
		homeDir: io.homeDir,
		declaredKnobs: declaredKnobSpecs(disabledFolders)
	}).list(at) : void 0;
	const cycleLabel = values.cycle ?? (values.node !== void 0 ? (await superworker.ledger.cycles.holder(values.node)).holders[0]?.id : void 0);
	const lines = [];
	for (const key of [...Object.keys(effective), ...disabledKeys]) {
		const spec = specs[key];
		if (spec === void 0) continue;
		if (named.length > 0 && !named.includes(key)) continue;
		const dormant = dormantOf(key);
		if (named.length === 0 && !showAll && dormant !== void 0) continue;
		if (lines.length > 0) lines.push("");
		const nameLine = `${key}${dormant === void 0 ? "" : ` (inactive: ${dormant})`}`;
		lines.push(!verbose || spec.summary === "" ? nameLine : `${nameLine} — ${spec.summary}`);
		lines.push(`  ${kindText(spec)} — default: ${defaultText(spec, root)} — layers: ${acceptedLayers(spec).join(", ")}`);
		const reading = effective[key] ?? disabledReadings?.[key];
		lines.push(...valueLines(reading, cycleLabel, values.node));
	}
	const guideLines = [];
	for (const folder of folders) {
		const decl = folder.decl;
		if (decl === null || !usable(folder) || chainReasonOf(folder) !== void 0) continue;
		const own = enableKnobOf(decl);
		if (own !== void 0 && !knobInForce(effective[own]?.value)) continue;
		for (const guide of guidesOf(folder)) {
			if (guide.whenKnob !== "" && !knobInForce(effective[guide.whenKnob]?.value)) continue;
			if (guide.reader !== "main") continue;
			const path = resolveGuidePath(folder.folder, guide.path, io.language);
			if (path === void 0) continue;
			guideLines.push(`  ${posix(path)}${!verbose || guide.summary === "" ? "" : ` — ${guide.summary}`}`);
		}
	}
	if (guideLines.length > 0) lines.push(...lines.length > 0 ? [""] : [], "guides:", ...guideLines);
	if (named.length === 0) {
		const rosterLines = formatRosterLines(await readRoster(io.homeDir));
		if (rosterLines.length > 0) lines.push(...lines.length > 0 ? [""] : [], "roster:", ...rosterLines);
	}
	if (at === void 0 || "project" in at) {
		if ((await starterPresetStanding(root, { homeDir: io.homeDir })).hintApplies) lines.push(...lines.length > 0 ? [""] : [], `notice: ${MISSING_CODE_HINT} Confirm with the user whether this workspace is code-engineering (\`code = on\`) or general/office (\`code = off\`).`);
	}
	return { stdout: lines.join("\n") };
});
// src/words/verbs/session.ts
/**
* The session words: `session show` and `session list` — a node's own machine-local notes.
*/
const sessionShowVerb = run("session show", async (call) => {
	const { values, superworker } = call;
	const id = call.at(0);
	const shown = await superworker.sessions.show(id);
	if (values.json === true) return { stdout: pyIndented({
		node: shown.node,
		v: shown.v,
		discussion: shown.discussion,
		run: shown.run
	}) };
	const lines = [`${shown.node}  ${shown.title}`.trimEnd()];
	const entries = [...shown.discussion.map((entry) => ["discussion", entry]), ...shown.run.map((entry) => ["run", entry])];
	if (entries.length === 0) {
		lines.push("  no session note: this machine did not record a discussion or a run for it");
		return { stdout: lines.join("\n") };
	}
	for (const [role, entry] of entries) lines.push(`  ${String(role).padEnd(10)} ${entry.session}  ${entry.host ?? "?"}  ${entry.at ?? "time unknown"}`);
	return { stdout: lines.join("\n") };
});
const sessionListVerb = run("session list", async (call) => {
	const { values, superworker } = call;
	const notes = await superworker.sessions.list();
	if (values.json === true) {
		const table = Object.create(null);
		for (const row of notes) table[row.node] = {
			v: 1,
			discussion: row.note.discussion,
			run: row.note.run
		};
		return { stdout: pyIndented(table) };
	}
	if (notes.length === 0) return { stdout: `no session notes under ${superworker.locations.paths.sessionsDir}` };
	const lines = [];
	for (const row of notes) {
		const stamps = [...row.note.discussion, ...row.note.run].map((entry) => entry.at).filter((at) => typeof at === "string" && at !== "");
		const latest = stamps.length === 0 ? "time unknown" : stamps.sort().at(-1);
		lines.push(`${row.node}  discussion ${row.note.discussion.length}  run ${row.note.run.length}  ` + `latest ${latest}  ${row.title ?? ""}`.trimEnd());
	}
	return { stdout: lines.join("\n") };
});
// src/ledgermerge/entries.ts
/**
* The one rule that has no domain: a record the driver cannot name, merged by the shape it does have — one
* collection key, every entry carrying its own `id` — joined on that id.
*
* Why a rule with no domain is right here
* --------------------------------------
* The four engines beside this file each know one record's fields: a node's `status`, an instruction's resolution
* group, a ticket's terminal words. A record written by a plugin the driver has never heard of has none of that,
* and the driver must not guess at it. What such a record does say is its own shape: one table, and every entry of
* it carrying an `id`. That is enough for one honest rule and no more:
*
*   one side has the entry            take it as it is (an addition, or the other side's side of a deletion the
*                                     driver cannot see: it has no owner's vocabulary to tell them apart)
*   both sides have it                field by field: agree, take it; one side changed, take that side;
*                                     both sides changed it to two different values, a person decides
*
* What it deliberately does not do: it propagates no deletions (no owner's command says an entry was taken away),
* it orders no two writes (no timestamp of its own), and it knows no vocabulary (`status` is just a field). So two
* machines each editing the same entry is a conflict rather than a quiet coin toss between them — and an entry only
* one machine ever added comes back in the merged record, which loses nobody's work.
*
* Which table it walks is `entryTableKey`: one collection key whose entries all carry `id` — a list, or a table
* keyed by that same id. Two such collections, none, a table whose key is not the id its entry carries, or two sides
* naming two different keys are not this shape, and the driver refuses those before ever getting here.
*/
/** One record the driver cannot name, merged by the rule above. */
function mergeEntryRecord(base, ours, theirs, report) {
	const key = entryTableKey(ours) ?? entryTableKey(theirs) ?? entryTableKey(base);
	if (key === null) {
		report.conflict("(the whole record)", "(the collection)", ours, theirs, "no single collection of id-carrying entries could be found on any side");
		return {};
	}
	return mergeCollection(base, ours, theirs, report, { slots: [{
		key,
		asList: landsAsList(key, ours, theirs, base),
		indexOf: indexByOwnId,
		resolveEntry: mergeEntry
	}] });
}
/**
* Whether the merged collection goes back as a list.
*
* The shape of the side the result is written into decides; the other two only stand in when this one does not
* carry the collection at all (a `%P`-named record whose whole table was added on the other side).
*/
function landsAsList(key, ...sides) {
	for (const side of sides) {
		const collection = get(side, key);
		if (Array.isArray(collection)) return true;
		if (isRecord(collection)) return false;
	}
	return true;
}
/**
* One side's collection read as "the id an entry carries -> entry", keeping the on-disk order.
*
* Both spellings read the same way: the identity is the entry's own `id`, whether it sits in a list or under a
* table key that repeats it (the key is that same id, `isEntryTable` refused anything else).
*/
function indexByOwnId(items) {
	const out = /* @__PURE__ */ new Map();
	const entries = Array.isArray(items) ? items : isRecord(items) ? Object.values(items) : [];
	for (const entry of entries) {
		const id = entryIdOf(entry);
		if (id !== null) out.set(id, entry);
	}
	return out;
}
/**
* One entry present on both sides: field by field under the ordinary rule, so the conflict lines land on the fields
* that really disagree ("which record, which entry, which field, what each side says") instead of on the entry as a
* whole.
*/
function mergeEntry(label, baseValue, oursValue, theirsValue, report) {
	if (isRecord(oursValue) && isRecord(theirsValue)) return mergeMapping(baseValue, oursValue, theirsValue, (field, baseField, oursField, theirsField) => plainField(label, field, baseField, oursField, theirsField, report));
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	report.conflict(label, "(the whole entry)", oursValue, theirsValue, "both sides changed this entry, and one of them is not an object");
	return MISSING;
}
// src/ledgermerge/ideas.ts
/**
* `ideas.json` — the graph: node status, text fields, and the dependency edges between nodes.
*
* One node per row, keyed by uuid. What this engine adds on top of the generic walk:
*
* - if both sides moved `status`, the higher rung wins (`todo < shelved < completed`); a word outside the
*   vocabulary is a conflict, never a guess.
* - `dependencies` takes the union, but only when **neither side removed an edge**: an edge one side cut and the
*   other added is a disagreement about the same edge, and nobody but a person can judge it.
* - `title` / `mode` follow "the later write wins", on the evidence of `updated_at` (the
*   timestamp every writer touches); when the two timestamps cannot be ordered, it is a conflict.
* - legacy `tags` keys left by older records are dropped on merge rather than conflicting (the
*   filter vocabulary is retired; ownership is the lines' `nodes` sets).
* - one side takes the node off the graph and the other leaves it alone: it stays off (this is the one record whose
*   deletions propagate); one side takes it off and the other edited it: a conflict.
* - after the merge, an edge left in the result whose target node is not there records a conflict
*   (`flagBrokenDependency`) — the pipeline reads a dangling edge as **already satisfied**.
*/
/** The three rungs, low to high: how far each of the graph's three words has got. */
const NODE_STATUS_ORDER = [
	"todo",
	"shelved",
	"completed"
];
/** Fields written by people, judged by "the later write wins" (on the evidence of `updated_at`). */
const TEXT_FIELDS = ["title", "mode"];
/** The graph's file: the node table is walked entry by entry (deletions propagate), the remaining fields follow the ordinary rules. */
function mergeIdeas(base, ours, theirs, report) {
	return mergeCollection(base, ours, theirs, report, {
		slots: [{
			key: "nodes",
			resolveEntry: mergeNode,
			indexOf: indexNodes,
			propagateDelete: true
		}],
		after: flagBrokenDependency
	});
}
/**
* Record an edge **this merge broke**: it stays in the result and the node it points at is not there.
*
* Taking a node off on one machine tears its dependency edges down along with it (otherwise it refuses the
* removal), so a dangling reference is exactly what a cross-machine merge can still produce: one side deletes X
* (cleaning up its own edges), the other side's newly added edge points at X, and no single record was changed by
* both sides.
*
* It is worth stopping for, because nothing else would find it: `ledger.dag.validate` reports dangling references,
* and until then this edge reads as satisfied, so the nodes depending on it can be dispatched — a node whose
* premise was deleted would quietly start running. Only what this merge broke is recorded: an edge that was already
* dangling on one side is that side's own business.
*/
function flagBrokenDependency(merged, ours, theirs, report) {
	const nodesValue = merged["nodes"];
	const mergedNodes = isRecord(nodesValue) ? nodesValue : {};
	const ids = new Set(Object.keys(mergedNodes));
	for (const [id, row] of Object.entries(mergedNodes)) {
		if (!isRecord(row)) continue;
		const dependencies = row["dependencies"];
		if (!Array.isArray(dependencies)) continue;
		for (const dependency of dependencies) {
			const target = String(dependency);
			if (ids.has(target) || wasBroken(ours, id, dependency) || wasBroken(theirs, id, dependency)) continue;
			report.conflict(`Node ${id.slice(0, 8)} (a dependency was deleted by the merge)`, "dependencies", dependencies, dependency, `the merge deleted ${target.slice(0, 8)}, while this slot's edge still points at it: \`ledger.dag.unlink\` takes that edge off, or put the deleted node back. \`ledger.dag.validate\` reports the dangling edge, and until then the edge reads as satisfied (the node shows ready)`);
		}
	}
}
/** In this side's own file, was the edge `id -> dependency` dangling all along (the edge is there, the node is not)? */
function wasBroken(side, id, dependency) {
	const nodes = indexNodes(get(side, "nodes"));
	const row = nodes.get(id);
	if (!isRecord(row)) return false;
	const dependencies = row["dependencies"];
	return Array.isArray(dependencies) && dependencies.some((item) => sameValue(item, dependency)) && !nodes.has(String(dependency));
}
/** The node table read as "uuid → node"; a hand-written list shape is indexed by each entry's own id. */
function indexNodes(nodes) {
	return indexBy(nodes, (node) => node["id"] || node["uuid"]);
}
/** One node: field by field, with three rules of its own and the direction of two timestamps. */
function mergeNode(label, base, ours, theirs, report) {
	const resolve = (key, baseValue, oursValue, theirsValue) => {
		if (key === "status") return nodeStatus(label, baseValue, oursValue, theirsValue, report);
		if (key === "dependencies") return dependencies(label, baseValue, oursValue, theirsValue, report);
		if (key === "tags") return MISSING;
		if (TEXT_FIELDS.includes(key)) return textField(label, key, baseValue, oursValue, theirsValue, ours, theirs, report);
		if (key === "updated_at") return stampField(label, key, baseValue, oursValue, theirsValue, report, "max");
		if (key === "created_at") return stampField(label, key, baseValue, oursValue, theirsValue, report, "min");
		return plainField(label, key, baseValue, oursValue, theirsValue, report);
	};
	return mergeMapping(asRecord(base), asRecord(ours), asRecord(theirs), resolve);
}
/** Status: if both sides moved it, the higher rung wins; a word outside the vocabulary is a conflict. */
function nodeStatus(label, baseValue, oursValue, theirsValue, report) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	const oursRank = rankOfStatus(oursValue);
	const theirsRank = rankOfStatus(theirsValue);
	if (oursRank >= 0 && theirsRank >= 0) {
		const higher = oursRank >= theirsRank ? oursValue : theirsValue;
		report.decide(`${label}: status takes the higher rung ${JSON.stringify(higher)} (ours=${JSON.stringify(oursValue)} theirs=${JSON.stringify(theirsValue)})`);
		return higher;
	}
	report.conflict(label, "status", oursValue, theirsValue, "status is not in the vocabulary; the rung order cannot trim it");
	return MISSING;
}
function rankOfStatus(value) {
	return typeof value === "string" ? NODE_STATUS_ORDER.indexOf(value) : -1;
}
/** Dependency edges: if both sides only added edges, take the union; if either side cut one, a person has to judge (a disagreement about the same edge). */
function dependencies(label, baseValue, oursValue, theirsValue, report) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	if (!Array.isArray(oursValue) || !Array.isArray(theirsValue)) {
		report.conflict(label, "dependencies", oursValue, theirsValue, "not a list, cannot trim");
		return MISSING;
	}
	if (!Array.isArray(baseValue)) {
		report.conflict(label, "dependencies", oursValue, theirsValue, "no base (both sides added), so an added edge cannot be told from a removed one");
		return MISSING;
	}
	const addedOurs = oursValue.filter((dep) => !contains(baseValue, dep));
	const removedOurs = baseValue.filter((dep) => !contains(oursValue, dep));
	const addedTheirs = theirsValue.filter((dep) => !contains(baseValue, dep));
	const removedTheirs = baseValue.filter((dep) => !contains(theirsValue, dep));
	if (removedOurs.length === 0 && removedTheirs.length === 0) {
		const merged = unionList(oursValue, theirsValue, sameValue);
		report.decide(`${label}: dependencies both sides only added edges -> take the union ${fmt(merged)}`);
		return merged;
	}
	report.conflict(label, "dependencies", oursValue, theirsValue, `ours added ${fmt(addedOurs)} removed ${fmt(removedOurs)}; theirs added ${fmt(addedTheirs)} removed ${fmt(removedTheirs)}`);
	return MISSING;
}
function contains(list, value) {
	return list.some((item) => sameValue(item, value));
}
/** The fields people write: both sides changed one, and the side with the later `updated_at` is the later write. */
const LATER_WRITE = {
	stampOf: (node) => get(node, "updated_at"),
	winnerNote: (label, key, winner) => `${label}: ${key} both sides changed it -> take the side with the newer updated_at (${winner.side} ${winner.later})`,
	cannotOrderNote: () => "updated_at cannot order the two"
};
function textField(label, key, baseValue, oursValue, theirsValue, ours, theirs, report) {
	return newerSideWins(label, key, baseValue, oursValue, theirsValue, {
		ours,
		theirs
	}, report, LATER_WRITE);
}
// src/ledgermerge/instructions.ts
/**
* `instructions.json` — the standing user instructions, plus the traces a removal leaves.
*
* A record indexed by `id`, with the merged result written back as a list; the record also carries `removed`, the
* tombstone table (an `id` plus a timestamp, no text). What this engine adds on top of the generic walk:
*
* - entries propagate deletions like the graph does: one side takes the entry off (`instruction rm`, the verb the
*   `instruction` plugin owns) and the other leaves it alone, so it is gone. One side takes it off and the other
*   edited it is the graph's
*   "delete vs edit" shape: a conflict, judged by a person.
* - removal traces are unioned by `id` — nobody takes one back, and they are the evidence that keeps two machines
*   from minting the same id when they pull from each other. Two machines each removing the same instruction differ
*   only in the timestamp; the earlier one wins: whoever removed it first is when it left this record.
* - resolving (archiving / putting back) is one act: `state` / `resolved_at` are written together by one code path,
*   so the driver judges these two as one group: if only one side changed them, take that side; if both changed
*   them, order the two by `resolved_at` and the newer act wins as a whole group. Putting an entry back **clears**
*   that timestamp: one side put it back while the other changed it again, and with no timestamp on either side
*   there is nothing to order them by — a conflict. `note` deliberately stays outside the group: a sentence a person
*   wrote is never quietly overwritten, so a `note` both sides changed is a conflict.
* - both sides adding the same `id` with different content is an addition collision: a conflict.
*
* The two tables this record carries are two slots of one generic walk: same key order, same entry-by-entry walk,
* same "drop what the rule answered `MISSING` for". Nothing of that skeleton lives here.
*/
/** The two fields one resolution act writes together; the driver judges them as one group. */
const RESOLUTION_GROUP = ["state", "resolved_at"];
/** The traces a removal leaves live under this key: only an `id` and a timestamp, no text. */
const REMOVED = "removed";
/** The instructions record: `instructions` is walked entry by entry (deletions propagate), and the `removed` traces are unioned by id. */
function mergeInstructions(base, ours, theirs, report) {
	return mergeCollection(base, ours, theirs, report, { slots: [{
		key: "instructions",
		resolveEntry: mergeInstruction,
		indexOf: indexById,
		propagateDelete: true,
		asList: true
	}, {
		key: REMOVED,
		resolveEntry: mergeTombstone,
		indexOf: indexById,
		asList: true
	}] });
}
/** A group indexed by `id`: the entries themselves, or their removal traces. */
function indexById(items) {
	return indexBy(items, (entry) => entry["id"]);
}
/** One instruction: the resolution group follows its own rule, the remaining fields follow the ordinary ones. */
function mergeInstruction(label, base, ours, theirs, report) {
	const resolve = (key, baseValue, oursValue, theirsValue) => {
		if (RESOLUTION_GROUP.includes(key)) return resolution(label, key, baseValue, oursValue, theirsValue, ours, theirs, report);
		return plainField(label, key, baseValue, oursValue, theirsValue, report);
	};
	return mergeMapping(asRecord(base), asRecord(ours), asRecord(theirs), resolve);
}
/**
* One removal trace: the id, and the moment it left. A trace is the record of a fact, and nothing in
* the engine takes one back, so the fields follow the ordinary rules and the timestamp takes the
* **earlier** side (see the module note above).
*/
function mergeTombstone(label, base, ours, theirs, report) {
	const resolve = (key, baseValue, oursValue, theirsValue) => {
		if (key === "at") return stampField(label, key, baseValue, oursValue, theirsValue, report, "min");
		return plainField(label, key, baseValue, oursValue, theirsValue, report);
	};
	return mergeMapping(asRecord(base), asRecord(ours), asRecord(theirs), resolve);
}
/**
* The resolution group: the side that acted later wins the group as a whole, and two acts that cannot be ordered need
* a person. The moment is `resolved_at`; the two sentences are all this record adds to the shared rule.
*/
const LATER_RESOLUTION = {
	stampOf: (entry) => get(entry, "resolved_at"),
	winnerNote: (label, _key, winner) => `${label}: both sides changed this instruction's resolution -> take the side with the newer resolved_at (${winner.side} ${winner.later})`,
	cannotOrderNote: (_label, _key, at) => at === "ours" || at === "theirs" ? "one side put this entry back in force (clearing the moment it was withdrawn) while the other side changed it again -- two owner acts collided" : "resolved_at cannot order the two"
};
function resolution(label, key, baseValue, oursValue, theirsValue, ours, theirs, report) {
	return newerSideWins(label, key, baseValue, oursValue, theirsValue, {
		ours,
		theirs
	}, report, LATER_RESOLUTION);
}
// src/ledgermerge/signal.ts
/**
* One handoff ticket under `.superworker/signals/<line>/<node>.json` — the whole file is one record.
*
* A ticket is a report of one attempt: the two sides are two tries at the same node, and the later
* try is the one that happened.
*
* - `status`: a terminal word (`completed` / `failed` / `stopped`) beats a non-terminal one
*   (`pending` is the marker a re-run leaves), whatever the timestamps say.
* - for every other field, when both sides changed one, the ticket carrying the **later
*   `timestamp`** wins: the record says when it was written, and that is the only ordering that
*   has anything to do with the two attempts. The driver is handed git's own temporary files, whose
*   modification times say when git wrote those files and nothing about which attempt is later.
* - when the two sides cannot be ordered — one of them carries no `timestamp`, or both carry the
*   same one — nothing is guessed: it is a conflict for a person.
* - two identical tickets are identical: a field only one side touched is asked about by nobody.
*/
/**
* Terminal: the work of this cell has a verdict — `completed` delivered, `failed` / `stopped` did not.
* `pending` is the marker of "no verdict yet" (left by a re-run) and never enters this table.
*/
const TERMINAL_SIGNAL_STATUSES = [
	"completed",
	"failed",
	"stopped"
];
/**
* The ticket's own `timestamp` orders every field of the record: the later attempt wins whole, and the two sentences
* below are the only thing this record adds (`note` is what a ticket is called on a conflict line).
*/
const LATER_TICKET = {
	stampOf: (ticket) => stampOf(asRecord(ticket)["timestamp"]),
	winnerNote: (label, what, winner) => `${label}: ${what} both sides changed it -> take the later ticket by its own timestamp (${winner.side}; ${String(winner.moments.ours)} vs ${String(winner.moments.theirs)})`,
	cannotOrderNote: (_label, _what, at, moments) => at === "same" ? `both attempts carry the timestamp ${String(moments.ours)}, so they cannot be ordered` : `${at === "ours" ? "this side carries no timestamp" : at === "theirs" ? "the other side carries no timestamp" : "neither side carries a timestamp"}, so the two attempts cannot be ordered`
};
/** One handoff ticket: the later attempt wins, and a terminal status wins over a non-terminal one. */
function mergeSignal(base, ours, theirs, report) {
	const resolve = (key, baseValue, oursValue, theirsValue) => {
		if (key === "status") return signalStatus(baseValue, oursValue, theirsValue, {
			ours,
			theirs
		}, report);
		return newerSideWins("note", key, baseValue, oursValue, theirsValue, {
			ours,
			theirs
		}, report, LATER_TICKET);
	};
	return mergeMapping(asRecord(base), asRecord(ours), asRecord(theirs), resolve);
}
/** Status: terminal beats non-terminal; only within the same tier does the ticket's own timestamp decide. */
function signalStatus(baseValue, oursValue, theirsValue, tickets, report) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	const oursTerminal = isTerminal(oursValue);
	if (oursTerminal !== isTerminal(theirsValue)) {
		const winner = oursTerminal ? oursValue : theirsValue;
		report.decide(`note: status terminal beats non-terminal -> ${JSON.stringify(winner)} (ours=${JSON.stringify(oursValue)} theirs=${JSON.stringify(theirsValue)})`);
		return winner;
	}
	return newerSideWins("note", "status, same tier", baseValue, oursValue, theirsValue, tickets, report, LATER_TICKET);
}
function isTerminal(value) {
	return typeof value === "string" && TERMINAL_SIGNAL_STATUSES.includes(value);
}
// src/ledgermerge/state.ts
/**
* `state.json` — lines: one record per line, plus the `path` of the nodes it walked through.
*
* A record indexed by `id`, with the merged result written back as a list (this file is list-shaped). What this
* engine adds on top of the generic walk:
*
* - `path` is append-only: when one side is a prefix of the other take the longer one, and two different tails are
*   unioned by the order they were walked; the same node recorded twice with two different verdicts is a conflict
*   (that rule is handed to `extendOrUnion`).
* - `nodes` (the colored subgraph) is a set: both sides' colorings are unioned, in ours-then-theirs order — two
*   machines coloring different work into one line is two claims, not a disagreement.
* - legacy `status` keys left by older records are dropped on merge rather than conflicting, and so are the
*   retired `tags` keys.
* - line deletions propagate: one side removing an unstarted line (`cycle rm`) while the other leaves it
*   alone drops it, and removing vs editing it is a delete-vs-edit conflict (`propagateDelete` on).
*/
/** The line account: the `cycles` list is walked entry by entry, the remaining fields follow the ordinary rules. */
function mergeState(base, ours, theirs, report) {
	return mergeCollection(base, ours, theirs, report, { slots: [{
		key: "cycles",
		resolveEntry: mergeCycle,
		indexOf: indexCycles,
		propagateDelete: true,
		asList: true
	}] });
}
/** The line table read as "id → line": on disk it is a list, and a hand-written mapping is accepted too. */
function indexCycles(cycles) {
	return indexBy(cycles, (cycle) => cycle["id"]);
}
/** One line: field by field, with custom rules for path, the subgraph set, and the legacy-key cleanup. */
function mergeCycle(label, base, ours, theirs, report) {
	const resolve = (key, baseValue, oursValue, theirsValue) => {
		if (key === "path") return cyclePath(label, baseValue, oursValue, theirsValue, report);
		if (key === "nodes") return cycleNodes(label, baseValue, oursValue, theirsValue, report);
		if (key === "status") return MISSING;
		if (key === "tags") return MISSING;
		if (key === "updated_at") return stampField(label, key, baseValue, oursValue, theirsValue, report, "max");
		if (key === "created_at") return stampField(label, key, baseValue, oursValue, theirsValue, report, "min");
		return plainField(label, key, baseValue, oursValue, theirsValue, report);
	};
	return mergeMapping(asRecord(base), asRecord(ours), asRecord(theirs), resolve);
}
/** `path` is append-only: one side being a prefix means taking the longer one, and the two tails are unioned by the order they were walked. */
function cyclePath(label, baseValue, oursValue, theirsValue, report) {
	return extendOrUnion(label, "path", baseValue, oursValue, theirsValue, report, {
		identity: (step) => step["node"],
		sameAct: (previous, step) => previous["result"] === step["result"],
		orderBy: (step) => stampOf(step["ended_at"]) ?? stampOf(step["started_at"]) ?? "",
		sameNote: (tag, previous, step) => `the same node ${tag.slice(0, 8)} has different results on the two sides (ours=${JSON.stringify(previous["result"])} theirs=${JSON.stringify(step["result"])})`
	});
}
/** `nodes` is a set: the two sides' colorings are unioned (ours first, theirs appended), never conflicted — two machines coloring work into one line are two claims, both kept. */
function cycleNodes(label, baseValue, oursValue, theirsValue, report) {
	const got = threeWay(baseValue, oursValue, theirsValue);
	if (got !== UNDECIDED) return got;
	const ids = (value) => Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
	const merged = unionList(ids(oursValue), ids(theirsValue), (mine, other) => mine === other);
	report.decide(`${label}: the colored subgraph takes the union (${merged.length} id(s))`);
	return merged;
}
// src/ledgermerge/driver.ts
/**
* The body of the git merge driver: one three-way merge of one `.superworker` record. This file knows
* which record this is, how to read the bytes of the three sides, and how the merged result lands —
* it defines no merge rule of its own, the engines beside it do.
*
* Why a driver is needed
* ----------------------
* Every writer rewrites the whole file from the data in memory (two-space indent, sorted keys for
* `ideas.json`, LF on every platform, no trailing newline), so two records that each changed one field
* differ on every line: a line-by-line merge reports a false conflict, and worse, "cleanly" merges a
* mixture neither side recognises. The merge therefore happens on the parsed record, and the result is
* written back through **the same byte writer** (`jsonBytes` + `jsonOptionsForRecord`) — the decision
* and the bytes come from one place, and the two formats cannot drift apart.
*
* Which record this is: the name first, then the shape
* ---------------------------------------------------
* Under git `<ours>` is often a temporary file whose name cannot be recognised, so the driver
* configuration passes `%P` (the path in the repository) as the fourth argument. When the name cannot
* be recognised the shape decides: a `nodes` / `cycles` / `instructions` collection key, a handoff
* ticket ("it has a status, and no collection underneath"), and — last of all — the anonymous
* entry-wise shape ("one collection key, every entry carrying its own `id`", merged by `entries.ts`).
* That last shape is read across the three sides: they have to name the same collection key, since
* picking one side's spelling would carry the other side's table over — a disagreement is refused with
* the rest. A file recognised by none of them is refused.
*
* Where the record tree is
* ------------------------
* git runs a merge driver at the top of the working tree, and a project may sit several directories
* below that (or a checkout may hold several projects). The record tree is therefore located from `%P`
* — the directory in front of its `.superworker` segment, joined onto the driver's working directory
* and confirmed to hold an init-ed `.superworker` — or, when no `%P` came in, by walking up from the
* working directory. When neither locates one, the driver says plainly that no `.superworker` sits at
* that position instead of judging a conflict it cannot place.
*
* The exit codes, and what git does with them
* -------------------------------------------
*   0  merged and written into `<ours>` (or nothing needed doing)
*   1  needs a human decision (or the record tree's lock never came free): not one byte was written, so
*      git keeps `<ours>` and records this merge as a conflict
*   2  a usage or read error: the file does not read as a record (it does not parse, its shape is
*      wrong), a side is there but cannot be read at all, or there is no record tree at the position
*      git named
*/
/**
* The one sentence naming the four arguments git hands a merge driver (`%O %A %B %P`): the usage
* refusal of the process entry (`merge-ledger-bin.ts`) and the one of the word face (`merge-ledger`
* in `words/verbs.ts`) both say it, so the two entrances cannot disagree about what the driver takes.
*/
const USAGE_SENTENCE = "(%O %A %B %P: the common side, this side, the other side, and the path in the repository)";
const defaultIo = {
	stdout: (text) => process.stdout.write(text),
	stderr: (text) => process.stderr.write(text)
};
/** One merge run: read the three sides, merge them by record kind, write the result into `<ours>`, and hand back the exit code. */
async function runMergeDriver(request, io = defaultIo) {
	const oursPath = request.ours;
	const theirsPath = request.theirs;
	const basePath = request.base;
	const named = request.path;
	let kind = kindOf(named) ?? kindOf(oursPath) ?? kindOf(theirsPath) ?? kindOf(basePath);
	let base;
	let ours;
	let theirs;
	try {
		const readings = {
			base: await readSide(basePath, "base", io),
			ours: await readSide(oursPath, "ours", io),
			theirs: await readSide(theirsPath, "theirs", io)
		};
		for (const reading of Object.values(readings)) if (reading.told !== void 0) io.stderr(`merge-ledger: ${reading.told}\n`);
		base = readings.base.side;
		ours = readings.ours.side;
		theirs = readings.theirs.side;
	} catch {
		return 2;
	}
	if (kind === null) kind = kindFromShape(ours?.value, theirs?.value, base?.value);
	if (kind === null) {
		io.stderr(`merge-ledger: by name (${named ?? oursPath}) this is not a ledger file this driver handles, and by its content it is none of the four records -- not touching it
`);
		return 2;
	}
	const report = new MergeReport(kind, named ?? oursPath);
	let oursValue = ours?.value ?? null;
	let theirsValue = theirs?.value ?? null;
	let needsMerge = false;
	if (ours === null && theirs === null) {
		io.stderr(`merge-ledger [${report.path}]: neither side has a file; there is nothing to merge\n`);
		return 0;
	}
	if (ours === null) {
		report.decide("ours does not exist (added on this side) -> take theirs");
		oursValue = theirsValue;
		theirsValue = null;
	} else if (theirs === null) report.decide("theirs does not exist (added on this side) -> take ours");
	else needsMerge = true;
	let merged;
	if (needsMerge) {
		if (!isRecord(oursValue) || !isRecord(theirsValue)) {
			io.stderr(`merge-ledger [${report.path}]: the file is not a JSON object; wrong shape, nothing written
`);
			return 2;
		}
		if (base !== null && !isRecord(base.value)) {
			io.stderr(`merge-ledger [${report.path}]: base is not a JSON object; wrong shape, nothing written
`);
			return 2;
		}
		if (kind === "by-entry") {
			const shape = entryShapeOf(base?.value ?? null, oursValue, theirsValue);
			if (shape.key === null) {
				const says = (side, key) => key === null ? `${side} names no single collection` : `${side} names "${key}"`;
				io.stderr(`merge-ledger [${report.path}]: the sides do not name one collection -- ${says("base", shape.base)}, ${says("ours", shape.ours)}, ${says("theirs", shape.theirs)}: a record that gives its table two names is not the shape this driver merges, so not a byte is written
`);
				return 2;
			}
		}
		merged = mergeByKind(kind, base?.value ?? null, oursValue, theirsValue, report);
	} else merged = oursValue;
	if (request.dryRun === true) {
		io.stdout(`merge-ledger --dry-run [${report.path}] kind=${kind}\n`);
		if (report.decisions.length > 0) for (const line of report.decisions) io.stdout(`${line}\n`);
		else io.stdout("  (nothing to adjudicate: the two sides agree, or only one of them changed anything)\n");
		for (const line of report.conflicts) io.stderr(`${line}\n`);
		io.stdout(`  -> ${report.conflicts.length > 0 ? "conflicts; nothing written" : `no conflicts; would have written ${report.path}`}\n`);
		return report.conflicts.length > 0 ? 1 : 0;
	}
	if (report.conflicts.length > 0) {
		for (const line of report.conflicts) io.stderr(`${line}\n`);
		io.stderr(`merge-ledger: ${report.conflicts.length} places need a human decision; not a byte of ${report.path} was touched. Merge it by hand first, then \`git add\` and carry on.\n`);
		return 1;
	}
	let payload;
	try {
		payload = jsonBytes(merged, jsonOptionsForRecord(kind));
	} catch (error) {
		io.stderr(`merge-ledger [${report.path}]: the merged result is not valid JSON: ${messageOf(error)}\n`);
		return 2;
	}
	const current = ours?.bytes ?? null;
	if (current !== null && bytesEqual(current, payload)) return 0;
	const root = request.root ?? recordRootOf(named, process.cwd());
	if (root === null) {
		const looked = named === void 0 ? process.cwd() : join(process.cwd(), named);
		io.stderr(`merge-ledger [${report.path}]: no .superworker sits at ${looked} nor at any directory above it, so there is no record tree to merge this into -- nothing written, left for a person
`);
		return 2;
	}
	const paths = recordPaths(root);
	try {
		assertLedgerInitialized(paths);
	} catch (error) {
		io.stderr(`Error: ${messageOf(error)}\n`);
		return 1;
	}
	try {
		await withLedgerLock(paths, async () => {
			await atomicWriteBytes(oursPath, payload);
		});
	} catch (error) {
		io.stderr(`Error: ${messageOf(error)}\n`);
		return 1;
	}
	return 0;
}
const ENGINES = {
	[KIND_IDEAS]: mergeIdeas,
	[KIND_STATE]: mergeState,
	[KIND_INSTRUCTIONS]: mergeInstructions,
	[KIND_SIGNAL]: mergeSignal,
	[KIND_BY_ENTRY]: mergeEntryRecord
};
function mergeByKind(kind, base, ours, theirs, report) {
	const engine = ENGINES[kind];
	if (engine === void 0) throw new Error(`merge-ledger: no engine for ${String(kind)}`);
	return engine(base, ours, theirs, report);
}
/**
* The project root holding the record tree, located from information git gave:
*
* 1. `%P` (the path in the repository): the record tree is the directory in front of its `.superworker`
*    segment, joined onto the driver's working directory (the top of the working tree) — so a project
*    in a subdirectory of the repository is found, and so is one of several projects. The directory
*    that comes out has to hold an **init-ed** `.superworker`, exactly as the walk-up arm requires: a
*    `%P` over a tree with no record tree is not a located record tree, and answering it as one would
*    judge the merge at a position git never named.
* 2. no usable `%P`: walk up from the working directory to the nearest init-ed `.superworker`.
* 3. neither: null — the caller says plainly that no `.superworker` sits there.
*/
function recordRootOf(path, cwd) {
	if (path !== void 0 && path !== "") {
		const segments = splitPosixSlashes(path);
		const at = segments.lastIndexOf(RECORD_DIR_NAME);
		if (at >= 0) {
			const candidate = resolve(cwd, ...segments.slice(0, at));
			if (isLedgerInitialized(recordPaths(candidate))) return candidate;
			return null;
		}
	}
	let current = resolve(cwd);
	for (;;) {
		if (isLedgerInitialized(recordPaths(current))) return current;
		const parent = dirname(current);
		if (parent === current) return null;
		current = parent;
	}
}
function sideLabel(side, path) {
	return `the ${side} side (${basename(path)})`;
}
/**
* The reading of one side. Only **a missing file or a 0-byte one** means "this side has no record" —
* the 0-byte file is the one shape git's add/add produces, and it is said out loud, not inferred
* from blankness. A path that is there but does not read as a file (a share-locked handle on
* Windows, no permission on POSIX, a directory where a file should be) is **not** an absent side:
* reading it as absent would write the other side's record over it and let git call the merge
* resolved, so it is a usage error with a line on stderr, and not a byte is written. Anything else
* has to read as the record: a file that is only whitespace, carries a byte order mark, or is
* written in UTF-16 is a parse error (`recordValueOf`'s, the one `readJsonFile` spells), never a
* quiet drop in favour of the other side.
*
* The bytes are read **once** and the value is parsed out of those same bytes: the merge decides on
* both (does the result differ from `%A`? what is the record?), and two reads could answer from two
* moments of one file.
*/
async function readSide(path, side, io) {
	let bytes;
	try {
		bytes = await readFile(path);
	} catch (error) {
		if (isMissingPath(error)) return { side: null };
		io.stderr(`merge-ledger: ${sideLabel(side, path)} is there but could not be read (${messageOf(error)}); treating it as absent would drop that side of the merge, so nothing is written
`);
		throw error;
	}
	if (bytes.byteLength === 0) return {
		side: null,
		told: `${sideLabel(side, path)} is a 0-byte file, which is how git hands over "this side has no record" (add/add) -> reading it as absent`
	};
	try {
		const { value } = recordValueOf(bytes, path, sideLabel(side, path));
		return { side: {
			bytes,
			value
		} };
	} catch (error) {
		if (isRecordError(error)) io.stderr(`Error: ${messageOf(error)}\n`);
		io.stderr(`merge-ledger: ${sideLabel(side, path)} is not a record that reads (a file that is not JSON, or not valid UTF-8); nothing is written
`);
		throw error;
	}
}
// src/words/verbs/standing.ts
/**
* The standing words: `version`, `doctor` and `merge-ledger` — answers about the process itself.
*/
/**
* The package root this module answers from, when the call handed in no seam of its own: the nearest
* ancestor that carries a manifest. `WordsIO.packageRoot` is the seam; this is its documented default.
*/
function packageRoot() {
	const dir = dirname(fileURLToPath(import.meta.url));
	for (const candidate of [
		resolve(dir, ".."),
		resolve(dir, "..", ".."),
		resolve(dir, "..", "..", "..")
	]) try {
		JSON.parse(readFileSync(join(candidate, "package.json"), "utf8"));
		return candidate;
	} catch {}
	return resolve(dir, "..", "..");
}
/** The one line `version` prints, and the first line `doctor` prints: the package root this call was handed, or this module's own. */
function standingLine(io) {
	const root = io.packageRoot ?? packageRoot();
	try {
		const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
		return `${manifest.name ?? "superworker-core"} ${manifest.version ?? "0.0.0"} at ${root}`;
	} catch {
		return `superworker-core 0.0.0 at ${root}`;
	}
}
const versionVerb = run("version", async (call) => ({ stdout: standingLine(call.io) }));
/**
* `doctor [--fix]`: the engine's check-up, printed cell by cell. With `--fix` it runs `init` once
* afterwards — `init` recognizes what is already there, so the cell a missing layout file turned
* red comes back green without a second setup act. An `init` that refuses (the one refusal is a
* record directory the project's git tracks) leaves one line saying so and the check-up itself
* printed: the repair of a history problem is a person's, and a `--fix` that swallowed the report
* on its way to the refusal would be the least useful answer of all.
*/
const doctorVerb = run("doctor", async (call) => {
	const { values, io, root, superworker } = call;
	const report = await superworker.conductor.doctor({ git: io.git });
	const lines = [standingLine(io), `project root: ${root}`];
	for (const check of report.checks) {
		const detail = (check.detail ?? "").split("\n");
		const one = detail.length === 1 && detail[0] !== "";
		lines.push(`  ${check.ok ? "✓" : "✗"} ${check.name}${one ? `: ${detail[0]}` : ""}`);
		if (!one) for (const line of detail) lines.push(`      ${line}`);
	}
	if (values.fix === true) try {
		await superworker.ledger.init({ git: io.git });
		lines.push("  → `init` ran once to fill the layout files in (it recognizes what is already there)");
	} catch (error) {
		lines.push(`  → \`init\` did not run: ${messageOf(error)}`);
	}
	lines.push(report.ok ? "every health check passed." : `${report.checks.filter((check) => !check.ok).length} check(s) still red.`);
	return {
		stdout: lines.join("\n"),
		...report.ok ? {} : { code: 1 }
	};
});
/**
* `merge-ledger`: the record merge driver git calls, answered in this process. The rule itself is
* the driver's own (`ledgermerge/`); this word only hands the four paths over and carries the exit
* code back out.
*/
const mergeLedgerVerb = run("merge-ledger", async (call) => {
	const [base, ours, theirs, path] = (call.positionals ?? []).flatMap((words) => [...words]);
	if (base === void 0 || ours === void 0 || theirs === void 0) return refuse(`the merge driver takes four paths ${USAGE_SENTENCE}`, EXIT.refused);
	const out = [];
	const err = [];
	return {
		code: await runMergeDriver({
			base,
			ours,
			theirs,
			path: path ?? ours
		}, {
			stdout: (text) => out.push(text),
			stderr: (text) => err.push(text)
		}),
		stdout: out.join(""),
		stderr: err.join("")
	};
});
// src/words/hosts.ts
function hostLines(host, lines, indent) {
	if (host.modelFormat !== null) lines.push(`${indent}modelFormat:  ${host.modelFormat}`);
	lines.push(`${indent}defaultModel: ${host.defaultModel ?? "(host default)"}`);
	if (host.capabilities.length > 0) lines.push(`${indent}capabilities: ${host.capabilities.join(", ")}`);
	if (host.requireExplicitModel !== null) lines.push(`${indent}requireExplicitModel: ${host.requireExplicitModel}`);
}
function modelLabelOf(model) {
	return model.label === model.id ? model.id : `${model.label} (${model.id})`;
}
/**
* The configured bound selections this project states for one host, judged against the catalog the
* host just served — one line per effort the catalog contradicts, and silence everywhere else: no
* project readable here (the word also runs with no record directory under it), no selection stated,
* no effort bound, no efforts list for that model in the catalog. The check never invents a failure
* out of a missing catalog, which is exactly the false alarm the listing must not raise.
*/
async function configuredEffortWarnings(root, homeDir, drivingHost, host, reading) {
	if (root === void 0 || root === "") return [];
	const warnings = [];
	try {
		const value = (await resolveConfig(root, { ...homeDir === void 0 ? {} : { homeDir } }))["model"]?.value;
		const selection = selectionForHostOf(value, host, drivingHost);
		if (selection?.effort === void 0) return warnings;
		const efforts = effortsOf(reading, selection.model);
		if (efforts === void 0 || efforts.includes(selection.effort)) return warnings;
		warnings.push(`  configured effort ${JSON.stringify(selection.effort)} for "${selection.model}" is not one this host lists (its catalog lists: ${efforts.join(", ")})`);
	} catch {}
	return warnings;
}
const hostsVerb = run("hosts", async (call) => {
	const { values, io } = call;
	const probed = io.hostsProbe === void 0 ? [] : await io.hostsProbe.discover(io.homeDir);
	const hosts = probed.map((entry) => entry.capability);
	const wanted = typeof values.models === "string" && values.models.trim().length > 0 ? values.models.trim() : void 0;
	if (wanted !== void 0) {
		const target = probed.find((entry) => entry.capability.host === wanted);
		if (target === void 0) {
			if (values.json === true) return { stdout: pyIndented({
				hosts: [],
				models: null
			}) };
			return { stdout: `no online host named ${wanted} was discovered on this machine.` };
		}
		const reading = await io.hostsProbe.fetchModels(target);
		if (values.json === true) {
			const effortWarnings = await configuredEffortWarnings(io.root, io.homeDir, io.drivingHost, target.capability.host, reading);
			return { stdout: pyIndented({
				hosts: [target.capability],
				models: reading,
				...effortWarnings.length === 0 ? {} : { effort_warnings: effortWarnings.map((line) => line.trim()) }
			}) };
		}
		const lines = [`Online host ${target.capability.host} (pid ${target.capability.pid}, port ${target.capability.port}):`];
		hostLines(target.capability, lines, "  ");
		if (reading.supported) {
			lines.push("  models:");
			if (reading.models.length === 0) lines.push("    (no models reported)");
			for (const model of reading.models) lines.push(`    ${model.id}  ${model.label}${model.group === void 0 ? "" : `  [${model.group}]`}`);
			if (reading.defaultModel !== null) lines.push(`  defaultModel: ${modelLabelOf(reading.defaultModel)}`);
			lines.push(`  complete: ${reading.complete}`);
		} else {
			lines.push("  models: unavailable (falling back to /health)");
			if (reading.detail !== void 0) lines.push(`  detail: ${reading.detail}`);
			if (reading.defaultModel !== null) lines.push(`  defaultModel: ${modelLabelOf(reading.defaultModel)}`);
			if (reading.modelFormat !== null) lines.push(`  modelFormat: ${reading.modelFormat}`);
		}
		lines.push(...await configuredEffortWarnings(io.root, io.homeDir, io.drivingHost, target.capability.host, reading));
		return { stdout: lines.join("\n") };
	}
	if (values.json === true) return { stdout: pyIndented({ hosts }) };
	if (hosts.length === 0) return { stdout: "no online superworker hosts discovered on this machine." };
	const lines = ["Online hosts:"];
	for (const h of hosts) {
		lines.push(`  ${h.host}  (pid ${h.pid}, port ${h.port})`);
		hostLines(h, lines, "    ");
	}
	return { stdout: lines.join("\n") };
});
// src/words/roster.ts
function rosterText(roster) {
	const lines = formatRosterLines(roster);
	if (lines.length === 0) return "global model roster is empty.";
	return [`Global model roster (${roster.entries.length}/20, max width 200):`, ...lines].join("\n");
}
const rosterListVerb = run("roster list", async (call) => {
	const { values, io } = call;
	const roster = await readRoster(io.homeDir);
	if (values.json === true) return { stdout: pyIndented({
		maxEntries: 20,
		maxWidth: 200,
		policy: roster.policy,
		entries: roster.entries
	}) };
	return { stdout: rosterText(roster) };
});
const rosterSetVerb = run("roster set", async (call) => {
	const { values, io } = call;
	const host = typeof values.host === "string" ? values.host : "";
	const model = typeof values.model === "string" ? values.model : "";
	const note = typeof values.note === "string" ? values.note : "";
	try {
		const roster = await setRosterEntry({
			host,
			model,
			note
		}, io.homeDir);
		if (values.json === true) return { stdout: pyIndented({
			maxEntries: 20,
			maxWidth: 200,
			policy: roster.policy,
			entries: roster.entries
		}) };
		return { stdout: `saved ${host.trim()} / ${model.trim()}.\n${rosterText(roster)}` };
	} catch (error) {
		return refuse(error instanceof Error ? error.message : String(error), 2);
	}
});
const rosterRmVerb = run("roster rm", async (call) => {
	const { values, io } = call;
	const host = typeof values.host === "string" ? values.host : "";
	const model = typeof values.model === "string" ? values.model : "";
	try {
		const roster = await removeRosterEntry({
			host,
			model
		}, io.homeDir);
		if (values.json === true) return { stdout: pyIndented({
			maxEntries: 20,
			maxWidth: 200,
			policy: roster.policy,
			entries: roster.entries
		}) };
		return { stdout: `removed ${host.trim()} / ${model.trim()} (if present).\n${rosterText(roster)}` };
	} catch (error) {
		return refuse(error instanceof Error ? error.message : String(error), 2);
	}
});
const rosterPolicyVerb = run("roster policy", async (call) => {
	const { values, io } = call;
	const clear = values.clear === true;
	const hasText = typeof values.text === "string";
	if (clear && hasText) return refuse("pass either --text or --clear, not both.", 2);
	if (!clear && !hasText) {
		const roster = await readRoster(io.homeDir);
		if (values.json === true) return { stdout: pyIndented({
			maxWidth: 200,
			policy: roster.policy
		}) };
		return { stdout: roster.policy.length === 0 ? "(no global routing policy set)" : roster.policy };
	}
	try {
		const roster = await setRosterPolicy(clear ? "" : String(values.text), io.homeDir);
		if (values.json === true) return { stdout: pyIndented({
			maxEntries: 20,
			maxWidth: 200,
			policy: roster.policy,
			entries: roster.entries
		}) };
		return { stdout: roster.policy.length === 0 ? "cleared global routing policy." : `saved global routing policy.\n${rosterText(roster)}` };
	} catch (error) {
		return refuse(error instanceof Error ? error.message : String(error), 2);
	}
});
// src/words/holder.ts
/** The line a closing call started without `--cycle`, or the sentence that says why there is none. */
async function lineHoldingOf(superworker, nodeId) {
	const holder = await superworker.ledger.cycles.holder(nodeId);
	const several = holder.holders.map((cycle) => String(cycle.id));
	if (several.length === 1) return { cycle: several[0] };
	if (several.length > 1) return { refusal: `${nodeId} is the node of several lines (${several.join(", ")}); name it with --cycle.` };
	const closedOn = holder.closedOn.map((cycle) => String(cycle.id));
	if (closedOn.length > 0) return { refusal: `${nodeId} is already closed on ${closedOn.join(", ")}; there is nothing left to settle. Reopen it, or start a new line.` };
	return { refusal: `${nodeId} is not a node any line is holding. Every line holds ${holder.lines.map((cycle) => `${String(cycle.id)}:${(cycle.holding ?? []).map((item) => item.id).join(", ") || "(none)"}`).join("; ") || "none"}.` };
}
// src/words/plan.ts
/**
* `plan`: what the next step is, read-only.
*
* One word, one operation: read the records and hand back the plan. It writes not one byte, never lands a
* prompt and never touches the state — the action that carries a plan out is `advance` (or `dispatch`, the
* single-cell half of it). `--after <node>` asks the plan the closing question instead: the ticket of that
* node is on disk, and settling it, where would the line go (still a reading: the rehearsal of the same
* criteria `settle` lands).
*/
/**
* One plan as the caller reads it: the action, then every cell a reader has to act on. Key order is that
* reading's order, not the bag's.
*/
function actionText(action) {
	const lines = [`action: ${action.action}`];
	if (action.cycle !== void 0 && action.cycle !== null) lines.push(`cycle:  ${action.cycle}`);
	for (const key of [
		"note",
		"reason",
		"question",
		"hint",
		"blocked",
		"close_with"
	]) {
		const value = action[key];
		if (value !== void 0 && value !== null && value !== "") lines.push(`${`${key}:`.padEnd(9)} ${value}`);
	}
	if (action.node_id !== void 0 && action.node_id !== null) lines.push(`node:   ${action.node_title ?? ""}  (${action.node_id})`);
	for (const item of action.nodes ?? []) if (isJsonObject(item) && item.node_id !== action.node_id) lines.push(`node:   ${item.node_title ?? ""}  (${item.node_id})`);
	for (const step of action.steps ?? []) lines.push(`  - ${step}`);
	if (action.prompt !== void 0) lines.push(`prompt: ${action.prompt}`);
	if (action.spec !== void 0) lines.push(`spec:   ${action.spec}`);
	if (action.action === "dispatch") lines.push(`mode:   ${action.mode}`);
	if (isJsonObject(action.last_relay_fault)) {
		const f = action.last_relay_fault;
		const hostPart = typeof f.host === "string" && f.host !== "" ? ` host=${f.host}` : "";
		const detailPart = typeof f.detail === "string" && f.detail !== "" ? ` — ${f.detail}` : "";
		lines.push(`fault:  ${String(f.code ?? "")}${hostPart} (x${String(f.count ?? 1)} at ${String(f.at ?? "")})${detailPart}`);
	}
	for (const item of action.attention ?? []) {
		const who = item.node_id ? `${item.node_title} (${item.node_id})` : "?";
		lines.push(`attention: ${item.kind}  ${who}`);
		if (item.hint) lines.push(`           ${item.hint}`);
	}
	return lines.join("\n");
}
/** Print one plan: the JSON spelling when asked for, else the lines. */
function printAction(action, asJson) {
	return { stdout: asJson ? pyIndented(action) : actionText(action) };
}
/** `plan`: read the plan (or the closing rehearsal), print it, write nothing. */
const planVerb = run("plan", async (call) => {
	const { values, superworker } = call;
	const asJson = values.json === true;
	let cycleId = values.cycle;
	if (values.after !== void 0) {
		if (cycleId === void 0) {
			const found = await lineHoldingOf(superworker, values.after);
			if (found.refusal !== void 0) return refuse(`${found.refusal} Nothing was changed.`, EXIT.refused);
			cycleId = found.cycle;
		}
		return printAction(await superworker.conductor.next({
			cycle: cycleId,
			after: values.after
		}), asJson);
	}
	return printAction(await superworker.conductor.next({ ...cycleId === void 0 ? {} : { cycle: cycleId } }), asJson);
});
// src/words/settle.ts
/**
* `settle`: one node's end, recorded — and nothing else.
*
* The engine reads the ticket, puts the verdict into the line's path, lays the claim down, marks the graph
* node and runs the close-time plugin seam. This word adds no second operation: it pins nothing, lands no
* prompt, and opens no session. What the line does next is printed underneath as the plan, and the command
* that carries it out is `advance` (the host runs it by itself when it drives the line). To name the next
* node a person runs `hold`; to approve a checkpoint gate, `dag approve`.
*
* `--dry-run` is the same gates and the same criteria with the effect shaped away: the engine answers
* `settlePreview`, the close seam is asked its own previews, and not one record byte is written. It is a
* rehearsal, not a second word — what it prints is what this word would land.
*/
/** `settle <node> [--cycle <id>] [--dry-run] [--json]`: the one write half of a worker's close. */
const settleVerb = run("settle", async (call) => {
	const { values, superworker } = call;
	const nodeId = call.at(0);
	if (nodeId === void 0 || nodeId === "") return refuse("settle names the node whose ticket is on disk. Nothing was changed.", EXIT.refused);
	const asJson = values.json === true;
	const dryRun = values.dry_run === true;
	let cycleId = values.cycle;
	if (cycleId === void 0) {
		const found = await lineHoldingOf(superworker, nodeId);
		if (found.refusal !== void 0) return refuse(`${found.refusal} Nothing was changed.`, EXIT.refused);
		cycleId = found.cycle;
	}
	if (dryRun) {
		const preview = await superworker.conductor.settlePreview({
			cycle: cycleId,
			node: nodeId
		});
		if (asJson) return { stdout: pyIndented({
			action: "settle",
			dry_run: true,
			cycle: preview.cycle,
			node: preview.node_id,
			result: preview.result,
			graph: preview.graph,
			target: preview.target,
			filled: preview.filled,
			seam: preview.seam,
			warnings: preview.warnings,
			plan: preview.plan
		}) };
		const where = preview.target === null ? "nothing (this close opens no next node)" : `${short(preview.target)} (the node this close would open next)`;
		const seam = preview.seam.length === 0 ? "no plugin would insert this round" : preview.seam.map((offer) => `would insert ${JSON.stringify(offer.title)} in front of ${where} (plugin ${offer.plugin})${offer.why === "" ? "" : `\n        why: ${offer.why}`}`).join("\n        ");
		return { stdout: [
			"dry run: nothing was written",
			`settle: ${short(nodeId)} on ${cycleId} (result would be: ${preview.result}; graph: ${preview.graph})`,
			`seam:   ${seam}`,
			...preview.warnings,
			"",
			actionText(preview.plan)
		].join("\n") };
	}
	const steps = (await superworker.conductor.settle({
		cycle: cycleId,
		node: nodeId
	})).path ?? [];
	const last = steps[steps.length - 1];
	const plan = await superworker.conductor.next({ cycle: cycleId });
	if (asJson) return { stdout: pyIndented({
		action: "settle",
		cycle: cycleId,
		node: nodeId,
		result: last?.result ?? "",
		plan
	}) };
	return { stdout: [
		`settled: ${short(nodeId)} on ${cycleId} (result: ${last?.result ?? ""})`,
		"",
		actionText(plan)
	].join("\n") };
});
// src/words/advance.ts
/**
* The two words that open sessions: `dispatch` (the single op: a session for a cell this line holds) and
* `advance` (the composed one — claim, land the material, open the sessions).
*
* The standard flow needs neither to be composed: `plan` reads what to do, `hold` claims it, and
* `dispatch` lands the cell's material and opens its session -- three words, one operation each, a reading
* between the first and the second. `advance` is the same three moves as one word, for the host that drives
* the line without a person in between; every step of it is a primitive (`ledger.cycles.hold`, the dispatch
* preparation, `conductor.dispatch`). `dispatch` never claims a node and never settles one, which is what
* makes "commit and push first, then open the next session" expressible as two commands.
*/
/** The dispatch cells sorted by their receipt: the ones that opened a session, and the ones already open. One spelling, shared by the JSON branch and the receipt text. */
function openedAndSkipped(dispatches) {
	const cells = dispatches ?? [];
	return {
		opened: cells.filter((cell) => cell.receipt?.action === "opened"),
		skipped: cells.filter((cell) => cell.receipt?.action === "already_open")
	};
}
function receiptText(receipt, spawnError) {
	const lines = ["action: advance", `cycle:  ${receipt.cycle}`];
	lines.push(`pinned: ${pyList(receipt.pinned ?? [])}`);
	const { opened, skipped } = openedAndSkipped(receipt.dispatches);
	lines.push(`spawned: ${opened.length === 0 ? "[]" : pyList(opened.map((cell) => String(cell.receipt.session?.sessionId ?? cell.node_id)))}`);
	if (skipped.length > 0) lines.push(`spawn_skipped: ${pyList(skipped.map((cell) => String(cell.node_id)))}`);
	const failures = receipt.failures ?? [];
	for (const failure of failures) lines.push(`FAILED: ${short(failure.node_id)} ${failure.error}`);
	if (spawnError !== void 0) lines.push(`spawn_error: ${spawnError}`);
	if (receipt.plan !== void 0) lines.push("", actionText(receipt.plan));
	return lines.join("\n");
}
/** `advance [--cycle <id>] [--model <route>] [--json]`: carry the line one step. */
const advanceVerb = run("advance", async (call) => {
	const { values, superworker } = call;
	const asJson = values.json === true;
	const named = {
		...values.cycle === void 0 ? {} : { cycle: values.cycle },
		...values.model === void 0 ? {} : { model: values.model }
	};
	if (call.io.openerAvailable !== true) {
		const receipt = await superworker.conductor.advance({
			...named,
			openSessions: false
		});
		const prompts = receipt.plan?.nodes ?? [];
		const sentence = noOpenerSentence(superworker, receipt.cycle, prompts.map((cell) => String(cell.node_id)));
		if (asJson) return { stdout: pyIndented({
			action: "advance",
			cycle: receipt.cycle,
			pinned: receipt.pinned,
			spawned: [],
			spawn_error: sentence,
			plan: receipt.plan
		}) };
		return { stdout: receiptText(receipt, sentence) };
	}
	const receipt = await superworker.conductor.advance(named);
	const allFailed = (receipt.failures?.length ?? 0) > 0 && receipt.dispatches.length === 0;
	if (asJson) {
		const { opened, skipped } = openedAndSkipped(receipt.dispatches);
		return {
			...allFailed ? { code: EXIT.noSession } : {},
			stdout: pyIndented({
				action: "advance",
				cycle: receipt.cycle,
				pinned: receipt.pinned,
				spawned: opened.map((cell) => cell.receipt.session?.sessionId ?? cell.node_id),
				spawn_skipped: skipped.map((cell) => cell.node_id),
				...receipt.failures !== void 0 ? { failures: receipt.failures } : {},
				plan: receipt.plan
			})
		};
	}
	return {
		...allFailed ? { code: EXIT.noSession } : {},
		stdout: receiptText(receipt)
	};
});
/** The sentence a process without an opener answers: no session opens here, and where the material goes. */
function noOpenerSentence(superworker, cycleId, nodeIds) {
	const prompts = nodeIds.map((nodeId) => superworker.locations.launchPrompt(String(cycleId), nodeId));
	return `no session can be opened from this process: the opener is the panel (Superworker Center), and a command line carries none. ${prompts.length === 0 ? "the plan names no cell" : `the material goes to ${prompts.join(", ")}`}; the panel lands it and opens the session when it dispatches that cell, or start a new session and paste its prompt line in.`;
}
/**
* The refusal when every node in hand already had its session started: one more dispatch would boot a
* second one. This sentence is the only place that names the way back in, so the three commands are
* carried whole — retry with `--drop`, hold again, then `dispatch`.
*/
function alreadyStartedRefusal(cycleId, ids) {
	return refuse(`every node this cycle holds already had its session started (${ids.map(short).join(", ") || "(none)"}), so there is nothing to dispatch: doing it again would boot a second session onto the same node. To reopen one, retry it the documented way: \`cycle retry ${cycleId} <node> --drop\`, then \`hold <node> --cycle ${cycleId}\`, then \`dispatch ${cycleId}\`.`, EXIT.refused);
}
/** `dispatch <cycle> [--model <route>] [--json]`: open the sessions of the cells this line holds. */
const dispatchVerb = run("dispatch", async (call) => {
	const { values, superworker, root } = call;
	const cycleId = call.at(0);
	if (cycleId === void 0 || cycleId === "") return refuse("dispatch names the cycle whose held cells it opens. Nothing was changed.", EXIT.refused);
	const line = (await superworker.ledger.cycles.list()).find((cycle) => cycle.id === cycleId);
	if (line === void 0) return refuse(`no cycle named ${JSON.stringify(cycleId)} in ${root}; nothing to dispatch.`, EXIT.refused);
	const held = (line.holding ?? []).map((item) => item.id);
	if (held.length === 0) return refuse(`cycle "${cycleId}" is holding no node, so there is nothing to dispatch. \`advance --cycle ${cycleId}\` claims the next one and opens it.`, EXIT.refused);
	const started = new Set(await superworker.conductor.startedHolding({ cycle: cycleId }));
	const pending = held.filter((nodeId) => !started.has(nodeId));
	if (pending.length === 0) return alreadyStartedRefusal(cycleId, held);
	if (values.dry_run === true) {
		const named = { ...values.model === void 0 ? {} : { model: values.model } };
		const cells = [];
		for (const nodeId of pending) cells.push(await superworker.conductor.dispatchPreview({
			cycle: cycleId,
			node: nodeId,
			...named
		}));
		const blocked = cells.some((cell) => cell.blocked.length > 0);
		if (values.json === true) return {
			...blocked ? { code: EXIT.refused } : {},
			stdout: pyIndented({
				action: "dispatch",
				dry_run: true,
				cycle: cycleId,
				nodes: cells.map((cell) => cell.node_id),
				cells
			})
		};
		const lines = ["dry run: nothing was opened, nothing was written"];
		for (const cell of cells) {
			const route = [cell.model === void 0 ? "" : `(model ${cell.model})`, cell.effort === void 0 ? "" : `(effort ${cell.effort})`].filter((part) => part !== "").join(" ");
			lines.push(`${cell.ready ? "would open" : "would NOT open"} ${short(cell.node_id)}  ${JSON.stringify(cell.node_title)}${route === "" ? "" : `  ${route}`}`);
			lines.push(`  prompt   ${cell.prompt}  (${cell.material === "on_disk" ? "already on disk" : "not on disk yet: the dispatch would land it"})`);
			for (const reason of cell.blocked) lines.push(`  blocked  ${reason}`);
			for (const warning of cell.warnings) lines.push(warning);
		}
		if (blocked) return {
			code: EXIT.refused,
			stdout: lines.join("\n"),
			stderr: "dispatch would be blocked by plugin gate(s); nothing was opened, nothing was written"
		};
		return { stdout: lines.join("\n") };
	}
	if (call.io.openerAvailable !== true) return refuse(noOpenerSentence(superworker, cycleId, pending), EXIT.refused);
	const opened = [];
	let prompt;
	for (const nodeId of pending) {
		const receipt = await superworker.conductor.dispatch({
			cycle: cycleId,
			node: nodeId,
			...values.model === void 0 ? {} : { model: values.model }
		});
		if (receipt.action === "already_open") continue;
		if (prompt === void 0) prompt = receipt.prompt;
		opened.push({
			node_id: nodeId,
			session: receipt.session?.sessionId ?? ""
		});
	}
	if (opened.length === 0) return alreadyStartedRefusal(cycleId, held);
	if (values.json === true) return { stdout: pyIndented({
		action: "dispatch",
		cycle: cycleId,
		node_id: opened[0].node_id,
		prompt,
		nodes: opened.map((cell) => cell.node_id),
		spawned: opened.length > 1 ? opened.map((cell) => cell.session) : opened[0].session
	}) };
	return { stdout: opened.map((cell) => `opened ${cell.session}`).join("\n") };
});
// src/words/router.ts
/**
* The router: one line of words in, one answer out — the two streams and the exit code, spelled the
* same way the transport layer in front of the engine writes them.
*
* Level 2 is a verb (it acts on the project or on the pipeline itself); level 3 is a noun plus the
* verb that acts on it. The router walks the same table the help prints, so a word cannot be
* printable and unroutable at once; a word an installed plugin declares is routed last, after the
* words this layer owns, and is run through the plugin contract in this process.
*
* Nothing here is a second implementation of anything: a word either lands on an engine action
* (through the verbs modules) or on the plugin that declared it. The three words that are answers
* about the *process* — the checkout's doctor, its version, and the merge driver's process hand-off —
* are routed here like every other word; what the transport in front of this layer decides is whether
* it carries them, not whether this table does.
*/
/** The words this layer answers before it consults any table: the listing and the two help flags (one spelling, shared with the core's own word set). */
const HELP_WORDS = CORE_HELP_WORDS;
/** The words the tool itself runs: word → the form `--help` prints, the one line of sense (one home, shared with the core's own word set). */
const SELF_VERBS = CORE_SELF_VERBS;
/**
* The scene one call's words act on: the project root this layer resolves and the engine handle opened
* on the call's own seams. Every place that needs either asks here, so a call reads its project once
* and no second spelling of these two lines appears in this file.
*/
function sceneOf(io) {
	const root = projectRootOf(void 0, io.root);
	return {
		root,
		superworker: handleOf(root, io)
	};
}
/**
* Every routed word and the handler that answers it: the top-level verbs by their word, a group's
* verbs as `"<group> <verb>"`. The references are typed, so a renamed handler is a compile error
* rather than a word that only degrades to "not wired" at run time.
*/
const HANDLERS = {
	init: initVerb,
	register: registerVerb,
	migrate: migrateVerb,
	plan: planVerb,
	hold: holdVerb,
	settle: settleVerb,
	advance: advanceVerb,
	dispatch: dispatchVerb,
	"clean-temp": cleanTempVerb,
	handoff: handoffVerb,
	hosts: hostsVerb,
	doctor: doctorVerb,
	version: versionVerb,
	"merge-ledger": mergeLedgerVerb,
	"cycle create": cycleCreateVerb,
	"cycle start": cycleStartVerb,
	"cycle add": cycleAddVerb,
	"cycle pause": cyclePauseVerb,
	"cycle resume": cycleResumeVerb,
	"cycle rename": cycleRenameVerb,
	"cycle list": cycleListVerb,
	"cycle current": cycleCurrentVerb,
	"cycle show": cycleShowVerb,
	"cycle close": cycleCloseVerb,
	"cycle retry": cycleRetryVerb,
	"cycle rm": cycleRmVerb,
	"cycle preflight": cyclePreflightVerb,
	"dag add": dagAddVerb,
	"dag split": dagSplitVerb,
	"dag rm": dagRmVerb,
	"dag update": dagUpdateVerb,
	"dag depend": dagDependVerb,
	"dag undepend": dagUndependVerb,
	"dag status": dagStatusVerb,
	"dag approve": dagApproveVerb,
	"dag revive": dagReviveVerb,
	"dag list": dagListVerb,
	"dag info": dagInfoVerb,
	"dag context": dagContextVerb,
	"dag search": dagSearchVerb,
	"dag open": dagOpenVerb,
	"dag validate": dagValidateVerb,
	"dag help": dagHelpVerb,
	"config get": configGetVerb,
	"config set": configSetVerb,
	"config unset": configUnsetVerb,
	"config list": configListVerb,
	"config describe": configDescribeVerb,
	"roster list": rosterListVerb,
	"roster set": rosterSetVerb,
	"roster rm": rosterRmVerb,
	"roster policy": rosterPolicyVerb,
	"session show": sessionShowVerb,
	"session list": sessionListVerb
};
/**
* The listing's own geometry: twelve spaces in, a hundred columns wide, one blank between the word
* cell and its sense, and a sense column that never opens left of 42. The rows are laid out by the
* same printer the help pages use (`listingBlock`), only with these numbers.
*/
const LISTING = {
	margin: 12,
	width: 100,
	gap: 1,
	floor: 42,
	ceiling: Number.POSITIVE_INFINITY
};
/** The shape description printed above the tables, then the tables grown from the router's rows. */
const USAGE_SHAPE = `superworker -- the agent pipeline's own words

  Level 2 is a verb: it acts on the project or on the pipeline itself. Level 3 is a noun -- a record
  with an identity -- plus the verb that acts on it. So \`plan\` and \`settle\` are verbs, and
  \`cycle list\`, \`dag add\` are a group's verbs.
`;
/** The plugin command words the installed plugins claim, or nothing when none are installed. */
async function pluginCommands(io) {
	try {
		return await sceneOf(io).superworker.conductor.pluginCommands();
	} catch {
		return [];
	}
}
/** One pair of the listing as the printer's row: the word column and the sense beside it. */
function rowOf([invocation, sense]) {
	return {
		invocation,
		sense
	};
}
/** One table of the listing, laid out by the shared printer. */
function listingText(rows) {
	const cells = rows.map(rowOf);
	return listingBlock(cells, senseColumnOf(cells, LISTING), LISTING).join("\n");
}
/**
* The static index of the words: the data both the top listing and the agent-facing help page render.
* The word order is the table's top, and each line of sense is the row's own `summary` — one home per
* fact, so adding a word is adding a row. The plugin words are a project's own reading
* (`answer(["--help"])` carries them); everything here is the layer's own table.
*/
function describe() {
	return {
		shape: USAGE_SHAPE,
		self: SELF_VERBS.map(([, display, blurb]) => [display, blurb]),
		verbs: tableTop.verbs.map((word) => [word, rowFor(word)?.summary ?? ""]),
		groups: tableTop.groups.map((word) => [word, groupFor(word)?.summary ?? ""]),
		layout: {
			margin: LISTING.margin,
			column: LISTING.floor,
			width: LISTING.width
		}
	};
}
/**
* `--help`: the shape of the listing, then every word the router walks. `installed` is the plugin
* listing the caller has already scanned — a word nobody claimed prints the same page off the same
* scan; left out, the page reads the plugin directory itself.
*/
async function topHelp(io, installed) {
	const index = describe();
	const groupRows = index.groups.map(([word, sense]) => [`${word} <verb>`, sense]);
	const plugins = (installed ?? await pluginCommands(io)).filter((entry) => !CORE_COMMAND_WORDS.has(entry.name));
	let text = USAGE_SHAPE + "\n  the tool itself:\n" + listingText(index.self) + "\n\n  verbs:    (each one takes the rest of the line as `args`)\n" + listingText(index.verbs) + "\n\n  groups:   (a group's verbs are the group's own: `help` with the group answers them)\n" + listingText(groupRows);
	if (plugins.length > 0) {
		const rows = plugins.map((entry) => [entry.name, entry.summary ?? ""]);
		const column = senseColumnOf(rows.map(rowOf), LISTING);
		const title = "(a word an installed plugin contributes, answered by that plugin: `help` with the word\n" + wrap("answers its own page, and `doctor` lists what is installed)", Math.max(LISTING.width - column, 11)).map((line) => `${" ".repeat(column)}${line}`).join("\n");
		text += `\n\n  plugins:  ${title}\n${listingText(rows)}`;
	}
	return text + "\n\n  `word` takes the first word of a line, `args` takes the rest; `help` answers that word's page,\n  and a word with its `args` and no `help` runs it.\n\n";
}
/** Run one parsed line: the help word, a refusal, or the handler's answer. */
async function runRow(spec, parsed, io) {
	if (parsed.help === true) return { stdout: helpText(spec) };
	if (parsed.error !== void 0) return {
		code: 2,
		stderr: usageError(spec, parsed.error)
	};
	const key = spec.group === void 0 ? spec.word : `${spec.group} ${spec.word}`;
	const handler = HANDLERS[key];
	if (handler === void 0) return refuse(`\`${key}\` is not wired to an engine action yet`, 2);
	return handler({
		values: parsed.values ?? {},
		positionals: parsed.positionals ?? [],
		spec,
		helpText,
		specOf,
		groupFor,
		io
	});
}
/** One group word: the group's own listing, or the verb it names — then that verb's own line. */
async function runGroupWord(groupSpec, rest, io) {
	const subparsers = groupSpec.actions().find((action) => action.kind === "subparsers");
	const at = rest.findIndex((word) => !word.startsWith("-"));
	const headWords = at < 0 ? rest : rest.slice(0, at);
	const head = headWords.length > 0 ? parse(groupSpec, headWords) : void 0;
	if (head?.help === true) return { stdout: helpText((at < 0 ? void 0 : subparsers?.commands?.find((entry) => entry.word === rest[at])) ?? groupSpec) };
	if (head?.error !== void 0) return {
		code: 2,
		stderr: usageError(groupSpec, head.error)
	};
	if (at < 0) return {
		code: 2,
		stderr: usageError(groupSpec, `the following arguments are required: ${subparsers?.cellName}`)
	};
	const command = subparsers?.commands?.find((entry) => entry.word === rest[at]);
	if (command === void 0) return {
		code: 2,
		stderr: usageError(groupSpec, `argument ${subparsers?.dest ?? subparsers?.cellName}: invalid choice: '${rest[at]}' (choose from ${(subparsers?.commands ?? []).map((entry) => `'${entry.word}'`).join(", ")})`)
	};
	return runRow(command, parse(command, rest.slice(at + 1)), io);
}
/**
* One plugin word: the rest of the line goes to the plugin that declares it, in this process, through
* the plugin contract. Whatever the plugin answers comes back as it answered it — the text, and the
* exit code a plugin that says how its run ended hands back (`main` may answer a number, and a thrown
* refusal may carry one: a usage error carries 2, the code the core's own parser answers a refused
* line with). A throw that carries no code is the failure this layer names `main failed` at 1. A
* plugin that cannot be run is one sentence on stderr naming the plugin, with the non-zero code a
* failure answers with; the plugin's own streams went out from this same process, so nothing of its
* stderr is swallowed here.
*/
function pluginAnswer(plugin, word, answer) {
	if (!answer.ran) {
		if (answer.error !== null) return {
			code: answer.code ?? 1,
			stderr: `${pluginRefusal(plugin, answer.error, answer.code)}\n`
		};
		return {
			code: 1,
			stderr: `plugin '${plugin}': the command \`${word}\` could not be run\n`
		};
	}
	return {
		stdout: answer.text ?? "",
		...typeof answer.code === "number" ? { code: answer.code } : {}
	};
}
/** The line a plugin word that did not run leaves: a refusal that named its own code is answered as it is, anything else is a failure at 1. */
function pluginRefusal(plugin, error, code) {
	return code === null ? `plugin '${plugin}': main failed: ${error}` : `plugin '${plugin}': ${error}`;
}
function parseConfigScopeArgs(rest) {
	const named = (flag) => {
		const prefix = `${flag}=`;
		for (let i = 0; i < rest.length; i++) {
			const token = rest[i];
			if (token === "--") break;
			if (token === flag) return rest[i + 1] ?? "";
			if (token.startsWith(prefix)) return token.slice(prefix.length);
		}
	};
	const spoken = rest.findIndex((word) => !word.startsWith("-"));
	const subverb = spoken >= 0 ? rest[spoken] : void 0;
	const cycle = named("--cycle");
	if (cycle !== void 0) return {
		subverb,
		layer: "cycle",
		at: { cycle }
	};
	const node = named("--node");
	if (node !== void 0) return {
		subverb,
		layer: "node",
		at: { node }
	};
	if (rest.includes("--global")) return {
		subverb,
		layer: "global",
		at: { global: true }
	};
	if (rest.includes("--project")) return {
		subverb,
		layer: "project",
		at: { project: true }
	};
	return {
		subverb,
		layer: void 0,
		at: void 0
	};
}
/**
* The knob names in force for this run: read once, before any settings page is built. A `--cycle` /
* `--node` / `--global` spelling on the line shapes the vocabulary: read verbs (`get` / `list` /
* `describe`) list the inheritance chain up to that layer, while write verbs (`set` / `unset`) list
* only the knobs writable at that single target layer (defaulting to `project`).
*/
async function configKeysOf(io, rest) {
	const { subverb, layer, at } = parseConfigScopeArgs(rest);
	const isWrite = subverb === "set" || subverb === "unset";
	try {
		const superworker = sceneOf(io).superworker;
		if (isWrite) return await superworker.config.writableKeys(at);
		const readAt = layer === "project" ? void 0 : at;
		const keys = await superworker.config.keys(readAt);
		if (subverb !== "describe" || (io.disabledPlugins?.length ?? 0) === 0) return keys;
		const dormant = readableKnobNames(await pluginAssemblyOf(projectRootOf(void 0, io.root), io.pluginsDir, void 0, void 0).knobs(), layer === "project" ? void 0 : layer);
		return [.../* @__PURE__ */ new Set([...keys, ...dormant])].sort();
	} catch {
		let declared = {};
		try {
			const disabled = !isWrite && subverb === "describe" ? void 0 : io.disabledPlugins;
			declared = await pluginAssemblyOf(projectRootOf(void 0, io.root), io.pluginsDir, void 0, disabled).knobs();
		} catch {
			declared = {};
		}
		const specs = knobSpecs(declared);
		if (isWrite) return writableKnobNames(specs, layer ?? "project");
		return readableKnobNames(specs, layer === "project" ? void 0 : layer);
	}
}
/** One answer's bytes as the streams get them: only non-empty text, always newline-terminated. */
function streamText(text) {
	if (text === void 0 || text === "") return "";
	return text.endsWith("\n") ? text : `${text}\n`;
}
/**
* The whole line of words: argv in, one answer out. Every word in the table answers here, the three
* about this checkout included — a transport that answers one of them itself simply never asks.
*/
async function answer(argv, io) {
	if (argv.length === 0 || HELP_WORDS.includes(argv[0] ?? "")) return {
		code: 0,
		stdout: await topHelp(io),
		stderr: ""
	};
	const verb = argv[0];
	const rest = argv.slice(1);
	const knobs = verb === "config" ? await configKeysOf(io, rest) : void 0;
	const row = rowFor(verb);
	if (row !== void 0) {
		const parsed = parse(specOf(row, knobs), rest);
		if (parsed.verb !== void 0) return normalize(await runRow(parsed.subcommand, parsed, io));
		return normalize(await runRow(specOf(row, knobs), parsed, io));
	}
	const group = groupFor(verb);
	if (group !== void 0) return normalize(await runGroupWord(specOf(group, knobs), rest, io));
	const { root, superworker } = sceneOf(io);
	const assembly = pluginAssemblyOf(root, io.pluginsDir, CORE_COMMAND_WORDS, io.disabledPlugins);
	let installed = [];
	try {
		installed = await assembly.routable();
	} catch {
		installed = [];
	}
	const claimed = commandEntryOf(installed, verb);
	if (claimed !== void 0) try {
		const routed = await superworker.conductor.pluginCommand({
			word: verb,
			argv: [...rest],
			assembly
		});
		if (routed.plugin !== null) return normalize(pluginAnswer(routed.plugin, verb, routed));
	} catch (error) {
		return normalize(refuse(`plugin ${JSON.stringify(claimed.plugin)}: the command \`${verb}\` reads this project's records before it runs, and they could not be read (${messageOf(error)}). Nothing was run; \`doctor\` reads out what is wrong with the record tree.`, 2));
	}
	return normalize({
		code: 2,
		stderr: `no word \`${verb}\` in this table.\n\n${await topHelp(io, installed)}`
	});
}
/** Normalize one answer's two streams (non-empty, newline-terminated) and keep its exit code. */
function normalize(answer) {
	return {
		code: answer.code ?? 0,
		stdout: streamText(answer.stdout),
		stderr: streamText(answer.stderr)
	};
}
export { BUILTIN_KNOBS, everyRow as COMMANDS, CONSULT_PROMPT, DEFAULT_STARTER_PRESET, EMPTY_ROSTER, groupRows as GROUPS, LEGACY_DIR_NAME, LONG_RESULT_LIMIT, PLUGIN_SKILL_FILE, RECORD_DIR_NAME, RELAY_FAULT_DETAIL_LIMIT, ROSTER_FILE_NAME, ROSTER_MAX_ENTRIES, ROSTER_MAX_WIDTH, SIGNALS_DIR_NAME, STARTER_PRESETS, STARTER_PRESET_KNOB, STARTER_PRESET_NAMES, SimulatedExecutor, UNASSIGNED_PROMPT, acceptedLayers, answer, clearRelayFault, declaredKnobSpecs, describe, dismissPluginEvent, effectiveGlobalStarterFields, flattenRelayFaultDetail, formatRosterLines, globalDoorPath, globalDoorsDir, globalRosterPath, globalStarterPreset, hasLegacyRecord, helpText, isRecognizableLegacyRecord, knobSpecs, legacyDshDoorsDir, legacyRecordDir, loadPlugins, longResultPointerOf, migrationPreconditions, open, parse, projectRootOf, readPluginEvents, readRelayFaults, readRoster, recordPluginEvent, recordRelayFault, removeRosterEntry, rosterDisplayWidth, setRosterEntry, setRosterPolicy, sidecarDiscoveryPaths, skillFolders, skillProblems, specOf, starterPresetStanding, topHelp, usageError };
