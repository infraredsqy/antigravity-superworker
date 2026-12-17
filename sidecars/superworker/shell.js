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
      var push = function () {
        return Promise.all([refreshSessions(), fetchFrame(workspaceRoot)]).then(
          function (results) {
            var answer = results[1]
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
    backfillProjectPreset: function (_sessionId, workspaceRoot, preset) {
      return postOutcome('/api/ui/preset', { root: workspaceRoot, layer: 'project', action: 'backfill', preset: preset })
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
    if (!incoming) return
    var nextIds = Array.isArray(incoming.ids) ? incoming.ids.filter(function (id) { return typeof id === 'string' && id.length > 0 }) : []
    var nextById = incoming.byId && typeof incoming.byId === 'object' ? incoming.byId : {}
    sessionsSnapshot.ids.splice.apply(sessionsSnapshot.ids, [0, sessionsSnapshot.ids.length].concat(nextIds))
    Object.keys(sessionsSnapshot.byId).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(nextById, key)) delete sessionsSnapshot.byId[key]
    })
    Object.keys(nextById).forEach(function (key) {
      sessionsSnapshot.byId[key] = nextById[key]
    })
    syncKnownIds(nextIds)
  }

  function refreshSessions() {
    return callApi('/api/ui/sessions').then(
      function (answer) {
        sessionsSettled = true
        applySessions(answer)
      },
      function () {
        sessionsSettled = true
      },
    )
  }

  function parseRgbColor(cssColor) {
    if (typeof cssColor !== 'string') return null
    var m = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(cssColor.trim())
    if (!m) return null
    if (m[4] !== undefined) {
      var rawAlpha = m[4]
      var alpha = rawAlpha.endsWith('%') ? parseFloat(rawAlpha) / 100 : parseFloat(rawAlpha)
      if (!Number.isFinite(alpha) || alpha <= 0) return null
    }
    var r = Number(m[1])
    var g = Number(m[2])
    var b = Number(m[3])
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null
    return { r: r, g: g, b: b }
  }

  function isDarkBackground() {
    var candidates = [document.body, document.documentElement]
    for (var i = 0; i < candidates.length; i += 1) {
      var el = candidates[i]
      if (!el) continue
      var rgb = parseRgbColor(window.getComputedStyle(el).backgroundColor)
      if (rgb !== null) return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) < 128
    }
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    return true
  }

  /* The standalone stylesheet switches its panel-owned map palette via `body[data-ds-dark-theme]`;
   * mirror the host's computed canvas polarity onto `document.body` so dark Antigravity themes and
   * the dark standalone fallback do not paint the light map ground. */
  function syncThemePolarity() {
    if (typeof document === 'undefined' || !document.body || typeof window.getComputedStyle !== 'function') return
    if (isDarkBackground()) {
      if (!document.body.hasAttribute('data-ds-dark-theme')) document.body.setAttribute('data-ds-dark-theme', '')
    } else if (document.body.hasAttribute('data-ds-dark-theme')) {
      document.body.removeAttribute('data-ds-dark-theme')
    }
  }

  function observeThemePolarity() {
    if (typeof document === 'undefined' || !document.body || typeof window.getComputedStyle !== 'function') return
    if (typeof MutationObserver === 'function') {
      var observer = new MutationObserver(syncThemePolarity)
      var attrFilter = ['class', 'style', 'data-theme', 'data-color-theme', 'data-vscode-theme-kind', 'data-color-scheme']
      if (document.documentElement) observer.observe(document.documentElement, { attributes: true, attributeFilter: attrFilter })
      observer.observe(document.body, { attributes: true, attributeFilter: attrFilter })
      if (document.head) observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    }
    if (typeof window.matchMedia === 'function') {
      var media = window.matchMedia('(prefers-color-scheme: dark)')
      if (media && typeof media.addEventListener === 'function') media.addEventListener('change', syncThemePolarity)
      else if (media && typeof media.addListener === 'function') media.addListener(syncThemePolarity)
    }
    if (typeof window.addEventListener === 'function') window.addEventListener('load', syncThemePolarity)
  }

  function boot() {
    var container = document.getElementById('superworker-root')
    if (!container) return
    syncThemePolarity()
    observeThemePolarity()
    var prefs = prefsSource()
    var workspaces = workspaceSource()
    var mount = function (items) {
      knownSessionsOf(items).forEach(function (id) { knownSessions.add(id) })
      ui.mountSuperworkerPanel({
        container: container,
        port: port,
        sessionId: SESSION_ID,
        prefs: prefs,
        workspaces: workspaces,
        sessions: sessionsSnapshot,
        windows: ui.NO_WINDOWS,
        knownSessions: knownSessions,
        openSession: openSession,
        includeGlobalSettings: true,
        host: 'antigravity',
      })
    }
    /* The known-session set is read once at mount (it is the panel's static prop), so the first
     * workspace and session reads land before the panel draws; both keep refreshing afterwards.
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
    setInterval(refreshSessions, WORKSPACES_POLL_MS)
    setTimeout(mountOnce, 2000)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
