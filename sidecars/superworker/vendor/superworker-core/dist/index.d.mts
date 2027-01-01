/** One dispatch request: which node of which line, handed out with what prompt. */
interface DispatchRequest {
  /** This work line. */
  readonly cycle?: string;
  /** The node in hand. */
  readonly node?: string;
  /** The role this step plays in the pipeline (such as execute / review / fix). */
  readonly role?: string;
  /**
   * The plugin identity the node carries in its `inserted_by` cell, when a close-time or drain-time
   * plugin put it on the graph — carried as the record states it, so the executor side can tell a
   * plugin-inserted step from a person's without reading the records again. A person-added node
   * names nothing and the cell is left out.
   */
  readonly inserted_by?: string;
  /** The prompt handed to the executor. */
  readonly prompt: string;
  /**
   * The model route this session opens with, in the ecosystem's own spelling (`provider/model`). Read
   * at the call, in the most specific order — the dispatch's own `model` > the line's `model` policy >
   * the machine's `DSH_CONDUCT_MODEL` — and absent when nothing names one (the executor's own default
   * speaks). This layer never splits it: whoever opens the session owns the provider, and a host that
   * knows no such route is the host's own failure to report.
   */
  readonly model?: string;
  /**
   * The thinking effort bound to `model` (a host's own reasoning-level word), carried only when the
   * winning selection states one: an absent effort means the model's own default speaks, and the
   * field never appears without a model, because the selection is bound — an effort that named no
   * model is refused at the settings gate. A caller that only reads `model` keeps working unchanged.
   */
  readonly effort?: string;
  /**
   * Which harness opens this session (e.g. `dsh`, `antigravity`). Resolved in order: call override >
   * node layer > cycle layer > project layer; absent when unset everywhere so the driving host uses
   * its own default.
   */
  readonly host?: string;
  /**
   * The drill switch was on for this call: the call is made and its result is reported, but no session
   * may actually be opened. Absent means off (the ordinary state).
   */
  readonly dryRun?: boolean;
}
/**
 * The receipt of one dispatch: the session that was opened. Both cells are optional — the executor
 * may not know a session id, and the host word is only carried when one is stated.
 */
interface OpenedSession {
  readonly sessionId?: string;
  readonly host?: string;
}
/**
 * The executor seam: every piece of execution outside the engine comes in here.
 *
 * The interface has `dispatch` as its only method — the engine itself has no entry that starts a
 * process or opens a session; the executor can only be injected from outside through
 * `RecordOpenOptions.executor`. Dispatch hands the node to a session, and the promise ends when that
 * session is **open** — and nowhere later: the node's result is not here, the round's progress is
 * not here, and how long that round takes is no part of this answer. The worker files a ticket and
 * `close` settles it; an executor that waits that ticket out would be answering a question the
 * line already has a verb for.
 */
interface Executor {
  /** Whether this driving host can open a review from a local, host-bound route session. */
  readonly reviewFork?: boolean;
  dispatch(request: DispatchRequest): Promise<OpenedSession>;
}
/**
 * What one simulated dispatch does: `'open'` leaves a session (the default), `'throw'` blows up the
 * way an executor that cannot open one does, and `'hang'` never settles. A function is asked per
 * call and receives the request plus the index of this dispatch (starting at 0).
 */
type SimulationScript = 'open' | 'throw' | 'hang' | ((request: DispatchRequest, index: number) => 'open' | 'throw' | 'hang');
/**
 * The simulated executor: opens sessions with deterministic ids (`sess-1`, `sess-2`, …) and records
 * every dispatch request received in `dispatched` (in arrival order, a shallow copy is stored, so
 * the caller cannot change the record). The script is the way a test makes it throw or never settle.
 */
export declare class SimulatedExecutor implements Executor {
  /** The dispatch requests received, in arrival order. */
  readonly dispatched: DispatchRequest[];
  private readonly script;
  constructor(script?: SimulationScript);
  dispatch(request: DispatchRequest): Promise<OpenedSession>;
}
/**
 * The host-discovery contract: what one online host reads as, and the seam (`HostsProbe`) the
 * words layer answers the `hosts` word through. The engine package holds only these shapes; the
 * scan and loopback probing live in the host half, and the caller injects the seam through `WordsIO`.
 */
/**
 * One online host, read off its own `/health` self-description. Named apart from `plugins/base.ts`'s
 * `HostCapability` (the host half's `meta/host.json` capability statement): this is the discovery
 * reading, not a capability declaration.
 */
interface DiscoveredHost {
  readonly host: string;
  readonly pid: number;
  readonly port: number;
  readonly modelFormat: string | null;
  readonly defaultModel: string | null;
  /** The capabilities the host advertises in `/health`; an empty list means it named none. */
  readonly capabilities: readonly string[];
  /** Whether the host refuses an open that names no model; `null` when the host states neither way. */
  readonly requireExplicitModel: boolean | null;
}
/** One model route a host lists for its `/models` query, with its optional effort metadata. */
interface HostModel {
  readonly id: string;
  readonly label: string;
  readonly group?: string;
  /**
   * The reasoning levels (thinking efforts) this model serves, when the host names them; absent
   * means the host states none and a caller that configured an effort is judged by no list — the
   * lenient reading. A model that names the list judges a configured effort against it.
   */
  readonly efforts?: readonly string[];
  /** The level this model opens at when none is named; meaningful beside `efforts`, judged by no one when absent. */
  readonly defaultEffort?: string;
}
/** The answer of one targeted `GET /models` query, or its graceful fallback when the host lacks it. */
interface HostModelsReading {
  readonly host: string;
  /** Whether the host served `/models`; `false` is the degraded reading built off `/health`. */
  readonly supported: boolean;
  readonly defaultModel: {
    readonly id: string;
    readonly label: string;
    readonly efforts?: readonly string[];
    readonly defaultEffort?: string;
  } | null;
  readonly models: readonly HostModel[];
  readonly complete: boolean;
  readonly modelFormat: string | null;
  readonly requireExplicitModel: boolean | null;
  /** Why the degraded answer was taken, when `/models` itself did not answer. */
  readonly detail?: string;
}
/** One candidate after its own `/health` answered: the capability, and the credential it needs for `/models`. */
interface ProbedHost {
  readonly capability: DiscoveredHost;
  readonly token: string;
  readonly address: string;
  readonly startedAt: string;
}
/** The seam the `hosts` word discovers and probes through: implemented and injected by the host half. */
interface HostsProbe {
  /** Every online host this machine holds, read off its own door record and `/health`. */
  readonly discover: (homeDir?: string) => Promise<readonly ProbedHost[]>;
  /** Ask one host for its live model list, only that host. */
  readonly fetchModels: (host: ProbedHost, timeoutMs?: number) => Promise<HostModelsReading>;
}
/**
 * The frozen record types: node, line, issue, handoff ticket, session file.
 *
 * Key names and value vocabularies are written as `.superworker` records are on disk (snake_case key names
 * included): whatever a record on disk looks like, the interface here looks the same. Optional keys land
 * only when their condition holds, and by default no key is written — whatever shape the record has on
 * disk is the shape it has here.
 *
 * There are two timestamp shapes, both UTC with a literal `Z`:
 * - the microsecond shape (`2026-01-01T00:00:00.000000Z`): used by the graph (node records) and by the
 *   records a plugin keeps of its own;
 * - the seconds shape (`2026-01-01T00:00:00Z`): used by lines (state.json), handoff tickets and
 *   session files.
 */
/** A seconds-shape timestamp (`2026-01-01T00:00:00Z`). */
type SecondsTimestamp = string;
/** A microsecond-shape timestamp (`2026-01-01T00:00:00.000000Z`). */
type MicroTimestamp = string;
/** Node status: `todo` is on the books and not delivered, `shelved` is off the books waiting for someone, `completed` is delivered. */
type NodeStatus = 'todo' | 'shelved' | 'completed';
/** Node mode: `manual` is the discussion slot; `checkpoint` stops at the end of the line and waits for someone to continue; `auto` opens the next node by itself. */
type NodeMode = 'manual' | 'checkpoint' | 'auto';
/** Node weight: `light` is implemented by the conductor alone; `standard` takes the standard path. A missing key means standard. */
type NodeWeight = 'light' | 'standard';
/** A node record (a value of the `nodes` table in ideas.json). */
interface NodeRecord {
  title: string;
  status: NodeStatus;
  mode: NodeMode;
  /** The ids of the nodes it depends on (the edges on the graph). */
  dependencies: string[];
  created_at: MicroTimestamp;
  updated_at: MicroTimestamp;
  /**
   * The plugin that put this node on the graph (its folder name, or the dedupe identity the
   * plugin handed in with its offer). Lands only for nodes a close-time or drain-time plugin
   * inserted; a node a person added carries no such key.
   */
  inserted_by?: string;
  /** Lands only for light; standard does not write this key. */
  weight?: NodeWeight;
  /** Present only while status is completed; leaving completed takes it off. */
  completed_at?: MicroTimestamp;
  /** When a person approved this delivery; present only once approved. An approval only counts for a delivery after the completion timestamp. */
  approved_at?: MicroTimestamp;
}
/** The verdict word of one step of work: completed / failed / stopped. */
type NodeResult = 'completed' | 'failed' | 'stopped';
/** One current claim of a line: one node appears on only one line's roster at a time. */
interface CycleHolding {
  id: string;
  since: SecondsTimestamp | null;
}
/** One step a line walked; one settle lands one entry. */
interface CyclePathStep {
  node: string;
  started_at: SecondsTimestamp | null;
  ended_at: SecondsTimestamp | null;
  result: NodeResult;
}
/**
 * One host's bound model selection, as the records and the settings chain spell it: that host's own
 * route, plus the thinking effort bound to it. The two travel together — an effort never lands
 * without the model it belongs to — and an entry without one reads as "this model at its own
 * default effort", which is also what an older record's bare route string spells.
 */
interface ModelSelectionEntry {
  /** The model route, in the serving host's own spelling (`provider/model`, or a bare alias). */
  model: string;
  /** The thinking effort bound to this model (a host's own reasoning-level word); absent reads as the model's own default. */
  effort?: string;
}
/** One routes cell's map: keyed by the host that owns each entry, whose value is that host's bound selection — the older bare route string, or the entry object with its effort. */
type ModelRouteMap = Record<string, string | ModelSelectionEntry>;
/** The policy layer a line declares itself; besides the core keys these are knobs a plugin declares, which land on this layer under the same name. */
interface CyclePolicies {
  /** When a node is put down without being delivered: stop the line and wait for someone, or record it as shelved and keep picking. Defaults to stop. */
  when_shelved?: 'stop' | 'continue';
  /** How many nodes this line claims at once and how many sessions it opens. It is a ceiling: whether they can run in parallel is up to the graph. A line that states none inherits the chain (project layer, machine layer, factory 1). */
  parallel?: number;
  /** The bound model selection the sessions this line opens use, keyed by the host that owns each entry (a bare string is the older whole-cell shape). A line that states none inherits the project layer, then the machine layer, the call's own `--model`, and the host's default. */
  model?: string | ModelRouteMap;
  /** The harness that opens sessions for this line (e.g. `dsh`, `antigravity`). A line that states none inherits the project layer, and unset everywhere leaves the driving host in charge. */
  host?: string;
  /** Whether nodes in this line get a worktree of their own (`off` / `fork` / `reuse`). A line that states none inherits the project layer, machine layer, then the per-project factory default. */
  worktree_mode?: 'off' | 'fork' | 'reuse';
  /** Knobs a plugin declares and that are allowed to be declared on the line layer. */
  [key: string]: unknown;
}
/**
 * A line (an entry of the `cycles` table in state.json): one work line. Its subgraph is colored in
 * explicitly (the `nodes` set) — nothing is picked by a filter at runtime; running, waiting, paused,
 * finished and archived are all derived readings (of the graph, the claims, the walked path and the
 * explicit pause bit), never stored.
 */
interface CycleRecord {
  id: string;
  title: string;
  /** The nodes it holds right now (its claims). */
  holding: CycleHolding[];
  /** Every step walked. */
  path: CyclePathStep[];
  created_at: SecondsTimestamp;
  updated_at: SecondsTimestamp;
  /**
   * The subgraph this line colors in: the ids of the nodes it may schedule. Explicit ownership is
   * the one path to execution — a node no line colors in is `unassigned` and never auto-runs.
   * Present only when non-empty; exclusive: an unfinished node belongs to at most one line.
   */
  nodes?: string[];
  /** The explicit pause bit; lands only when paused. A paused line claims and opens nothing new. */
  paused?: true;
  /** The policy layer the line declares itself. */
  policies?: CyclePolicies;
}
/** Issue severity: P0 is the heaviest (one P0 outweighs eight P3s). */
type IssueSeverity = 'P0' | 'P1' | 'P2' | 'P3';
/** The disposal decision: fix it here / handle it outside / not decided yet. */
type IssueDecision = 'autofix' | 'external' | 'unknown';
/** Where it came from: found by a scan / registered by hand / debt a working session reported along the way. */
type IssueSource = 'scan' | 'manual' | 'conduct';
/** Issue status: open → acknowledged → resolving → resolved; or rejected, not to be fixed. */
type IssueStatus = 'open' | 'acknowledged' | 'resolving' | 'resolved' | 'rejected';
/** An issue record (a value of the `issues` table in issues.json). */
interface IssueRecord {
  id: string;
  severity: IssueSeverity;
  module: string;
  title: string;
  decision: IssueDecision;
  source: IssueSource;
  status: IssueStatus;
  discovered: MicroTimestamp;
  updated_at: MicroTimestamp;
  /** How many times it has been hit by a scan; 1 the first time. */
  check_count: number;
  files: string[];
  functions: string[];
  description: string;
  suggestion: string;
  /** A one-line reason the registrar gave; may be null. */
  reason: string | null;
  /** Where the fix plan lives; may be null. */
  plan_path: string | null;
}
/** The whole issues.json document. */
interface IssueLedger {
  version: 1;
  issues: Record<string, IssueRecord>;
}
/** A handoff ticket (signals/<cycle>/<node>.json): the verdict sheet one step of work hands back, these six keys only. */
interface HandoffRecord {
  cycle: string;
  node: string;
  status: NodeResult;
  summary: string;
  outputs: Record<string, unknown>;
  timestamp: SecondsTimestamp;
}
/** The host that opens sessions (e.g. `'dsh'`, `'antigravity'`). */
type SessionHost = string;
/** One entry of a session file: which session, which host opened it, when (null when unknown, no timestamp is made up). */
interface SessionNoteEntry {
  session: string;
  /**
   * The host that opened this session (e.g. `'dsh'`, `'antigravity'`). Legacy entries without a
   * valid non-empty host read as `'dsh'`.
   */
  host: SessionHost;
  at: SecondsTimestamp | null;
  /** Marks where the value came from when it was taken over from an older field. */
  source?: string;
}
/** A session file (meta/sessions/<node id>.json): which session gave birth to this node, which sessions ran it. */
interface SessionNoteRecord {
  v: 1;
  discussion: SessionNoteEntry[];
  run: SessionNoteEntry[];
}
/**
 * Settings: reading and writing along one resolution chain — the same set of knobs is written on the
 * narrower layer and resolved by the chain into the value in use. The layers, narrowest first;
 * narrow overrides wide, whoever states it first wins:
 *
 *     node      `<root>/.superworker/nodes/<id>/config.json`   one node's own round
 *     cycle     the `policies` slot of the line record         one work line
 *     project   `<root>/.superworker/config.json`              travels with the project (init lands the starter preset's fields there)
 *     global    `<home>/.superworker/config.json`              travels with this machine (nobody generates it for you)
 *     builtin   the `default` of the knob list                 where it lands when nobody said anything
 *
 * The four verbs divide the work: `set` / `unset` land on exactly one layer **named by the caller** —
 * there is no default layer, because a hidden default is the easiest way to change a setting in the
 * wrong place; naming none, naming two, a line / node id that does not exist, or a layer the knob does
 * not accept is refused on the spot (nothing is created for the caller; that refusal names the layers
 * the knob does accept). `get` / `list` read the chain from the widest layer inward, stopping at the
 * layer the caller named (`at`) — the two wide layers when nothing was named — and hand back
 * `{ value, source }`: `source` says which layer the value in force came from, and `builtin` says
 * nobody on the chain stated anything. A `{ node }` read resolves its id the way a write does
 * (`node_not_found` off the graph) and is placed on the one line holding that node — no holder skips
 * the line layer, and a record putting one node in two lines' hands is refused by name instead of
 * guessed past; a node on the graph with no settings file of its own is no error, that layer states
 * nothing and the reading goes on below it. Every verb takes an optional directory to work in; it has
 * to hold a `.superworker` of its own and is never guessed upward to a wider directory — a fork-mode
 * node's worktree carries no `.superworker` (the records stay out of every repository), so the agent
 * there is told the directory is not a superworker project instead of being handed the main tree's
 * settings. A relative path is resolved against the process's current directory.
 *
 * There are only five kinds: `number` (a positive numeric value), `integer` (a positive integer),
 * `count` (a non-negative whole number, or the single word `unlimited` for "no bound at all"), `word`
 * (a word from a vocabulary), `switch` (on / off). The read side and the write side go through the
 * same gate (`parseConfigValue`, then the knob's `parseKnobValue`), so the boundary of a kind is
 * written once: number / integer take positive values only (a layer file carrying 0 or a negative is
 * skipped exactly as `set` refuses it); `count` is the one kind that takes 0 — the stated 0 is a
 * value in force ("this many, and that is none"), never the alias of an absence, while `unset` stays
 * the way a layer says nothing, so a count's 0, `unlimited` and unset are three different answers;
 * for a non-switch kind writing `off` is refused just like any word outside the vocabulary — taking a
 * layer off is the job of `unset`. A knob may raise its own floor above the kind's 0 (`floor` on its
 * cell); the knob gate applies it wherever the kind gate runs, and a count with no floor carries the
 * kind's three answers unchanged.
 *
 * Which layers each knob accepts is stated in its own cell: a built-in setting governs the whole
 * project or the whole machine, so it takes only the project / global layers; a knob a plugin declares
 * is read along the whole chain, taking all four layers by default, and a declaration that narrows it
 * is followed. `set` / `unset` refuse a layer the knob does not take, naming the layers it does take,
 * and `get` refuses the same way; `list` has no key to refuse, so it shows the chain up to the named
 * layer — a knob that does not take that layer is shown from the layer below it. The line record's own
 * policy keys (`when_shelved` / `model`) ride in its `policies` slot and are written by
 * `ledger.cycles.setPolicy`; `parallel` takes both wide layers as well, so the chain answers it and no
 * fold sees it. This module does not know them.
 *
 * Defaults: every setting the engine declares carries one — a literal, or a function of the project
 * root when the answer is worked out per project (the worktree mode follows whether the project has a
 * `.git`). A core declaration that carries none, or carries a `null`, is refused the moment the list
 * is merged, naming the setting, so no core reading runs into "not configured": the factory value is
 * always there and its source is `builtin`. A plugin declaration is not put through that gate, but
 * `null` in its cells is the spelling for "no factory value" and stays a reading; a declared default
 * that is not of its own kind is a broken cell — the cell does not enter the list, the knob reads as
 * unknown, and the whole plugin it belongs to takes no part until the cell is fixed (doctor names the
 * plugin and the knob). A malformed declaration never stops a settings verb or a dispatch: the read
 * side keeps answering for every knob that can be honoured.
 *
 * Only two kinds of thing stop a reading: the caller's pointer — a layer the knob does not accept, or
 * a line / node id that is not on the record — and a layer file that cannot be read or parsed.
 * Everything else about the files is silent, because none of it changes a reading: an unknown name (a
 * plugin was removed, a key was renamed), a known name sitting in a layer that does not take it, and
 * a value that is not of its kind are all skipped — the value that counts is the next layer's, or the
 * declaration's default. The write side is where those mistakes are caught: `set` refuses the wrong
 * layer, the unknown name and the value of the wrong kind, so a file carrying one of them was edited
 * by hand.
 *
 * Writing the line layer goes through the `policies` slot of the line's record in `state.json` from
 * this one place (`ledger.cycles.setPolicy` goes through the same slot), read and rewritten as a whole
 * document, past the init gate first, holding the record tree's lock throughout. Writing the machine
 * layer is one record file's write under the lock of the record directory it lives in
 * (`<home>/.superworker/meta/ledger.lock`) — the same protocol, its own file, never the project
 * tree's.
 */
