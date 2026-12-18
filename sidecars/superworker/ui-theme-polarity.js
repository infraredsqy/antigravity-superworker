/**
 * The client half of the theme bridge: the host's computed canvas polarity, mirrored onto
 * `document.body` as `data-ds-dark-theme` — the switch the standalone panel's own stylesheet turns
 * its map palette with, so a dark Antigravity theme and the dark standalone fallback never paint a
 * light map ground. The server half is `ui-theme.mjs` (the palette bridge as a stylesheet); this
 * file is its polarity half, loaded as its own script before the shell mounts the panel.
 *
 * What is the host's polarity: the computed `background-color` of `body`, then `html` (an
 * `rgb()`/`rgba()` string with a non-zero alpha; an alpha of 0 counts as unstated), falling back to
 * `prefers-color-scheme: dark` when neither states one. The change sources: the theme-relevant
 * attributes on `html` and `body`, any theme swap in `head`, and the OS scheme itself.
 */
;(function () {
  'use strict'

  var POLARITY_ATTRIBUTES = ['class', 'style', 'data-theme', 'data-color-theme', 'data-vscode-theme-kind', 'data-color-scheme']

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
      if (document.documentElement) observer.observe(document.documentElement, { attributes: true, attributeFilter: POLARITY_ATTRIBUTES })
      observer.observe(document.body, { attributes: true, attributeFilter: POLARITY_ATTRIBUTES })
      if (document.head) observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    }
    if (typeof window.matchMedia === 'function') {
      var media = window.matchMedia('(prefers-color-scheme: dark)')
      if (media && typeof media.addEventListener === 'function') media.addEventListener('change', syncThemePolarity)
      else if (media && typeof media.addListener === 'function') media.addListener(syncThemePolarity)
    }
    if (typeof window.addEventListener === 'function') window.addEventListener('load', syncThemePolarity)
  }

  window.SuperworkerThemePolarity = {
    syncThemePolarity: syncThemePolarity,
    observeThemePolarity: observeThemePolarity,
  }
})()
