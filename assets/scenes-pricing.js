/* Chapter 2, scenes 5-10: pricing options. The numbers come from engine.js. */
(function (global) {
  'use strict';

  const { tr, esc, md, num, usd, pct, amount, amountUnit } = global.H;
  const { EC2, VIZ, L } = global;
  const SCENES = global.SCENES = global.SCENES || [];

  const T = (en, fr) => ({ en, fr });
  const DAYS = [T('Mon', 'Lun'), T('Tue', 'Mar'), T('Wed', 'Mer'), T('Thu', 'Jeu'), T('Fri', 'Ven'), T('Sat', 'Sam'), T('Sun', 'Dim')];
  const dayTick = i => tr(DAYS[Math.min(6, Math.floor(i / 24))]);
  const hourTip = i => `${tr(DAYS[Math.floor(i / 24) % 7])} ${String(i % 24).padStart(2, '0')}:00`;
  const unitSub = () => amountUnit();
  const priceNote = () => (L.price === 'usd'
    ? tr(T('Dollars: m7i.large, us-east-1, Linux, list price $0.1008/h (checked 2026-12-12).', 'Dollars : m7i.large, us-east-1, Linux, prix public 0,1008 $/h (relevé le 2026-12-12).'))
    : tr(T('Index: the same usage, all On-Demand = 100. No Region needed.', 'Indice : le même usage, tout en On-Demand = 100. Sans Région.')));

  // --- Scene 5: which option for which workload ---------------------------------------------------

  const OPT = {
    ondemand: { icon: '⏱️', name: 'On-Demand', commit: T('None', 'Aucun'), disc: '—', stop: T('No', 'Non'), iso: T('Shared', 'Partagée'),
      hotel: T('The posted rate, by the night.', 'Le prix affiché, à la nuit.') },
    savings: { icon: '🤝', name: 'Savings Plans', commit: T('$ per hour, 1 or 3 years', '$ par heure, 1 ou 3 ans'), disc: T('up to 72 %', 'jusqu’à 72 %'), stop: T('No', 'Non'), iso: T('Shared', 'Partagée'),
      hotel: T('A budget per hour, spent in any of the chain’s hotels.', 'Un budget horaire, dépensé dans n’importe quel hôtel de la chaîne.') },
    reserved: { icon: '📅', name: 'Reserved Instances', commit: T('An instance type, 1 or 3 years', 'Un type d’instance, 1 ou 3 ans'), disc: T('up to 72 %', 'jusqu’à 72 %'), stop: T('No', 'Non'), iso: T('Shared', 'Partagée'),
      hotel: T('A yearly contract for one type of room, in one hotel.', 'Un contrat annuel pour un type de chambre, dans un hôtel.') },
    spot: { icon: '🏷️', name: 'Spot', commit: T('None', 'Aucun'), disc: T('up to 90 %', 'jusqu’à 90 %'), stop: T('Yes, 2 minutes’ notice', 'Oui, 2 minutes de préavis'), iso: T('Shared', 'Partagée'),
      hotel: T('Unsold rooms, cheap; you may be asked to leave.', 'Les chambres invendues, pas chères ; on peut vous demander de partir.') },
    dedicated: { icon: '🔒', name: 'Dedicated Instances', commit: T('None (or RI / SP on top)', 'Aucun (ou RI / SP en plus)'), disc: '—', stop: T('No', 'Non'), iso: T('Hardware for your account only', 'Matériel pour votre seul compte'),
      hotel: T('A floor for your company only; you don’t choose which.', 'Un étage pour votre seule entreprise ; vous ne choisissez pas lequel.') },
    host: { icon: '🏢', name: 'Dedicated Hosts', commit: T('A whole server (On-Demand or reservation)', 'Un serveur entier (On-Demand ou réservation)'), disc: T('up to 70 % (reservation)', 'jusqu’à 70 % (réservation)'), stop: T('No', 'Non'), iso: T('A physical server, cores visible', 'Un serveur physique, cœurs visibles'),
      hotel: T('The whole building; bring your own furniture.', 'Le bâtiment entier ; apportez vos meubles.') },
  };

  const WHY = {
    ondemand: { best: T('nobody knows the pattern yet: no promise, no regret.', 'personne ne connaît encore le profil : pas de promesse, pas de regret.'), ok: T('always possible, for the part you can’t predict.', 'toujours possible, pour la part qu’on ne peut pas prévoir.') },
    savings: { best: T('a steady load: promise the floor, get the discount.', 'une charge régulière : on promet le socle, on obtient la remise.'), ok: T('for the floor of the curve only.', 'pour le socle de la courbe seulement.'), no: T('no commitment without a known pattern.', 'pas d’engagement sans profil connu.') },
    reserved: { ok: T('works, but AWS recommends Savings Plans: same discount, more flexibility.', 'possible, mais AWS recommande les Savings Plans : même remise, plus de souplesse.'), no: T('no commitment without a known pattern.', 'pas d’engagement sans profil connu.') },
    spot: { best: T('it can stop and resume: the deepest discount.', 'elle peut s’arrêter et reprendre : la remise la plus forte.'), ok: T('possible for the interruptible part, check the isolation needs.', 'possible pour la part interruptible, vérifier les besoins d’isolement.'), no: T('it must not be interrupted.', 'elle ne doit pas être interrompue.') },
    dedicated: { best: T('hardware used by your account only, nothing to manage.', 'du matériel utilisé par votre seul compte, rien à gérer.'), ok: T('isolated, but no visibility of the cores for per-core licences.', 'isolé, mais pas de visibilité des cœurs pour des licences par cœur.'), no: T('shared tenancy is already isolated: no need to pay for this.', 'la location partagée est déjà isolée : inutile de payer pour ça.') },
    host: { best: T('you see the sockets and cores: bring your per-core licences.', 'vous voyez sockets et cœurs : apportez vos licences par cœur.'), ok: T('isolated too, but you pay for the whole server.', 'isolé aussi, mais vous payez tout le serveur.'), no: T('a whole server, paid even when half empty.', 'un serveur entier, payé même à moitié vide.') },
  };

  SCENES.push({
    id: 'choose',
    chapter: 'pricing',
    chapterStart: true,
    minutes: 3,
    duration: 1600,
    title: T('Which option for which workload?', 'Quelle option pour quelle charge ?'),
    short: T('Choose', 'Choisir'),
    story: T('The coffee chain runs several workloads on EC2. Before talking about prices, answer three questions about one of them. The nightly statistics, for instance: they run every night, and they can stop and resume.',
      'La chaîne de cafés fait tourner plusieurs charges sur EC2. Avant de parler prix, répondez à trois questions sur l’une d’elles. Les statistiques de nuit, par exemple : elles tournent chaque nuit, et peuvent s’arrêter puis reprendre.'),
    point: T('The choice follows the workload, not the lowest price. Most companies combine several options.', 'Le choix suit la charge, pas le prix le plus bas. La plupart des entreprises combinent plusieurs options.'),
    controls: [
      { id: 'interrupt', type: 'select', default: 'yes', label: T('Can it be interrupted?', 'Peut-on l’interrompre ?'), options: [
        { value: 'yes', label: T('Yes: it can stop and resume', 'Oui : elle peut s’arrêter et reprendre') },
        { value: 'no', label: T('No: customers are waiting', 'Non : des clients attendent') }] },
      { id: 'pattern', type: 'select', default: 'steady', label: T('How does it run?', 'Comment tourne-t-elle ?'), options: [
        { value: 'steady', label: T('Steadily, for years to come', 'Régulièrement, pour des années') },
        { value: 'peaks', label: T('A steady floor, plus peaks', 'Un socle régulier, plus des pics') },
        { value: 'unknown', label: T('Nobody knows yet (a new app)', 'On ne sait pas encore (une nouvelle appli)') }] },
      { id: 'constraint', type: 'select', default: 'none', label: T('Isolation or licences?', 'Isolement ou licences ?'), options: [
        { value: 'none', label: T('No special need', 'Aucun besoin particulier') },
        { value: 'compliance', label: T('Compliance: hardware for us only', 'Conformité : du matériel pour nous seuls') },
        { value: 'licences', label: T('Licences counted per core (till software)', 'Licences comptées par cœur (logiciel de caisse)') }] },
    ],
    compute: s => EC2.choose(s),
    stage(s, r, f) {
      const cards = EC2.OPTIONS.map((k, i) => {
        const o = OPT[k];
        const lit = f >= 1 || f * 6 > i;
        const fit = lit ? r.fit[k] : 'wait';
        const why = WHY[k][r.fit[k]];
        return `<div class="opt-card fit-${fit}">
          <div class="opt-head"><span class="opt-icon" aria-hidden="true">${o.icon}</span><span class="opt-name">${esc(o.name)}</span>
            ${lit ? `<span class="opt-badge">${fit === 'best' ? '✅' : fit === 'ok' ? '➖' : '✖'}</span>` : ''}</div>
          <dl class="kv small">
            <dt>${tr(T('Commitment', 'Engagement'))}</dt><dd>${typeof o.commit === 'string' ? esc(o.commit) : tr(o.commit)}</dd>
            <dt>${tr(T('Discount', 'Remise'))}</dt><dd>${typeof o.disc === 'string' ? esc(o.disc) : tr(o.disc)}</dd>
            <dt>${tr(T('Interrupted?', 'Interrompue ?'))}</dt><dd>${tr(o.stop)}</dd>
            <dt>${tr(T('Hardware', 'Matériel'))}</dt><dd>${tr(o.iso)}</dd>
          </dl>
          <div class="opt-hotel">🏨 ${md(tr(o.hotel))}</div>
          ${lit && why ? `<div class="opt-why">${md(tr(why))}</div>` : ''}
        </div>`;
      }).join('');
      return `<div class="opt-grid">${cards}</div>`;
    },
    banner(s, r) {
      const names = r.best.map(k => OPT[k].name);
      return { kind: 'ok', text: T('For this workload: **{list}**. Combine them: each option covers the part of the load it fits.', 'Pour cette charge : **{list}**. On les combine : chaque option couvre la part de la charge qui lui convient.'),
        params: { list: names.join(' + ') } };
    },
    facts: [
      T('Same instance, same hardware generation: the pricing option changes the bill, not the performance.', 'Même instance, même génération de matériel : l’option de tarification change la facture, pas les performances.'),
      T('*“We recommend Savings Plans over Reserved Instances.”* (Amazon EC2 User Guide)', '*« We recommend Savings Plans over Reserved Instances. »* (Amazon EC2 User Guide)'),
      T('A discount is not a capacity guarantee: only a **zonal** Reserved Instance, or an On-Demand Capacity Reservation, reserves capacity in an Availability Zone.', 'Une remise n’est pas une garantie de capacité : seule une Reserved Instance **zonale**, ou une On-Demand Capacity Reservation, réserve de la capacité dans une zone de disponibilité.'),
      T('Shared tenancy is not “less secure”: each instance is isolated from the others by the hypervisor. Dedicated options answer compliance and licensing needs.', 'La location partagée n’est pas « moins sûre » : chaque instance est isolée des autres par l’hyperviseur. Les options dédiées répondent à des besoins de conformité et de licences.'),
    ],
  });

  // --- Scene 6: On-Demand, per second -------------------------------------------------------------

  SCENES.push({
    id: 'ondemand',
    chapter: 'pricing',
    minutes: 3,
    duration: 2600,
    title: T('On-Demand: billed per second', 'On-Demand : facturé à la seconde'),
    short: T('On-Demand', 'On-Demand'),
    story: T('A developer of the loyalty app has a test instance. It is used on weekdays, from 9:00 to 18:00. Nobody committed to anything: it is On-Demand.',
      'Une développeuse de l’appli fidélité a une instance de test. Elle sert en semaine, de 9 h à 18 h. Personne ne s’est engagé à rien : c’est de l’On-Demand.'),
    point: T('No commitment, and you pay for what runs. Stopping what isn’t used is the first saving, before any discount.', 'Aucun engagement, et on paie ce qui tourne. Arrêter ce qui ne sert pas est la première économie, avant toute remise.'),
    controls: [
      { id: 'schedule', type: 'select', default: 'always', label: T('The instance runs', 'L’instance tourne'), options: [
        { value: 'always', label: T('24/7, never stopped', '24\u00a0h/24, 7 j/7, jamais arrêtée') },
        { value: 'office', label: T('Weekdays 9:00-18:00, stopped otherwise', 'En semaine de 9 h à 18 h, arrêtée sinon') },
        { value: 'forgot', label: T('Stopped at night… but forgotten on Friday', 'Arrêtée la nuit… mais oubliée le vendredi') }] },
      { id: 'tests', type: 'select', default: 'none', label: T('Short test runs', 'Tests courts'), options: [
        { value: 'none', label: T('None', 'Aucun') },
        { value: 'short', label: T('10 runs of 40 seconds per weekday', '10 lancements de 40 secondes par jour ouvré') }] },
    ],
    compute: s => EC2.onDemand(s),
    stage(s, r, f) {
      const run = r.week.map(v => v);
      const chart = VIZ.chart({
        n: 168, yMax: 1.15, progress: f,
        series: [{ kind: 'area', cls: 's-run', data: run, label: tr(T('Instance running (compute billed)', 'Instance en marche (calcul facturé)')) }],
        xTicks: [0, 24, 48, 72, 96, 120, 144], xFmt: (i, tip) => (tip ? hourTip(i) : dayTick(i)),
        yTicks: [], bands: s.schedule === 'forgot' ? [{ from: 105, to: 167, label: tr(T('forgotten', 'oubliée')) }] : [],
        title: tr(T('One week of the test instance', 'Une semaine de l’instance de test')),
      });
      const k = VIZ.ease(f);
      const tiles = VIZ.tiles([
        { label: tr(T('Hours billed per week', 'Heures facturées par semaine')), value: `${num(Math.round(r.hoursWeek * k))} h`, sub: tr(T('out of 168', 'sur 168')), cls: r.hoursWeek > 60 ? 'bad' : 'good' },
        { label: tr(T('Compute', 'Calcul')), value: amount(r.compute * k, r.ref), sub: unitSub() },
        { label: tr(T('EBS volume (30 GB)', 'Volume EBS (30 Go)')), value: amount(r.ebs * k, r.ref), sub: tr(T('billed even when stopped', 'facturé même à l’arrêt')) },
        s.tests === 'short' ? { label: tr(T('Test runs', 'Tests courts')), value: `${num(r.runs)} × 40 s`, sub: tr(T('billed {b} s each (60-second minimum)', 'facturés {b} s chacun (minimum de 60 s)'), { b: 60 }), cls: 'sel' } : null,
        { label: tr(T('Bill', 'Facture')), value: amount(r.total * k, r.ref), sub: tr(T('24/7 = 100', '24\u00a0h/24 = 100')), cls: f >= 1 && r.saved > 0.3 ? 'good' : '' },
      ]);
      return `${chart}${tiles}<p class="note">${md(priceNote())}</p>`;
    },
    banner(s, r) {
      if (s.schedule === 'always') return { kind: 'info', text: T('168 hours billed for 45 hours of use. Switch to **weekdays 9:00-18:00**.', '168 heures facturées pour 45 heures d’usage. Passez à **en semaine de 9 h à 18 h**.') };
      if (s.schedule === 'office') return { kind: 'ok', text: T('**{p} less** than 24/7, with no commitment and no discount: just a stop at night. The EBS volume still costs, the compute doesn’t.', '**{p} de moins** qu’en 24\u00a0h/24, sans engagement ni remise : juste un arrêt le soir. Le volume EBS coûte toujours, le calcul non.'), params: { p: pct(r.saved) } };
      return { kind: 'warn', text: T('Forgotten on Friday: **{h} hours** a week instead of 45. Schedule the stop instead of relying on memory.', 'Oubliée le vendredi : **{h} heures** par semaine au lieu de 45. Programmez l’arrêt au lieu de compter sur la mémoire.'), params: { h: num(r.hoursWeek) } };
    },
    code: () => '# Stop at 18:00 (an EventBridge Scheduler rule, or AWS Instance Scheduler)\naws ec2 stop-instances --instance-ids i-0123456789abcdef0\n# Start at 9:00\naws ec2 start-instances --instance-ids i-0123456789abcdef0\n# Stopped: no compute charge; the EBS volume is still billed',
    facts: [
      T('On-Demand is billed per second, with a 60-second minimum, for Linux, Windows, RHEL and Ubuntu Pro instances. SUSE Linux Enterprise Server is billed by the full hour.', 'L’On-Demand est facturé à la seconde, avec un minimum de 60 secondes, pour les instances Linux, Windows, RHEL et Ubuntu Pro. SUSE Linux Enterprise Server est facturé à l’heure entière.'),
      T('A stopped instance costs no compute; its EBS volumes and Elastic IP addresses still do.', 'Une instance arrêtée ne coûte plus de calcul ; ses volumes EBS et ses adresses IP élastiques, si.'),
      T('🏨 On-Demand is the posted rate, by the night: arrive and leave when you like.', '🏨 L’On-Demand, c’est le prix affiché, à la nuit : on arrive et on part quand on veut.'),
    ],
  });

  // --- Scene 7: the commitment --------------------------------------------------------------------

  const CO = {
    od: { name: 'On-Demand', flex: T('Anything, anytime', 'Tout, à tout moment') },
    std: { name: 'Standard RI', flex: T('One instance family, one Region (size can vary)', 'Une famille d’instances, une Région (taille variable)') },
    conv: { name: 'Convertible RI', flex: T('Exchangeable for another family, OS or tenancy, same Region', 'Échangeable contre une autre famille, OS ou location, même Région') },
    ec2sp: { name: 'EC2 Instance SP', flex: T('One instance family, one Region', 'Une famille d’instances, une Région') },
    computesp: { name: 'Compute SP', flex: T('Any family, size, Region, OS; also Fargate and Lambda', 'Toute famille, taille, Région, OS ; aussi Fargate et Lambda') },
  };
  const EVENT = {
    none: T('Nothing changes for 3 years', 'Rien ne change pendant 3 ans'),
    graviton: T('Move to Graviton (m7i → m7g)', 'Passage à Graviton (m7i → m7g)'),
    region: T('Move to another Region', 'Déménagement dans une autre Région'),
    serverless: T('Move to containers on Fargate / Lambda', 'Passage aux conteneurs sur Fargate / à Lambda'),
  };

  SCENES.push({
    id: 'commit',
    chapter: 'pricing',
    minutes: 4,
    duration: 2600,
    title: T('The promise: Reserved Instances or Savings Plans', 'La promesse : Reserved Instances ou Savings Plans'),
    short: T('Commit', 'S’engager'),
    story: T('The chain’s website runs on 10 m7i.large instances, 24/7. The finance team wants a discount and is ready to commit. Then, along the way, the architects change their mind.',
      'Le site de la chaîne tourne sur 10 m7i.large, 24\u00a0h/24. La finance veut une remise et est prête à s’engager. Puis, en cours de route, les architectes changent d’avis.'),
    point: T('More flexibility, less discount. Commit to what you are sure of, in the form that survives your plans.', 'Plus de souplesse, moins de remise. Engagez-vous sur ce dont vous êtes sûr, sous la forme qui survit à vos projets.'),
    controls: [
      { id: 'term', type: 'select', default: '3', label: T('Term', 'Durée'), options: [{ value: '1', label: T('1 year', '1 an') }, { value: '3', label: T('3 years', '3 ans') }] },
      { id: 'event', type: 'select', default: 'graviton', label: T('Along the way', 'En cours de route'), options: Object.keys(EVENT).map(k => ({ value: k, label: EVENT[k] })) },
    ],
    compute: s => EC2.commitment(s),
    stage(s, r, f) {
      const n = r.months;
      // Plotted in display units: index (On-Demand total = 100) or dollars.
      const k = L.price === 'usd' ? 1 : 100 / r.ref;
      const cum = row => { let a = 0; return row.monthly.map(v => (a += v * k)); };
      const series = EC2.COMMIT_OPTIONS.map(id => ({ kind: 'line', cls: `s-o-${id}`, data: cum(r.rows.find(x => x.id === id)), label: CO[id].name }));
      const yMax = VIZ.niceMax(Math.max.apply(null, series.map(x => x.data[n - 1])));
      const chart = VIZ.chart({
        n, yMax, progress: f, series,
        yTicks: VIZ.ticks(yMax, 4), yFmt: v => (L.price === 'usd' ? usd(v) : num(v)),
        xTicks: n === 12 ? [0, 6, 11] : [0, 12, 24, 35], xFmt: i => tr(T('month {m}', 'mois {m}'), { m: i + 1 }),
        bands: s.event === 'none' ? [] : [{ from: r.at, to: n - 1, label: tr(EVENT[s.event]) }],
        title: tr(T('Cumulative bill ({u}). Dashed: a Savings Plan on the same line as its RI.', 'Facture cumulée ({u}). En pointillés : un Savings Plan sur la même ligne que sa RI.'), { u: L.price === 'usd' ? tr(T('$', '$')) : tr(T('index, On-Demand total = 100', 'indice, total On-Demand = 100')) }),
      });
      const done = f >= 1;
      const rows = r.rows.map(x => `<tr class="${done && x.id === r.best ? 'best' : ''}">
        <td><span class="lg-sw s-o-${x.id}"></span> <b>${esc(CO[x.id].name)}</b><div class="muted small">${tr(CO[x.id].flex)}</div></td>
        <td class="c">${x.id === 'od' ? '—' : pct(1 - x.rate)}</td>
        <td class="c">${s.event === 'none' || !done ? '' : x.covered ? '✅' : '❌'}</td>
        <td class="r">${done ? amount(x.total, r.ref) : ''}</td>
        <td class="r ${done && x.saving < 0 ? 'bad' : ''}">${done ? pct(x.saving) : ''}</td>
        <td class="r ${x.waste > 0 && done ? 'bad' : ''}">${done && x.waste > 0 ? amount(x.waste, r.ref) : ''}</td></tr>`).join('');
      return `${chart}<div class="table-wrap"><table class="grid-table">
        <thead><tr><th>${tr(T('Option', 'Option'))}</th><th class="c">${tr(T('Average discount', 'Remise moyenne'))}</th><th class="c">${tr(T('Still applies?', 'S’applique encore ?'))}</th>
        <th class="r">${tr(T('Total', 'Total'))}</th><th class="r">${tr(T('Saving', 'Économie'))}</th><th class="r">${tr(T('Paid for nothing', 'Payé pour rien'))}</th></tr></thead>
        <tbody>${rows}</tbody></table></div><p class="note">${md(priceNote())}</p>`;
    },
    banner(s, r) {
      const best = CO[r.best].name;
      if (s.event === 'none') return { kind: 'info', text: T('Nothing changed: the least flexible options win (**{b}**). Now pick a change **along the way**.', 'Rien n’a changé : les options les moins souples gagnent (**{b}**). Choisissez maintenant un changement **en cours de route**.'), params: { b: 'Standard RI / EC2 Instance SP' } };
      if (s.event === 'graviton') return { kind: 'warn', text: T('The Standard RI and the EC2 Instance Savings Plan keep being paid for m7i instances that no longer run. The Convertible RI is exchanged, the Compute Savings Plan follows. Best here: **{b}**.', 'La RI Standard et l’EC2 Instance Savings Plan continuent d’être payés pour des m7i qui ne tournent plus. La RI Convertible s’échange, le Compute Savings Plan suit. Le meilleur ici : **{b}**.'), params: { b: best } };
      return { kind: 'warn', text: T('Only the **Compute Savings Plan** follows this move. Every other commitment keeps being paid, on top of the new On-Demand usage.', 'Seul le **Compute Savings Plan** suit ce changement. Tous les autres engagements continuent d’être payés, en plus du nouvel usage On-Demand.') };
    },
    code: s => `# What would AWS recommend, from the last 30 days of usage?\naws ce get-savings-plans-purchase-recommendation \\\n  --savings-plans-type COMPUTE_SP --term-in-years ${s.term === '1' ? 'ONE_YEAR' : 'THREE_YEARS'} \\\n  --payment-option NO_UPFRONT --lookback-period-in-days THIRTY_DAYS\n# The Reserved Instance equivalent\naws ec2 describe-reserved-instances-offerings --instance-type m7i.large \\\n  --offering-class convertible --product-description Linux/UNIX`,
    facts: [
      T('Discounts on screen are the **averages AWS publishes** for Reserved Instances: Standard 40 % (1 year) / 60 % (3 years), Convertible 31 % / 54 %. Savings Plans are aligned on them (EC2 Instance SP up to 72 % like Standard RIs, Compute SP up to 66 % like Convertible RIs). Your instance’s real rates differ.', 'Les remises affichées sont les **moyennes publiées par AWS** pour les Reserved Instances : Standard 40 % (1 an) / 60 % (3 ans), Convertible 31 % / 54 %. Les Savings Plans y sont alignés (EC2 Instance SP jusqu’à 72 % comme les RI Standard, Compute SP jusqu’à 66 % comme les RI Convertible). Les vrais taux de votre instance diffèrent.'),
      T('A Savings Plan is a commitment in **$ per hour**; usage beyond it is billed at On-Demand rates. Payment: all, partial or no upfront (the more upfront, the deeper the discount).', 'Un Savings Plan est un engagement en **$ par heure** ; l’usage au-delà est facturé au tarif On-Demand. Paiement : tout, partiel ou rien d’avance (plus on paie d’avance, plus la remise est forte).'),
      T('A Standard RI can’t be exchanged, but it can be sold on the Reserved Instance Marketplace. A Convertible RI can be exchanged for Convertible RIs of equal or greater value.', 'Une RI Standard ne s’échange pas, mais peut se revendre sur le Reserved Instance Marketplace. Une RI Convertible s’échange contre des RI Convertible de valeur égale ou supérieure.'),
      T('Compute SP after the move to Graviton: m7g is cheaper, so part of the $/hour commitment goes unused until the fleet grows.', 'Compute SP après le passage à Graviton : m7g coûte moins cher, donc une part de l’engagement en $/heure reste inutilisée tant que la flotte ne grandit pas.'),
      T('🏨 A Reserved Instance is a yearly contract for one type of room in one hotel; a Savings Plan, a budget per hour spent in any hotel of the chain.', '🏨 Une Reserved Instance, c’est un contrat annuel pour un type de chambre dans un hôtel ; un Savings Plan, un budget horaire dépensé dans n’importe quel hôtel de la chaîne.'),
    ],
  });

  // --- Scene 8: cover the curve -------------------------------------------------------------------

  SCENES.push({
    id: 'layers',
    chapter: 'pricing',
    star: true,
    minutes: 5,
    duration: 3000,
    title: T('Cover the curve', 'Couvrir la courbe'),
    short: T('Cover the curve', 'Couvrir la courbe'),
    story: T('A week of the chain’s load: the website and the loyalty app (never below 6 instances at night, 20 at lunch), plus the nightly statistics, 16 instances from 1:00 to 5:00. Where should the commitment line go?',
      'Une semaine de charge de la chaîne : le site et l’appli fidélité (jamais moins de 6 instances la nuit, 20 à midi), plus les statistiques de nuit, 16 instances de 1 h à 5 h. Où placer la ligne d’engagement ?'),
    point: T('Commit to the floor you are sure of, not to the peak. Cover the peaks with On-Demand, and what can stop with Spot.', 'Engagez-vous sur le socle dont vous êtes sûr, pas sur le pic. Couvrez les pics en On-Demand, et ce qui peut s’arrêter en Spot.'),
    controls: [
      { id: 'commit', type: 'select', default: '20', label: T('Compute Savings Plan, in instances', 'Compute Savings Plan, en instances'), options: ['0', '4', '6', '7', '8', '10', '12', '14', '16', '20'].map(v => ({ value: v, label: v === '0' ? T('0 (all On-Demand)', '0 (tout On-Demand)') : v === '20' ? T('20 (the lunch peak)', '20 (le pic de midi)') : v === '6' ? T('6 (the night floor)', '6 (le socle de nuit)') : v })) },
      { id: 'term', type: 'select', default: '1', label: T('Term', 'Durée'), options: [{ value: '1', label: T('1 year', '1 an') }, { value: '3', label: T('3 years', '3 ans') }] },
      { id: 'batch', type: 'select', default: 'od', label: T('Nightly statistics', 'Statistiques de nuit'), options: [{ value: 'od', label: T('On-Demand', 'On-Demand') }, { value: 'spot', label: T('Spot (they can resume)', 'Spot (elles savent reprendre)') }] },
    ],
    compute: s => EC2.layers(s),
    stage(s, r, f) {
      const total = r.load.steady.map((v, h) => v + r.load.batch[h]);
      const commitLine = new Array(168).fill(r.commit);
      const coveredTop = r.usage.map(u => Math.min(u, r.commit));
      const yMax = 24;
      const series = [
        { kind: 'area', cls: s.batch === 'spot' ? 's-spot' : 's-batch', data: total, label: s.batch === 'spot' ? tr(T('Statistics on Spot', 'Statistiques en Spot')) : tr(T('Statistics On-Demand', 'Statistiques en On-Demand')) },
        { kind: 'area', cls: 's-load', data: r.load.steady, label: tr(T('Website + loyalty app', 'Site + appli fidélité')) },
      ];
      if (r.commit > 0) {
        series.push({ kind: 'gap', cls: 's-waste', data: commitLine, base: coveredTop, label: tr(T('Committed, unused (paid)', 'Engagé, inutilisé (payé)')), tip: i => r.commit - coveredTop[i] });
        series.push({ kind: 'line', cls: 's-commit', data: commitLine, label: tr(T('Commitment', 'Engagement')) });
      }
      const chart = VIZ.chart({
        n: 168, yMax, progress: f, series,
        yTicks: [0, 6, 12, 18, 24], yFmt: v => num(v),
        xTicks: [0, 24, 48, 72, 96, 120, 144], xFmt: (i, tip) => (tip ? hourTip(i) : dayTick(i)),
        title: tr(T('Instances needed, hour by hour, for one week', 'Instances nécessaires, heure par heure, sur une semaine')),
      });
      const done = f >= 1;
      const tiles = done ? VIZ.tiles([
        { label: tr(T('Monthly bill', 'Facture mensuelle')), value: amount(r.cost, r.ref), sub: unitSub(), cls: r.saving > 0.15 ? 'good' : r.saving < 0 ? 'bad' : '' },
        { label: tr(T('Saving', 'Économie')), value: pct(r.saving), sub: tr(T('versus all On-Demand', 'face au tout On-Demand')), cls: r.saving < 0 ? 'bad' : '' },
        { label: tr(T('Paid for nothing', 'Payé pour rien')), value: amount(r.wasted, r.ref), sub: tr(T('commitment used {u}', 'engagement utilisé à {u}'), { u: pct(r.utilisation) }), cls: r.wasted > 0 ? 'bad' : 'good' },
        { label: tr(T('Best commitment this week', 'Meilleur engagement cette semaine')), value: `${num(r.best.commit)}`, sub: tr(T('instances · bill {b}', 'instances · facture {b}'), { b: amount(r.best.cost, r.ref) }), cls: 'sel' },
      ]) : '';
      return `${chart}${tiles}<p class="note">${md(priceNote())}</p>`;
    },
    banner(s, r) {
      if (r.commit === 0) return { kind: 'info', text: T('Everything On-Demand: no risk, no discount. Raise the commitment to **6**, the night floor.', 'Tout en On-Demand : aucun risque, aucune remise. Montez l’engagement à **6**, le socle de nuit.') };
      if (r.saving < 0) return { kind: 'warn', text: T('Committed to the peak: you pay the commitment every hour, used or not. **Dearer than all On-Demand.**', 'Engagé sur le pic : vous payez l’engagement chaque heure, utilisé ou non. **Plus cher que le tout On-Demand.**') };
      if (r.commit === r.best.commit) return { kind: 'ok', text: T('The best line for this week: a bit above the floor, because the discount pays for a few unused hours. Cost Explorer computes this from your history.', 'La meilleure ligne pour cette semaine : un peu au-dessus du socle, car la remise paie quelques heures inutilisées. Cost Explorer le calcule à partir de votre historique.') };
      if (r.wasted === 0) return { kind: 'ok', text: T('At or below the floor, the commitment is never wasted. Safe; the best line this week is **{b}**.', 'Au niveau du socle ou en dessous, l’engagement n’est jamais perdu. Sans risque ; la meilleure ligne cette semaine est **{b}**.'), params: { b: num(r.best.commit) } };
      return { kind: 'warn', text: T('{w} of commitment paid for nothing this month. The best line this week is **{b}**.', '{w} d’engagement payés pour rien ce mois-ci. La meilleure ligne cette semaine est **{b}**.'), params: { w: amount(r.wasted, r.ref) + (L.price === 'usd' ? '' : ' pts'), b: num(r.best.commit) } };
    },
    code: s => `# Cost Explorer: the commitment that fits your history\naws ce get-savings-plans-purchase-recommendation \\\n  --savings-plans-type COMPUTE_SP --term-in-years ${s.term === '1' ? 'ONE_YEAR' : 'THREE_YEARS'} \\\n  --payment-option NO_UPFRONT --lookback-period-in-days SEVEN_DAYS`,
    facts: [
      T('Savings Plans don’t apply to Spot usage: Spot is already discounted. The statistics on Spot leave the commitment to the website.', 'Les Savings Plans ne s’appliquent pas à l’usage Spot : le Spot est déjà remisé. Avec les statistiques en Spot, l’engagement reste pour le site.'),
      T('The commitment is paid every hour of the term, whatever the usage. The deeper the discount (3 years), the higher the best line can go.', 'L’engagement est payé chaque heure de la durée, quel que soit l’usage. Plus la remise est forte (3 ans), plus la meilleure ligne peut monter.'),
      T('Above the line, Auto Scaling adds On-Demand instances for the lunch peak, and removes them after.', 'Au-dessus de la ligne, Auto Scaling ajoute des instances On-Demand pour le pic de midi, et les retire ensuite.'),
      T('The Spot price on screen is illustrative (about 42 % of On-Demand, moving slowly).', 'Le prix Spot affiché est indicatif (environ 42 % de l’On-Demand, qui bouge lentement).'),
    ],
  });

  // --- Scene 9: Spot ------------------------------------------------------------------------------

  const WORK = {
    web1: T('The website, on one Spot instance', 'Le site, sur une seule instance Spot'),
    batch: T('Statistics (4 h of work), no checkpoints', 'Statistiques (4 h de calcul), sans point de reprise'),
    batchCkpt: T('Statistics (4 h of work), with checkpoints', 'Statistiques (4 h de calcul), avec points de reprise'),
    fleet: T('The website on 4 Spot instances, 4 pools', 'Le site sur 4 instances Spot, 4 pools'),
  };
  const clock = m => `${String(Math.floor(m / 60)).padStart(1, '0')} h ${String(Math.floor(m % 60)).padStart(2, '0')}`;

  SCENES.push({
    id: 'spot',
    chapter: 'pricing',
    star: true,
    minutes: 4,
    duration: 4200,
    title: T('Spot: spare capacity, until EC2 needs it back', 'Spot : la capacité inutilisée, jusqu’à ce qu’EC2 la reprenne'),
    short: T('Spot', 'Spot'),
    story: T('EC2 has spare capacity in a pool (one instance type, in one Availability Zone). The chain uses it at a fraction of the On-Demand price. Six hours later, On-Demand customers come back for that capacity.',
      'EC2 a de la capacité inutilisée dans un pool (un type d’instance, dans une zone de disponibilité). La chaîne l’utilise pour une fraction du prix On-Demand. Six heures plus tard, des clients On-Demand reviennent chercher cette capacité.'),
    point: T('Up to 90 % off, for workloads that accept an interruption with two minutes’ notice. No bidding: you pay the current Spot price.', 'Jusqu’à 90 % de remise, pour les charges qui acceptent une interruption avec deux minutes de préavis. Pas d’enchères : on paie le prix Spot du moment.'),
    controls: [
      { id: 'workload', type: 'select', default: 'web1', label: T('On Spot', 'En Spot'), options: Object.keys(WORK).map(k => ({ value: k, label: WORK[k] })) },
      { id: 'maxPrice', type: 'select', default: 'none', label: T('Maximum price', 'Prix maximal'), options: [
        { value: 'none', label: T('None (recommended)', 'Aucun (recommandé)') },
        { value: 'low', label: T('45 % of On-Demand', '45 % de l’On-Demand') }] },
    ],
    compute: s => EC2.spot(s),
    stage(s, r, f) {
      const n = EC2.SPOT.minutes;
      const m = Math.min(n - 1, Math.floor(f * (n - 1)));
      // Pool A: 24 slots; On-Demand customers come back from minute 100.
      const odIn = Math.round(Math.max(0, Math.min(1, (m - 100) / (r.stopAt - 100))) * 23);
      const yours = s.workload === 'fleet' ? 1 : 1;
      const stopped = m >= r.stopAt;
      const noticed = m >= r.noticeAt && !stopped;
      const slots = [];
      for (let i = 0; i < 24; i++) {
        if (i === 0) slots.push(`<span class="slot mine ${noticed ? 'notice' : ''} ${stopped ? 'gone' : ''}" title="${esc(tr(T('Your Spot instance', 'Votre instance Spot')))}">${stopped ? '✖' : noticed ? '⏱' : ''}</span>`);
        else slots.push(`<span class="slot ${i <= odIn ? 'od' : 'free'}"></span>`);
      }
      const pool = `<div class="card pool"><div class="card-title">${tr(T('Pool A: m7i.large in one AZ', 'Pool A : m7i.large dans une AZ'))}</div>
        <div class="slots">${slots.join('')}</div>
        <div class="legend-row"><span><span class="slot mine mini"></span> ${tr(T('yours (Spot)', 'la vôtre (Spot)'))}</span>
          <span><span class="slot od mini"></span> ${tr(T('On-Demand customers', 'clients On-Demand'))}</span>
          <span><span class="slot free mini"></span> ${tr(T('spare', 'libre'))}</span></div>
        <div class="clock">🕒 ${clock(m)} ${noticed ? `<span class="tag warn">⏱ ${tr(T('interruption notice: 2 minutes', 'avis d’interruption : 2 minutes'))}</span>` : ''}
          ${stopped && m < r.stopAt + 10 ? `<span class="tag bad">${tr(r.reason === 'price' ? T('interrupted: price above your maximum', 'interrompue : prix au-dessus de votre maximum') : T('interrupted: EC2 needs the capacity back', 'interrompue : EC2 reprend la capacité'))}</span>` : ''}</div>
        <p class="note">${md(tr(yours ? T('The rest of the data centre is not drawn: other pools still have spare capacity.', 'Le reste du centre de données n’est pas dessiné : d’autres pools ont encore de la capacité libre.') : ''))}</p></div>`;

      const priceSeries = r.pools.map((p, i) => ({ kind: 'line', cls: `s-pool${i}`, data: p.price, label: tr(T('Spot price, pool {p}', 'Prix Spot, pool {p}'), { p: p.id }) }));
      const refs = [{ v: 1, label: tr(T('On-Demand price', 'Prix On-Demand')) }];
      if (s.maxPrice === 'low') refs.push({ v: EC2.SPOT.lowMax, cls: 'ref bad-ref', label: tr(T('your maximum price', 'votre prix maximal')) });
      const price = VIZ.chart({
        n, yMax: 1.1, progress: f, series: priceSeries, refs, h: 170,
        yTicks: [0, 0.25, 0.5, 0.75, 1], yFmt: v => `${num(v * 100)} %`,
        xTicks: [0, 120, 240, 359], xFmt: i => clock(i),
        bands: [{ from: r.noticeAt, to: r.stopAt, label: '⏱' }],
        title: tr(T('Spot price, as a share of On-Demand (illustrative). It moves slowly: nobody bids.', 'Prix Spot, en part de l’On-Demand (indicatif). Il bouge lentement : personne n’enchérit.')),
      });
      const isBatch = s.workload === 'batch' || s.workload === 'batchCkpt';
      const work = VIZ.chart({
        n, yMax: 1.05, progress: f, h: 140,
        series: [isBatch
          ? { kind: 'area', cls: 's-run', data: r.progress, label: tr(T('Job progress', 'Avancement du calcul')), tip: i => r.progress[i] }
          : { kind: 'area', cls: 's-run', data: r.capacity, label: tr(T('Website capacity', 'Capacité du site')) }],
        yTicks: [0, 0.5, 1], yFmt: v => `${num(v * 100)} %`, xTicks: [0, 120, 240, 359], xFmt: i => clock(i),
        title: tr(isBatch ? T('The statistics job', 'Le calcul des statistiques') : T('The website', 'Le site')),
      });
      const done = f >= 1;
      const tiles = done ? VIZ.tiles([
        { label: tr(T('Saving versus On-Demand', 'Économie face à l’On-Demand')), value: pct(r.saving), sub: tr(T('same instance-hours', 'mêmes heures d’instance')), cls: 'good' },
        isBatch
          ? { label: tr(T('Work lost', 'Travail perdu')), value: `${num(r.lostMinutes)} min`, sub: r.lostMinutes ? tr(T('started over from zero', 'reparti de zéro')) : tr(T('saved during the 2-minute notice', 'sauvegardé pendant le préavis de 2 minutes')), cls: r.lostMinutes ? 'bad' : 'good' }
          : { label: tr(T('Site capacity lost', 'Capacité du site perdue')), value: s.workload === 'fleet' ? '−25 %' : '−100 %', sub: tr(T('for about {d} min', 'pendant environ {d} min'), { d: num(s.workload === 'fleet' ? 3 : Math.round(r.downtime)) }), cls: s.workload === 'fleet' ? '' : 'bad' },
        isBatch ? { label: tr(T('Job finished', 'Calcul terminé')), value: r.finishedAt > 0 ? clock(r.finishedAt) : tr(T('not within 6 h', 'pas en 6 h')), sub: tr(T('4 h of work', '4 h de calcul')), cls: r.finishedAt > 0 ? 'good' : 'bad' } : null,
      ]) : '';
      return `<div class="cols2 wide-right">${pool}<div>${price}${work}</div></div>${tiles}`;
    },
    banner(s, r) {
      const early = r.reason === 'price' ? T(' With a low maximum price, the price alone interrupted it **earlier**: leave the maximum price empty.', ' Avec un prix maximal bas, le prix seul l’a interrompue **plus tôt** : laissez le prix maximal vide.') : null;
      const add = early ? tr(early) : '';
      if (s.workload === 'web1') return { kind: 'warn', text: T('One Spot instance behind the website: the site is down until a replacement starts. **Spot is not for a single server customers depend on.**{e}', 'Une seule instance Spot derrière le site : le site tombe jusqu’au démarrage d’un remplaçant. **Le Spot n’est pas fait pour un serveur unique dont dépendent les clients.**{e}'), params: { e: add } };
      if (s.workload === 'batch') return { kind: 'warn', text: T('No checkpoint: {m} minutes of work lost, the job starts over. **Make the work resumable.**{e}', 'Sans point de reprise : {m} minutes de travail perdues, le calcul repart de zéro. **Rendez le travail reprenable.**{e}'), params: { m: num(r.lostMinutes), e: add } };
      if (s.workload === 'batchCkpt') return { kind: 'ok', text: T('The job saves its state during the two-minute notice, and resumes on another instance. Interrupted, not lost.{e}', 'Le calcul sauvegarde son état pendant les deux minutes de préavis, et reprend sur une autre instance. Interrompu, pas perdu.{e}'), params: { e: add } };
      return { kind: 'ok', text: T('Four instances in four pools: one pool is reclaimed, the site loses a quarter of its capacity for a few minutes, and the fleet replaces it elsewhere. **Diversify.**{e}', 'Quatre instances dans quatre pools : un pool est repris, le site perd un quart de sa capacité quelques minutes, et la flotte la remplace ailleurs. **Diversifiez.**{e}'), params: { e: add } };
    },
    code(s) {
      const max = s.maxPrice === 'low' ? `MaxPrice=${(EC2.SPOT.lowMax * EC2.REF.odHour).toFixed(4)},` : '';
      const head = s.workload === 'fleet'
        ? '# Several instance types and AZs, the pools least likely to be interrupted\naws ec2 create-fleet --type maintain \\\n  --spot-options AllocationStrategy=price-capacity-optimized \\\n  --launch-template-configs file://4-instance-types-3-azs.json \\\n  --target-capacity-specification TotalTargetCapacity=4,DefaultTargetCapacityType=spot'
        : `aws ec2 run-instances --instance-type m7i.large --image-id ami-0123456789abcdef0 \\\n  --instance-market-options 'MarketType=spot,SpotOptions={${max}SpotInstanceType=one-time,InstanceInterruptionBehavior=terminate}'`;
      return `${head}\n# On the instance: watch for the two-minute notice (IMDSv2)\nTOKEN=$(curl -sX PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")\ncurl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/spot/instance-action`;
    },
    facts: [
      T('*“You pay the Spot price for Spot Instances, which is set by Amazon EC2 and adjusted gradually based on the long-term supply of and demand for Spot Instances.”* No bidding: the bidding model is gone.', '*« You pay the Spot price for Spot Instances, which is set by Amazon EC2 and adjusted gradually based on the long-term supply of and demand for Spot Instances. »* Pas d’enchères : ce modèle a disparu.'),
      T('The maximum price is optional and AWS recommends not setting one: you always pay the current Spot price, and a maximum only adds a reason to be interrupted.', 'Le prix maximal est facultatif et AWS recommande de ne pas en fixer : on paie toujours le prix Spot du moment, et un maximum ajoute seulement une raison d’être interrompu.'),
      T('EC2 interrupts mainly to take the capacity back. Interruption behaviour: terminate (default), stop or hibernate (stop and hibernate need a persistent request). A **rebalance recommendation** can come even earlier than the notice.', 'EC2 interrompt surtout pour reprendre la capacité. Comportement : terminer (par défaut), arrêter ou hiberner (arrêter et hiberner demandent une requête persistante). Une **recommandation de rééquilibrage** peut arriver avant même le préavis.'),
      T('Prices and timings on screen are illustrative; the 2-minute notice and “up to 90 %” come from the AWS documentation.', 'Les prix et les durées affichés sont indicatifs ; le préavis de 2 minutes et le « jusqu’à 90 % » viennent de la documentation AWS.'),
      T('🏨 Spot is the unsold rooms at a big discount: you may be asked to leave, with two minutes’ notice, when a full-price guest arrives.', '🏨 Le Spot, ce sont les chambres invendues à prix cassé : on peut vous demander de partir, avec deux minutes de préavis, quand un client plein tarif arrive.'),
    ],
  });

  // --- Scene 10: tenancy ---------------------------------------------------------------------------

  const TEN = {
    shared: T('Shared (default)', 'Partagée (par défaut)'),
    dedicated: T('Dedicated Instance', 'Dedicated Instance'),
    host: T('Dedicated Host', 'Dedicated Host'),
  };

  function serverBox(title, cells, cls) {
    return `<div class="server ${cls || ''}"><div class="server-title">${title}</div><div class="cells">${cells}</div></div>`;
  }

  SCENES.push({
    id: 'tenancy',
    chapter: 'pricing',
    minutes: 4,
    duration: 2000,
    title: T('Who else is on my server?', 'Qui d’autre est sur mon serveur ?'),
    short: T('Tenancy', 'Location'),
    story: T('The chain’s till software runs on Windows Server, licensed per core. The chain already owns those licences. Three ways to run it: shared hardware, hardware dedicated to its account, or a whole physical server.',
      'Le logiciel de caisse de la chaîne tourne sous Windows Server, licencié par cœur. La chaîne possède déjà ces licences. Trois façons de le faire tourner : du matériel partagé, du matériel dédié à son compte, ou un serveur physique entier.'),
    point: T('Shared tenancy is already isolated. Pay for dedicated hardware when compliance or licences require it, and fill it.', 'La location partagée est déjà isolée. Payez du matériel dédié quand la conformité ou les licences l’exigent, et remplissez-le.'),
    controls: [
      { id: 'tenancy', type: 'select', default: 'shared', label: T('Tenancy', 'Location'), options: Object.keys(TEN).map(k => ({ value: k, label: TEN[k] })) },
      { id: 'n', type: 'select', default: '24', label: T('Instances (m7i.large)', 'Instances (m7i.large)'), options: ['4', '24', '96'].map(v => ({ value: v, label: v })) },
      { id: 'licence', type: 'select', default: 'included', label: T('Windows Server licences', 'Licences Windows Server'), options: [
        { value: 'included', label: T('Included, paid by the hour', 'Incluses, payées à l’heure') },
        { value: 'byol', label: T('Ours, already paid (BYOL)', 'Les nôtres, déjà payées (BYOL)') }] },
    ],
    compute(s) {
      const r = EC2.tenancy(s);
      r.byolRefused = r.error === 'byol';
      r.error = null;
      return r;
    },
    stage(s, r, f) {
      const count = r.count;
      const shown = Math.ceil(VIZ.ease(f) * count);
      const per = 32;
      const others = ['a', 'b', 'c'];
      let boxes = '';
      if (s.tenancy === 'shared') {
        const servers = Math.max(2, Math.ceil(count * 3 / per));
        let k = 0;
        for (let sv = 0; sv < servers; sv++) {
          let cells = '';
          for (let i = 0; i < per; i++) {
            const mine = (i + sv) % 3 === 0 && k < count;
            if (mine) { k++; cells += `<span class="cell mine ${k <= shown ? '' : 'pending'}"></span>`; } else cells += `<span class="cell other o-${others[(i + sv) % 3]}"></span>`;
          }
          boxes += serverBox(tr(T('Server {n}', 'Serveur {n}'), { n: sv + 1 }), cells);
        }
      } else if (s.tenancy === 'dedicated') {
        const servers = Math.ceil(count / per);
        for (let sv = 0; sv < servers; sv++) {
          let cells = '';
          for (let i = 0; i < per; i++) {
            const idx = sv * per + i;
            cells += idx < count ? `<span class="cell mine ${idx < shown ? '' : 'pending'}"></span>` : '<span class="cell empty"></span>';
          }
          boxes += serverBox(tr(T('A server for your account · which one, you don’t know', 'Un serveur pour votre compte · lequel, vous ne le savez pas')), cells, 'dedicated');
        }
      } else {
        for (let h = 0; h < r.hosts; h++) {
          let cells = '';
          for (let i = 0; i < EC2.FACTS.hostSlots; i++) {
            const idx = h * EC2.FACTS.hostSlots + i;
            cells += idx < count ? `<span class="cell mine ${idx < shown ? '' : 'pending'}"></span>` : '<span class="cell paid"></span>';
          }
          boxes += serverBox(`🏢 ${tr(T('Dedicated Host h-0{h}… · m7i · {s} sockets · {c} physical cores', 'Dedicated Host h-0{h}… · m7i · {s} sockets · {c} cœurs physiques'), { h: h + 1, s: EC2.FACTS.hostSockets, c: EC2.FACTS.hostCores })}`, cells, 'host');
        }
      }
      const legend = `<div class="legend-row"><span><span class="cell mine"></span> ${tr(T('your instances', 'vos instances'))}</span>
        ${s.tenancy === 'shared' ? `<span><span class="cell other o-a"></span> ${tr(T('other AWS customers, isolated by the hypervisor', 'd’autres clients AWS, isolés par l’hyperviseur'))}</span>` : ''}
        ${s.tenancy === 'dedicated' ? `<span><span class="cell empty"></span> ${tr(T('nobody else’s account', 'aucun autre compte'))}</span>` : ''}
        ${s.tenancy === 'host' ? `<span><span class="cell paid"></span> ${tr(T('empty, but paid: the host is billed whole', 'vide, mais payé : l’hôte est facturé entier'))}</span>` : ''}</div>`;
      const done = f >= 1;
      const tiles = done ? VIZ.tiles([
        { label: tr(T('Instances or hosts', 'Instances ou hôtes')), value: amount(r.compute, r.ref), sub: unitSub() },
        { label: tr(T('Dedicated fee ($2/h per Region)', 'Frais dédiés (2 $/h par Région)')), value: r.fee ? amount(r.fee, r.ref) : '—', sub: r.fee ? tr(T('whatever the number of instances', 'quel que soit le nombre d’instances')) : '', cls: r.fee && count < 24 ? 'bad' : '' },
        { label: tr(T('Windows licences', 'Licences Windows')), value: r.lic ? amount(r.lic, r.ref) : '0', sub: r.lic ? tr(T('licence included, per vCPU-hour', 'licence incluse, par vCPU-heure')) : tr(T('your own licences', 'vos propres licences')) },
        { label: tr(T('Total', 'Total')), value: amount(r.total, r.ref), sub: tr(T('shared + licences included = 100', 'partagé + licences incluses = 100')), cls: r.ratio < 0.95 ? 'good' : r.ratio > 1.5 ? 'bad' : '' },
      ]) : '';
      return `<div class="servers">${boxes}</div>${legend}${tiles}<p class="note">${md(tr(T('Illustrative: Dedicated Instance rate = On-Demand + 10 %, a host = 96 instances + 10 %. Verified: the $2/h Region fee, 96 m7i.large per m7i host, Windows at $0.046 per vCPU-hour.', 'Indicatif : Dedicated Instance = On-Demand + 10 %, un hôte = 96 instances + 10 %. Vérifié : les frais de 2 $/h par Région, 96 m7i.large par hôte m7i, Windows à 0,046 $ par vCPU-heure.')))} ${md(priceNote())}</p>`;
    },
    banner(s, r) {
      if (r.byolRefused) return { kind: 'warn', text: T('Your per-core Windows Server licences need cores you can count: on **{t}** you don’t see them, so they don’t apply here (licences are still billed by the hour). Choose **Dedicated Host**.', 'Vos licences Windows Server par cœur demandent des cœurs que l’on peut compter : en **{t}** vous ne les voyez pas, elles ne s’appliquent donc pas ici (les licences restent facturées à l’heure). Choisissez **Dedicated Host**.'), params: { t: tr(TEN[s.tenancy]) } };
      if (s.tenancy === 'shared') return { kind: 'info', text: T('Your instances sit next to other customers’ ones, each isolated by the hypervisor. That is the default, and the cheapest.', 'Vos instances côtoient celles d’autres clients, chacune isolée par l’hyperviseur. C’est le défaut, et le moins cher.') };
      if (s.tenancy === 'dedicated') return { kind: r.count < 24 ? 'warn' : 'info', text: T('Hardware used by your account only, for compliance. The **$2 per hour per Region** weighs a lot with few instances, little with many.', 'Du matériel utilisé par votre seul compte, pour la conformité. Les **2 $ par heure et par Région** pèsent lourd avec peu d’instances, peu avec beaucoup.') };
      if (r.ratio < 1) return { kind: 'ok', text: T('A full host with licences you already own: **{p} less** than licence-included shared instances.', 'Un hôte plein avec des licences déjà payées : **{p} de moins** que des instances partagées avec licences incluses.'), params: { p: pct(1 - r.ratio) } };
      return { kind: 'warn', text: T('{e} of the {c} slots are empty, and paid. A Dedicated Host pays off when it is full.', '{e} des {c} places sont vides, et payées. Un Dedicated Host est rentable quand il est plein.'), params: { e: num(r.emptySlots), c: num(r.hosts * EC2.FACTS.hostSlots) } };
    },
    code(s) {
      if (s.tenancy === 'shared') return 'aws ec2 run-instances --instance-type m7i.large --image-id ami-0123456789abcdef0  # Tenancy=default';
      if (s.tenancy === 'dedicated') return 'aws ec2 run-instances --instance-type m7i.large --image-id ami-0123456789abcdef0 \\\n  --placement Tenancy=dedicated';
      return '# Allocate a whole server, then launch on it\naws ec2 allocate-hosts --instance-family m7i --availability-zone us-east-1a --quantity 1\naws ec2 run-instances --instance-type m7i.large --image-id ami-0123456789abcdef0 \\\n  --placement Tenancy=host,HostId=h-0123456789abcdef0';
    },
    facts: [
      T('*Dedicated Instances run on hardware that’s dedicated to a single AWS account* (and may share it with that account’s other instances). A fee of **$2 per hour per Region** applies while at least one runs.', '*Les Dedicated Instances tournent sur du matériel dédié à un seul compte AWS* (et peuvent le partager avec les autres instances de ce compte). Des frais de **2 $ par heure et par Région** s’appliquent tant qu’au moins une tourne.'),
      T('A Dedicated Host is a physical server fully dedicated to you: you see its sockets and physical cores, you can keep instances on the same host (affinity), and bring per-socket, per-core or per-VM licences (Windows Server, SQL Server).', 'Un Dedicated Host est un serveur physique entièrement à vous : vous voyez ses sockets et cœurs physiques, vous pouvez garder des instances sur le même hôte (affinité), et apporter des licences par socket, par cœur ou par VM (Windows Server, SQL Server).'),
      T('BYOL on Dedicated Instances is partial: SQL Server with License Mobility through Software Assurance, and Windows VDA licences.', 'Le BYOL sur Dedicated Instances est partiel : SQL Server avec License Mobility via Software Assurance, et licences Windows VDA.'),
      T('Billing: per instance for Dedicated Instances, per host for Dedicated Hosts (On-Demand, or Host Reservations up to 70 % off).', 'Facturation : par instance pour les Dedicated Instances, par hôte pour les Dedicated Hosts (On-Demand, ou Host Reservations jusqu’à 70 % de remise).'),
      T('🏨 A Dedicated Instance is a floor kept for your company; a Dedicated Host, the whole building, with its floor plan, and your own furniture.', '🏨 Une Dedicated Instance, c’est un étage réservé à votre entreprise ; un Dedicated Host, le bâtiment entier, avec son plan, et vos propres meubles.'),
    ],
  });
})(window);