/**
 * One host's bound model selection, keyed by the host that owns it: `{ dsh: "zhipu/glm-5.3-flash",
 * antigravity: { model: "hydrogen", effort: "high" } }`.
 *
 * A route is a name only the host that serves it can read — DSH spells one `provider/model`, another
 * harness spells one its own way — so a single route cannot stand for "the model of this project":
 * inheriting one blanket value across hosts hands a harness a word it cannot resolve. The key is the
 * host, and the value is that host's own **bound selection**: the route plus, where one is stated,
 * the thinking effort bound to it (`ModelSelectionEntry`). The binding is the rule — an effort never
 * lands without the model it belongs to — so a narrower layer restating a host's model without an
 * effort *is* the statement "this model, at its own default effort": the wider layer's effort is
 * never carried onto the newly named model, because silently moving a strong (expensive) effort onto
 * a different model is exactly the bill the binding exists to prevent. An entry without an effort,
 * and an older record's bare route string, read the same way: the model, at its default. A host
 * with no key here reads as "this host's own default (model and effort)", the only answer one host
 * may give about another.
 */
type ConfigRouteMap = Readonly<ModelRouteMap>;
/**
 * A setting value: word, number, true/false, or a host-keyed route map (the one `routes` kind).
 *
 * A route map is one cell of one layer, but it does not travel the chain as a whole: the `routes` kind
 * reads per host, so the value in force is the layers' maps laid one on another with the narrower
 * layer winning **for each host separately** (`chainValues`). One layer naming the host it cares about
 * therefore never silences a wider layer's answer for the hosts it did not mention — which is the
 * whole point of keying by host: a harness's route is that harness's business, and stating one is not
 * a statement about the rest.
 */
type ConfigValue = string | number | boolean | ConfigRouteMap;
/**
 * The layer one verb works on, named explicitly by the caller: one layer at a time, and there is no
 * default layer. `project` is the project root's own file, `global` is this machine's, `cycle` is one
 * line's own layer (it rides on the line record) and `node` is one node's own file.
 */
type ConfigLayer = {
  readonly project: true;
} | {
  readonly global: true;
} | {
  readonly cycle: string;
} | {
  readonly node: string;
};
/**
 * The reading of one setting: the value in force, and the layer it came from.
 *
 * `source` is spelled in the value's own shape. A scalar value's source is one layer word, because a
 * scalar cell is one statement. A host-keyed cell (`routes`) is several statements that can come from
 * several layers at once — a line stating its own harness's route while the project keeps the other
 * harness's — so its source is a map keyed the same way the value is, and `sources` carries it.
 *
 * `sources` is present exactly for a `routes` cell that states at least one host, and absent for every
 * scalar. It is absent for a legacy bare-word cell too: that shape names no host, so there is no key
 * to put a layer under (the one host it resolves for is the one reading the record, `routeForHostOf`).
 */
interface ConfigReading {
  readonly value: ConfigValue | null;
  /**
   * The layer the cell's value in force came from. For a host-keyed cell this is the narrowest layer
   * that stated anything about it — a true statement about the cell, not about any one host; ask
   * `sources` for "why is this host on that route".
   */
  readonly source: ConfigSource;
  /** A host-keyed cell's layer per host, spelled like the value it describes. Absent for a scalar. */
  readonly sources?: Readonly<Record<string, ConfigSource>>;
}
/**
 * The config namespace: reading and writing along one settings chain, these seven verbs. Each takes
 * an optional directory to work in (the handle's project root when left out).
 */
interface ConfigNamespace {
  /** Read one setting up to the named layer (the two wide layers when no layer is named); the value and its source. */
  get(key: string, at?: ConfigLayer, dir?: string): Promise<ConfigReading>;
  /** Write one setting onto exactly the named layer. */
  set(key: string, value: ConfigValue, at: ConfigLayer, dir?: string): Promise<void>;
  /** Take one setting off exactly the named layer, so the next layer shows through. */
  unset(key: string, at: ConfigLayer, dir?: string): Promise<void>;
  /**
   * Lay one host's selection onto exactly the named layer's `routes` cell, keeping the other hosts'
   * entries: the layer's own cell is read, that one key is laid on and the cell is written back —
   * read, merge and write inside the same lock `set` holds, so two calls each naming one host queue
   * behind one another and both entries land. The route is the older bare spelling (the model at
   * its default effort) or the bound entry object carrying its effort; a cell that states nothing
   * (or a legacy bare word) merges over an empty map, and a knob that takes no map is refused at
   * the door.
   */
  setRoute(key: string, host: string, route: string | ModelSelectionEntry, at: ConfigLayer, dir?: string): Promise<void>;
  /**
   * Take one host's entry off exactly the named layer's `routes` cell, keeping the others, under the
   * same lock `unset` holds. When the last entry goes the cell itself comes off the layer (an empty
   * map on disk is a hand edit with no meaning to honour), and a cell that stated nothing lands
   * there as well — taking one host's entry off an absent cell reads the same as taking the cell off.
   */
  unsetRoute(key: string, host: string, at: ConfigLayer, dir?: string): Promise<void>;
  /** Every setting with the value in force and its source, up to the named layer. */
  list(at?: ConfigLayer, dir?: string): Promise<Record<string, ConfigReading>>;
  /**
   * The names the settings verbs accept here, sorted. No layer named: the knob list in force narrowed
   * to the names that take one of the two wide layers, which is what a `get` / `set` / `unset` answer
   * is about on the wide layers (the project pane's vocabulary). A layer named: every knob that layer
   * takes — naming `--cycle <id>` widens `key` to the line's own policies, which no wide layer carries.
   * A name narrowed to the machine layer alone is on the wide list too: refusing it here would leave a
   * knob doctor lists and `list` prints with no word able to name it. A caller printing the vocabulary
   * prints these names.
   */
  keys(at?: ConfigLayer, dir?: string): Promise<string[]>;
  /**
   * The names the write verbs (`set` / `unset`) accept at the named layer (project layer when
   * omitted), sorted: every knob whose declared layers include that single target layer.
   */
  writableKeys(at?: ConfigLayer, dir?: string): Promise<string[]>;
}
/**
 * The kind of a value: numeric / integer / count / word / switch / routes, six and no others.
 *
 * `routes` is the one kind whose value is a table rather than a scalar: a host-keyed route map, for
 * the knobs that name a model. It is a kind of its own rather than six `word` knobs or a free-form
 * object because the *shape* is the rule the engine enforces — a host name keying one opaque route —
 * while which routes exist is the serving host's business and is never judged here.
 */
type ConfigKind = 'number' | 'integer' | 'count' | 'word' | 'switch' | 'routes';
/** The layer names on the resolution chain, narrowest first. */
type ConfigLayerName = 'node' | 'cycle' | 'project' | 'global';
/** The source layer of one reading; `builtin` is the declaration's default, where it lands when nobody on the chain said anything. */
type ConfigSource = ConfigLayerName | 'builtin';
/** A factory value that is worked out per project rather than written down (the worktree mode follows the project). */
type ConfigDefault = ConfigValue | ((root: string) => ConfigValue);
/** One knob-list cell: kind, factory default, the vocabulary of a word, which layers it accepts, a one-line description. */
interface KnobSpec {
  readonly kind: ConfigKind;
  /**
   * The factory value in force when nobody on the chain states anything: a literal, or a function of the
   * project root for a value worked out per project. A declaration that leaves the key out is refused
   * when the list is merged, and so is one stating `null` — a default is required and may not be null,
   * except in the two shapes of absence that are a reading rather than a gap: a knob that takes no wide
   * layer (no wide reader exists, so `null` never reaches one), and a free-word knob (no vocabulary to
   * fall back into, so "no word" is a real answer on every layer it takes). The line's model route is
   * the second shape today: unset everywhere, the call and the host's own default decide. A default that
   * is not of its own kind is a broken cell wherever it comes from: it keeps out of the merged list, so
   * the knob reads as unknown and doctor names the plugin and the knob.
   */
  readonly default: ConfigValue | ConfigDefault | null;
  /** The vocabulary of a word; absent means any word is taken. */
  readonly values?: readonly string[];
  /**
   * The smallest whole number a count takes, stated by the knob's own cell; absent keeps the kind's
   * own floor of 0. The knob gate (`parseKnobValue`) applies it wherever the kind gate runs — write
   * side, layer reading, defaults — so a stated value below the floor is refused on a write exactly
   * as it is skipped on a read, the way a value outside the kind is. Only a count carries one (a
   * floor on another kind is a declaration problem), and it is a whole number 1 and up when stated.
   */
  readonly floor?: number;
  /** Which layers this knob accepts; absent takes all four (the reading of a plugin knob). */
  readonly layers?: readonly ConfigLayerName[];
  readonly summary: string;
}
/** The settings the core itself reads. Vocabulary and defaults are in the table below. The line policies live here too: a line policy is a knob the line layer takes, and `config set --cycle` is their door. */
export declare const BUILTIN_KNOBS: Readonly<Record<string, KnobSpec>>;
/** The merge point of the knob list: the core built-ins plus the plugin declarations. A built-in name keeps its own cell and declarations are appended after it. */
export declare function knobSpecs(declared?: Readonly<Record<string, KnobSpec>>): Record<string, KnobSpec>;
/** Which layers a knob accepts: what its cell declares is followed, otherwise all four are taken. */
export declare function acceptedLayers(spec: KnobSpec): readonly ConfigLayerName[];
type PreflightSeverity = 'ok' | 'warn' | 'block';
interface HostPreflightCheck {
  readonly check: string;
  readonly severity: PreflightSeverity;
  readonly summary: string;
  readonly remediation?: string;
}
interface HostPreflightInput {
  readonly host: string;
  readonly workspaceRoot: string;
  readonly models: readonly string[];
  /**
   * The bound selections behind `models` — the model with the thinking effort bound to it, when one
   * is — deduped in first-seen order. Absent means no node of this group states a bound effort; a
   * probe that judges efforts against its host's catalog reads them here, and one that only knows
   * models keeps reading `models` and never sees a change.
   */
  readonly selections?: readonly {
    readonly model: string;
    readonly effort?: string;
  }[];
  readonly nodeIds: readonly string[];
  /**
   * The nodes of this group that resolve no bound selection for their own host — the names a host
   * that requires an explicit model must refuse one by one. The list is kept per node on purpose:
   * a count of nodes against a count of models cannot say *which* node is missing its route, and
   * a group of two nodes with one model configured is one refusal (the unconfigured node, named),
   * not a pass.
   */
  readonly unselected: readonly string[];
}
type HostPreflightProbe = (input: HostPreflightInput) => Promise<readonly HostPreflightCheck[]>;
interface CyclePreflightHostReport {
  readonly host: string;
  readonly nodes: readonly string[];
  readonly models: readonly string[];
  readonly checks: readonly HostPreflightCheck[];
}
interface CyclePreflightReport {
  readonly cycle: string;
  readonly ok: boolean;
  readonly status: PreflightSeverity;
  readonly workspaceRoot: string;
  readonly hosts: readonly CyclePreflightHostReport[];
}
interface CyclePreflightOptions {
  readonly homeDir?: string;
  readonly drivingHost?: string;
  readonly preflightHost?: HostPreflightProbe;
  /**
   * The host model catalog seam, when the caller holds one: asked once per host, it answers the
   * `/models` reading (or `null` when that host has no catalog here). Wired, a configured thinking
   * effort is judged against the catalog — a model that names its `efforts` list and does not
   * include the configured one is a `warn` check naming both. Unwired, or answered without the
   * catalog, the effort list, or the model itself, nothing is judged: the lenient reading that
   * never turns a missing catalog into a false alarm.
   */
  readonly modelsCatalog?: (host: string) => Promise<HostModelsReading | null>;
  readonly pluginsDir?: string;
  readonly disabledPlugins?: readonly string[];
  readonly declaredKnobs?: Readonly<Record<string, KnobSpec>>;
  /** The driving executor's declaration that it can fork a review session. */
  readonly forkCapable?: boolean;
}
/**
 * The git capability: the shape lives here, the implementation lives outside.
 *
 * The engine itself starts no process (a hard boundary, pinned by `tests/guard.test.ts`),
 * so git can only be handed in by the caller. Only types are given here, no default
 * implementation — a default implementation would amount to the engine starting a process
 * itself; a fake built in here would amount to letting the caller skip checks without knowing it.
 *
 * Engine entries drive git only through this injected runner: `ledger.init` and `ledger.register` ask it
 * for facts and let it write the two `merge.superworker.*` keys, and `conductor.doctor` reads those keys back. The
 * parallel mode's worktree and branch are still made and removed by hand, and no engine entry performs a
 * repository action; the shape stays as the seam a caller injects git through.
 *
 * The reading:
 *
 * - `cwd` is required and is always the tree the caller named (a question about one tree cannot
 *   be asked inside another);
 * - `stdout` / `stderr` are both strings, decoded as UTF-8 (undecodable bytes fold into the
 *   replacement character; the Windows console code page must not turn into an exception);
 * - **a non-zero exit is not an exception**: "not a repository" and "no such branch" are both
 *   answers, the caller branches on `code` itself;
 * - no timeout, no shell: one call is one `git <args>`.
 */
/** The answer of one git call: the exit code plus the two output streams; it carries nothing else. */
interface GitResult {
  /** The exit code; 0 is success, non-zero is an answer just the same, not thrown. */
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}
/** Run one `git <args>` in the given directory. The implementation is injected from outside (real git in tests). */
interface GitRunner {
  run(cwd: string, args: readonly string[]): Promise<GitResult>;
}
/**
 * The names of the two starter presets, in display order (`code` first); the factory default: see
 * `DEFAULT_STARTER_PRESET`.
 */
export declare const STARTER_PRESET_NAMES: readonly ['code', 'general'];
/** One starter preset's name. */
type StarterPresetName = (typeof STARTER_PRESET_NAMES)[number];
/** The starter preset a new workspace gets when nobody named one: the factory default (`general`). */
export declare const DEFAULT_STARTER_PRESET: StarterPresetName;
/** The knob that names the machine's starter preset for new workspaces (`config set starter_preset … --global`). */
export declare const STARTER_PRESET_KNOB = "starter_preset";
/** The preset fields as raw config values (`string | number`), typed here so the table states its own shape. */
type PresetValue = string | number;
/**
 * The two starter presets, verbatim: what `init` lands into a fresh project config, and what the
 * standing compares the project's explicit fields against.
 */
export declare const STARTER_PRESETS: Readonly<Record<StarterPresetName, Readonly<Record<string, PresetValue>>>>;
/**
 * The machine's starter preset for new workspaces: the `starter_preset` word of the machine layer's
 * config (`<home>/.superworker/config.json`), factory default: see `DEFAULT_STARTER_PRESET`. A
 * machine layer that is absent, cannot
 * be read, or does not parse states nothing here — the factory default answers — because the callers
 * of this read (`init` above all) must not refuse over the machine layer's own state.
 */
export declare function globalStarterPreset(homeDir?: string): Promise<StarterPresetName>;
/**
 * Read the machine's effective starter fields from `<home>/.superworker/config.json`.
 * Starts from the named `starter_preset` (or factory `general`), overlays any valid explicit
 * global starter fields (`code`, `node_review_rounds`, `worktree_mode`),
 * and omits `worktree_mode` when `code === 'on'` and `worktree_mode` is not explicitly pinned.
 */
export declare function effectiveGlobalStarterFields(homeDir?: string): Promise<Record<string, PresetValue>>;
/** The standing of one project's starter preset against the machine's own: the facts a host reads, plus the names behind them. */
interface StarterPresetStanding {
  /** The starter preset the machine's effective global starter fields match, or `null` when customized. */
  readonly globalPreset: StarterPresetName | null;
  /** The machine's effective starter fields that new workspaces inherit on `init`. */
  readonly globalFields: Readonly<Record<string, PresetValue>>;
  /** The starter preset whose whole field table this project's config states exactly; null when it states none. */
  readonly projectPreset: StarterPresetName | null;
  /** The project's explicit preset fields differ from the current global starter fields — a field the project does not state differs too. */
  readonly differsFromGlobal: boolean;
  /** The project config carries no explicit `code` setting: no key, or a value the switch kind does not take (`on` / `off` are the two). */
  readonly missingCode: boolean;
  /**
   * The project config file is there, but no object document could be taken from it (unparsable bytes,
   * JSON that is not an object, or a read that failed). The file states nothing, so every other fact of
   * this standing is a guess over it — a reader that would act on one (a migration hint, a one-click
   * write) asks this fact first and stays out of a file it cannot read.
   */
  readonly configUnreadable: boolean;
  /**
   * Whether the no-explicit-`code` hint applies to this standing: `missingCode` judged against
   * `configUnreadable`, in its one place. "No explicit code" is a guess over a file nobody could
   * take a document from, so a hint over it would name writes that cannot land — both hint writers
   * read this one field (`doctor.presetChecks`, `config describe`), and the state cannot present
   * two faces.
   */
  readonly hintApplies: boolean;
}
/** The options of `starterPresetStanding`: where the machine layer's home is (tests shut it into a temporary directory). */
interface StarterPresetStandingOptions {
  readonly homeDir?: string;
}
/**
 * The read-only standing of one project: the global starter preset in force, the preset this
 * project's config states (if either), and the facts a host acts on — the project's explicit preset
 * fields differing from that global starter fields, the project config lacking an explicit `code` setting
 * (the legacy shape, the one the migration hint names), and whether the config file is there but
 * unreadable (the state over which no hint is honest). Nothing is written; a project config that is
 * absent, unreadable, or not an object reads as one stating nothing.
 */
export declare function starterPresetStanding(root: string, options?: StarterPresetStandingOptions): Promise<StarterPresetStanding>;
/**
 * How the project repository's `info/exclude` line reads this time. A reading only ever says what
 * this run saw and did, so a failure after git answered has a reading of its own rather than
 * borrowing the one that says git could not be asked.
 */
