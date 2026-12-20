#!/usr/bin/env node

import { mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { statSync } from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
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
function ledgerLockPath(paths) {
	return ledgerLockIn(paths.recordDir);
}
process.platform;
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
* Land a block of bytes onto `path` as a whole: readers see only the old record or the new one.
* The temporary file shares the target's directory, is created exclusively, renamed after fsync;
* on failure it is cleared away and the original error is handed out.
*/
async function atomicWriteBytes(path, payload) {
	await landTemp(path, payload, (tmp) => renameWithRetry(tmp, path));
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
		handle = await open(tmp, "wx");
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
			handle = await open(path, "wx");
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
LAYOUT_FILES.map((file) => file.name);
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
// src/initledger/merge-driver.ts
/** The same args as they appear in the driver string. */
const MERGE_DRIVER_ARGS_TEXT = [
	"%O",
	"%A",
	"%B",
	"%P"
].join(" ");
new RegExp(`^"([^"]+)" "([^"]+)" ${MERGE_DRIVER_ARGS_TEXT}$`);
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
// src/merge-ledger-bin.ts
/**
* The one process entry of this package: `sw-merge-ledger`, the command that answers the merge
* driver registered in a project's git config.
*
* git reaches a merge rule through a process and nothing else, so this file is the single exception
* to "the engine starts no process" — and it is a shell in the strict sense: it maps git's four
* arguments (`%O` `%A` `%B` `%P`), carries the exit code back out, and contains not one merge rule
* (every rule lives in `src/ledgermerge/`).
*
* - The record tree is located from `%P` and this process's working directory (git starts a driver
*   at the top of the working tree), so a project in a subdirectory of the repository is found the
*   same way as one at the repository root.
* - `--dry-run` anywhere in the arguments only prints the verdict, writing not one byte.
* - stdout and stderr are written as UTF-8 text: Node encodes a string written to a stream as UTF-8
*   bytes whatever the console code page is, so a path or a record title does not come out garbled.
* - The ending never calls `process.exit`: `process.exit` stops the process on the spot and can cut
*   off writes still queued in stdout / stderr (git hands the driver pipes, and a verdict lost to a
*   cut pipe is a conflict the human never sees). The shell sets `process.exitCode` instead and
*   falls off the end: the event loop drains, the queued writes reach their pipes whole, and the
*   process leaves with the same exit code it always carried (0 / 1 / 2: merged, needs a human,
*   usage or read error).
*
* The product built from this file is the package's single executable entry (see `package.json`);
* the build banner puts the node shebang line on its first line, which is the shape npm's shims
* execute.
*/
/**
* The soft exit: the self-contained Node declarations (`src/node-runtime.d.ts`) carry `exit` but
* not the `exitCode` field this shell now ends with, so the widened view stays local to this file
* instead of widening the shared declarations under a parallel node's feet.
*/
const procWithExitCode = process;
const argv = process.argv.slice(2);
const dryRun = argv.includes("--dry-run");
const [base, ours, theirs, path] = argv.filter((arg) => arg !== "--dry-run");
if (base === void 0 || ours === void 0 || theirs === void 0) {
	process.stderr.write(`sw-merge-ledger: git hands a merge driver four arguments ${USAGE_SENTENCE}\n`);
	procWithExitCode.exitCode = 2;
} else procWithExitCode.exitCode = await runMergeDriver({
	base,
	ours,
	theirs,
	...path === void 0 || path === "" ? {} : { path },
	...dryRun ? { dryRun: true } : {}
});
export {};
