/**
 * The browser thin shell: the road between the standalone panel and this sidecar's HTTP face.
 *
 * It fills in the seams a foreign host owes the panel — the port (every read and write over this
 * origin's `/api/ui/…` endpoints), the preferences (the panel's own switches, kept in the sidecar's
 * data directory), the workspace list (the sidecar's registered projects merged with the host's
 * open workspace), and the session windows (polled from `/api/ui/events`, backed by the host's
 * `transcript.jsonl` log, only while the Overview tab watches session ids) — then mounts the panel from the vendored artifact. Nothing here redraws the
 * panel or re-reads the records: the panel is the record's face, this shell is only its road in.
 *
 * Change awareness rides the backend's directory fingerprint: `watch` pushes the first frame at
 * once, then polls the one cheap version number and refetches a full frame only when the record
 * tree actually moved. No push channel is fabricated, no live stream is invented.
 */
;(function () {
  'use strict'

  var ui = window.SuperworkerUI
  if (!ui || typeof ui.mountSuperworkerPanel !== 'function') return

  /** The pseudo session id this seat carries: the sidecar road has no conversation of its own. */
  var SESSION_ID = 'antigravity'
  var VERSION_POLL_MS = 1500
  var SESSIONS_REFRESH_MS = 4500
  var EVENTS_POLL_MS = 2000
  var WORKSPACES_POLL_MS = 5000

  var sidecarFetch = window.sidecar && typeof window.sidecar.fetch === 'function'
    ? function (path, init) { return window.sidecar.fetch(path, init) }
    : function (path, init) { return fetch(path, init) }

  function textOf(error) {
    return error && typeof error.message === 'string' ? error.message : String(error)
  }

  function request(path, init) {
    return sidecarFetch(path, init).then(function (res) {
      return res.text().then(function (text) {
        var body = null
        try { body = text.length > 0 ? JSON.parse(text) : null } catch (error) { body = undefined }
        if (body === undefined) throw new Error('unparsable-answer')
        return { status: res.status, body: body }
      })
    })
  }

  function callApi(path, init) {
    return request(path, init).then(function (answer) {
      if (answer.status !== 200 || !answer.body || answer.body.ok !== true) {
        var detail = answer.body && typeof answer.body.error === 'string' ? answer.body.error : 'transport-failed'
        throw new Error(detail)
      }
      return answer.body
    })
  }

  function post(path, payload) {
    return callApi(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  }

  function refusedOutcome(error) {
    return { ok: false, code: 'tool-refused', detail: textOf(error) }
  }

  function postOutcome(path, payload) {
    return request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(function (answer) {
      if (answer.status === 200 && answer.body && typeof answer.body === 'object') {
        if (answer.body.ok === true) return answer.body
        if (answer.body.ok === false) {
          var code = typeof answer.body.code === 'string' && answer.body.code.length > 0 ? answer.body.code : 'tool-refused'
          var detail = typeof answer.body.detail === 'string'
            ? answer.body.detail
            : (typeof answer.body.error === 'string' ? answer.body.error : undefined)
          return detail !== undefined ? { ok: false, code: code, detail: detail } : { ok: false, code: code }
        }
      }
      var errDetail = answer.body && typeof answer.body.error === 'string' ? answer.body.error : 'transport-failed'
      return { ok: false, code: 'tool-refused', detail: errDetail }
    }, refusedOutcome)
  }

  function openDoor(payload) {
    return postOutcome('/api/ui/open', payload).then(function (answer) {
      return answer.ok === true ? { ok: true, text: '', session: answer.session } : answer
    })
  }

  /* ---- the port: every reading the panel draws, every write it makes ---- */

  function fetchFrame(workspaceRoot) {
    return callApi('/api/ui/frame?root=' + encodeURIComponent(workspaceRoot)).then(function (answer) {
      return { version: answer.version, frame: answer.frame }
    })
  }

  function frameOf(workspaceRoot, failure) {
    return {
      workspaceRoot: workspaceRoot,
      at: Date.now(),
      reading: null,
      sessions: null,
      failure: failure,
    }
  }

  function sleep(ms) {
    return new Promise(function (resolvePromise) { setTimeout(resolvePromise, ms) })
  }

  var port = {
    source: 'carrier',
    watch: function (_sessionId, workspaceRoot, onFrame) {
      var live = true
      var lastVersion = null
      var lastFrame = null
      var lastSessionsAt = 0
      var push = function () {
        lastSessionsAt = Date.now()
        return Promise.all([refreshSessions(), fetchFrame(workspaceRoot)]).then(
          function (results) {
            var answer = results[1]
            lastVersion = answer.version
            lastFrame = answer.frame
            if (live) onFrame(answer.frame)
          },
          function (error) {
            if (live) onFrame(frameOf(workspaceRoot, { code: 'transport-failed', detail: textOf(error) }))
          },
        )
      }
      push()
      ;(function poll() {
        sleep(VERSION_POLL_MS).then(function () {
          if (!live) return
          return callApi('/api/ui/version?root=' + encodeURIComponent(workspaceRoot)).then(function (answer) {
            if (!live) return
            if (answer.version !== lastVersion) return push()
            if (Date.now() - lastSessionsAt < SESSIONS_REFRESH_MS) return
            lastSessionsAt = Date.now()
            return refreshSessions().then(function (changed) {
              if (!changed || !live || lastFrame === null) return
              var refreshed = Object.assign({}, lastFrame, { at: Date.now() })
              lastFrame = refreshed
              onFrame(refreshed)
            })
          }).catch(function () { /* a missed beat keeps the last frame on screen */ }).then(poll)
        })
      })()
      return function () { live = false }
    },
    read: function (_sessionId, workspaceRoot) {
      return fetchFrame(workspaceRoot).then(function (answer) {
        if (!answer.frame || !answer.frame.reading) throw new Error('read-refused')
        return answer.frame.reading
      })
    },
    readSessions: function (_sessionId, workspaceRoot) {
      return fetchFrame(workspaceRoot).then(function (answer) {
        if (!answer.frame || !answer.frame.sessions) throw new Error('read-refused')
        return answer.frame.sessions
      })
    },
    say: function (_sessionId, workspaceRoot, text, scope, cycle) {
      return postOutcome('/api/ui/instruction', { root: workspaceRoot, action: 'add', text: text, scope: scope, cycle: cycle })
    },
    write: function (verb, _sessionId, workspaceRoot, id) {
      return postOutcome('/api/ui/instruction', { root: workspaceRoot, action: verb, id: id })
    },
    addSpark: function (_sessionId, workspaceRoot, title, note) {
      return postOutcome('/api/ui/spark', { root: workspaceRoot, action: 'add', title: title, note: note })
    },
    dropSpark: function (_sessionId, workspaceRoot, id) {
      return postOutcome('/api/ui/spark', { root: workspaceRoot, action: 'drop', id: id })
    },
    doneSpark: function (_sessionId, workspaceRoot, id) {
      return postOutcome('/api/ui/spark', { root: workspaceRoot, action: 'done', id: id })
    },
    readConfig: function (_sessionId, workspaceRoot) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=project').then(function (answer) { return answer.config })
    },
    readLineConfig: function (_sessionId, workspaceRoot, cycle) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=cycle&cycle=' + encodeURIComponent(cycle)).then(function (answer) { return answer.config })
    },
    readNodeConfig: function (_sessionId, workspaceRoot, node) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=node&node=' + encodeURIComponent(node)).then(function (answer) { return answer.config })
    },
    readGlobalConfig: function (_sessionId, workspaceRoot) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=global').then(function (answer) { return answer.config })
    },
    setConfig: function (_sessionId, workspaceRoot, key, value) {
      return postOutcome('/api/ui/config', { root: workspaceRoot, layer: 'project', action: 'set', key: key, value: value })
    },
    unsetConfig: function (_sessionId, workspaceRoot, key, host) {
      var body = { root: workspaceRoot, layer: 'project', action: 'unset', key: key }
      if (typeof host === 'string' && host.length > 0) body.host = host
      return postOutcome('/api/ui/config', body)
    },
    setLineConfig: function (_sessionId, workspaceRoot, cycle, key, value) {
      return postOutcome('/api/ui/config', { root: workspaceRoot, layer: 'cycle', cycle: cycle, action: 'set', key: key, value: value })
    },
    unsetLineConfig: function (_sessionId, workspaceRoot, cycle, key, host) {
      var body = { root: workspaceRoot, layer: 'cycle', cycle: cycle, action: 'unset', key: key }
      if (typeof host === 'string' && host.length > 0) body.host = host
      return postOutcome('/api/ui/config', body)
    },
    setNodeConfig: function (_sessionId, workspaceRoot, node, key, value) {
      return postOutcome('/api/ui/config', { root: workspaceRoot, layer: 'node', node: node, action: 'set', key: key, value: value })
    },
    unsetNodeConfig: function (_sessionId, workspaceRoot, node, key, host) {
      var body = { root: workspaceRoot, layer: 'node', node: node, action: 'unset', key: key }
      if (typeof host === 'string' && host.length > 0) body.host = host
      return postOutcome('/api/ui/config', body)
    },
    setGlobalConfig: function (_sessionId, workspaceRoot, key, value) {
      return postOutcome('/api/ui/config', { root: workspaceRoot, layer: 'global', action: 'set', key: key, value: value })
    },
    unsetGlobalConfig: function (_sessionId, workspaceRoot, key) {
      return postOutcome('/api/ui/config', { root: workspaceRoot, layer: 'global', action: 'unset', key: key })
    },
    applyGlobalPreset: function (_sessionId, workspaceRoot, preset) {
      return postOutcome('/api/ui/preset', { root: workspaceRoot, layer: 'global', action: 'apply', preset: preset })
    },
    resetGlobalConfig: function (_sessionId, workspaceRoot) {
      return postOutcome('/api/ui/preset', { root: workspaceRoot, layer: 'global', action: 'reset' })
    },
    readRoster: function (_sessionId, _workspaceRoot) {
      return callApi('/api/ui/roster').then(function (answer) {
        return {
          maxEntries: answer.maxEntries,
          maxWidth: answer.maxWidth,
          policy: answer.policy,
          entries: answer.entries,
          hosts: answer.hosts,
        }
      })
    },
    readRosterModels: function (_sessionId, _workspaceRoot, host) {
      var safeHost = typeof host === 'string' ? host : ''
      return callApi('/api/ui/roster/models?host=' + encodeURIComponent(safeHost)).then(function (answer) {
        return {
          host: answer.host,
          supported: answer.supported,
          models: answer.models,
        }
      })
    },
    setRosterEntry: function (_sessionId, _workspaceRoot, host, model, note) {
      return postOutcome('/api/ui/roster', { action: 'set', host: host, model: model, note: note })
    },
    removeRosterEntry: function (_sessionId, _workspaceRoot, host, model) {
      return postOutcome('/api/ui/roster', { action: 'remove', host: host, model: model })
    },
    setRosterPolicy: function (_sessionId, _workspaceRoot, policy) {
      return postOutcome('/api/ui/roster', { action: 'policy', policy: policy })
    },
    backfillProjectPreset: function (_sessionId, workspaceRoot, preset) {
      return postOutcome('/api/ui/preset', { root: workspaceRoot, layer: 'project', action: 'backfill', preset: preset })
    },
    readPluginEvents: function (_sessionId, workspaceRoot) {
      return callApi('/api/ui/plugin-events?root=' + encodeURIComponent(workspaceRoot)).then(function (answer) { return answer.events })
    },
    dismissPluginEvent: function (_sessionId, workspaceRoot, cycle, plugin) {
      return postOutcome('/api/ui/plugin-events', { root: workspaceRoot, action: 'dismiss', cycle: cycle, plugin: plugin })
    },
    openNodeSession: function (_sessionId, workspaceRoot, cycle, node) {
      return openDoor({ root: workspaceRoot, kind: 'node', cycle: cycle, node: node })
    },
    consultMigration: function (_sessionId, workspaceRoot) {
      return openDoor({ root: workspaceRoot, kind: 'migration' })
    },
    consultRoute: function (_sessionId, workspaceRoot) {
      return openDoor({ root: workspaceRoot, kind: 'route' })
    },
    consultConduct: function (_sessionId, workspaceRoot) {
      return openDoor({ root: workspaceRoot, kind: 'conduct' })
    },
    consultUnassigned: function (_sessionId, workspaceRoot) {
      return openDoor({ root: workspaceRoot, kind: 'unassigned' })
    },
  }

  /* ---- the preferences: the panel's own switches, kept in the sidecar's data directory ---- */

  function prefsSource() {
    var listeners = new Set()
    var snapshot = {
      prefs: ui.DEFAULT_PREFS,
      status: 'loading',
      settled: true,
      revision: undefined,
      writable: true,
      refused: false,
    }
    var publish = function () { for (var listener of listeners) listener() }
    var same = function (left, right) { return JSON.stringify(left) === JSON.stringify(right) }
    var put = function (next) {
      if (same(snapshot, next)) return
      snapshot = next
      publish()
    }

    var PREF_FIELD_TO_PROP = { pinnedTabs: 'pinned' }

    var prefsFromDoc = function (doc) {
      var prefs = Object.assign({}, ui.DEFAULT_PREFS)
      if (!doc || typeof doc !== 'object') return prefs
      var byKey = {}
      Object.keys(ui.PANEL_PREF_FIELDS).forEach(function (field) {
        byKey[ui.PANEL_PREF_FIELDS[field]] = Object.prototype.hasOwnProperty.call(PREF_FIELD_TO_PROP, field)
          ? PREF_FIELD_TO_PROP[field]
          : field
      })
      Object.keys(doc).forEach(function (key) {
        var field = byKey[key]
        if (field === undefined) return
        var def = prefs[field]
        var raw = doc[key]
        if (typeof def === 'boolean' && typeof raw === 'boolean') prefs[field] = raw
        else if (typeof def === 'number' && typeof raw === 'number' && Number.isFinite(raw)) prefs[field] = raw
        else if (typeof def === 'string' && typeof raw === 'string') prefs[field] = raw
        else if (Array.isArray(def) && Array.isArray(raw)) prefs[field] = raw.filter(function (word) { return typeof word === 'string' })
        else if (def !== null && typeof def === 'object' && raw !== null && typeof raw === 'object' && !Array.isArray(raw)) prefs[field] = raw
      })
      return prefs
    }

    var refresh = function () {
      return callApi('/api/ui/prefs').then(function (answer) {
        put({
          prefs: prefsFromDoc(answer.doc),
          status: 'ready',
          settled: true,
          revision: typeof answer.revision === 'number' ? answer.revision : undefined,
          writable: true,
          refused: snapshot.refused,
        })
      }).catch(function () {
        put({
          prefs: Object.assign({}, ui.DEFAULT_PREFS),
          status: 'unavailable',
          settled: true,
          revision: undefined,
          writable: false,
          refused: snapshot.refused,
        })
      })
    }
    refresh()

    return {
      subscribe: function (listener) {
        listeners.add(listener)
        return function () { listeners.delete(listener) }
      },
      getSnapshot: function () { return snapshot },
      write: function (field, value) {
        var key = ui.PANEL_PREF_FIELDS[field]
        if (key === undefined) return Promise.resolve(false)
        /* No local provisional value and no rollback path: the last confirmed prefs stay on screen
         * until the server answers with the document it actually stored. */
        return post('/api/ui/prefs', { field: key, value: value }).then(function (answer) {
          put({
            prefs: prefsFromDoc(answer.doc),
            status: 'ready',
            settled: true,
            revision: typeof answer.revision === 'number' ? answer.revision : undefined,
            writable: true,
            refused: false,
          })
          return true
        }, function () {
          put(Object.assign({}, snapshot, { refused: true }))
          return false
        })
      },
    }
  }

  /* ---- the workspace list: the sidecar's projects, merged with the host's open workspace ---- */

  function workspaceSource() {
    var listeners = new Set()
    var snapshot = { items: [] }
    var hostUris = []
    var lastRemote = null
    var publish = function () { for (var listener of listeners) listener() }
    var same = function (left, right) { return JSON.stringify(left) === JSON.stringify(right) }

    var parseHostUri = function (uri) {
      if (typeof uri !== 'string') return null
      var raw = uri
      if (uri.startsWith('file:///')) {
        var sliced = uri.slice('file://'.length)
        try { raw = decodeURIComponent(sliced) } catch (_error) { raw = sliced }
        raw = raw.replace(/^\/([a-zA-Z]:\/)/, '$1')
      }
      raw = raw.replace(/[\\/]+$/, '')
      return raw.length > 0 ? raw : null
    }

    var workspaceKey = function (path) {
      /* This is the client's one key spelling, and it folds a drive path exactly the way the
       * registry's `projectKeyOf` does on Windows (separator-fold, trailing-strip, case-fold) —
       * the alignment test in tests/ui-shell.test.mjs pins the two ports to one grouping, so a
       * workspace the server registered and the host handed over cannot draw as two rows. */
      var normalized = path.replace(/\\/g, '/').replace(/\/+$/, '')
      return /^[a-zA-Z]:(\/|$)/.test(normalized) ? normalized.toLowerCase() : normalized
    }

    var mergeSessionIds = function (existing, incoming) {
      var out = []
      var seenIds = {}
      ;[existing || [], incoming || []].forEach(function (list) {
        list.forEach(function (id) {
          if (typeof id === 'string' && id.length > 0 && !seenIds[id]) {
            seenIds[id] = true
            out.push(id)
          }
        })
      })
      return out
    }

    var titleOf = function (path) {
      var parts = path.split(/[\\/]/).filter(function (part) { return part.length > 0 })
      return parts.length > 0 ? parts[parts.length - 1] : path
    }

    var merge = function (answer) {
      var items = []
      var seen = {}
      /* The host's open workspace is this seat's own bucket: the pseudo session rides in its
       * sessionIds, so the panel reads it before anything is picked. */
      hostUris.map(parseHostUri).filter(function (path) { return path !== null }).forEach(function (path) {
        var key = workspaceKey(path)
        if (seen[key]) return
        var entry = { workspaceId: path, path: path, title: titleOf(path), sessionIds: [SESSION_ID] }
        seen[key] = entry
        items.push(entry)
      })
      var remote = answer && Array.isArray(answer.items) ? answer.items : []
      remote.forEach(function (item) {
        if (!item || typeof item.path !== 'string' || item.path.length === 0) return
        var path = item.path.replace(/[\\/]+$/, '')
        var key = workspaceKey(path)
        var incomingIds = Array.isArray(item.sessionIds) ? item.sessionIds : []
        if (seen[key]) {
          seen[key].sessionIds = mergeSessionIds(seen[key].sessionIds, incomingIds)
          return
        }
        var entry = {
          workspaceId: path,
          path: path,
          title: typeof item.title === 'string' && item.title.length > 0 ? item.title : titleOf(path),
          sessionIds: mergeSessionIds([], incomingIds),
        }
        seen[key] = entry
        items.push(entry)
      })
      return { items: items }
    }

    var recompute = function () {
      var next = merge(lastRemote)
      if (!same(snapshot, next)) {
        snapshot = next
        publish()
      }
    }

    var applyHostUris = function (uris) {
      if (!Array.isArray(uris)) return
      hostUris = uris.slice()
      recompute()
    }

    if (window.sidecar && typeof window.sidecar.getWorkspaceUris === 'function') {
      var result = window.sidecar.getWorkspaceUris()
      if (Array.isArray(result)) applyHostUris(result)
      else if (result && typeof result.then === 'function') result.then(applyHostUris, function () {})
    }
    if (window.sidecar && typeof window.sidecar.onWorkspaceChange === 'function') {
      window.sidecar.onWorkspaceChange(applyHostUris)
    }

    var refresh = function () {
      return callApi('/api/ui/workspaces').then(function (answer) {
        lastRemote = answer
        recompute()
      }).catch(function () { /* an absent list keeps the last one; the selector hides itself */ })
    }
    refresh()
    setInterval(refresh, WORKSPACES_POLL_MS)

    return {
      subscribe: function (listener) {
        listeners.add(listener)
        return function () { listeners.delete(listener) }
      },
      getSnapshot: function () { return snapshot },
    }
  }

  /* ---- the session event windows: polled on demand from /api/ui/events ---- */

  function sessionWindowsSource() {
    var EMPTY_LIVE = Object.freeze({})
    var listeners = new Set()
    var snapshot = Object.freeze({})
    var sigs = {}
    var watched = []
    var inFlight = {}
    var timer = null
    var generation = 0

    var publish = function (next) {
      snapshot = next
      for (var listener of listeners) listener()
    }

    var rebuildSnapshot = function (nextMap) {
      var out = {}
      watched.forEach(function (id) {
        if (Object.prototype.hasOwnProperty.call(nextMap, id)) out[id] = nextMap[id]
      })
      return out
    }

    var fetchOne = function (id, gen) {
      if (inFlight[id]) return
      inFlight[id] = true
      callApi('/api/ui/events?id=' + encodeURIComponent(id)).then(
        function (answer) {
          delete inFlight[id]
          if (gen !== generation || watched.indexOf(id) === -1) return
          var events = Array.isArray(answer.events) ? answer.events : []
          var sig = JSON.stringify(events)
          if (sigs[id] === sig) return
          sigs[id] = sig
          var next = rebuildSnapshot(snapshot)
          next[id] = events
          publish(next)
        },
        function () {
          delete inFlight[id]
        },
      )
    }

    var stopTimer = function () {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
    }

    var schedulePoll = function () {
      stopTimer()
      if (watched.length === 0) return
      var gen = generation
      timer = setTimeout(function () {
        timer = null
        if (gen !== generation || watched.length === 0) return
        watched.forEach(function (id) { fetchOne(id, gen) })
        schedulePoll()
      }, EVENTS_POLL_MS)
    }

    return {
      getSnapshot: function () { return snapshot },
      getLive: function () { return EMPTY_LIVE },
      subscribe: function (listener) {
        listeners.add(listener)
        return function () { listeners.delete(listener) }
      },
      watch: function (ids) {
        var next = []
        var seen = {}
        ;(Array.isArray(ids) ? ids : []).forEach(function (id) {
          if (typeof id === 'string' && id.length > 0 && !seen[id]) {
            seen[id] = true
            next.push(id)
          }
        })
        var same = next.length === watched.length && next.every(function (id, idx) { return id === watched[idx] })
        if (same) return
        var prev = watched
        watched = next
        generation += 1
        inFlight = {}

        var dropped = false
        var nextMap = {}
        next.forEach(function (id) {
          if (Object.prototype.hasOwnProperty.call(snapshot, id)) nextMap[id] = snapshot[id]
        })
        prev.forEach(function (id) {
          if (!seen[id]) {
            delete sigs[id]
            dropped = true
          }
        })
        if (dropped) publish(nextMap)

        if (watched.length === 0) {
          stopTimer()
          return
        }
        var gen = generation
        watched.forEach(function (id) { fetchOne(id, gen) })
        schedulePoll()
      },
    }
  }

  /* ---- the mount: seams filled, panel drawn ---- */

  function knownSessionsOf(items) {
    var known = new Set()
    items.forEach(function (item) {
      (item.sessionIds || []).forEach(function (id) { known.add(id) })
    })
    return known
  }

  var openSession = window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.toggleConversation === 'function'
    ? function (target) {
        if (typeof target === 'string' && target.length > 0) {
          window.sidecar.ui.toggleConversation(target)
        }
      }
    : undefined

  var sessionsSnapshot = { ids: [], byId: {} }
  var knownSessions = new Set()
  var sessionsSettled = false

  function syncKnownIds(ids) {
    if (!Array.isArray(ids)) return
    ids.forEach(function (id) {
      if (typeof id === 'string' && id.length > 0) knownSessions.add(id)
    })
  }

  function applySessions(answer) {
    var incoming = answer && answer.sessions && typeof answer.sessions === 'object' ? answer.sessions : null
    if (!incoming) return false
    var nextIds = Array.isArray(incoming.ids) ? incoming.ids.filter(function (id) { return typeof id === 'string' && id.length > 0 }) : []
    var nextById = incoming.byId && typeof incoming.byId === 'object' ? incoming.byId : {}
    var prevSig = JSON.stringify(sessionsSnapshot)
    sessionsSnapshot.ids.splice.apply(sessionsSnapshot.ids, [0, sessionsSnapshot.ids.length].concat(nextIds))
    Object.keys(sessionsSnapshot.byId).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(nextById, key)) delete sessionsSnapshot.byId[key]
    })
    Object.keys(nextById).forEach(function (key) {
      sessionsSnapshot.byId[key] = nextById[key]
    })
    syncKnownIds(nextIds)
    return JSON.stringify(sessionsSnapshot) !== prevSig
  }

  function refreshSessions() {
    return callApi('/api/ui/sessions').then(
      function (answer) {
        sessionsSettled = true
        return applySessions(answer)
      },
      function () {
        sessionsSettled = true
        return false
      },
    )
  }

  function boot() {
    var container = document.getElementById('superworker-root')
    if (!container) return
    /* The theme bridge's polarity half is its own module (`ui-theme-polarity.js`, loaded before
     * this shell); the shell only wires it on, it does not judge colors itself. */
    var themePolarity = window.SuperworkerThemePolarity
    if (themePolarity && typeof themePolarity.syncThemePolarity === 'function') {
      themePolarity.syncThemePolarity()
      themePolarity.observeThemePolarity()
    }
    var prefs = prefsSource()
    var workspaces = workspaceSource()
    var windows = sessionWindowsSource()
    var mount = function (items) {
      knownSessionsOf(items).forEach(function (id) { knownSessions.add(id) })
      ui.mountSuperworkerPanel({
        container: container,
        port: port,
        sessionId: SESSION_ID,
        prefs: prefs,
        workspaces: workspaces,
        sessions: sessionsSnapshot,
        windows: windows,
        knownSessions: knownSessions,
        openSession: openSession,
        includeGlobalSettings: true,
        host: 'antigravity',
      })
    }
    /* The known-session set rides the one watch channel: the panel reads it lazily at re-render
     * (the open-session gates read the live set, the overview memo reads the snapshot's current
     * contents), so the pre-mount prefetch lands before the panel draws and every watch push —
     * frame or no — refreshes it afterwards. No second timer polls the same endpoint beside it.
     * A two-second bound keeps a dead backend from holding the panel off the page. */
    var mounted = false
    var mountOnce = function () {
      if (mounted) return
      mounted = true
      mount(workspaces.getSnapshot().items)
    }
    var tryMount = function () {
      if (workspaces.getSnapshot().items.length > 0 && sessionsSettled) {
        offList()
        mountOnce()
      }
    }
    var offList = workspaces.subscribe(function () {
      knownSessionsOf(workspaces.getSnapshot().items).forEach(function (id) { knownSessions.add(id) })
      tryMount()
    })
    refreshSessions().then(tryMount)
    setTimeout(mountOnce, 2000)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