type ExcludeReading =
/** The line is in place (written now, or already there). */
'written' |
/** Nothing was looked at or written: no git was handed in, git would not answer, or it would not say where the file or this project is. */
'skipped-not-a-checkout' |
/** The checkout and the file were found, and reading or writing it failed; `warnings` names the file and the failure, and nothing was written. */
'failed';
/** How the merge driver's two keys read this time. */
type MergeDriverReading =
/** The two keys were written now: there was no registration, or the one there did not answer this machine. */
'written' |
/** A registration this machine really answers was already there and was left exactly as it was. */
'kept' |
/** No writable git config (no runner, not a checkout, or git refused). */
'skipped-no-config';
/** One environment table as a reader hands it in: this process's own, or one a caller injected (tests, a host scanner reading another env). */
type EnvLike = {
  readonly [name: string]: string | undefined;
};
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
export declare const RECORD_DIR_NAME = ".superworker";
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
export declare function projectRootOf(named: string | undefined, start: string): string;
export declare const SIGNALS_DIR_NAME = "signals";
/** Every location of one record tree. `root` is the project root open received, kept as it is. */
interface RecordPaths {
  readonly root: string;
  readonly recordDir: string;
  readonly stateJson: string;
  readonly ideasJson: string;
  readonly issuesJson: string;
  /** Project-layer settings: `<record>/config.json` (init lands the starter preset's fields there). */
  readonly configJson: string;
  readonly signalsDir: string;
  readonly nodesDir: string;
  /**
   * Every worktree of the parallel mode hangs here: `<record>/worktrees/<short id>/`, where the short id
   * is the node uuid's first eight characters and the exit branch is `sw/<short id>`. Creating the
   * checkout and its branch, and removing both, is git's own job, driven by hand.
   */
  readonly worktreesDir: string;
  readonly metaDir: string;
  readonly sessionsDir: string;
  readonly relayFaultsDir: string;
  readonly pluginEventsDir: string;
}
/** The location of the machine-layer model routing roster: `<home>/.superworker/roster.json`. */
export declare function globalRosterPath(homeDir?: string): string;
/**
 * The unified local host-door directory: `<home>/.superworker/doors/`. Every host writes its own
 * door file here (`<host>-<pid>.json`), so discovery scans one directory instead of knowing each
 * host's private location. The dedicated `SW_DOORS_DIR` switch wins over everything; otherwise the
 * explicit home option wins over `SUPERWORKER_HOME_DIR`, and this machine's user home is the default.
 * Both switches are read through the one switch reader in `env.ts`; an injected `env` (a caller that
 * scans another environment, tests above all) answers the same two switches off the table handed in —
 * the one spelling of this location, with or without an injected env.
 */
export declare function globalDoorsDir(homeDir?: string, env?: EnvLike): string;
/** One host's own unified door file: `<doors>/<host>-<pid>.json`. */
export declare function globalDoorPath(host: string, pid: number, homeDir?: string): string;
/**
 * The legacy DSH door directory under one DSH home: `<dshHome>/superworker/doors/` — the one spelling
 * both directions of the mirror read. The `hosts` word scans it for the per-process door records a
 * DSH host's older half publishes there, and that half's inbound door writes its own `<pid>.json`
 * into the same directory; a drift on either side would strand the other's doors. Only the DSH home
 * itself is resolved per side — the reader takes the DSH_HOME a caller's env names, else the
 * `<home>/.dsh` default, while the writer pins this process's own home — the directory shape under
 * it is the shared part.
 */
export declare function legacyDshDoorsDir(dshHome: string): string;
/**
 * The Antigravity sidecar's discovery files under a home, in probe order: the hosted `plugin_data`
 * location first, then the legacy/standalone plugin `data/` one. The one spelling both readers of
 * the contract share — the `hosts` word scans them for a live sidecar's discovery record, and this
 * repo's own Antigravity dispatcher probes the same two before it falls to the hub road. Only the
 * home is resolved per side (the scan takes the env a caller injected, the dispatcher takes its
 * deps' homedir), and each reader keeps its own explicit-file override: the two files themselves
 * are the shared part.
 */
export declare function sidecarDiscoveryPaths(home: string): string[];
/**
 * The record tree's own locations as one read: the directory spellings, plus the two file builders a
 * caller prints (a refusal naming the ticket it expected, a dispatch naming the prompt it wrote). A
 * caller that has to print a location asks here instead of spelling `.superworker` itself — the layout stays in
 * this file.
 */
interface RecordLocations {
  readonly paths: RecordPaths;
  /** One handoff ticket: `<record>/signals/<line>/<node>.json`. */
  signal(cycleId: string, nodeId: string): string;
  /** One dispatch's prompt: `<record>/meta/launch/<line>/<node>/prompt.txt`. */
  launchPrompt(cycleId: string, nodeId: string): string;
}
interface LedgerInitOptions {
  /**
   * Besides the default action, reset `.superworker/config.json` to the way a fresh init lands it —
   * the starter preset's fields — clearing what a person wrote: use it sparingly. The layout files
   * are rewritten from the constants whenever they differ by default; force does not govern them.
   */
  readonly force?: boolean;
  /**
   * Whether `.superworker` should have a repository of its own: one `git init --quiet` in the record
   * directory, run through the injected runner, when it has none yet. The default is yes, and an
   * existing one is never touched.
   */
  readonly ownRepo?: boolean;
  /** The git capability; without it the git-side attachments are skipped and named in `warnings`. */
  readonly git?: GitRunner;
  /**
   * The starter preset a fresh (or force-reset) `config.json` carries: its fields land
   * explicitly, so the project is decoupled from the global starter preset from birth. Absent, the
   * machine's own setting answers (`starter_preset`, factory default: see `DEFAULT_STARTER_PRESET`).
   * An existing `config.json` is never overwritten.
   */
  readonly preset?: StarterPresetName;
  /** The home of the machine layer, where the global starter preset setting is read from when `preset` names none. */
  readonly homeDir?: string;
}
interface LedgerRegisterOptions {
  /** The git capability; without it registration is skipped silently (the same reading as "not a checkout"). */
  readonly git?: GitRunner;
}
/**
 * How `.superworker`'s own repository reads this time. Four readings: what was there, and whether this run
 * was the one that gave it.
 */
type OwnRepoReading =
/** No `.superworker/.git` was there, one was asked for, and `git init --quiet` created it now. */
'created' |
/** `.superworker/.git` is there. The engine created nothing this time and removes nothing. */
'present' |
/** No `.superworker/.git`, and one was not asked for: plain files, on purpose. */
'skipped' |
/** No `.superworker/.git`, one was asked for, and no git was handed in: `git init .superworker` stays the person's move. */
'skipped-no-git';
/**
 * How the starter preset landed this time: which preset was in force, and whether it landed at all.
 * `written` — the run landed `config.json` (absent, or under `force`). `kept` — `config.json` was
 * already there; the landing never touches an existing project config, whatever the machine's starter
 * preset names now.
 */
interface InitPresetReading {
  readonly name: StarterPresetName | 'custom';
  readonly applied: 'written' | 'kept';
}
/** What `init` hands back: what it did, and what it could not do and why. */
interface InitReport {
  /** The layout files this run really wrote (a file whose bytes already match is left alone). */
  written: string[];
  ownRepo: OwnRepoReading;
  exclude: ExcludeReading;
  mergeDriver: MergeDriverReading;
  /** The command `merge.superworker.driver` holds after this run — written now, or the registration that was kept; null when nothing could be registered. */
  mergeDriverCommand: string | null;
  /** The starter preset in force for this run, and whether its fields landed into `config.json`. */
  preset: InitPresetReading;
  /** One sentence per attachment that did not happen: what was not done, why, and what `.superworker` is like without it. */
  warnings: string[];
}
/**
 * `migrate`: the one act that moves a workspace's records from the old record directory to
 * `.superworker/`. A move is generation-labelled — judged against the writer that laid the records
 * down, never guessed from the files; `0.1.0` is the one generation this engine knows.
 *
 * - **The refusals are not spelled here.** `migrationPreconditions` is the one reading of "may this
 *   workspace's records move", shared with `doctor`, so the two words cannot disagree about a
 *   workspace. `absent` is the quiet answer — a migrated workspace runs again as empty work — and
 *   the other five throw, each sentence pointing at an agent rather than at a hand edit.
 * - **The rename is the bottom line, the rest are attachments.** The directory moves first, in one
 *   atomic step; every step after works on the new location, and a step that does not happen is one
 *   sentence of `warnings` — the same shape `init` reports in, and never a rollback.
 * - **The attachments reuse the writers `init` uses.** The exclude line goes through the same strict
 *   reader and line splicer (a file this engine cannot re-encode is not rewritten); the record
 *   directory's own `.gitattributes` is brought to the current constant bytes; the driver is
 *   re-registered in the absolute form; the machine layer's settings are **copied**, never moved (an
 *   install that has not moved yet keeps answering), and a settings file already at the new home is
 *   kept, because it is newer than anything migration may add.
 * - **A record another module owns is handed to that module, never written from here.** The issue
 *   pool's `plan_path` values follow the directory, but the pool belongs to the issue plugin: the
 *   migration reads no byte of it and writes none, it hands the two directory names to the pool's own
 *   writer (the `poolPlanPaths` seam), which repoints them under its own lock
 *   (`<record>/meta/issues.lock`) and reports the two counts back.
 * - **The migrated tree is a record tree like any other once it has moved.** The steps that write
 *   into it run under its own record lock, the same protocol every engine writer holds; the rename
 *   itself runs before that lock exists to hold. One operation never holds two locks: every step
 *   that acts on another record runs after this tree's lock is released, in sequence.
 */
/** One generation this engine can move: the word a person types, and the one line about what a workspace of that generation holds. */
interface KnownGeneration {
  readonly id: string;
  readonly label: string;
}
/** What one hand-over of the issue pool's plan paths read and did. */
interface PlanPathHandoverReading {
  /** How many `plan_path` values still named the old record directory when the pool's own writer was asked. */
  readonly pending: number;
  /** How many of those the pool's writer repointed under its own lock. */
  readonly rewritten: number;
}
/**
 * The issue pool's `plan_path` step, handed in by the layer that owns that record.
 *
 * The pool belongs to the issue plugin (`rules.md`, the ownership rule), whose writer holds
 * `<record>/meta/issues.lock` — so the migration never reads nor writes `issues.json`: it hands over
 * the two record-directory names, and the implementor counts the values still naming the old one and
 * repoints them in the pool's own byte contract, under that lock. The two numbers come back to be
 * reported; a throw is one warning sentence, never a failed migration.
 */
type PlanPathHandover = (change: {
  readonly from: string;
  readonly to: string;
}) => Promise<PlanPathHandoverReading>;
interface LedgerMigrateOptions {
  /** The git capability; without it the two git-side attachments are skipped and named in `warnings`. */
  readonly git?: GitRunner;
  /** The machine layer's home; absent, it resolves the way every home does (`paths.globalHomeDir`). */
  readonly homeDir?: string;
  /**
   * The issue pool's own writer (`PlanPathHandover`). Not handed in — a caller that does not hold the
   * pool, such as a test or another embedder — the pool is not looked at, and the report says so in
   * `warnings` instead of reading `issues.json` behind its owner's back.
   */
  readonly poolPlanPaths?: PlanPathHandover;
}
type MigrationExcludeReading =
/** The old line is out and the new one is in place (written now, or already there). */
'written' |
/** Nothing was moved, so no line was looked at. */
'skipped' |
/** No git to ask, not a checkout, or git would not say where the file or this project is. */
'skipped-not-a-checkout' |
/** The file was found and could not be rewritten; `warnings` names the file and the failure. */
'failed';
type MigrationGitAttributesReading =
/** The bytes differ from the current constant body, and the current body was written. */
'rewritten' |
/** The file already carries the current bytes, so nothing was written. */
'unchanged' |
/** Nothing was moved, so the file was not looked at. */
'skipped' |
/** The file could not be rewritten; `warnings` names why, and the old attribute may still be in force. */
'failed';
/**
 * How the merge driver's re-registration read this time. `kept` is not among the readings: a
 * migration writes the registration, because the registration a 0.1.x machine holds answers the old
 * attribute's name and is exactly what this step replaces.
 */
type MigrationDriverReading =
/** The two keys were written now. */
'written' |
/** Nothing was moved, so no registration was written. */
'skipped' |
/** No writable git config (no runner, or git refused); `warnings` names it. */
'skipped-no-config';
type MigrationMachineLayerReading =
/** The source was there, the target was not, and the copy landed. */
'copied' |
/** A settings file is already at the new home; the old copy was left alone. */
'skipped-target-present' |
/** The old machine layer held no settings file; there is nothing this machine carried to copy. */
'skipped-no-source' |
/** Nothing was moved, so the machine layer was not looked at. */
'skipped' |
/** The copy failed; the old machine layer is untouched, and `warnings` names why. */
'failed';
/** What `migrate` hands back — the same shape `init` reports in. */
interface MigrationReport {
  /** The generation this run acted on; empty when the call named none and nothing was done. */
  generation: string;
  /** Whether the records moved. False: the call named no generation, or the workspace has nothing left to move. */
  moved: boolean;
  /** The generations this engine moves, handed back for the call that named none. */
  known?: readonly KnownGeneration[];
  /** The directory the records moved out of; present only when `moved`. */
  from?: string;
  /** The directory the records answer under now; present only when `moved`. */
  to?: string;
  exclude: MigrationExcludeReading;
  gitattributes: MigrationGitAttributesReading;
  mergeDriver: MigrationDriverReading;
  /** The command `merge.superworker.driver` holds after this run; null when it could not be written. */
  mergeDriverCommand: string | null;
  machineLayer: MigrationMachineLayerReading;
  /**
   * How many `plan_path` values in the issue pool still named the old record directory when the pool's
   * own writer was asked; 0 when there were none, or when no pool writer was handed in.
   */
  planPathsPending: number;
  /** How many of those the pool's own writer repointed under its own lock (`meta/issues.lock`); 0 the same way. */
  planPathsRewritten: number;
  /** One sentence per attachment that did not happen: what was not done, why, and what the workspace is like without it. */
  warnings: string[];
}
/**
 * The temp sweep (the piece `clean-temp` runs): list or delete each node's process-artifact
 * directory `nodes/<id>/temp/`.
 *
 * One place is swept, and only this one: the nodes dir of the record tree handed in. The worktrees
 * area (`<record>/worktrees/`) is not entered, because nothing under it is provably ours: a checkout of
 * a fork-mode node carries a copy of `.superworker/` as of the fork, but no `temp/` cell of ours —
 * `temp/` is kept out of the repository by the record dir's own `.gitignore` — and
 * a directory name is user data, not a provenance record.
 *
 * Only this one cell is touched: spec, reports, run doc, session notes and the rest of the tree
 * stay as they are. Nodes a line holds (`holding` in `state.json`) are skipped unless `force` — raw
 * output there may be being written at this moment. A `state.json` that will not read — bytes that
 * are not JSON, or a document whose top level is not an object — refuses the whole thing and touches
 * no temp: reading it as "no one holds anything" and going ahead is the worst kind of silent error.
 * That gate is not judged here: it is the one reading's (`readStateLedger`), so this sweep and every
 * other reader meet the same answer.
 */
/** The options of `cleanTemp`. */
interface CleanTempOptions {
  /** Scan only this node: the full id or a prefix of it (the word's `--node`). */
  readonly node?: string;
  /** Really delete (the word's `--yes`); by default it only lists, touching not one byte. */
  readonly remove?: boolean;
  /** Clean the nodes a line holds (`holding` in `state.json`) too (the word's `--force`). */
  readonly force?: boolean;
}
/** The `temp/` directory reading of one node: whose it is, and how big. */
interface CleanTempEntry {
  /** The name in the listing: the node id. */
  readonly name: string;
  readonly node: string;
  /** The absolute location of `temp/`. */
  readonly dir: string;
  /** The number of files in the directory (recursive). */
  readonly files: number;
  /** The byte sum of those files. */
  readonly bytes: number;
}
/** The reading of `cleanTemp`. */
interface CleanTempReport {
  /** The directories that would be deleted (listing) or were deleted (`remove`), in node name order. */
  readonly targets: readonly CleanTempEntry[];
  /** The directories a line holds and this round skipped (they are gone from here once `force` is given). */
  readonly running: readonly CleanTempEntry[];
  /** The directories really deleted (only filled under `remove`). */
  readonly removed: readonly CleanTempEntry[];
}
/** What registering a node takes: the title is required, the rest has defaults. */
interface DagAddInput {
  title: string;
  mode?: NodeMode;
  weight?: NodeWeight;
  /**
   * The plugin that puts this node on the graph (its identity: the folder name, or the dedupe
   * identity the offer handed in). Lands in the record as `inserted_by`, and it is what dedupe
   * reads — one inserted node per identity stays live at a time. Never spelled by a person.
   */
  inserted_by?: string;
  /** Dependencies declared right at node creation (node ids). */
  depends_on?: string[];
}
/**
 * One row of a batch registration: the same cells as a single add, plus a `ref` this batch's own
 * `depends_on` may name instead of the id the engine generates.
 */
interface DagAddManyRow {
  /** A name for this row inside the batch: unique among the rows, and never an id already on the graph. */
  ref?: string;
  title: string;
  mode?: NodeMode;
  weight?: NodeWeight;
  /** Dependency ids, or refs of other rows of this batch. */
  depends_on?: string[];
  /** Node-layer configuration values to write to `.superworker/nodes/<id>/config.json`. */
  config?: Readonly<Record<string, ConfigValue>>;
}
/**
 * What a batch registration takes beside its rows: the line the whole batch is born into. Coloring is
 * not a row's cell — one batch names one line, the way one `add` names one line — so a batch cannot
 * scatter itself across lines, and a single `dag add --from-file --cycle` call is not a per-row option.
 */
interface DagAddManyOptions {
  /** The line to color the whole batch into (its `nodes` subgraph), after the graph write lands. */
  cycle?: string;
}
/**
 * What one split did, as the engine read it: the node that left the graph, the batch that took its
 * place, and the wiring across the seam — which rows are the subgraph's entries (they inherit the old
 * node's upstreams) and which are its exits (they take over its downstreams), plus the lines whose
 * subgraph now colors the batch in.
 */
interface DagSplitReading {
  /** The node that left the graph (its full id). */
  replaced: string;
  /** What it was called: the receipt says which node went away. */
  replaced_title: string;
  /** The nodes that took its place, in row order: the added record, its id, and the row's `ref` when it carried one. */
  nodes: Array<AddedNode & {
    ref?: string;
  }>;
  /** The rows that wait on no other row of the batch (their internal in-degree is 0): each inherited the old node's upstreams. */
  entries: string[];
  /** The rows nothing else in the batch waits on (their internal out-degree is 0): each took over the old node's downstreams. */
  exits: string[];
  /** The upstream ids the entries inherited, in the old record's order. */
  upstream: string[];
  /** The dependent ids the exits took over, in the node table's order. */
  downstream: string[];
  /** The lines whose subgraph now colors the batch in, instead of the old node (empty when no line colored it in). */
  cycles: string[];
}
/** Change one node: whichever key is given is the key that changes. */
interface DagUpdateInput {
  title?: string;
  mode?: NodeMode;
  /** Writing standard takes the weight key off (a missing key means standard). */
  weight?: NodeWeight;
}
interface DagRemoveOptions {
  /** Force the removal even when other nodes depend on it (the dependency edges are torn down with it). */
  force?: boolean;
}
interface DagListFilter {
  status?: NodeStatus[];
  /** Ready ones only (the node itself is todo and every dependency is completed). */
  ready?: boolean;
  limit?: number;
}
interface DagSearchOptions {
  /** Search only nodes that are not finished. */
  activeOnly?: boolean;
  limit?: number;
  /**
   * The deep tier: every candidate's `spec.md` body is read (through the one spelling `paths`
   * holds) and matched too. Without it the search is the default tier — titles only, matched in
   * memory, and no file under the node directories is opened.
   */
  verbose?: boolean;
}
/** A list row: the skeleton fields are all there; scores are given only on runnable nodes, blocked and completed ones have none. */
interface NodeSummary {
  id: string;
  title: string;
  status: NodeStatus;
  mode: NodeMode;
  /** The node itself is todo and every dependency is completed. */
  ready: boolean;
  /** Lands only on an unfinished node no line colors in and no line holds: it waits to be taken in (`cycle add <cycle> <node…>` / `dag add --cycle`). */
  unassigned?: true;
  weight?: NodeWeight;
  urgency_level?: number;
  importance_score?: number;
}
/** One upstream / downstream entry of context: depth starts at 1. */
interface NodeContextEntry {
  id: string;
  title: string;
  status: string;
  depth: number;
}
/** The transitive closure of one node's upstream and downstream. */
interface NodeContext {
  id: string;
  title: string;
  status: NodeStatus;
  upstream: NodeContextEntry[];
  downstream: NodeContextEntry[];
}
/** One row a search hit: the node's own cells, from the title that matched. */
interface DagSearchHit {
  id: string;
  title: string;
  status: NodeStatus;
  ready: boolean;
  /**
   * Deep tier only: which cell matched — the title, or the node's `spec.md` body. The default
   * tier carries no such cell: a hit there is a title hit by definition.
   */
  match?: 'title' | 'spec';
  /** Deep tier only, a body hit: a short excerpt around the match — never the whole spec. */
  snippet?: string;
}
/** The check one validation problem fails, carried as its own field: a reader groups by it instead of parsing the sentence, so rewording a problem cannot move it into another check's group. */
type DagValidationCheck = 'no_cycles' | 'no_dangling' | 'no_duplicate_edges';
/** One problem of a validation: the check it fails (`kind` — the field a reader groups by), and the sentence that says it (`text` — display only, the wording may move). */
interface DagValidationProblem {
  kind: DagValidationCheck;
  text: string;
}
interface DagValidationReport {
  ok: boolean;
  total: number;
  status_counts: Record<string, number>;
  /** One entry per problem (cycle paths, dangling references, duplicate edges): grouped by `kind`, printed from `text`. */
  problems: DagValidationProblem[];
  /** The isolated nodes found (ids of nodes with no `dependencies` and no dependents, in on-disk order).
   *  Isolated nodes are only named, not marked red: the verdict of `ok` still covers only cycles / dangling / duplicate edges. */
  isolated?: string[];
}
/** A registered node: the on-disk record plus an `id`. The on-disk record does not carry its own id (it
 *  is the key of the ideas.json node table), but add is the only verb where the engine generates an id,
 *  and without handing it back the caller cannot reach any following verb. */
