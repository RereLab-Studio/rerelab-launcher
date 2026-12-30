'use strict';
/**
 * Langue du launcher. Le code écrit toujours en français ; ici, chaque texte affiché passe par le dictionnaire.
 * Sert dans la page (I18N.start) et dans le programme principal (require).
 */
const I18N = (() => {
  const LIST = [['fr', 'Français', 'fr-FR'], ['en', 'English', 'en-GB'], ['es', 'Español', 'es-ES'], ['de', 'Deutsch', 'de-DE']];
  const words = typeof LANGUES === 'object' ? LANGUES : require('./langues.js');
  let lang = 'fr', exact = new Map(), rules = [], done = new Map();
  const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function set(l) {
    const i = LIST.findIndex((x) => x[0] === l); lang = i > 0 ? l : 'fr'; exact = new Map(); rules = []; done = new Map(); if (i < 1) return lang;
    for (const w of words) {
      const k = w[0].trim(), v = w[i].trim();
      if (!k.includes('{}')) { exact.set(k, v); continue; }
      const parts = k.split('{}'), solid = parts.join('').replace(/[^\p{L}]/gu, '').length; if (!solid) continue;
      rules.push({ n: parts.join('').length, few: solid < 6, hint: parts.reduce((a, b) => (b.length > a.length ? b : a)), re: new RegExp(`^${parts.map(quote).join('([\\s\\S]*?)')}$`), out: v.split('{}') });
    }
    rules.sort((a, b) => b.n - a.n); return lang;
  }
  function core(t, deep) {
    const hit = exact.get(t); if (hit !== undefined) return hit;
    if (deep > 3 || t.length > 1500) return t;
    for (const r of rules) {
      if (t.length < r.n || !t.includes(r.hint)) continue;
      const m = r.re.exec(t); if (!m || (r.few && m.some((x, i) => i && x.length > 40))) continue;
      return r.out.reduce((a, b, i) => a + tr(m[i] ?? '', deep + 1) + b);
    }
    // Plusieurs morceaux collés : chacun est traduit, seulement si on les connaît tous.
    for (const [cut, glue] of [['\n', '\n'], [/(?<=[.!?…]) (?=\S)/, ' '], [' : ', ': '], [', ', ', '], [' · ', ' · ']]) {
      const parts = t.split(cut); if (parts.length < 2 || parts.length > 24) continue;
      const next = parts.map((x) => core(x, deep + 1)); if (next.every((x, i) => x !== parts[i] || !/\p{L}{2}/u.test(x) || exact.has(x))) return next.join(glue);
      if (glue === ' ' && next.some((x, i) => x !== parts[i])) return next.join(glue);
    }
    return t;
  }
  /** Traduit un texte français. Un texte inconnu ressort tel quel. */
  function tr(s, deep = 0) {
    if (lang === 'fr' || typeof s !== 'string' || !/\p{L}/u.test(s)) return s;
    const old = done.get(s); if (old !== undefined) return old;
    const a = s.match(/^\s*/)[0], b = s.slice(a.length).match(/\s*$/)[0], out = a + core(s.slice(a.length, s.length - b.length), deep) + b;
    if (done.size > 6000) done.clear(); if (!deep) done.set(s, out); return out;
  }
  const locale = () => LIST.find((x) => x[0] === lang)[2];

  // Page : chaque texte ajouté ou modifié est traduit avant d'être peint.
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'], seen = new WeakMap(), seenAttr = new WeakMap();
  function text(n) { if (seen.get(n) === n.data) return; const p = n.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; const v = tr(n.data); seen.set(n, v); if (v !== n.data) n.data = v; }
  function attrs(e) { for (const a of ATTRS) { const v = e.getAttribute(a); if (!v) continue; let m = seenAttr.get(e); if (!m) seenAttr.set(e, m = {}); if (m[a] === v) continue; const t = m[a] = tr(v); if (t !== v) e.setAttribute(a, t); } }
  function walk(root) {
    if (lang === 'fr' || !root) return root;
    if (root.nodeType === 3) { text(root); return root; }
    if (root.nodeType !== 1 || root.closest('[translate=no]')) return root;
    attrs(root); const w = document.createTreeWalker(root, 5, (n) => (n.nodeType === 1 && n.getAttribute('translate') === 'no' ? 2 : 1));
    for (let n; (n = w.nextNode());) n.nodeType === 3 ? text(n) : attrs(n); return root;
  }
  function start(l) {
    set(l); document.documentElement.lang = lang; if (lang === 'fr') return;
    walk(document.documentElement);
    new MutationObserver((all) => { for (const m of all) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.target.nodeType === 3) { if (!m.target.parentElement?.closest('[translate=no]')) text(m.target); } else attrs(m.target); } })
      .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /** Drapeaux dessinés, coins ronds : aucun fichier à charger. */
  const FLAGS = {
    fr: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#0055a4" d="M0 0h10v20H0z"/><path fill="#ef4135" d="M20 0h10v20H20z"/>',
    en: '<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/><path stroke="#c8102e" stroke-width="1.5" d="M0 0l30 20M30 0L0 20"/><path stroke="#fff" stroke-width="6.6" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/>',
    es: '<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/><path fill="#aa151b" d="M8 7.600h4v3.200a2 2 0 01-4 0z"/><path fill="#c8a200" d="M8.300 6.300h3.400v1H8.300z"/>',
    de: '<path fill="#000" d="M0 0h30v6.700H0z"/><path fill="#d00" d="M0 6.700h30v6.600H0z"/><path fill="#ffce00" d="M0 13.300h30V20H0z"/>',
  };
  const flag = (l) => `<svg class="drapeau" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FLAGS[l] || FLAGS.fr}</svg>`;
  return { LIST, set, tr, walk, start, flag, locale, get lang() { return lang; } };
})();
if (typeof module === 'object') module.exports = I18N;
else I18N.start(new URLSearchParams(location.search).get('langue') || (() => { try { return localStorage.getItem('langue'); } catch { return null; } })() || 'fr');
