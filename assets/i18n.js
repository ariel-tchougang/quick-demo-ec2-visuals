/* UI strings (EN/FR) and the small text helpers every other file uses. */
(function (global) {
  'use strict';

  const L = { lang: 'en', price: 'index' };

  // A string, or { en, fr }. Placeholders: {name}.
  function tr(x, params) {
    let s = (x && typeof x === 'object') ? (x[L.lang] !== undefined ? x[L.lang] : x.en) : x;
    if (s === undefined || s === null) return '';
    s = String(s);
    // French typography: no line break before ? ! : ; or inside « ».
    if (L.lang === 'fr') s = s.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return s;
  }

  const esc = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Minimal inline markdown: `code`, **bold**, *italic*. Code spans are left untouched,
  // so `begins_with(SK, "2026")` never turns into emphasis. Escapes everything else.
  const md = s => String(s).split(/(`[^`]+`)/).map(part => (
    part.length > 1 && part[0] === '`' && part[part.length - 1] === '`'
      ? `<code>${esc(part.slice(1, -1))}</code>`
      : esc(part)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
  )).join('');

  // For <option> text and title attributes, where markup is not allowed.
  const plain = s => String(s).replace(/`/g, '').replace(/\*\*/g, '').replace(/\*/g, '');

  // --- Numbers, money, durations, sizes (locale-aware) -----------------------

  const locale = () => (L.lang === 'fr' ? 'fr-FR' : 'en-US');

  function num(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    const d = digits === undefined ? (Math.abs(n) < 10 && n % 1 !== 0 ? 1 : 0) : digits;
    return Number(n).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // 1234567 → "1.2M" / "1,2 M"
  function compact(n) {
    if (!isFinite(n)) return '—';
    const a = Math.abs(n);
    const fr = L.lang === 'fr';
    const unit = (v, en, frU) => num(v, v < 10 && v % 1 !== 0 ? 1 : 0) + (fr ? ' ' + frU : en);
    if (a >= 1e9) return unit(Math.round(n / 1e8) / 10, 'B', 'Md');
    if (a >= 1e6) return unit(Math.round(n / 1e5) / 10, 'M', 'M');
    if (a >= 1e4) return unit(Math.round(n / 1e2) / 10, 'k', 'k');
    return num(n, a < 10 && n % 1 !== 0 ? 1 : 0);
  }

  function usd(n) {
    if (!isFinite(n)) return '—';
    const d = n === 0 ? 0 : n < 0.1 ? 3 : n < 100 ? 2 : 0;
    const v = num(n, d);
    return L.lang === 'fr' ? `${v} $` : `$${v}`;
  }

  // Seconds → "850 ms", "12 s", "4 min 10 s", "1 h 08 min"
  function dur(sec) {
    if (!isFinite(sec)) return '—';
    if (sec < 1) return `${num(sec * 1000, sec < 0.01 ? 1 : 0)} ms`;
    if (sec < 60) return `${num(sec, sec < 10 ? 1 : 0)} s`;
    const m = Math.round(sec / 60 * 10) / 10;
    if (sec < 3600) {
      const mm = Math.floor(sec / 60);
      const ss = Math.round(sec - mm * 60);
      return ss && mm < 10 ? `${mm} min ${ss} s` : `${num(Math.round(m))} min`;
    }
    const h = Math.floor(sec / 3600);
    const mm = Math.round((sec - h * 3600) / 60);
    return `${h} h ${String(mm).padStart(2, '0')} min`;
  }

  // Kilobytes → "800 KB" / "800 Ko", "40 GB" / "40 Go"
  function size(kb) {
    const fr = L.lang === 'fr';
    const u = fr ? ['o', 'Ko', 'Mo', 'Go', 'To'] : ['B', 'KB', 'MB', 'GB', 'TB'];
    if (kb > 0 && kb < 1) return `${num(kb, 1)} ${u[1]}`;
    let v = kb * 1024;
    let i = 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return `${num(v, v < 10 && v % 1 !== 0 ? 1 : 0)} ${u[i]}`;
  }

  const pct = (x, d) => `${num(x * 100, d === undefined ? (x > 0 && x < 0.1 ? 1 : 0) : d)} %`;

  // Prices: 'index' (On-Demand = 100, no Region) or 'usd' (the reference instance, in dollars).
  // amount(v, ref): v and ref in dollars; ref is the all On-Demand bill of the same usage.
  function amount(v, ref) {
    if (!isFinite(v)) return '—';
    if (L.price === 'usd') return usd(v);
    return num(ref ? v / ref * 100 : 0, 0);
  }
  const amountUnit = () => (L.price === 'usd'
    ? tr({ en: '$ per month', fr: '$ par mois' })
    : tr({ en: 'index, all On-Demand = 100', fr: 'indice, tout On-Demand = 100' }));

  const UI = {
    title: { en: 'EC2, visually', fr: 'EC2, en visuel' },
    subtitle: { en: 'Instances, pricing, placement · a simulation, no AWS call', fr: 'Instances, tarification, placement · une simulation, aucun appel AWS' },
    overview: { en: 'Home', fr: 'Accueil' },
    language: { en: 'Language', fr: 'Langue' },
    themeToDark: { en: 'Switch to night mode', fr: 'Passer en mode nuit' },
    themeToLight: { en: 'Switch to day mode', fr: 'Passer en mode jour' },
    prices: { en: 'Prices', fr: 'Prix' },
    priceIndex: { en: 'Index', fr: 'Indice' },
    priceUsd: { en: '$', fr: '$' },
    priceIndexTitle: { en: 'Prices as an index: all On-Demand = 100 (no Region needed)', fr: 'Prix en indice : tout On-Demand = 100 (sans Région)' },
    priceUsdTitle: { en: 'Prices in dollars: m7i.large, us-east-1, Linux, list prices checked 2026-12-12', fr: 'Prix en dollars : m7i.large, us-east-1, Linux, prix publics relevés le 2026-12-12' },
    chapterInstances: { en: 'Choosing an instance', fr: 'Choisir l’instance' },
    chapterPricing: { en: 'Pricing options', fr: 'Options de tarification' },
    chapterPlacement: { en: 'Placement groups', fr: 'Placement groups' },
    scenario: { en: 'Scenario', fr: 'Scénario' },
    tryIt: { en: 'Try it', fr: 'À essayer' },
    send: { en: 'Run', fr: 'Lancer' },
    reset: { en: 'Reset', fr: 'Réinitialiser' },
    point: { en: 'The point', fr: 'À retenir' },
    facts: { en: 'Good to know', fr: 'Bon à savoir' },
    request: { en: 'The call', fr: "L'appel" },
    pressSend: { en: 'Press **Run** (or `Enter`) to play the scenario.', fr: 'Appuyez sur **Lancer** (ou `Entrée`) pour jouer le scénario.' },
    min: { en: 'min', fr: 'min' },
    disclaimer: {
      en: 'Teaching simulation, no AWS call. Rules and limits follow the AWS documentation (checked 2026-12-12 and 2026-12-13); discounts are the averages AWS publishes; Spot prices, timings and dedicated prices are illustrative.',
      fr: 'Simulation pédagogique, aucun appel AWS. Règles et limites conformes à la documentation AWS (vérifiée les 2026-12-12 et 2026-12-13) ; remises = moyennes publiées par AWS ; prix Spot, durées et prix dédiés indicatifs.',
    },
    keys: {
      en: '← → scenes · 1–9, 0 jump · Home · Enter run · R reset',
      fr: '← → scènes · 1–9, 0 accès direct · Origine accueil · Entrée lancer · R réinitialiser',
    },
  };

  global.L = L;
  global.UI = UI;
  global.H = { tr, esc, md, plain, num, compact, usd, dur, size, pct, amount, amountUnit };
})(window);
