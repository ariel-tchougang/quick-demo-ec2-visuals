'use strict';
// Run from quick-demo-ec2-visuals/:  node --test
// Loads the page scripts without a browser, then renders every scene for every combination of its
// controls (the samples of a text control), in both languages and both price modes. Catches missing translations, "undefined",
// "NaN" and exceptions before they reach the projector.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'assets');
const ctx = { console, Math, JSON, Number, String, Array, Object, Set, Map, isFinite, Intl };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
['i18n.js', 'engine.js', 'instances.js', 'charts.js', 'scenes-instances.js', 'scenes-pricing.js', 'scenes-placement.js', 'overview.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
});
const { SCENES, L, H, OVERVIEW } = ctx;

// Every { en, fr } object reachable from the scenes must have both languages.
function walk(x, where, seen) {
  if (!x || typeof x !== 'object' || seen.has(x)) return;
  seen.add(x);
  if ('en' in x || 'fr' in x) {
    assert.ok(typeof x.en === 'string' && x.en.length, `missing en at ${where}`);
    assert.ok(typeof x.fr === 'string' && x.fr.length, `missing fr at ${where}`);
    return;
  }
  Object.keys(x).forEach(k => walk(x[k], `${where}.${k}`, seen));
}

function combos(sc) {
  let out = [{}];
  sc.controls.forEach(c => {
    const values = c.type === 'toggle' ? [false, true] : c.type === 'text' ? c.samples : (typeof c.options === 'function' ? c.options({}) : c.options).map(o => o.value);
    const next = [];
    out.forEach(s => values.forEach(v => next.push(Object.assign({}, s, { [c.id]: v }))));
    out = next;
  });
  return out;
}

const bad = /undefined|NaN|\[object Object\]|Infinity/;

test('fourteen scenes, unique ids, three chapters in course order', () => {
  assert.equal(SCENES.length, 14);
  assert.equal(new Set(SCENES.map(s => s.id)).size, 14);
  assert.deepEqual(Array.from(new Set(SCENES.map(s => s.chapter))), ['instances', 'pricing', 'placement']);
  assert.deepEqual(Array.from(SCENES.filter(s => s.chapterStart), s => s.id), ['decode', 'choose', 'placement']);
});

test('every text exists in English and French', () => {
  walk(SCENES, 'SCENES', new Set());
  walk(ctx.UI, 'UI', new Set());
  SCENES.forEach(sc => combos(sc).forEach(s => {
    const r = sc.compute(s);
    if (sc.banner) walk(sc.banner(s, r), `${sc.id}.banner`, new Set());
    if (r.error && sc.error) walk(sc.error(s, r), `${sc.id}.error`, new Set());
  }));
});

test('every scene renders every combination, in both languages and price modes', () => {
  let renders = 0;
  ['en', 'fr'].forEach(lang => ['index', 'usd'].forEach(price => {
    L.lang = lang;
    L.price = price;
    SCENES.forEach(sc => combos(sc).forEach(s => {
      const r = sc.compute(s);
      [0, 0.3, 0.7, 1].forEach(f => {
        const html = sc.stage(s, r, f);
        assert.ok(!bad.test(html), `${sc.id} ${JSON.stringify(s)} f=${f} ${lang}/${price}: ${(html.match(bad) || [])[0]}`);
        renders++;
      });
      const b = sc.banner && sc.banner(s, r);
      if (b) assert.ok(!bad.test(H.tr(b.text, b.params)), `${sc.id} banner ${JSON.stringify(s)}`);
      const code = sc.code && sc.code(s, r);
      if (code) assert.ok(!bad.test(code), `${sc.id} code`);
      const facts = typeof sc.facts === 'function' ? sc.facts(s) : sc.facts;
      (facts || []).forEach(x => assert.ok(!bad.test(H.tr(x))));
    }));
    assert.ok(!bad.test(OVERVIEW.render(SCENES)));
  }));
  assert.ok(renders > 500);
});

test('the default state of every scene is one of its options', () => {
  SCENES.forEach(sc => sc.controls.forEach(c => {
    if (c.type === 'toggle') return assert.equal(typeof c.default, 'boolean');
    if (c.type === 'text') return assert.ok(c.samples.includes(c.default), `${sc.id}.${c.id}`);
    const values = (typeof c.options === 'function' ? c.options({}) : c.options).map(o => o.value);
    assert.ok(values.includes(c.default), `${sc.id}.${c.id}`);
  }));
});

test('the index mode shows the On-Demand reference as 100', () => {
  L.price = 'index';
  assert.equal(H.amount(50, 50), '100');
  L.price = 'usd';
  L.lang = 'en';
  assert.equal(H.amount(12.5, 50), '$12.50');
});