type AddedNode = NodeRecord & {
  id: string;
};
interface DagInfoOptions {
  /** Read the extended fields too: the two timestamps and the status of every edge's other end. */
  verbose?: boolean;
}
/**
 * One end of a dependency edge in the node detail: the node's id and title, and — under `verbose` —
 * the word its own record carries. A dependency the graph no longer holds reads `(unknown)` for both;
 * a dependent that names no status reads the empty string (the two defaults the read side has).
 */
interface DagInfoEdge {
  id: string;
  title: string;
  status?: NodeStatus | '(unknown)' | '';
}
/**
 * The node detail: everything one node's record says, plus what only the graph can answer — who it
 * waits on and who waits on it, whether it is ready, where it stands in the ordering, and the two
 * session lists only this machine holds.
 *
 * Key order is the read side's own and is fixed: id, title, status, mode, depends_on,
 * depended_by, ready, urgency_level, importance_score, then the optional cells in this order —
 * weight (only light), created_at / updated_at (only under `verbose`), sessions (only when a note
 * has something in it), completed_at, approved_at (each only when its moment was written).
 */
interface DagInfo {
  id: string;
  title: string;
  status: NodeStatus;
  mode: NodeMode;
  depends_on: DagInfoEdge[];
  depended_by: DagInfoEdge[];
  ready: boolean;
  /** The urgency reading, worked out on the unfinished graph; a shelved node does not rank and reads 0. */
  urgency_level: number;
  /** The importance reading, worked out the same way; a shelved node reads 0 too. */
  importance_score: number;
  /** Lands only for light; standard does not write this key. */
  weight?: NodeWeight;
  created_at?: MicroTimestamp;
  updated_at?: MicroTimestamp;
  /** Both lists of this node's session file; the key is absent when both are empty. */
  sessions?: {
    discussion: SessionNoteEntry[];
    run: SessionNoteEntry[];
  };
  completed_at?: MicroTimestamp;
  approved_at?: MicroTimestamp;
  /** Lands only on an unfinished node no line colors in and no line holds (the same reading `list` marks). */
  unassigned?: true;
}
/** The graph namespace: reading and writing nodes and edges, these seventeen verbs. */
interface DagNamespace {
  add(input: DagAddInput): Promise<AddedNode>;
  /**
   * Register a batch of nodes as one graph write: the rows may name one another by `ref`, and a bad
   * row, an unknown dependency or a cycle refuses the whole batch, writing not one byte. Naming a line
   * (`options.cycle`) colors the whole batch into its subgraph, after the graph write, under the same
   * lock; a line that is not on the account refuses the batch before anything lands.
   */
  addMany(rows: readonly DagAddManyRow[], options?: DagAddManyOptions): Promise<Array<AddedNode & {
    ref?: string;
  }>>;
  /**
   * Replace one node that has not started yet with a whole subgraph — the batch takes `addMany`'s rows
   * (the same cells, the same bad-row refusals, the same `ref` / `depends_on` vocabulary). The rows no
   * other row depends on inherit every upstream the old node had; the rows nothing depends on take over
   * every downstream; the rows land with the old node's status (todo / shelved), the old node leaves the
   * graph in the same write, and the lines that colored it in color the batch in instead. A node that
   * has started (delivered, held, or already walked) is refused with `node_started` and not one byte is
   * written.
   */
  split(id: string, rows: readonly DagAddManyRow[]): Promise<DagSplitReading>;
  remove(id: string, options?: DagRemoveOptions): Promise<void>;
  update(id: string, patch: DagUpdateInput): Promise<NodeRecord>;
  /**
   * Add dependency edges (id depends on dependsOn); the edge is checked for cycles itself and refused
   * on one. An array is one batch, one write: every dependency is resolved first, and all or none of
   * them land.
   */
  link(id: string, dependsOn: string | readonly string[]): Promise<void>;
  /** Take one dependency edge off. */
  unlink(id: string, dependency: string): Promise<void>;
  /** Change the status; landing completed writes completed_at, leaving completed takes it off. */
  setStatus(id: string, status: NodeStatus): Promise<NodeRecord>;
  /** Record a person's approval of this delivery; the timestamp defaults to now and only counts after the completion timestamp. */
  approve(id: string, at?: MicroTimestamp): Promise<NodeRecord>;
  /** Put a shelved node back to todo. */
  revive(id: string): Promise<NodeRecord>;
  /** Read one node's record; null when it is not on the graph. */
  get(id: string): Promise<NodeRecord | null>;
  /** Read the full node table in one snapshot. */
  snapshot(): Promise<Readonly<Record<string, NodeRecord>>>;
  /** Read one node's detail: the record, both directions of its edges, readiness, the two readings and the session lists. */
  info(id: string, options?: DagInfoOptions): Promise<DagInfo>;
  /** Read the transitive closure of one node's upstream and downstream. */
  context(id: string): Promise<NodeContext>;
  /** Search titles by regex; the deep tier (`verbose`) reads each candidate's spec.md body too. */
  search(query: string, options?: DagSearchOptions): Promise<DagSearchHit[]>;
  list(filter?: DagListFilter): Promise<NodeSummary[]>;
  /** The location path of one node's spec.md. */
  specPath(id: string): Promise<string>;
  /** Validate the whole graph: cycles, dangling references, duplicate edges and isolated nodes (isolated ones are only named, not marked red). */
  validate(): Promise<DagValidationReport>;
}
/** Set up a line: the id is required; no key beyond what was stated lands on the record. */
interface CycleCreateInput {
  id: string;
  title?: string;
}
/** Set up a line and color and pin its opening nodes: the nodes are the line's first subgraph, the ready ones are pinned up to `parallel`. */
interface CycleStartInput extends CycleCreateInput {
  /** The node ids (or unique prefixes) to color into this line at birth. Required: a start pins. */
  nodes: string | readonly string[];
  /** How many nodes this line claims at once; absent leaves the slot unset and the chain answers (project layer, machine layer, factory 1). */
  parallel?: number;
}
/** One policy value: word / integer / number / switch / host-keyed route map; null takes this entry off and drops back to the next layer. */
type CyclePolicyValue = string | number | boolean | ConfigRouteMap | null;
/** The effective policy set of one line (the current values, as read). */
type CyclePolicySet = Record<string, string | number | boolean | ConfigRouteMap>;
/** Settle one step of a line: hand back the verdict and the line records this step in path. */
interface CycleCloseInput {
  node: string;
  result: NodeResult;
  summary?: string;
  outputs?: Record<string, unknown>;
}
/** One step a line walked, as the standing reading hands it back (both moments spelled out). */
interface CycleStandingStep {
  result: NodeResult;
  started_at: SecondsTimestamp | null;
  ended_at: SecondsTimestamp | null;
}
/** The ticket on disk for one (line, node), as the standing reading hands it back. */
interface CycleStandingSignal {
  status: string;
  summary: string;
  outputs: Record<string, unknown> | null;
}
/** One node's standing in one line: held now, walked before, or nothing; plus the ticket on disk. */
interface CycleStanding {
  cycle: string;
  node: string;
  standing: 'holding' | 'walked' | 'nothing';
  /** The claim's moment; present only while holding. */
  since?: SecondsTimestamp | null;
  /** The most recent walked step naming this node; present only after a walk. */
  step?: CycleStandingStep;
  signal: CycleStandingSignal | null;
}
/**
 * Which line holds one node now: every line that claims it, the lines that already walked it, and
 * every line on the record (what a "nobody holds it" sentence names).
 */
interface CycleHolder {
  /** Every line holding it: two lines side by side can both claim one node. */
  readonly holders: readonly CycleRecord[];
  /** The lines whose `path` already walked it. */
  readonly closedOn: readonly CycleRecord[];
  /** Every line on this record. */
  readonly lines: readonly CycleRecord[];
}
/** The cycles namespace: setting up, coloring, running and settling one work line, these sixteen verbs. */
interface CyclesNamespace {
  create(input: CycleCreateInput): Promise<CycleRecord>;
  start(input: CycleStartInput): Promise<CycleRecord>;
  /**
   * Remove one or more unstarted lines from `state.json` (batch all-or-nothing under one lock):
   * refuses if any target is holding a node, has walked any step (`path` non-empty), or is `archived`.
   * Any colored-but-unstarted nodes return to `unassigned`; `current` is cleared if it pointed to a
   * removed line; sidecar directories (`signals/<id>/`, `meta/launch/<id>/`, `meta/routes/<id>.json`)
   * are cleaned after the ledger write; removed ids may be reused.
   */
  remove(ids: string | readonly string[]): Promise<CycleRecord[]>;
  rename(id: string, title: string): Promise<CycleRecord>;
  /**
   * Color nodes into one line's subgraph (the word `cycle add`): explicit ownership, exclusive per
   * unfinished node. Coloring unfinished work into an archived line is the explicit un-archive.
   */
  attach(id: string, nodes: string | readonly string[]): Promise<CycleRecord>;
  /** Put one line on pause: the explicit bit that stops it claiming and opening anything new. Idempotent. */
  pause(id: string): Promise<CycleRecord>;
  /** Take one line off pause. Idempotent. */
  resume(id: string): Promise<CycleRecord>;
  /** Write one policy of a line's own and hand back the whole effective set. */
  setPolicy(id: string, key: string, value: CyclePolicyValue): Promise<CyclePolicySet>;
  list(): Promise<CycleRecord[]>;
  /** The line an unnamed call lands on: the explicit pointer (`current`) first, the single line holding nodes underneath. */
  current(): Promise<CycleRecord | null>;
  show(id: string): Promise<CycleRecord>;
  /** Which line holds one node now: the claim read in one place, for whoever has to say it in words. */
  holder(node: string): Promise<CycleHolder>;
  /** One line's effective policy set: the defaults this line's picks read, then whatever it states. */
  policies(id: string): Promise<CyclePolicySet>;
  /** One node's standing in this line: held now / walked before / nothing, plus the ticket on disk. */
  standing(id: string, node: string): Promise<CycleStanding>;
  /** Claim one node — or a batch of them — onto this line's roster: one write, and all or none of it. */
  hold(id: string, nodes: string | readonly string[]): Promise<CycleRecord>;
  /** Settle one step: the verdict goes into path, and the claim is laid down with it. */
  close(id: string, input: CycleCloseInput): Promise<CycleRecord>;
  /** Pick a line that did not run to the end back up and run it again; `drop` also clears the claim, which is what a dead session needs, and `summary` is the sentence the new pending ticket carries. */
  retry(id: string, node?: string, options?: {
    drop?: boolean;
    summary?: string;
  }): Promise<CycleRecord>;
}
/** The record directory (`.superworker/`) namespace: init, register, migrate, and the graph and cycles sub-spaces. */
interface LedgerNamespace {
  /**
   * Set up the `.superworker/` record directory for a project and hand back what it did: the layout files
   * (always), plus the three best-effort attachments — a repository of `.superworker`'s own, the project
   * repository's `info/exclude` line, the merge driver's two git config keys — each missing one
   * named in `warnings` rather than thrown. A record directory the project's git tracks is the one
   * refusal, thrown before a byte lands.
   */
  init(options?: LedgerInitOptions): Promise<InitReport>;
  /**
   * Write the merge driver into this project's git config (the `[merge "superworker"]` section), unless a
   * registration this machine already answers is there — that one is kept as it is. Hands back the
   * command now in force, or null when nothing was registered (no runner, or not a git checkout).
   */
  register(options?: LedgerRegisterOptions): Promise<string | null>;
  /**
   * Move this workspace's records from the old record directory into `.superworker/`, one generation at
   * a time (`0.1.0` is the one known). The refusals are `migrationPreconditions`' — `absent` is the
   * quiet empty-work answer, the other five throw — and the report names what moved and what was
   * skipped, in the shape `init` reports in.
   */
  migrate(generation?: string, options?: LedgerMigrateOptions): Promise<MigrationReport>;
  /** List (or, with `remove`, delete) every node's `temp/` directory: one sweep, whole directories only. */
  cleanTemp(options?: CleanTempOptions): Promise<CleanTempReport>;
  readonly dag: DagNamespace;
  readonly cycles: CyclesNamespace;
}
/**
 * The check-up's record and git face: whether `init`'s layout is all there, whether the graph holds
 * (no cycles, no dangling references), whether the nodes a line holds are still on the graph, and
 * whether the merge driver's two keys are in this project's git config.
 *
 * This face is not part of pushing a line along, and it does not belong to the plugin platform
 * either: it reads the records and git's own config, and every cell is a reading handed back as a
 * `DoctorCheck`. The conductor only assembles the whole report and keeps the plugin face and the
 * timing gates; the criteria here are this module's own.
 */
interface DoctorCheck {
  name: string;
  ok: boolean;
  detail?: string;
}
interface DoctorReport {
  ok: boolean;
  checks: DoctorCheck[];
}
/**
 * Per-node latest background relay fault: one ephemeral machine-local file under
 * `<record>/meta/relay-faults/<node>.json` that records why the last automated handoff or recovery
 * failed, without appending history or bloating `ideas.json` / `state.json`. This module keeps the
 * record's shape and its parse; the disk protocol — lock, read → count+1 → atomic write, fast-path
 * clear, skip-corrupted enumeration — is the slot store's one reading (`slot-store.ts`).
 */
interface RelayFaultRecord {
  readonly v: 1;
  readonly node: string;
  readonly cycle: string;
  readonly code: string;
  readonly detail?: string;
  readonly source: string;
  readonly host?: string;
  readonly count: number;
  readonly at: SecondsTimestamp;
}
interface RelayFaultInput {
  readonly node: string;
  readonly cycle: string;
  readonly code: string;
  /**
   * The failure's account, as the caller has it. The writer flattens this to one line (every
   * newline and control/whitespace run becomes one space) and hard-truncates it, so a stack or
   * a page of prose can never ride into the slot — whoever calls, one shape lands.
   */
  readonly detail?: string;
  readonly source: string;
  readonly host?: string;
}
/** The hard ceiling of one relay-fault `detail` line: beyond this the account is cut, not kept. */
export declare const RELAY_FAULT_DETAIL_LIMIT = 240;
/**
 * The one shape a `detail` lands in: flattened to a single line — every newline, control
 * character or whitespace run collapsed to one space — then hard-truncated to the limit.
 */
export declare function flattenRelayFaultDetail(detail: string): string;
/**
 * Overwrite the node's single relay-fault slot with the latest failure, incrementing `count`.
 * The ledger lock, the counter read and the atomic landing are the slot store's one protocol.
 */
export declare function recordRelayFault(projectRoot: string, input: RelayFaultInput): Promise<RelayFaultRecord>;
/**
 * Wash out the node's relay-fault slot once a dispatch succeeds or the node settles. Fast-paths
 * when no fault file exists so normal dispatches take no ledger lock; the removal is the slot
 * store's clear (the foundation's `unlinkWithRetry` under the ledger lock).
 */
export declare function clearRelayFault(projectRoot: string, nodeId: string): Promise<void>;
/**
 * Read every valid relay-fault file under `<record>/meta/relay-faults/`, keyed by node id.
 * Missing directories or corrupted individual files are skipped silently.
 */
export declare function readRelayFaults(projectRoot: string): Promise<Record<string, RelayFaultRecord>>;
/**
 * The plan's vocabulary: the questions planning is asked and the action bags it answers with.
 *
 * These types live here rather than in `conductor.ts` because the producers are the planner
 * (`planNext`) and the preparation (`prepareDispatch`), and a type's home is where its producer is —
 * a type-only import back into `conductor` would close a module cycle around the namespace that
 * collects both halves. `conductor` re-exports every name here, so the package's export surface does
 * not move.
 */
/** Which line and which node to answer about; by default the line currently in service is read. */
interface ConductorTarget {
  cycle?: string;
  node?: string;
}
/**
 * One query of `next`: which line, and the closing rehearsal.
 *
 * - `cycle` — the line to read; without a name the one active line is taken.
 * - `after` — the closing rehearsal: name the node whose work is already handed back (the ticket is on
 *   disk) and ask "settling on it, where would this line go". Nothing is written on this path: the
 *   rehearsal is a reading of the criteria the settle itself uses, and the settle is `conductor.settle`.
 *
 * There is no "execute it on the way" mode here: this action reads the records and hands back what the
 * next step is, and the action that carries a step out is `conductor.advance` (or `dispatch`).
 */
interface NextQuery extends ConductorTarget {
  after?: string;
}
/**
 * The next step: a plan that can be read and explained and is not executed.
 *
 * The literals of the action bag and their key order are fixed (the output of `plan --json`), and
 * the byte-for-byte comparison rests on exactly that; the six actions each take one word:
 *
 * - `dispatch` — the node is pinned and the prompt's location is named too: hand this step to the executor.
 * - `open_node` — the line holds no node, and the one (or ones) the ranking picked should be pinned down.
 * - `stop_pipeline` — nothing left to do / someone called a stop / this line is not in service: close out and
 *   explain how it ended.
 * - `wait` — the time has not come yet: read `note` (and `close_with`), never poll.
 * - `ask_user` — the state cannot explain itself and a person has to be asked.
 * - `no_cycle` — there is no line yet: opening one is a person's intent.
 *
 * An action carries no command for the caller to run: mechanical steps belong to the write side
 * (`conductor.dispatch` / `conductor.close`), and the plan only calls the "not settled yet" of it `settling`.
 */
