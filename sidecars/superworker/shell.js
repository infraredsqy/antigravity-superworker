/**
 * The browser thin shell: the road between the standalone panel and this sidecar's HTTP face.
 *
 * It fills in the seams a foreign host owes the panel — the port (every read and write over this
 * origin's `/api/ui/…` endpoints), the preferences (the panel's own switches, kept in the sidecar's
 * data directory), the workspace list (the sidecar's registered projects merged with the host's
 * open workspace), and the session windows (honestly empty: no live transcript exists to show, so
 * none is drawn) — then mounts the panel from the vendored artifact. Nothing here redraws the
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
      var push = function () {
        return fetchFrame(workspaceRoot).then(
          function (answer) {
            lastVersion = answer.version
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
            if (answer.version === lastVersion) return
            return push()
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
      return post('/api/ui/instruction', { root: workspaceRoot, action: 'add', text: text, scope: scope, cycle: cycle }).catch(refusedOutcome)
    },
    write: function (verb, _sessionId, workspaceRoot, id) {
      return post('/api/ui/instruction', { root: workspaceRoot, action: verb, id: id }).catch(refusedOutcome)
    },
    addSpark: function (_sessionId, workspaceRoot, title, note) {
      return post('/api/ui/spark', { root: workspaceRoot, action: 'add', title: title, note: note }).catch(refusedOutcome)
    },
    dropSpark: function (_sessionId, workspaceRoot, id) {
      return post('/api/ui/spark', { root: workspaceRoot, action: 'drop', id: id }).catch(refusedOutcome)
    },
    readConfig: function (_sessionId, workspaceRoot) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=project').then(function (answer) { return answer.config })
    },
    readLineConfig: function (_sessionId, workspaceRoot, cycle) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=cycle&cycle=' + encodeURIComponent(cycle)).then(function (answer) { return answer.config })
    },
    readGlobalConfig: function (_sessionId, workspaceRoot) {
      return callApi('/api/ui/config?root=' + encodeURIComponent(workspaceRoot) + '&layer=global').then(function (answer) { return answer.config })
    },
    setConfig: function (_sessionId, workspaceRoot, key, value) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'project', action: 'set', key: key, value: value }).catch(refusedOutcome)
    },
    unsetConfig: function (_sessionId, workspaceRoot, key) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'project', action: 'unset', key: key }).catch(refusedOutcome)
    },
    setLineConfig: function (_sessionId, workspaceRoot, cycle, key, value) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'cycle', cycle: cycle, action: 'set', key: key, value: value }).catch(refusedOutcome)
    },
    unsetLineConfig: function (_sessionId, workspaceRoot, cycle, key) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'cycle', cycle: cycle, action: 'unset', key: key }).catch(refusedOutcome)
    },
    setGlobalConfig: function (_sessionId, workspaceRoot, key, value) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'global', action: 'set', key: key, value: value }).catch(refusedOutcome)
    },
    unsetGlobalConfig: function (_sessionId, workspaceRoot, key) {
      return post('/api/ui/config', { root: workspaceRoot, layer: 'global', action: 'unset', key: key }).catch(refusedOutcome)
    },
    applyGlobalPreset: function (_sessionId, workspaceRoot, preset) {
      return post('/api/ui/preset', { root: workspaceRoot, layer: 'global', action: 'apply', preset: preset }).catch(refusedOutcome)
    },
    resetGlobalConfig: function (_sessionId, workspaceRoot) {
      return post('/api/ui/preset', { root: workspaceRoot, layer: 'global', action: 'reset' }).catch(refusedOutcome)
    },
    backfillProjectPreset: function (_sessionId, workspaceRoot, preset) {
      return post('/api/ui/preset', { root: workspaceRoot, layer: 'project', action: 'backfill', preset: preset }).catch(refusedOutcome)
    },
    openNodeSession: function (_sessionId, workspaceRoot, cycle, node) {
      return post('/api/ui/open', { root: workspaceRoot, kind: 'node', cycle: cycle, node: node }).then(
        function (answer) { return answer.ok === false ? refusedOutcome(answer) : { ok: true, text: '', session: answer.session } },
        refusedOutcome,
      )
    },
    consultMigration: function (_sessionId, workspaceRoot) {
      return post('/api/ui/open', { root: workspaceRoot, kind: 'migration' }).then(
        function (answer) { return answer.ok === false ? refusedOutcome(answer) : { ok: true, text: '', session: answer.session } },
        refusedOutcome,
      )
    },
    consultRoute: function (_sessionId, workspaceRoot) {
      return post('/api/ui/open', { root: workspaceRoot, kind: 'route' }).then(
        function (answer) { return answer.ok === false ? refusedOutcome(answer) : { ok: true, text: '', session: answer.session } },
        refusedOutcome,
      )
    },
    consultConduct: function (_sessionId, workspaceRoot) {
      return post('/api/ui/open', { root: workspaceRoot, kind: 'conduct' }).then(
        function (answer) { return answer.ok === false ? refusedOutcome(answer) : { ok: true, text: '', session: answer.session } },
        refusedOutcome,
      )
    },
    consultUnassigned: function (_sessionId, workspaceRoot) {
      return post('/api/ui/open', { root: workspaceRoot, kind: 'unassigned' }).then(
        function (answer) { return answer.ok === false ? refusedOutcome(answer) : { ok: true, text: '', session: answer.session } },
        refusedOutcome,
      )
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

    var prefsFromDoc = function (doc) {
      var prefs = Object.assign({}, ui.DEFAULT_PREFS)
      if (!doc || typeof doc !== 'object') return prefs
      var byKey = {}
      Object.keys(ui.PANEL_PREF_FIELDS).forEach(function (field) {
        byKey[ui.PANEL_PREF_FIELDS[field]] = field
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
        var optimistic = Object.assign({}, snapshot.prefs)
        optimistic[field] = value
        var previous = snapshot
        put({
          prefs: optimistic,
          status: snapshot.status,
          settled: true,
          revision: snapshot.revision,
          writable: true,
          refused: false,
        })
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
          put(Object.assign({}, previous, { refused: true }))
          return false
        })
      },
    }
  }

  /* ---- the workspace list: the sidecar's projects, merged with the host's open workspace ---- */

  function workspaceSource() {
    var listeners = new Set()
    var snapshot = { items: [] }
    var publish = function () { for (var listener of listeners) listener() }
    var same = function (left, right) { return JSON.stringify(left) === JSON.stringify(right) }

    var hostPaths = function () {
      var uris = window.sidecar && typeof window.sidecar.getWorkspaceUris === 'function'
        ? window.sidecar.getWorkspaceUris()
        : []
      if (!Array.isArray(uris)) return []
      return uris.map(function (uri) {
        if (typeof uri !== 'string') return null
        var raw = uri.startsWith('file:///') ? decodeURIComponent(uri.slice('file://'.length)) : uri
        return raw.replace(/[\\/]+$/, '')
      }).filter(function (path) { return typeof path === 'string' && path.length > 0 })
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
      hostPaths().forEach(function (path) {
        seen[path] = true
        items.push({ workspaceId: path, path: path, title: titleOf(path), sessionIds: [SESSION_ID] })
      })
      var remote = answer && Array.isArray(answer.items) ? answer.items : []
      remote.forEach(function (item) {
        if (!item || typeof item.path !== 'string' || item.path.length === 0) return
        var path = item.path.replace(/[\\/]+$/, '')
        if (seen[path]) {
          items.forEach(function (held) {
            if (held.path === path && Array.isArray(item.sessionIds)) held.sessionIds = item.sessionIds
          })
          return
        }
        seen[path] = true
        items.push({
          workspaceId: path,
          path: path,
          title: typeof item.title === 'string' && item.title.length > 0 ? item.title : titleOf(path),
          sessionIds: Array.isArray(item.sessionIds) ? item.sessionIds : [],
        })
      })
      return { items: items }
    }

    var refresh = function () {
      return callApi('/api/ui/workspaces').then(function (answer) {
        var next = merge(answer)
        if (!same(snapshot, next)) {
          snapshot = next
          publish()
        }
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

  /* ---- the mount: seams filled, panel drawn ---- */

  function knownSessionsOf(items) {
    var known = new Set()
    items.forEach(function (item) {
      (item.sessionIds || []).forEach(function (id) { known.add(id) })
    })
    return known
  }

  function boot() {
    var container = document.getElementById('superworker-root')
    if (!container) return
    var prefs = prefsSource()
    var workspaces = workspaceSource()
    var mount = function (items) {
      ui.mountSuperworkerPanel({
        container: container,
        port: port,
        sessionId: SESSION_ID,
        prefs: prefs,
        workspaces: workspaces,
        windows: ui.NO_WINDOWS,
        knownSessions: knownSessionsOf(items),
      })
    }
    /* The known-session set is read once at mount (it is the panel's static prop), so the first
     * workspace read lands before the panel draws; the selector itself keeps living afterwards.
     * The list's own subscription carries the arrival — a two-second bound keeps a dead backend
     * from holding the panel off the page. */
    var mounted = false
    var mountOnce = function () {
      if (mounted) return
      mounted = true
      mount(workspaces.getSnapshot().items)
    }
    var offList = workspaces.subscribe(function () {
      if (workspaces.getSnapshot().items.length > 0) {
        offList()
        mountOnce()
      }
    })
    setTimeout(mountOnce, 2000)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