type NextPlan = DispatchPlan | OpenNodePlan | StopPlan | WaitPlan | AskPlan | NoCyclePlan;
/** The latest background relay fault carried on any plan that names a node, when one is recorded. */
interface RelayFaultCarrier {
  last_relay_fault?: RelayFaultRecord;
}
/** One node's cell in one dispatch. */
interface PlanNodeEntry {
  node_id: string;
  node_title: string;
  mode: NodeMode;
  /** Where this node's prompt lands (`<record>/meta/launch/<line>/<node>/prompt.txt`). */
  prompt: string;
  /** The one line to write into that file. */
  prompt_text: string;
}
/** Dispatch: the node and the prompt are both ready, hand it to the executor. */
interface DispatchPlan extends RelayFaultCarrier {
  action: 'dispatch';
  cycle: string;
  node_id: string;
  node_title: string;
  nodes: PlanNodeEntry[];
  mode: NodeMode;
  prompt: string;
  prompt_text: string;
  steps: string[];
}
/** Pinning: claim the nodes the ranking picked (this step still carries mechanical steps, which is what `settling` speaks of). */
interface OpenNodePlan extends RelayFaultCarrier {
  action: 'open_node';
  cycle: string;
  node_id: string;
  node_title: string;
  nodes?: string[];
  note: string;
  follow?: {
    action: 'dispatch';
    cycle: string;
    node_id: string;
    node_title: string;
  };
  settling?: true;
}
/** One loose end handed to a person when it stops: which node was shelved, and how to put it back. */
interface PlanAttention {
  kind: 'node_shelved';
  cycle: string;
  node_id: string;
  node_title: string;
  hint: string;
}
/** Stop: nothing left to do, or someone called a stop. The reason is in `reason`. */
interface StopPlan extends RelayFaultCarrier {
  action: 'stop_pipeline';
  cycle: string;
  node_id: string | null;
  reason: string;
  note: string;
  attention: PlanAttention[];
  settling?: true;
}
/** Wait: the ticket has no verdict yet, the session is still running, the ticket is still pending — read `note`, do not poll. */
interface WaitPlan extends RelayFaultCarrier {
  action: 'wait';
  cycle: string;
  node_id?: string;
  /** The one command that settles this node (given when `wait` lands in the cell "the ticket is in, the node is not settled yet"). */
  close_with?: string;
  note: string;
}
/** Ask a person: the state cannot explain itself. */
interface AskPlan extends RelayFaultCarrier {
  action: 'ask_user';
  cycle: null;
  question: string;
  requested?: string;
  candidates?: string[];
  known_cycles?: string[];
  hint?: string;
}
/** No line yet: opening one comes from a person's intent, and the plan does not invent one for them. */
interface NoCyclePlan extends RelayFaultCarrier {
  action: 'no_cycle';
  cycle: null;
  note: string;
  known_cycles: string[];
}
interface JsonBytesOptions {
  /** Sort keys deeply (compared by code point). */
  readonly sortKeys?: boolean;
}
/** The reading of one record: present, or missing. Unparsable throws `RecordError`, see the module head. */
type JsonRead = {
  readonly kind: 'present';
  readonly value: unknown;
  /** The on-disk literal of every top-level JSON number, handed back only under the `numberLiterals` option (the integer reading of disk uses it to tell `4` from `4.0`). */
  readonly numberLiterals?: Readonly<Record<string, string>>;
} | {
  readonly kind: 'missing';
};
interface RecordLockOptions {
  /** The limit for waiting on the lock (milliseconds); `LEDGER_LOCK_TIMEOUT_MS` by default. */
  readonly timeoutMs?: number;
  /**
   * The lock's name inside the timeout sentence (`the <label> lock <path> stayed busy …`); the
   * record tree's own lock says `ledger`. A record owned outside the record tree names its own
   * lock through the plugin base's `withLock`, so the sentence says whose lock stayed busy —
   * the code (`lock_timeout`) and the path stay the contract either way.
   */
  readonly label?: string;
}
/** One group of a listing: the word the group's rows share, and the cells of each row. */
interface ListingGroup {
  /**
   * The heading the group's rows share (a status word): it is printed once, followed by the row
   * count. Empty leaves the heading out — a ranked shortlist has no one word its rows share, and a
   * heading invented for it would only push the ranking down a line.
   */
  readonly header: string;
  /** One cell list per row: empty cells drop, the rest are joined by two spaces under the header. */
  readonly rows: readonly (readonly string[])[];
}
/**
 * The one copy of a plugin command surface's **mechanics**: split a line into flags and positional
 * arguments (long and short spellings, attached values, closed sets, `--`), check the positional
 * count, render the usage page from the same tables, fold old verb spellings, answer the help
 * requests, and route the writing verbs through the record's own lock. The **words** — which flags
 * and verbs exist, what each verb does, which lock is the record's own — stay with the plugin that
 * owns the record; the plugin hands its tables to `createVerbSurface` and runs the surface's `main`
 * as its command entry point.
 *
 * The reading of the tokens themselves — where a line's flags stop (`--`), what a flag spelling is
 * (`--limit=5` → `--limit`, the value inline), and that a negative number is a value — is the core
 * parser's own, imported from `words/argparse.ts` rather than written a second time, so a plugin's
 * line and the core's line cannot disagree about what one token is. What is this layer's own is the
 * shape built on that reading: the short-spelling fold (`-n5` / `-n=5`), the closed flag table, the
 * positional count.
 *
 * A refusal about how the line was written (an unknown verb, a flag the verb does not take, the
 * wrong positional count, a required flag the line left out, a value outside a closed set) is a
 * `UsageError`: it carries `code: 2` —
 * the same code the core's own parser answers a refused line with — and answers with the usage
 * page. Any other failure is about the record rather than the line and carries no code.
 */
/** The kinds one flag can take: a switch (`flag`), one value, one integer, or a list of values. */
type VerbFlagKind = 'flag' | 'value' | 'int' | 'list';
/** One flag cell: long spelling, optional short spelling, how it takes a value, and the closed set of values. */
interface VerbFlagCell {
  readonly long: string;
  readonly short?: string;
  readonly kind: VerbFlagKind;
  readonly choices?: readonly string[];
}
/** The positional shape of one verb: how many arguments it takes, and which option carries them in its own rows. */
interface VerbPositional {
  readonly min: number;
  readonly max: number;
  /** The option whose rows carry the positional arguments themselves (`--from-file`); a line taking it needs none. */
  readonly suppliedBy?: string;
  /**
   * The placeholder word this verb's usage row spells for its positional arguments. It is the
   * plugin's own word — this layer carries none of its own — and a verb that takes positional
   * arguments without one is an assembly mistake.
   */
  readonly label?: string;
}
/** One verb's option table: which flags it knows, which of them the line must give, and its positional shape. */
interface VerbSpec {
  readonly options: readonly string[];
  /** The flags the verb cannot run without: a line that leaves one out is refused at parse time, before any verb — writing or not — runs. */
  readonly required?: readonly string[];
  readonly positional: VerbPositional;
}
/** One parsed line: the flags it named and the positional arguments left over. */
interface ParsedVerbArgs {
  readonly options: Record<string, unknown>;
  readonly positional: string[];
}
/** One verb's runner: the parsed line and the plugin context the host handed in. */
type VerbRunner<C> = (parsed: ParsedVerbArgs, ctx: C) => unknown | Promise<unknown>;
/**
 * The plugin's own half of a command surface: its word, its usage head, its flags, verbs, aliases
 * and runners, and — for the verbs that write the record — its own lock entry (which lock file is
 * the record's own is the record owner's knowledge, not this layer's).
 */
interface VerbSurfaceTables<C> {
  /** The command word (`issue`): it names the help request inside refusal sentences. */
  readonly name: string;
  /** The head of the usage page (`usage: issue <verb> [options]`), and of every usage error's sentence. */
  readonly head: string;
  /** The flags the surface knows, keyed by their plain name. */
  readonly flags: Readonly<Record<string, VerbFlagCell>>;
  /** One entry per verb: its flags and its positional shape. The usage page is rendered from this table. */
  readonly specs: Readonly<Record<string, VerbSpec>>;
  /** Old spellings that route to their canonical verb (`by_module` → `by-module`); the help page names them on the row they route to. */
  readonly aliases?: Readonly<Record<string, string>>;
  /** One runner per verb. */
  readonly runners: Readonly<Record<string, VerbRunner<C>>>;
  /** The verbs whose "read → change → write" runs exclusively; each goes through `withWrite`. */
  readonly writingVerbs?: readonly string[];
  /** The record's own lock, held through one writing verb's run; required when `writingVerbs` is given. */
  readonly withWrite?: (ctx: C, body: () => Promise<unknown>) => Promise<unknown>;
  /**
   * The lines between the head and the verb rows on the usage page (what the record is and where it
   * lives). A word whose page names the record's own landing hands a **renderer** here instead of
   * lines: it is called at every render with the context the surface is serving, so the page follows
   * the project the current line acts on rather than the first one a long-lived process happened to
   * see. (The surface itself is assembled once per tables — see `createVerbSurface` — so lines frozen
   * at assembly time would bake that first project in.)
   */
  readonly blurb?: readonly string[] | ((ctx: C) => readonly string[]);
  /**
   * The checks one writing verb's line passes on its own content, run after the line is parsed and
   * **before** that verb's lock is taken. They are the plugin's own reading of what a whole line
   * must carry (an `add` that names no sentence); a check throws whatever the word answers that
   * with. Nothing is read from or written to the record before them, so a line they refuse leaves
   * no trace on disk — the lock's directory included: a lock taken for a refused verb would create
   * `.superworker/meta/`, and that directory alone flips an unmigrated workspace's `migrate` from
   * `ready` to `both-present`. Keyed by verb: a writing verb with no entry is left to its runner,
   * inside the lock.
   */
  readonly lineChecks?: Readonly<Record<string, (parsed: ParsedVerbArgs, ctx: C) => void>>;
  /**
   * The context one parsed line runs under. The default is the one the caller handed in. A word
   * whose line can name another project rewrites it here — after the line is parsed and **before**
   * the writing lock is taken, so the lock lands on the record this line acts on rather than on the
   * one its caller happened to stand in.
   */
  readonly contextOf?: (parsed: ParsedVerbArgs, ctx: C) => C;
  /**
   * The line ending of this word's text product — its usage page and the sentences it answers. The
   * default is the platform's (`jsonio.ts`), which is what a word whose text a person reads on this
   * machine follows; a word whose answers are LF on every platform declares `'\n'` here instead —
   * the platform default would bend them CRLF on Windows.
   */
  readonly eol?: string;
  /**
   * Whether a refusal puts the usage head in front of its sentence (`<head>`, a blank line, the
   * sentence) — the default. `false` leaves the sentence standing alone: `new
   * UsageError(sentence).message` is the sentence, and the whole page when the sentence is the
   * page. Both are defensible readings; the word that owns the refusals declares which.
   */
  readonly refusalHead?: boolean;
  /**
   * What a line that names no verb at all means for this word. `help` (the default) answers the
   * usage page as a success; `refuse` is a usage refusal — `code: 2`, the page as its sentence —
   * which is what a word whose caller reads "no verb named" as a refused line answers. The two are
   * both defensible readings of the same empty line, so the word that owns it declares which.
   */
  readonly emptyArgv?: 'help' | 'refuse';
}
/** A refusal about how the line was written, not about what the record holds: `code = 2`, answered with the usage page. */
declare class UsageError extends Error {
  /** The one code the plugin-command seam carries for a refused line; every other failure carries none. */
  readonly code = 2;
  constructor(head: string, sentence: string);
}
/** The assembled surface: the entry point a plugin's `main` forwards to, the usage page, the refusal class, and the parser. */
interface VerbSurface<C> {
  /** The command's entry point: the first entry of argv is the verb (a `keep_name: false` declaration has the host take the word off). */
  main(argv: readonly string[], ctx: C): Promise<unknown>;
  /**
   * The usage page: the verbs and their flags, derived from the one table, with old spellings named on
   * the row they route to. A word whose `blurb` is a renderer hands the context the page is to
   * describe; `main` always does, so its help answers follow the project the line in hand acts on.
   */
  usage(ctx?: C): string;
  /** The refusal class of this surface's word, already carrying its usage head: `new UsageError(sentence)` is a refusal about the line, `code: 2`. */
  readonly UsageError: new (sentence: string) => UsageError;
  /** Split one line's rest into flags and positionals; a token the verb does not know is refused on the spot. */
  parseArgs(argv: readonly string[], spec: VerbSpec): ParsedVerbArgs;
  /** This word's own refusal, the head already bound: `usageError(sentence)` is what the surface's parser throws, spelled with the sentence alone. */
  usageError(sentence: string): UsageError;
}
/**
 * The record base a plugin's own layer takes its mechanics from, handed in on the host context
 * (`ctx.base`): the engine's record IO, locking, clock, layout and command-surface mechanics, the
 * plugin's own declaration beside its entry, and — for a plugin whose word acts on the graph or on
 * the lines — the node table and the line table as the engine itself reads them, plus the two
 * machine-local files the acceptance review stands on (the host's capability statement, one line's
 * route-session anchor). Nothing here is reachable by a plugin in any other way: a plugin folder is
 * loaded by path and imports nothing from the engine, so every one of these capabilities travels
 * through the context the host assembles (`src/plugins/context.ts`). A plugin's storage keeps only
 * what belongs to its own record: its landing path under the record directory, its vocabulary, and
 * the read and write of its own fields.
 *
 * The object is stateless — every cell is a plain function over the engine's own modules, and the one
 * memo it keeps (a declaration parsed per file) is a property of a static file, not of a round — so one
 * shared instance serves every context, real or rehearsal, without one round seeing another.
 */
/** The host's statement of what it can do for one dispatch, and where that statement lives (`paths.hostCapabilityPath`). */
interface HostCapability {
  /** The capability file's location (`<record>/meta/host.json`): what a refusal names. */
  readonly path: string;
  /** Whether the host stated a review session can be forked from the routing conversation (`fork: true`). */
  readonly fork: boolean;
}
/** One line's route-session anchor: its location (`paths.routeSessionPath`) and the session id it carries. */
interface RouteSessionReading {
  /** The anchor file's location (`<record>/meta/routes/<line>.json`): what a refusal names. */
  readonly path: string;
  /** The session id on record; null when this machine never recorded one, or the file says nothing usable. */
  readonly session: string | null;
}
/** The capabilities the host context hands a plugin's own record layer and command surface. */
interface PluginBase {
  /** The platform line ending; only text a person reads follows the platform, a record on disk is LF everywhere. */
  readonly EOL: string;
  /**
   * The record directory of one project root (`src/paths.ts`'s one layout): a plugin's own record
   * hangs under it. This cell is the one spelling of that directory — a plugin's own record takes its
   * landing here and names only what comes after, so no plugin folder spells `.superworker` itself.
   */
  recordDir(root: string): string;
  /**
   * One node's own worktree directory (`<record>/worktrees/<short id>`, the parallel mode's area from
   * `src/paths.ts`): the landing the engine's layout owns, with the short spelling cut here
   * (`src/graph.ts`'s `short` is the one width). A caller hands the node id as it has it — a plugin
   * never slices an id to reach a worktree — and `null` when no id is in hand: no id names no area, and
   * the record directory itself must not answer for one. The rest of its own record it names itself:
   * the `worktrees` segment is the layout's, not a plugin's.
   */
  worktreeDir(root: string, nodeId: string | null): string | null;
  /**
   * One project's settings file as it stands (`.superworker/config.json`): the parsed object, or
   * `null` when it is absent, unreadable or not an object. The settings file is hand-edited, so a
   * typo in it must not stop a close — that tolerance is decided here, once, instead of in every
   * plugin that reads its own fine-grained cells out of it.
   */
  projectSettings(root: string): Promise<Record<string, unknown> | null>;
  /** The microsecond-shape timestamp of now (UTC with a literal `Z`), strictly increasing within the process. */
  nowMicro(): string;
  /** The seconds-shape timestamp of now (the shape lines, tickets and session files use). */
  nowSeconds(): string;
  /** The bytes of one record on disk: two-space indent, non-ASCII as it is, LF on every platform, no trailing newline; deep key sort on the option. */
  jsonBytes(value: unknown, options?: JsonBytesOptions): Uint8Array;
  /** Read one record: present or missing; unparsable bytes throw a `RecordError` (`invalid_utf8` / `parse_failure`), never repaired automatically. */
  readJson(path: string, label?: string): Promise<JsonRead>;
  /**
   * One JSON answer as a command hands it back: this platform's line endings, and the one trailing
   * line ending a printed answer ends with. `indent` 2 (the default) is the indented spelling,
   * `indent` 0 the compact fold.
   */
  jsonText(value: unknown, indent?: number): string;
  /** One number as a title or a body writes it: six significant digits, trailing zeros dropped, the fixed spelling wherever it stays readable. */
  numberText(value: number): string;
  /**
   * One listing of records as text: each status group's heading with its row count, then the rows
   * under it, a few cells joined by two spaces. The shape is the engine's one copy (`src/listing.ts`)
   * rather than each plugin's — `dag list` and `issue list` answer the same question, so a reader
   * learns one shape; what a row's cells are stays the record owner's own.
   */
  listing(groups: readonly ListingGroup[]): string;
  /**
   * The node table of the graph at one project root, as the engine reads it: the same reading every
   * graph verb asks (`graph.readNodeTable`), so what a bad document answers and which cells count as
   * nodes are not re-decided here. A plugin whose word acts on the graph takes the table from this
   * cell; it never reads `ideas.json` itself and keeps no tolerance of its own.
   */
  readGraph(root: string): Promise<{
    readonly nodes: Readonly<Record<string, NodeRecord>>;
  }>;
  /**
   * The line table of the ledger at one project root, as the engine reads it: `cycles.readStateLedger`
   * (the one reading of `state.json` — a missing or non-list `cycles` table reads empty, entries that
   * are not line records drop) with every line's roster turned into the canonical `[{id, since}]` shape
   * (`cycles.cycleHoldingOf`). A plugin whose word acts on the lines takes the table from this cell; it
   * never reads `state.json` itself and judges neither the table's shape nor a claim's two on-disk
   * shapes a second time.
   */
  readCycles(root: string): Promise<readonly CycleRecord[]>;
  /**
   * The host's own statement of what it can do for one dispatch (`<record>/meta/host.json`, the landing
   * `paths.hostCapabilityPath` owns): where the file is, and whether it states a session fork is
   * reachable. Absent, unreadable, or any statement other than `fork: true` answers `fork: false` — the
   * tolerance is decided here, once, instead of in every plugin that reads the grounds of a fork.
   */
  hostCapability(root: string): Promise<HostCapability>;
  /**
   * One line's route-session anchor (`<record>/meta/routes/<line>.json`, the landing
   * `paths.routeSessionPath` owns): where it lives and the session id it carries, through the sessions
   * layer's one reader (`sessions.readRouteSession`). An absent file, one that says nothing usable, and
   * a line this machine never routed all read as `session: null` — an absence, never a refusal.
   */
  readRouteSession(root: string, cycleId: string): Promise<RouteSessionReading>;
  /**
   * The declaration beside a plugin's own implementation entry (`plugin.json`, the file name
   * `plugins/scan.ts` owns): the parsed object, read once per process, or `null` when it is absent,
   * unreadable or not an object (that answer keeps no entry, so a declaration installed or repaired
   * between two calls is read again). The caller hands its own module URL (`import.meta.url`), never a
   * path it spelled: "where a plugin's declaration is and what shape it must have" is the engine's
   * reading, so the folders that need their own declared names do not each carry a reader.
   */
  declaration(moduleUrl: string): Promise<PluginDeclaration | null>;
  /** Land a block of bytes onto a path as a whole: a temp file in the target's own directory, fsynced, renamed into place. */
  atomicWrite(path: string, bytes: Uint8Array): Promise<void>;
  /** Land one JSON record: the bytes of `jsonBytes` through the atomic landing. */
  writeJson(path: string, value: unknown, options?: JsonBytesOptions): Promise<void>;
  /**
   * Hold one record lock through one "read → change → write", under the path the caller names:
   * the in-process queue serializes same-path callers, the cross-process mutex is the exclusive
   * creation of an empty file (50 ms probe, 10 s limit), and the timeout throws the decidable
   * `lock_timeout` naming the path. One record, one lock — the record's owner names the path.
   */
  withLock<T>(lockPath: string, body: () => Promise<T>, options?: RecordLockOptions): Promise<T>;
  /** Assemble one command surface from a plugin's own tables: parsing, usage, refusals and writing-verb locking are this engine's one copy. */
  verbSurface<C>(tables: VerbSurfaceTables<C>): VerbSurface<C>;
}
/**
 * The declaration surface and the runtime contract of plugins: the kinds, the timings, the actions, the closed
 * sets of declaration keys, the shape of an offer / gate / command, and the context the host hands to an
 * implementation. The closed sets and vocabularies are fixed cell by cell:
 *
 * - **six kinds and no others** (number / integer / count / word / switch / routes): a declared kind cell may only use these
 *   six, and a seventh would be a change to the core that must not come in with a plugin. `count` is the
 *   grammar of a ceiling a plugin can lift: a whole number 0 and up (0 = "never", a value in force) or
 *   the exact word `unlimited` (no bound), with `unset` — the key off the layer — left as the way a
 *   layer says nothing and the factory default answers. `routes` is the host-keyed route table: a plugin
 *   that names a model carries one map of host to that host's own route, and a factory value of `null`
 *   is its spelling for "no route anywhere" (the chain's hosts are the deployment's answer).
 * - **three timings** (close / dispatch / cycle_drain) and **two actions** (insert / block), the two axes making
 *   one cell: the cells the core really serves are (close, insert), (cycle_drain, insert) and (dispatch, block).
 *   A declaration outside that table is refused as a declaration problem, so every cell the vocabulary accepts
 *   is one a gate really asks about. A plugin with no cell at all — only knobs, or only commands — is a
 *   declaration too: it never acts at a timing, it carries its knobs and words.
 * - **`requires` is the dependency**: a declaration naming parent plugins is asked only while every parent is
 *   installed, usable, and on with its own `enable_knob` at the level in force; the gate is silent — a
 *   dependency that does not hold skips the plugin this round, it is never an error. A declaration without
 *   `requires` has no parent and is asked on its own merits.
 * - **a declaration is a pure data file**: listing, help and the check-up all read it, and loading never
 *   executes it; the implementation (the impl entry) is another thing in the folder, called only by a timing's
 *   gate.
 * - the merge strategy is the driver's word, and only its word: a declaration may name one of the rules the
 *   merge driver implements (`MERGE_STRATEGIES`), and a strategy nothing implements is a declaration problem. The
 *   cell stops at declaration time on purpose: a merge is one process call with no plugin loaded, so the driver
 *   merges the record with the rule it has (see `src/ledgermerge/`).
 */
/** The kind of a declared knob cell: the settings chain's kinds; plugins add no kind. */
type PluginKnobKind = ConfigKind;
/** The timing a plugin may act at: close (a node's settle) / dispatch / cycle_drain (the line's subgraph finished). */
type PluginTiming = 'close' | 'dispatch' | 'cycle_drain';
/** What a plugin may do at a timing: put a node into the graph, or block a gate. */
type PluginAction = 'insert' | 'block';
/**
 * One declared knob cell: the kind and the default are required, the rest follows the kind (a word's
 * vocabulary, narrowed layers, one-line description). `default` is always stated and takes `null` as the
 * one spelling for "no factory value at all"; leaving the key out is a declaration problem, and a plugin
 * with a declaration problem takes no part at all.
 */
interface PluginKnobCell {
  readonly kind?: unknown;
  readonly default: unknown;
  readonly values?: unknown;
  readonly layers?: unknown;
  /**
   * A count knob's own smallest whole number, 1 and up: the knob gate applies it wherever the kind
   * gate runs, so a stated value below the floor is refused on a write exactly as it is skipped on
   * a read. Optional (`null` reads as absent, like `layers`); absent keeps the kind's own floor of
   * 0. A floor on a knob of another kind, or one that is not such a number, is a declaration problem.
   */
  readonly floor?: unknown;
  readonly summary?: unknown;
}
/** One declared reading cell: which source the number comes from (the core's ticket, or one the plugin claims), when it is asked, and the question it asks. */
interface PluginReadingCell {
  readonly source?: unknown;
  readonly ask?: unknown;
  readonly when_knob?: unknown;
}
/** One declared metric cell: which line it is compared against, and what the skill method is called. */
interface PluginMetricCell {
  readonly line?: unknown;
  readonly method?: unknown;
}
/** One claimed reading source: `by` names the function in the impl entry that computes this number. */
interface PluginSourceCell {
  readonly by?: unknown;
}
/** One declared command: a one-line description (required), and whether the command word travels with argv (it does by default). */
interface PluginCommandCell {
  readonly summary?: unknown;
  readonly keep_name?: unknown;
}
/** One declaration (the content of plugin.json). Read-only once parsed; a cell key outside its own closed set is a declaration problem. */
interface PluginDeclaration {
  readonly name?: unknown;
  readonly summary?: unknown;
  readonly enable_knob?: unknown;
  readonly requires?: unknown;
  readonly timing?: unknown;
  readonly action?: unknown;
  readonly commands?: unknown;
  readonly sources?: unknown;
  readonly files?: unknown;
  readonly knobs?: unknown;
  readonly readings?: unknown;
  readonly metrics?: unknown;
  readonly guides?: unknown;
  readonly merge?: unknown;
}
/** One cell of the load scan: a plugin folder, whose folder name is its identity. When the declaration cannot be read, decl is null and problems says why. */
interface PluginFolder {
  /** The folder name: the plugin's identity; the name in the declaration must match it. */
  readonly name: string;
  /** The absolute path of the folder. */
  readonly folder: string;
  /** The parsed declaration; null when it cannot be read. */
  readonly decl: PluginDeclaration | null;
  /** The problems of reading the declaration (no declaration, bad bytes, does not parse, not an object); an empty table means the declaration is readable. */
  readonly problems: readonly string[];
}
/** The insertion wish a plugin hands back: one node declared (title, dedupe identity, body builder) together with its own words (why, a one-line account). */
interface PluginOffer {
  /** The node title: a non-empty string. */
  readonly title: string;
  /**
   * The dedupe identity the node carries once landed (its `inserted_by` cell): the plugin's method
   * name for a metric, or the plugin's own name. One live node per identity — the next crossing of
   * the same metric waits while this one is still open. Absent reads as the plugin's own name.
   */
  readonly identity?: string;
  /** The node body: a builder taking the node id (the uuid does not exist before the node is set up, so a placeholder stands in first). */
  readonly spec_of: (nodeId: string) => string | Promise<string>;
  /** A one-line account (prose, carried to the reader as it is). */
  readonly note?: string;
  /** The plugin's own reason sentence (prose, printed as it is). */
  readonly why?: string;
}
/** The insertion wish after shape validation (the host's internal shape: spec_of has settled into a function, the identity defaulted to the plugin's name). */
interface NormalizedOffer {
  readonly plugin: string;
  readonly title: string;
  readonly identity: string;
  readonly specOf: (nodeId: string) => string | Promise<string>;
  readonly note: string;
  readonly why: string;
}
/**
 * The shape of a plugin implementation entry: an insert timing asks offer, a block timing asks check, and a command hands argv to main.
 *
 * **A timing also owes its rehearsal.** A plugin that wants to act at a timing must ship the preview of that
 * action beside it (`offer_preview` / `check_preview`), answering the same question on a context that may read
 * but must not write. A plugin without one still works at the real timing; in a rehearsal (`--dry-run`) it is
 * skipped and the round carries one WARNING naming it, because a preview that skipped it silently would be a
 * picture that lies by omission.
 */
interface PluginImplModule {
  /** The gate of the insert timing: hand back a PluginOffer, or "I have nothing to say this round" (null / empty). */
  offer?: (ctx: PluginContext) => unknown | Promise<unknown>;
  /** The rehearsal of the insert gate: what this timing would offer, on a context that may read but must not write. */
  offer_preview?: (ctx: PluginContext) => unknown | Promise<unknown>;
  /** The gate of the block timing: hand back the blocking reason sentence, or an empty value to let it through. */
  check?: (ctx: PluginContext) => unknown | Promise<unknown>;
  /** The rehearsal of the block gate: what it would say now, on a context that may read but must not write. */
  check_preview?: (ctx: PluginContext) => unknown | Promise<unknown>;
  /** The gate of a command: run this word in this process and hand back an output string, an exit code, or just do the work. */
  main?: (argv: readonly string[], ctx: PluginContext) => unknown | Promise<unknown>;
  /**
   * The migration's cross-record door (`doors.ts` `PLAN_PATHS_MOVED_DOOR`): the folder that owns a
   * record carrying pointers into the record directory is asked to carry them across a rename. `change`
   * is the two directory names the engine hands over (it reads no byte of that record itself), and the
   * answer is the two counts the migration's report carries: the values still naming the old directory
   * and the ones repointed. A folder without this door leaves the step undone, named in one WARNING.
   */
  plan_paths_moved?: (change: {
    readonly from: string;
    readonly to: string;
  }, ctx: PluginContext) => unknown | Promise<unknown>;
  /** The computing function of a claimed source: its name comes from the declaration's sources.<name>.by. */
  [key: string]: unknown;
}
/** The graph reading handed to a plugin: the node table snapshot the caller already read (a plugin cannot bypass it and read the records again). */
interface PluginGraphSnapshot {
  readonly nodes: Readonly<Record<string, NodeRecord>>;
}
/** Where a plugin inserts at close time: behind the node being closed, before the node originally picked. */
interface PluginInsertTarget {
  readonly id?: string;
  readonly title?: string;
}
/**
 * The words one maintenance spec is rendered from: what the plugin's close judged (the metric, the
 * read, the line and its knob, the method that owns the work), the mechanical completion rule, and
 * the plugin's own closing paragraph (how the next close reads the debt back). The sections and the
 * layout are the engine's (`ctx.maintenanceSpec`); these are only the words that differ from one
 * metric to the next.
 */
interface PluginMaintenanceWords {
  /** The metric's own name for itself, as the reader sees it. */
  readonly subject: string;
  /** Where this number comes from (the metric's `where` cell). */
  readonly where: string;
  /** The number read at the close. */
  readonly value: number;
  /** The unit the number is read in (`''` when the metric carries none). */
  readonly unit: string;
  /** The line in force for this close. */
  readonly line: number;
  /** The knob the line was read from. */
  readonly lineKnob: string;
  /** The skill method that owns the work. */
  readonly method: string;
  /** The mechanical completion rule: what the next close must read. */
  readonly criterion: string;
  /** How to see the number the completion rule judges. */
  readonly remedy: string;
  /** The plugin's own closing-out paragraph: how the next close reads the number back. */
  readonly closingReading: string;
  /** Extra bullets under "How to do it" — this plugin's own policy words, whole lines without their line break; none by default. */
  readonly howExtras?: readonly string[];
}
/**
 * The host context: everything a plugin can see at one timing, and nothing outside this surface.
 * What it gets is the scene the caller has already read — the line record, the node in hand, the ticket, the
 * graph snapshot — and not the path of the record directory, nor any gate that would read the records again;
 * a plugin therefore cannot read behind the project.
 */
interface PluginContext {
  /** The reason the current cycle cannot fork a local review, or null when it can. */
  reviewForkBlock?(): Promise<string | null>;
  /** The project root (the spelling open received, as it is). */
  readonly root: string;
  /** Whether this round is a rehearsal (`--dry-run`), and the door being asked is its preview: the context can read, and `run` refuses. */
  readonly preview?: boolean;
  /**
   * The project root a directory named on a command line acts on — `projectRootOf(named, start)` of
   * `src/paths.ts`, handed in rather than copied: the engine's resolution (a linked worktree's
   * checkout root leads back to the main tree that really holds the record directory, everything else
   * is the directory it is) is the one answer, and a plugin's command surface asks here instead of
   * carrying a second implementation of the rule. An argument the engine's own words accept: an
   * explicit directory, or `undefined` / `''` for "the caller's own root", which is `start`. A named
   * directory is resolved the way the engine's own words resolve it — against the process's working
   * directory, as `resolve(named)` — not against `start`: `start` only decides the nameless fallback.
   */
  projectRootOf(named: string | undefined, start: string): string;
  /** This line's record (the scene of a close / dispatch); an empty object when there is no line. */
  readonly cycle: Readonly<Record<string, unknown>>;
  /** The id of the node in hand (the one being closed, at close time); null when there is none. */
  readonly nodeId: string | null;
  /** This node's handoff record (outputs.reading of the ticket is where the ticket reading comes from); null when there is none. */
  readonly sig: unknown;
  /** The graph snapshot: the node table the caller already read. */
  readonly dag: PluginGraphSnapshot;
  /** Where the insertion lands (the node originally picked); the closing seam has no picking step, so it is always null (the shape is left for downstream). */
  readonly target: PluginInsertTarget | null;
  /** The chain-wide effective value of one knob; null when nobody on the chain says anything and there is no factory value. */
  knob(name: string): Promise<ConfigValue | null>;
  /**
   * One reading's number: the one the ticket reports, or the one computed by a claimed source; null
   * when there is none. A key no declaration names is read off the ticket (the caller asked for that
   * name); a key a declaration names but whose source the plugins do not serve reads null — the claim
   * `doctor` reports as unserved is not a number here either.
   */
  reading(key: string): Promise<number | null>;
  /** The ids of the unresolved nodes (`todo` or `shelved`) that one plugin identity inserted (the `inserted_by` cell), handed back sorted. */
  nodesInsertedBy(identity: string): string[];
  /**
   * Whether one reading crosses the line in force: the line is the last number still acceptable, so
   * reading exactly the line is a crossing (the comparison is `>=`). A half that is not a number is
   * not a crossing — a string is never guessed into a number and a boolean is a decision JSON spells
   * out, the same reading `reading` applies. One comparison in one place: the plugins that judge a
   * metric against its knob's line ask here instead of each carrying a comparison of its own.
   */
  crossesLine(value: unknown, line: unknown): boolean;
  /**
   * The one copy of a maintenance node's generated spec: why the node exists, the scope of this one
   * pass, which skill owns it, and how done is counted. The sections and the landing path (this
   * tree's own layout, for the node id handed in) are the engine's; the plugin hands the words that
   * differ from one metric to the next. Written by the tool, not by the session that will run the
   * node later — the judgement is mechanical by design, so the node is not handed the judgement
   * along with it.
   */
  maintenanceSpec(nodeId: string, words: PluginMaintenanceWords): string;
  /** Run one plugin command in this process and hand back the text it answers; null when there is no answer (no such command, a failure, not text). */
  capture(argv: readonly string[]): Promise<string | null>;
  /**
   * Run one plugin command in this process, where the effect is the point, and hand back whether it really
   * ran: `false` for a word nobody routes, for a routed command whose implementation has no `main()`, and for
   * a command that threw (a failure leaves one warning besides); `true` for a command that ran to its end,
   * whether or not it answered any text. In a rehearsal (`preview`) this refuses — `false`, and one WARNING
   * line naming the command: an effect belongs to the real timing.
   */
  run(argv: readonly string[]): Promise<boolean>;
  /** The location of one node's spec.md (this tree's own layout, told to the plugin as it is). */
  specPath(nodeId: string): string;
  /**
   * The record base (`src/plugins/base.ts`): the byte format of a record on disk, the atomic
   * landing, the reader, the cross-process record lock with its in-process queue, the two
   * timestamp spellings, and the command-surface mechanics. A plugin's own record layer takes its
   * mechanics from here instead of carrying a second implementation — the plugin names its own
   * record's landing path, its lock path and its command words, the engine owns the foundation.
   */
  readonly base: PluginBase;
}
/** One plugin command in the routing table: the word, the owning plugin, whether the word travels with argv, and the one line of `--help`. */
interface PluginCommandEntry {
  readonly name: string;
  readonly plugin: string;
  readonly keepName: boolean;
  readonly summary: string;
}
/** One row of the merged reading table: which plugin's which key, from what source, and which function computes it when the source is a claimed one. */
interface PluginReadingEntry {
  readonly plugin: string;
  readonly key: string;
  readonly source: string;
  /** The implementation function name of a claimed source; an empty string for the core's own ticket source. */
  readonly by: string;
  readonly ask: string;
  readonly whenKnob: string;
}
/** One cell of a plugin's own skill in the doctor listing: the language, the method name, the skill folder. */
interface PluginSkillFolder {
  readonly lang: string;
  readonly method: string;
  readonly folder: string;
}
/**
 * One assembly of the plugin directory, for one use: the folder scan and every table read off it are worked
 * out once and handed to every point of that use, so a step that asks for the declarations and then for
 * the folders does not read the directory twice — and the doors of one round do not validate the same folder again
 * for every plugin at every timing.
 *
 * The memo lives exactly as long as the assembly does, and every use makes its own. The folder on disk is the
 * only answer: a plugin installed or removed, a knob added, a command word changed, all have to be visible on
 * the next use, which is the freshness the check-up states out loud. Sharing one assembly among the points of
 * a single call is the whole of the sharing here; keeping one on a handle across calls would make the folder
 * on disk stop being the answer, so nothing does that.
 *
 * The core's own words are handed in with the assembly (`coreWords`): the routing table subtracts them, and
 * the plugin framework never reads the word table itself. A caller that answers no words of its own — a bare
 * read of the folder tables — says `NO_CORE_WORDS` out loud; the cell is not defaulted, because an
 * assembly whose routing table silently subtracted nothing would let a plugin word take `plan`'s place.
 * Only `routable()` reads it, so a caller that reads knobs or folders alone is not asked for it.
 */
interface PluginAssembly {
  /** The loaded plugin folders, in folder order. */
  folders(): Promise<PluginFolder[]>;
  /** The problems of the plugin directory itself (an absent directory is a normal state, not a problem). */
  scanProblems(): Promise<readonly string[]>;
  /** The knobs the installed plugins declare, merged into one settings table. */
  knobs(): Promise<Record<string, KnobSpec>>;
  /** The merged reading table of this round (a declared reading whose source nobody serves is taken off). */
  readings(): Promise<PluginReadingEntry[]>;
  /**
   * The names the declarations state, whether or not their source is served: the raw side of
   * `readings()`. A context reading the ticket fallback needs both sides of the same scan — a name
   * nobody declared is the ticket's own, a name declared and taken off the registry is no number at
   * all — so this is computed here, beside the merged table, from the very folders that table came
   * from. One assembly, one scan, no second folder set.
   */
  declaredReadings(): Promise<Set<string>>;
  /** The routing table of this round: the words the plugins claim that no core word keeps. */
  routable(): Promise<PluginCommandEntry[]>;
  /** The plugins that may act this round: the usable set, worked out once (one disk ask per folder, not per door). */
  available(): Promise<PluginFolder[]>;
}
/** The material of one node in one dispatch: the prompt, the run doc and the handoff template, handed back together with their locations. */
interface PreparedNode {
  readonly node_id: string;
  readonly node_title: string;
  readonly mode: NodeRecord['mode'];
  /** Where this node's prompt lands (`<record>/meta/launch/<line>/<node>/prompt.txt`). */
  readonly prompt: string;
  /** The one line to write into that file (the same spelling the plan hands back as `prompt_text`). */
  readonly prompt_text: string;
  /** Where the run doc lands (`<record>/nodes/<node>/run.md`). */
  readonly run_doc: string;
  /** The handoff template: what this line wants, and which verdict words there are (a text product, not landed on disk). */
  readonly handoff_template: string;
}
/** The material of one dispatch: which line, and one entry per node of it that is to be dispatched. */
interface PreparedDispatch {
  readonly cycle: string;
  readonly nodes: readonly PreparedNode[];
}
/**
 * What one dispatch names on the call itself: the line, the node, and the bound selection — the model
 * route with the thinking effort beside it. The route resolves the most specific answer first: the
 * call's own names beat the line's `model` knob, which beats the project's, the machine layer and the
 * machine's switch (`DSH_CONDUCT_MODEL`); left out, the executor's own default opens the session. The
 * effort travels only beside the model it is bound to — naming it without a model is refused at the
 * words layer, and naming a model without an effort leaves that model's own default in charge. The
 * model is the ecosystem's route spelling (`provider/model`), carried whole.
 */
interface ConductorDispatchInput extends ConductorTarget {
  model?: string;
  /** The thinking effort bound to the named model (a host's own reasoning-level word); meaningful only beside `model`. */
  effort?: string;
  host?: string;
}
/**
 * What one advance names on the call itself: which line, and — handed down to every session it opens —
 * the bound selection (model, its optional effort) and optional host override. The line defaults to
 * the one active line, as every verb of this namespace does.
 */
interface ConductorAdvanceInput extends ConductorTarget {
  model?: string;
  /** The thinking effort bound to the named model; meaningful only beside `model`. */
  effort?: string;
  host?: string;
  /**
   * Whether this step opens sessions. `false` claims the free slots and lands their material only —
   * what a process with no opener can do, and what `close` asks for. Absent means `true`.
   */
  openSessions?: boolean;
}
/**
 * What one advance did, step by step: the nodes it claimed for the line, the cells it handed to the
 * executor (with their receipts), whether it turned the line out of service, and the plan read after the
 * steps — the line's state as the next caller will read it.
 */
interface AdvanceFailure {
  readonly node_id: string;
  readonly error: string;
}
interface AdvanceReceipt {
  readonly cycle: string;
  /** The nodes this call pinned (empty when there was no free slot, a stop gate applies, or nothing in the picking range). */
  readonly pinned: readonly string[];
  /** The cells this call dispatched, in plan order; `receipt.action` says opened or already open. */
  readonly dispatches: ReadonlyArray<{
    node_id: string;
    receipt: DispatchReceipt;
  }>;
  /** Cells whose dispatch failed in this wave; absent when every cell opened or was already open. */
  readonly failures?: readonly AdvanceFailure[];
  /** The plan read after these steps. */
  readonly plan: NextPlan;
}
/**
 * The receipt of one dispatch: the node was handed to a session, and that is all this says.
 *
 * `action` has two words. `opened` — a session was opened just now, and `session` is its receipt.
 * `already_open` — another dispatch claimed this cell or it settled while dispatch was pending, so this call
 * opened nothing and wrote nothing; `session` is absent because that receipt belongs to the call
 * that opened it. The node's result is not in here: the worker files its ticket (`conductor.handoff`)
 * and `conductor.close` settles it.
 */
interface DispatchReceipt {
  action: 'opened' | 'already_open';
  cycle: string;
  node_id: string;
  node_title: string;
  /** Where this node's prompt lives (`<record>/meta/launch/<line>/<node>/prompt.txt`). */
  prompt: string;
  /** The one line that file holds. */
  prompt_text: string;
  /** The session this call opened; absent on `already_open`. */
  session?: OpenedSession;
}
/**
 * What one dispatch's rehearsal answers (`dispatchPreview`): the cell as the executor would receive it, with
 * nothing written and nothing opened. `material` says whether the prompt is already on disk or the real dispatch
 * would land it, and `ready` says whether the real dispatch would run this cell at all — the two are
 * different facts, and a rehearsal that reads `material` alone reads a refusal as a start: a cell whose
 * material can be prepared (`to_land`) is still one the plan may refuse to run, and the pair spells that.
 * `blocked` carries every reason the real call would not open a session — a dispatch-time plugin gate's
 * refusal, the plan's own refusal (a ticket already in, a cell not on the dispatch list), or the started
 * claim of an earlier dispatch (the real call answers `already_open`) — in the same shape the real refusal
 * prints (a rehearsal answers them instead of throwing, since refusing is the thing being rehearsed).
 */
interface DispatchPreview {
  readonly action: 'dispatch';
  readonly dry_run: true;
  readonly cycle: string;
  readonly node_id: string;
  readonly node_title: string;
  /** Where the prompt lives (`<record>/meta/launch/<line>/<node>/prompt.txt`). */
  readonly prompt: string;
  /** The one line that file holds (or would hold). */
  readonly prompt_text: string;
  readonly material: 'on_disk' | 'to_land';
  /** Whether the real dispatch would open a session for this cell right now: false exactly when `blocked` names a reason. */
  readonly ready: boolean;
  readonly model?: string;
  /** The thinking effort bound to the model in this cell, when the selection states one. */
  readonly effort?: string;
  readonly host?: string;
  readonly blocked: readonly string[];
  readonly warnings: readonly string[];
}
/** One insertion a close-time plugin says it would make, as a rehearsal reads it (the node has no uuid yet, so no body). */
interface SettlePreviewSeam {
  readonly plugin: string;
  readonly title: string;
  /** The dedupe identity the node would carry (`inserted_by`): the plugin's method name, or the plugin itself. */
  readonly identity: string;
  readonly note: string;
  readonly why: string;
}
/**
 * What one settle's rehearsal answers (`settlePreview`): the step the verdict would write into `path`, the graph
 * mark, which freed slot the line would fill, what the close-time seam would insert and in front of which node, and
 * the plan the line would read afterwards — with not one record written.
 */
interface SettlePreview {
  readonly action: 'settle';
  readonly dry_run: true;
  readonly cycle: string;
  readonly node_id: string;
  /** The verdict word the ticket states (the word that would land in `path`). */
  readonly result: 'completed' | 'failed' | 'stopped';
  readonly delivered: boolean;
  readonly graph: 'completed' | 'shelved';
  /** The node the close would have opened next: where an offered node is wired in front of (`null` when the line stops or has no free slot). */
  readonly target: string | null;
  /** The freed slots the criteria would fill. */
  readonly filled: readonly string[];
  readonly seam: readonly SettlePreviewSeam[];
  readonly warnings: readonly string[];
  readonly plan: NextPlan;
}
interface ConductorHandoffInput {
  cycle: string;
  node: string;
  status: NodeResult;
  summary: string;
  outputs?: Record<string, unknown>;
}
interface HandoffFormReading {
  key: string;
  ask: string;
}
interface HandoffForm {
  cycle: string;
  /** The reading slots (`source: ticket`) in force on this line; empty means nobody reports a number. */
  readings: HandoffFormReading[];
}
interface ConductorPluginCommandInput {
  word: string;
  argv?: readonly string[];
  /**
   * The round's own assembly, when the caller already holds one: the word is then routed through the
   * very scan the caller read its listing from, so one line of words scans the plugin directory once
   * (the words layer does exactly this when it has to decide whether a word is a plugin's at all).
   * Left out, this call assembles the directory for itself.
   */
  readonly assembly?: PluginAssembly;
}
/**
 * What one routed plugin command did: which plugin answered, whether it ran to its end, the text it answered
 * with, and — when it did not run — the sentence the failure leaves. `main` may hand back a number as its
 * answer: that number is the exit code the run asks for, and it lands in `code` (null when the plugin asked
 * for none). A caller that runs a word keeps it, the way a process's own exit code is kept.
 */
interface PluginCommandAnswer {
  word: string;
  /** The plugin folder that answered; null when no installed plugin claims this word. */
  plugin: string | null;
  ran: boolean;
  text: string | null;
  /** The exit code the plugin handed back (a number from `main`, or the `code` a thrown refusal carries); null when it handed back none. */
  code: number | null;
  error: string | null;
}
/**
 * The per-call options of `doctor`: the git capability is handed in by the caller of that one call, the
 * same shape as `ledger.init` / `ledger.register`. The handle holds no git of its own.
 */
interface ConductorDoctorOptions {
  /** The git capability for the merge-driver cell; without it the cell is not asked (and so never red). */
  readonly git?: GitRunner;
}
/**
 * The own options of the conductor namespace when it is assembled (not on the frozen surface, the same
 * way as config).
 */
interface ConductorNamespaceOptions {
  /** The home of the machine-layer settings (`<home>/.superworker/config.json`); this machine's user home directory by default, which tests shut into a temporary directory. */
  readonly homeDir?: string;
  /** The location of the plugin directory; `<root>/plugins` by default, one folder per plugin. */
  readonly pluginsDir?: string;
  /** Plugin folder names disabled by the caller. */
  readonly disabledPlugins?: readonly string[];
  /** The bound on one git question the check-up asks (milliseconds); `DOCTOR_GIT_TIMEOUT_MS` by default — a caller that cannot wait it out (a test standing in a git that never answers) hands in a much smaller one. */
  readonly gitTimeoutMs?: number;
  /** Optional read-only host preflight probe invoked by `preflight()`. */
  readonly preflightHost?: HostPreflightProbe;
  /** Optional host model catalog reader invoked by `preflight()` to flag unknown configured efforts. */
  readonly modelsCatalog?: (host: string) => Promise<HostModelsReading | null>;
  /** Host name of the driving process when node/cycle/project layers leave `host` unset. */
  readonly drivingHost?: string;
}
interface ConductorNamespace {
  /** Read what the next step is: a plan (dispatch / pin / stop / wait / ask a person / no line yet). */
  next(input?: NextQuery): Promise<NextPlan>;
  /**
   * Land the material of one dispatch and open no session: the prompt at its location, this round's
   * run doc in the node directory, and the handoff template handed back with them. This is the
   * write-side half the step that pins a node calls (`next` in the shell in front of this package);
   * `dispatch` is the same preparation followed by the session. Only a dispatch plan has material to
   * land: called on any other plan it says so on the spot and writes not one byte.
   */
  prepare(input?: ConductorTarget): Promise<PreparedDispatch>;
  /**
   * Hand the next step to the executor: the node goes to a session, and the promise ends when that
   * session is **open**. The result is not here — the worker files a ticket and `close` settles it.
   */
  dispatch(input?: ConductorDispatchInput): Promise<DispatchReceipt>;
  /**
   * The rehearsal of one dispatch: the cell as the executor would receive it — the material's spot and whether it
   * is already on disk, the model route, and the lines a dispatch-time gate would refuse with.
   * Nothing is written, nothing claims the cell, and the opener is not asked for a session.
   */
  dispatchPreview(input?: ConductorDispatchInput): Promise<DispatchPreview>;
  /** Write one handoff ticket, landing at "line id / node id" under signals. */
  handoff(input: ConductorHandoffInput): Promise<HandoffRecord>;
  /**
   * Which of this line's held nodes already had their session started: the dispatch claim on disk,
   * read here instead of letting a caller test the marker file itself. A read verb: no lock, no write.
   */
  startedHolding(input?: ConductorTarget): Promise<readonly string[]>;
  /**
   * Settle one node, and nothing else: the verdict goes into the line's `path`, the claim is laid down, the
   * graph node lands `completed` / `shelved`, and the close-time plugin seam runs (an offer may put a node
   * into the graph). No slot is claimed, no line is parked, no material lands and no session opens; those
   * are `advance`'s steps (and `close`'s, which settles and then takes them without a session).
   */
  settle(input?: ConductorTarget): Promise<CycleRecord>;
  /**
   * The rehearsal of one settle: the same two gates, the same criteria, and the close-time seam asked its own
   * preview — the path step, the graph mark, the slot it would fill and what would be inserted in front of that
   * node, with not one record written. A plugin that ships no close preview is skipped with one WARNING line.
   */
  settlePreview(input?: ConductorTarget): Promise<SettlePreview>;
  /** The settle plus the applier's steps with no session opened: claim the freed slots, park a stopped line. */
  close(input?: ConductorTarget): Promise<CycleRecord>;
  /**
   * Carry the line one step: claim the nodes it has free slots for, hand the cells in hand to the executor
   * (one session per cell), park a line that stopped with nothing left. The composed entry — its name says
   * what it does, and every step in it is one of the primitives above.
   */
  advance(input?: ConductorAdvanceInput): Promise<AdvanceReceipt>;
  /**
   * Route one plugin command: the word and the rest of the line go to the installed plugin that declares it,
   * run in this process through the plugin contract, and its answer comes back — the text it answered with,
   * and the exit code it handed back when `main` answered a number. A word no installed plugin claims answers
   * `plugin: null, ran: false` — the caller says "no such command".
   */
  pluginCommand(input: ConductorPluginCommandInput): Promise<PluginCommandAnswer>;
  /** The plugin commands installed here claim, in folder order, with the name the router matches. */
  pluginCommands(): Promise<PluginCommandEntry[]>;
  /** The ticket shape this line asks for: which reading slots a worker reports (writes nothing). */
  handoffForm(input?: ConductorTarget): Promise<HandoffForm>;
  /** Check-up: the installed plugins are listed one by one, the records are complete, no reference dangles, nothing cycles; the merge-driver cell is asked with the git handed in on this call (without one it is not asked). */
  doctor(options?: ConductorDoctorOptions): Promise<DoctorReport>;
  /** Read-only preflight over a cycle's unfinished nodes, grouped by resolved host. */
  preflight(input?: {
    readonly cycle?: string;
  }): Promise<CyclePreflightReport>;
}
/** One row of the session file listing: the node, its title on the graph, and the note this machine holds. */
interface SessionNoteSummary {
  node: string;
  /** The node's title as the graph has it; an empty string when the node is no longer on the graph. */
  title: string;
  note: SessionNoteRecord;
}
/** One node's note as `show` hands it back: which node, its title, and the two lists of the note itself. */
interface SessionShow extends SessionNoteRecord {
  node: string;
  /** The node's title as the graph has it; an empty string when the node is no longer on the graph. */
  title: string;
}
interface RouteSessionAnchor {
  readonly session: string;
  readonly host?: SessionHost;
}
interface SessionsNamespace {
  /**
   * Every session file that can say something, by node, sorted by node id. A page that cannot be read
   * is left out on its own: one bad file never takes the other pages of the book with it.
   */
  list(): Promise<SessionNoteSummary[]>;
  /** Read one node's session file; when nothing was ever written, both lists are empty. */
  show(node: string): Promise<SessionShow>;
  /** Read the local planning session that first bound the line. */
  route(cycle: string): Promise<RouteSessionAnchor | null>;
  /**
   * Note one session under one role: `true` when the file changed, `false` when that same session was
   * already in that list. The read and the write are one act under the project's ledger lock, so the
   * two writers a node can have — the host that opens its session and an engine path noting a
   * discussion entry — never lose one another's entries.
   */
  note(node: string, role: SessionNoteRole, session: string, host?: SessionHost): Promise<boolean>;
}
/** The names of the two lists, which are also how `reading` reads them. */
declare const ROLES: readonly ['discussion', 'run'];
/** The role a note is written under; a caller naming a third one is a bug and is refused loudly. */
type SessionNoteRole = (typeof ROLES)[number];
/** The options of open; executor is the only injection point for the executor. */
interface RecordOpenOptions {
  /** The executor is handed in from outside; without one, actions that need an executor stay unavailable. */
  readonly executor?: Executor;
  /**
   * The home of the machine layer (the one `<home>/.superworker/config.json` lives in), handed to every
   * namespace that reads that layer: `config` reads its global layer there, and `conductor` reads the
   * same home in dispatch preparation and in the plugin context. One handle answers from one machine
   * layer. Nothing given here falls back to `SUPERWORKER_HOME_DIR`, then to this user's home.
   */
  readonly homeDir?: string;
  /**
   * The plugin directory this handle scans: the option the call hands in wins over `SUPERWORKER_PLUGINS_DIR`,
   * and both win over the default `<root>/plugins` (one folder per plugin). Left out: the switch, then
   * the project's own folder — a caller that names nothing changes nothing.
   */
  readonly pluginsDir?: string;
  /** Plugin folder names disabled by the caller; omitted from scanning, hooks, commands, and knobs. */
  readonly disabledPlugins?: readonly string[];
  /** Optional read-only host preflight probe for `conductor.preflight` / `cycle preflight`. */
  readonly preflightHost?: HostPreflightProbe;
  /** Optional host model catalog reader used by `conductor.preflight` to flag unknown configured efforts. */
  readonly modelsCatalog?: (host: string) => Promise<HostModelsReading | null>;
  /** Host name of the process opening this handle, used when node/cycle/project do not pin one. */
  readonly drivingHost?: string;
}
/** The superworker handle: the project root plus four namespaces and where the record tree lives. */
interface Superworker {
  /** The project root, the spelling open received is kept as it is (open itself does not touch disk). */
  readonly root: string;
  readonly ledger: LedgerNamespace;
  readonly conductor: ConductorNamespace;
  readonly config: ConfigNamespace;
  readonly sessions: SessionsNamespace;
  /**
   * The record tree's own locations of this root: the directories, and the four file builders a caller
   * prints. A caller that has to name a path asks here — the `.superworker` layout is not respelled outside
   * `paths.ts`.
   */
  readonly locations: RecordLocations;
}
/**
 * Open the superworker handle of a project.
 *
 * The settings namespace reads the plugin declarations of the project it is asked about: the knobs a
 * `plugin.json` declares are on the same list as the built-ins, on the same chain. `open` itself still
 * touches no disk — it hands the namespace a reader, and the reader scans the plugin folder on the call
 * that asks, so a plugin installed or removed is in force on the next call rather than at the next open.
 */
export declare function open(root: string, options?: RecordOpenOptions): Superworker;
/**
 * The words layer's own shapes: the table row and its cells, the spec a row becomes, the parse
 * result, the call a verb receives, and the answer the layer hands back. Nothing here is a second
 * spelling of a record type — these are the words layer's own.
 */
/** One option cell of a table row (the help word included). */
interface OptionCell {
  readonly flags: readonly string[];
  readonly help?: string;
  readonly metavar?: string;
  readonly nargs?: string;
  readonly required?: boolean;
  readonly choices?: readonly string[];
  /** Where the parser writes the value; the flags' own spelling by default. */
  readonly dest?: string;
  /** A repeated option's usage prints the metavar twice; the first flag is the one it names. */
  readonly usageFlag?: string;
}
/** One positional cell of a table row. */
interface PositionalCell {
  readonly name: string;
  readonly metavar?: string;
  readonly required?: boolean;
  readonly nargs?: string;
  readonly choices?: readonly string[];
  readonly help?: string;
  /**
   * The name a refusal prints for this cell (`argument <dest>: invalid choice …`). A cell whose
   * `name` spells its choices (`{active,inactive}`) still prints the role it stands for (`status`);
   * absent, the name is the role.
   */
  readonly dest?: string;
}
/** One mutually exclusive group of flags on a table row. */
type ExclusiveCell = readonly string[];
/** One leaf word's row (a group's verb carries its `group`). */
interface WordRow {
  readonly word: string;
  readonly prog: string;
  readonly group?: string;
  readonly description?: string | null;
  readonly epilog?: string | null;
  readonly positionals?: readonly PositionalCell[];
  readonly options?: readonly OptionCell[];
  readonly exclusive?: readonly ExclusiveCell[];
  /** A group row's verbs, each the row it prints and runs. */
  readonly commands?: readonly WordRow[];
  /** A group row's sub-command metavar (`<command>` by default). */
  readonly metavar?: string;
  /** The name a group's refusal prints for its sub-command (`cycle_command`, `dag_command`, …). */
  readonly dest?: string;
  /** A group verb's one-line sense, where the row carries no help cell of its own. */
  readonly summary?: string;
  /** A group verb's listing sense, where the row carries one. */
  readonly help?: string;
}
/** One cell of a spec's action list (a row laid out for the printer and the parser). */
interface SpecAction {
  readonly kind: 'option' | 'positional' | 'subparsers';
  readonly flags?: readonly string[];
  readonly help?: string;
  readonly metavar?: string;
  readonly nargs?: string;
  readonly required?: boolean;
  readonly choices?: readonly string[];
  readonly isHelp?: boolean;
  readonly usageFlag?: string;
  readonly exclusive?: {
    readonly title: string;
    readonly position: number;
  };
  readonly name?: string;
  readonly dest?: string;
  readonly cellName?: string;
  readonly commands?: readonly (WordSpec & {
    readonly word: string;
    readonly help?: string;
  })[];
}
/** One command as the printer and the parser read it: a row turned into an action list. */
interface WordSpec {
  readonly word: string;
  readonly group?: string;
  readonly prog: string;
  readonly description?: string;
  readonly epilog?: string;
  actions(): readonly SpecAction[];
}
/** One parsed line of words: values by dest, positionals as word lists, or a help word / a refusal. */
interface ParsedLine {
  readonly help?: boolean;
  readonly error?: string;
  readonly verb?: string;
  readonly subcommand?: WordSpec;
  readonly values?: Record<string, any>;
  readonly positionals?: readonly (readonly string[])[];
}
/** The seams one call is handed in from outside: explicit, never read off this process. */
interface WordsIO {
  /** The directory the caller stands in; a word that names no `--project` reads the project here. */
  readonly root: string;
  /** The executor handed to every handle this call opens (a process that opens no sessions still answers the read words). */
  readonly executor?: Executor;
  /** The git capability handed to the calls that ask git (`init`, `register`, `doctor`). */
  readonly git?: GitRunner;
  /** The machine layer's home (`<home>/.superworker/config.json`). */
  readonly homeDir?: string;
  /** The plugin folder the handles scan; the engine's default (`<root>/plugins`) when absent. */
  readonly pluginsDir?: string;
  /** Plugin folder names disabled by the caller. */
  readonly disabledPlugins?: readonly string[];
  /** Whether this call may really open a session (`dispatch` and `advance` answer honestly without one). */
  readonly openerAvailable?: boolean;
  /**
   * The bytes a word asked to read `-` takes as its input (`handoff -o -`). The caller's own source,
   * handed in like every other seam: a call without one refuses `-` by name, because a word answered
   * inside a long-lived process has no stream here that ever ends.
   */
  readonly readInput?: () => Promise<string>;
  /**
   * The package root this call answers from: the words about this checkout (`version`, and the first
   * line of `doctor`) print it. A caller that knows where it is deployed hands it in; absent, the
   * package this module sits in answers, which is the engine product's own root.
   */
  readonly packageRoot?: string;
  /**
   * The session identity of the caller, when the caller is one (`session-…`, opaque to this layer):
   * the words that create or first bind a line note it as the line's route-session anchor
   * (`recordRouteSession`). A CLI caller hands none in and records nothing — the anchor is
   * machine-local corroboration, never part of a word's answer. A host may defer its source lookup
   * until the word has a target line that lacks an anchor.
   */
  readonly callerSession?: string | (() => Promise<string | undefined>);
  /** Host of a verified, host-bound planning session. Omit for legacy anchors. */
  readonly callerSessionHost?: string;
  /**
   * The language the caller serves its reader, when it knows one: the placeholder in a declared
   * guide's path resolves wanted-first (`{lang}` -> the shipped fallbacks) off this cell, so the
   * paths `config describe` hands out name the documents in the reader's own language. Absent, the
   * fallbacks answer alone.
   */
  readonly language?: string;
  /** Optional read-only host preflight probe for `cycle preflight`. */
  readonly preflightHost?: HostPreflightProbe;
  /** Optional host model catalog reader for `cycle preflight`; derived from `hostsProbe` when omitted. */
  readonly modelsCatalog?: (host: string) => Promise<HostModelsReading | null>;
  /**
   * The host-discovery seam the `hosts` word answers through: door-record scanning and the
   * loopback `/health` and `/models` probing live in the host half, never in the engine package.
   * Absent, the `hosts` word discovers no online hosts.
   */
  readonly hostsProbe?: HostsProbe;
  /** Host name of the driving process when node/cycle/project layers leave `host` unset. */
  readonly drivingHost?: string;
}
/** The listing rows of the words this layer carries, static part. */
interface WordsIndex {
  /** The shape description printed above the tables. */
  readonly shape: string;
  /** The words about this checkout itself (`doctor`, `version`), as the listing prints them. */
  readonly self: ReadonlyArray<readonly [string, string]>;
  /** The verbs, with their one-line senses. */
  readonly verbs: ReadonlyArray<readonly [string, string]>;
  /** The groups, with their one-line senses. */
  readonly groups: ReadonlyArray<readonly [string, string]>;
  /** The listing's layout constants, for a caller that renders the same table its own way. */
  readonly layout: {
    readonly margin: number;
    readonly column: number;
    readonly width: number;
  };
}
/**
 * The static index of the words: the data both the top listing and the agent-facing help page render.
 * The word order is the table's top, and each line of sense is the row's own `summary` — one home per
 * fact, so adding a word is adding a row. The plugin words are a project's own reading
 * (`answer(["--help"])` carries them); everything here is the layer's own table.
 */
export declare function describe(): WordsIndex;
/**
 * `--help`: the shape of the listing, then every word the router walks. `installed` is the plugin
 * listing the caller has already scanned — a word nobody claimed prints the same page off the same
 * scan; left out, the page reads the plugin directory itself.
 */
export declare function topHelp(io: WordsIO, installed?: readonly PluginCommandEntry[]): Promise<string>;
/**
 * The whole line of words: argv in, one answer out. Every word in the table answers here, the three
 * about this checkout included — a transport that answers one of them itself simply never asks.
 */
export declare function answer(argv: readonly string[], io: WordsIO): Promise<{
  code: number;
  stdout: string;
  stderr: string;
}>;
declare const groupRows: Record<string, WordRow>;
/** Every leaf row, keyed the way a line spells it: a top-level verb by its word, a group's verb as `"<group> <verb>"`. */
declare const everyRow: Record<string, WordRow>;
/**
 * One row as the printer / parser spec. `knobs` is the settings list in force for this call — handed
 * in with it, never kept here: the same row printed from another project must answer another page.
 */
export declare function specOf(row: WordRow, knobs?: readonly string[]): WordSpec;
/** One command's full help text, as printed. */
export declare function helpText(spec: WordSpec): string;
/**
 * Parse one line of words against one table row.
 *
 * Returns `{ help: true }` for a help word, `{ error }` for a line the row refuses, and `{ values,
 * positionals }` otherwise. Options are matched by their flags; a value-taking option takes the next
 * word (or the text after `=`); a subparser group takes its verb from the first positional word.
 */
export declare function parse(spec: WordSpec, argv: readonly string[]): ParsedLine;
/** The usage error a refused line prints, with the program's own name. */
export declare function usageError(spec: WordSpec, message: string): string;
/** The answer size in UTF-8 bytes above which one of the long words carries a pointer instead of more rows. */
export declare const LONG_RESULT_LIMIT = 4000;
/**
 * The pointer one long answer carries, or `null` when it fits (or the word is not one
 * of the long ones): the cap and the comparison both count UTF-8 bytes, the same measure
 * `Buffer.byteLength` gives, never characters. The caller appends it as the answer's own
 * last line — nothing here truncates: an oversized answer travels whole, with the pointer
 * after it.
 */
export declare function longResultPointerOf(stdout: string, word: string): string | null;
/** The reading of the load scan: folders ordered by name, plus the problems of the plugin directory itself (an absent directory is a normal state). */
interface PluginScan {
  readonly folders: PluginFolder[];
  /** The problems of the plugin directory itself: the path exists but cannot be read as a directory, or cannot be listed. */
  readonly problems: readonly string[];
}
/**
 * Load one plugin directory: one cell per folder (the name, the path, the declaration, the problems of reading the
 * declaration).
 */
export declare function loadPlugins(dir: string, disabledPlugins?: readonly string[] | ReadonlySet<string>): Promise<PluginScan>;
/**
 * The declared knobs, merged into one table in folder order: on a name collision the first one is kept,
 * and a broken cell does not enter. A broken cell is a declaration problem, so the plugin it belongs to
 * is not usable and takes no part at all; doctor says which cell and why.
 */
export declare function declaredKnobSpecs(folders: readonly PluginFolder[]): Record<string, KnobSpec>;
export declare const PLUGIN_SKILL_FILE = "SKILL.md";
/** A skill folder a plugin ships: `skills/<lang>/<method>/`, ordered by name; a directory starting with a dot or with `__` does not count. */
export declare function skillFolders(folder: PluginFolder): PluginSkillFolder[];
/** The two ways skills and declarations disagree: a method a metric names has no skill in its own folder; or one skill name is shipped by two plugins. */
export declare function skillProblems(folders: readonly PluginFolder[]): string[];
/**
 * The record directory as it was spelled before the rename. This is the only copy of that literal
 * in the tree: a second copy is a second answer to "which directory is the old one".
 */
export declare const LEGACY_DIR_NAME = ".pf";
/** The old record directory of one workspace root. */
export declare function legacyRecordDir(root: string): string;
/**
 * Whether this root holds a directory under the old name at all. A path that cannot be stat-ed is
 * not one: a root that is not there answers as the workspace that never had a record (a directory
 * that is there but cannot be read is thrown — the foundation's one reading, `isDirectoryThere`).
 */
export declare function hasLegacyRecord(root: string): boolean;
/**
 * Whether the old directory is one `init` laid down: the same marks every record directory carries,
 * `.gitignore` and `.gitattributes`. A `.pf` that is not marked is somebody else's directory that
 * happens to share the name, and the pipeline treats it as absent every place but `migrate`, which
 * says so rather than guessing.
 *
 * The marks are asked by the layout's one reading (`carriesInitMarks`, over the table's `INIT_MARKERS`),
 * not restated here: the day a third mark lands, both readings learn it at once.
 */
export declare function isRecognizableLegacyRecord(root: string): boolean;
/**
 * Why a workspace cannot simply be migrated by a person running `migrate 0.1.0`: the five refusals,
 * each one a fact about the tree, and each one an invitation to consult an agent rather than a
 * direction to edit something by hand. `absent` is not a refusal in that sense — it is the answer
 * a root with no old directory gets, and the one an already-migrated workspace gets.
 */
type MigrationRefusal =
/** No old record directory, or no new one either: nothing to move. */
'absent' |
/** Both directories are here, and only a person can say which records are the true ones. */
'both-present' |
/** A `.pf` nobody `init`-ed: not a record this pipeline laid down. */
'unrecognizable' |
/** The project's git tracks the old directory, so renaming it would half-remove it from history. */
'tracked-by-git' |
/** The cross-process lock is held: a run is in flight. */
'locked' |
/** A parallel-mode worktree is checked out, and worktree metadata holds absolute paths. */
'worktrees';
/** The reading of one preconditions pass: ready to move, or the one fact that stops it. */
type MigrationReading = {
  readonly ready: true;
  readonly legacyDir: string;
  readonly recordDir: string;
} | {
  readonly ready: false;
  readonly refusal: MigrationRefusal;
};
/**
 * The one reading of "may this workspace's records be moved", shared by `doctor` and `migrate`.
 *
 * The order is the order a person needs: what is here, whether it is ours, whether git or a running
 * process is holding it. A refusal says which of those it was and stops; there is no partial
 * readiness.
 */
export declare function migrationPreconditions(root: string, git?: GitRunner): Promise<MigrationReading>;
/**
 * The first thing the panel's link sends into a new session: a person clicks "let an agent finish
 * this", and the agent arrives already knowing which directory moved and what it is being asked to
 * do with it. It is a fixed sentence rather than a composed one — a prompt assembled from the
 * workspace would be a second place that spells both directories.
 */
export declare const CONSULT_PROMPT = "/sw-route 本工作区的记录目录已由 .pf 更名为 .superworker。请先解释这次变更的影响，再完成迁移。";
/**
 * The standing corner's unassigned-classification sentence, spelled here beside the migration
 * consult's so the panel carries no copy of it: one fixed instruction the host hands a fresh
 * session when the overview's unassigned gate is pressed, naming the tool and the two reading
 * words it may run. It judges nothing here — proposing how each unassigned node is handled is the
 * session's own conversation with its reader.
 */
export declare const UNASSIGNED_PROMPT: string;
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
export declare const ROSTER_FILE_NAME = "roster.json";
export declare const ROSTER_MAX_ENTRIES = 20;
export declare const ROSTER_MAX_WIDTH = 200;
interface RosterEntry {
  readonly host: string;
  readonly model: string;
  readonly note: string;
}
interface RosterDocument {
  readonly policy: string;
  readonly entries: readonly RosterEntry[];
}
export declare const EMPTY_ROSTER: RosterDocument;
/** Compute CJK-fair display width: wide/fullwidth = 2, zero-width/combining = 0, others = 1. */
export declare function rosterDisplayWidth(text: string): number;
/** Read the machine-layer model routing roster. Missing or corrupt files return an empty roster. */
export declare function readRoster(homeDir?: string): Promise<RosterDocument>;
/** Add or replace (never append) one `(host, model)` entry in the machine-layer roster. */
export declare function setRosterEntry(input: {
  readonly host: string;
  readonly model: string;
  readonly note: string;
}, homeDir?: string): Promise<RosterDocument>;
/** Remove one `(host, model)` entry from the machine-layer roster. Idempotent if absent. */
export declare function removeRosterEntry(input: {
  readonly host: string;
  readonly model: string;
}, homeDir?: string): Promise<RosterDocument>;
/** Set, replace, or clear (empty string) the machine-layer one-line routing policy. */
export declare function setRosterPolicy(rawPolicy: string, homeDir?: string): Promise<RosterDocument>;
/** Compact printable lines for `config describe` / `roster list`. Returns `[]` when empty. */
export declare function formatRosterLines(roster: RosterDocument): string[];
/**
 * Per (cycle, plugin) latest degradation event: one machine-local slot under
 * `<record>/meta/plugin-events/<cycle>/<plugin>.json` that records the last time a plugin's
 * insert was skipped or fell back because its routed host answered no preflight. One slot per
 * pair, overwritten in place — never appended to — so repeated events only grow `count` and
 * refresh `at`, and the store stays bounded no matter how often a line closes. This module keeps
 * the record's shape and its parse; the disk protocol — lock, read → count+1 → atomic write,
 * fast-path clear, skip-corrupted enumeration — is the slot store's one reading (`slot-store.ts`).
 *
 * A degradation is not a dispatch fault: it never enters `meta/relay-faults/`. It rides its own
 * store so a notification consumer later has a clean data plane, and the fields are closed —
 * no `why`, no prose of any kind; the recognizable WARNING line on the round's warnings stays
 * the human-facing account.
 *
 * A slot washes out on its own when the same plugin next triggers cleanly in the same cycle
 * (the caller dismisses it after a landing that needed no degradation), and a consumer may
 * dismiss it explicitly.
 */
interface PluginEventRecord {
  readonly v: 1;
  readonly kind: 'skipped' | 'fallback';
  readonly cycle: string;
  readonly plugin: string;
  /** The host the plugin's route named — the one that was offline. */
  readonly targetHost: string;
  /** Where the node really opens; a fallback's cell, never a skip's. */
  readonly actualHost?: string;
  readonly reason: 'host_offline';
  /** The node whose close asked this offer (the drain seam: the first sink it hangs behind). */
  readonly node: string;
  readonly count: number;
  readonly at: SecondsTimestamp;
}
interface PluginEventInput {
  readonly kind: 'skipped' | 'fallback';
  readonly cycle: string;
  readonly plugin: string;
  readonly targetHost: string;
  readonly actualHost?: string;
  readonly node: string;
}
/**
 * Overwrite the (cycle, plugin) slot with the latest degradation, incrementing `count` and
 * refreshing `at`; the kind may change between events, the slot is the same one either way. The
 * ledger lock, the counter read and the atomic landing are the slot store's one protocol.
 */
export declare function recordPluginEvent(projectRoot: string, input: PluginEventInput): Promise<PluginEventRecord>;
/**
 * Wash out one (cycle, plugin) slot — the auto-clear a clean trigger rides and the explicit
 * dismiss primitive a consumer calls. The fast path and the locked removal are the slot store's
 * clear (`clearSlot`): a clean round takes no ledger lock, and the removal is the foundation's
 * own retry protocol.
 */
export declare function dismissPluginEvent(projectRoot: string, cycleId: string, plugin: string): Promise<void>;
/**
 * Read every valid degradation-event slot under `<record>/meta/plugin-events/`, sorted by cycle
 * then plugin. Missing directories or corrupted individual files are skipped silently. The
 * per-cycle directory reading is the slot store's enumeration; this loop is only the store's
 * second axis (one directory of slots per cycle).
 */
export declare function readPluginEvents(projectRoot: string): Promise<PluginEventRecord[]>;
export { type AddedNode, type AdvanceFailure, type AdvanceReceipt, everyRow as COMMANDS, type CleanTempEntry, type CleanTempOptions, type CleanTempReport, type ConductorAdvanceInput, type ConductorDispatchInput, type ConductorDoctorOptions, type ConductorHandoffInput, type ConductorNamespace, type ConductorNamespaceOptions, type ConductorPluginCommandInput, type ConductorTarget, type ConfigDefault, type ConfigLayer, type ConfigLayerName, type ConfigNamespace, type ConfigReading, type ConfigSource, type ConfigValue, type CycleCloseInput, type CycleCreateInput, type CycleHolder, type CycleHolding, type CyclePathStep, type CyclePolicies, type CyclePolicySet, type CyclePolicyValue, type CyclePreflightHostReport, type CyclePreflightOptions, type CyclePreflightReport, type CycleRecord, type CycleStanding, type CycleStandingSignal, type CycleStandingStep, type CycleStartInput, type CyclesNamespace, type DagAddInput, type DagAddManyOptions, type DagAddManyRow, type DagInfo, type DagInfoEdge, type DagInfoOptions, type DagListFilter, type DagNamespace, type DagRemoveOptions, type DagSearchHit, type DagSearchOptions, type DagSplitReading, type DagUpdateInput, type DagValidationReport, type DiscoveredHost, type DispatchPreview, type DispatchReceipt, type DispatchRequest, type DoctorCheck, type DoctorReport, type ExcludeReading, type Executor, groupRows as GROUPS, type HandoffForm, type HandoffFormReading, type HandoffRecord, type HostCapability, type HostModel, type HostModelsReading, type HostPreflightCheck, type HostPreflightInput, type HostPreflightProbe, type HostsProbe, type InitPresetReading, type InitReport, type IssueDecision, type IssueLedger, type IssueRecord, type IssueSeverity, type IssueSource, type IssueStatus, type KnobSpec, type KnownGeneration, type LedgerInitOptions, type LedgerMigrateOptions, type LedgerNamespace, type LedgerRegisterOptions, type MergeDriverReading, type MicroTimestamp, type MigrationReading, type MigrationRefusal, type MigrationReport, type NextPlan, type NodeContext, type NodeContextEntry, type NodeMode, type NodeRecord, type NodeResult, type NodeStatus, type NodeSummary, type NodeWeight, type NormalizedOffer, type OpenedSession, type ParsedVerbArgs, type PluginAction, type PluginBase, type PluginCommandAnswer, type PluginCommandCell, type PluginCommandEntry, type PluginContext, type PluginDeclaration, type PluginEventInput, type PluginEventRecord, type PluginFolder, type PluginGraphSnapshot, type PluginImplModule, type PluginInsertTarget, type PluginKnobCell, type PluginKnobKind, type PluginMetricCell, type PluginOffer, type PluginReadingCell, type PluginReadingEntry, type PluginScan, type PluginSkillFolder, type PluginSourceCell, type PluginTiming, type PreflightSeverity, type PreparedDispatch, type PreparedNode, type PresetValue, type ProbedHost, type RecordLocations, type RecordLockOptions, type RecordOpenOptions, type RecordPaths, type RelayFaultInput, type RelayFaultRecord, type RosterDocument, type RosterEntry, type RouteSessionAnchor, type RouteSessionReading, type SecondsTimestamp, type SessionHost, type SessionNoteEntry, type SessionNoteRecord, type SessionNoteRole, type SessionNoteSummary, type SessionShow, type SessionsNamespace, type SettlePreview, type SettlePreviewSeam, type SimulationScript, type StarterPresetName, type StarterPresetStanding, type Superworker, type UsageError, type VerbFlagCell, type VerbFlagKind, type VerbRunner, type VerbSpec, type VerbSurface, type VerbSurfaceTables, type WordsIO, type WordsIndex };