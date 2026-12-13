/* Chapter 3, scenes 11-14: placement groups. The layouts come from engine.js. */
(function (global) {
  'use strict';

  const { tr, esc, md, num, pct } = global.H;
  const { EC2, VIZ } = global;
  const SCENES = global.SCENES = global.SCENES || [];

  const T = (en, fr) => ({ en, fr });
  const STRAT = {
    none: T('No placement group', 'Pas de placement group'),
    cluster: T('Cluster', 'Cluster'),
    spread: T('Spread', 'Spread'),
    partition: T('Partition', 'Partition'),
  };

  // One Availability Zone, drawn as racks of slots. Each rack has its own power and network.
  // o: { fail: rack index or -1, shown: instances drawn so far, parts: colour by partition,
  //      label: instance label, ghosts: [{ label }] for instances that didn't launch }
  function azView(p, o) {
    const racks = [];
    for (let k = 0; k < p.racks; k++) {
      const failed = o.azFailed || o.fail === k;
      const part = p.rackPart.length ? p.rackPart[k] : -1;
      const cells = p.grid[k].map(who => {
        if (who === null) return '<span class="slot free"></span>';
        if (who === 'other') return `<span class="slot od" title="${esc(tr(T('other customers', 'd’autres clients')))}"></span>`;
        const i = who;
        if (i >= o.shown) return '<span class="slot free"></span>';
        const cls = o.parts ? `mine p${p.partOf[i] % 7}` : 'mine';
        return `<span class="slot ${cls} ${failed ? 'gone' : ''}">${failed ? '✖' : esc(o.label ? o.label(i) : String(i + 1))}</span>`;
      }).join('');
      racks.push(`<div class="rack ${o.fail === k ? 'failed' : ''} ${part >= 0 ? `rp${part % 7}` : ''}">
        <div class="rack-head">${o.fail === k ? '💥' : '⚡'}<span>R${k + 1}</span></div>
        <div class="rack-slots">${cells}</div>
        ${part >= 0 ? `<div class="rack-part">P${part + 1}</div>` : ''}</div>`);
    }
    const ghosts = (o.ghosts || []).map(g => `<span class="slot ghost" title="${esc(g.title || '')}">${esc(g.label)}</span>`).join('');
    return `<div class="az ${o.azFailed ? 'failed' : ''}">
      <div class="az-head">${o.azFailed ? '🌩️ ' : ''}${esc(o.title || tr(T('Availability Zone', 'Zone de disponibilité')))}</div>
      <div class="racks">${racks.join('')}</div>
      ${ghosts ? `<div class="ghosts">${ghosts} <span class="muted">${esc(o.ghostText || '')}</span></div>` : ''}
      ${o.note ? `<div class="az-note">${esc(o.note)}</div>` : ''}
    </div>`;
  }

  const azName = z => `${tr(T('Availability Zone', 'Zone de disponibilité'))} ${z.name}`;

  // A Region: one azView per AZ (from EC2.region). o: { f: progress, failing, parts, label(id),
  // ghostText, note(zone) }. Instances are numbered across the Region.
  function regionView(reg, o) {
    const views = reg.zones.map((z, a) => {
      const refused = z.p.where.map((k, j) => (k < 0 ? z.ids[j] : -1)).filter(i => i >= 0);
      return azView(z.p, {
        fail: o.failing && reg.f.kind === 'rack' && reg.f.zone === a ? reg.f.rack : -1,
        azFailed: o.failing && reg.f.kind === 'az' && reg.f.zone === a,
        shown: shownAt(o.f, z.ids.length),
        parts: o.parts,
        label: j => o.label(z.ids[j]),
        title: azName(z),
        ghosts: refused.length && o.f >= 0.6 ? refused.map(i => ({ label: String(i + 1), title: tr(T('does not launch', 'ne démarre pas')) })) : [],
        ghostText: o.ghostText,
        note: o.note ? o.note(z, a) : '',
      });
    }).join('');
    return reg.zones.length > 1 ? `<div class="az-row">${views}</div>` : views;
  }

  // The failure control shared by scenes 11, 13 and 14.
  const failureControl = def => ({ id: 'failure', type: 'select', default: def, label: T('Failure', 'Panne'), options: [
    { value: 'none', label: T('None', 'Aucune') },
    { value: 'rack', label: T('💥 One rack (the worst one)', '💥 Une baie (la pire)') },
    { value: 'az', label: T('🌩️ A whole AZ', '🌩️ Une AZ entière') }] });
  const azsControl = def => ({ id: 'azs', type: 'select', default: def, label: T('Availability Zones (one subnet each)', 'Zones de disponibilité (un subnet chacune)'), options: [{ value: '1', label: '1' }, { value: '3', label: '3' }] });
  // Two phases: instances land (f 0 → 0.55), then the failure (f ≥ 0.65).
  const failing = (kind, f) => kind !== 'none' && f >= 0.65;
  const subnets = a => (Number(a) > 1 ? ['subnet-aaa', 'subnet-bbb', 'subnet-ccc'] : ['subnet-aaa']);

  const legend = (parts, generic) => `<div class="legend-row">
    <span><span class="slot mine mini ${parts ? 'p0' : ''}"></span>${parts ? '<span class="slot mine mini p1"></span><span class="slot mine mini p2"></span>' : ''} ${tr(!parts ? T('your instances', 'vos instances') : generic ? T('your instances, coloured by partition', 'vos instances, colorées par partition') : T('your brokers, coloured by placement partition', 'vos brokers, colorés par partition de placement'))}</span>
    <span><span class="slot od mini"></span> ${tr(T('other customers', 'd’autres clients'))}</span>
    <span>⚡ ${tr(T('a rack: its own power and network', 'une baie : son alimentation et son réseau'))}</span>
    ${parts ? `<span>P1… ${tr(T('the placement partition of each rack', 'la partition de placement de chaque baie'))}</span>` : ''}</div>`;

  // Two phases: instances land (f 0 → 0.55), then the rack fails (f ≥ 0.65).
  const shownAt = (f, n) => Math.ceil(Math.min(1, f / 0.55) * n);
  const failNow = (on, f) => on && f >= 0.65;

  const cpg = (strategy, name, extra) => `aws ec2 create-placement-group --group-name ${name} --strategy ${strategy}${extra || ''}`;

  // --- Scene 11: side by side, in a Region ----------------------------------------------------------

  // A banner built from sentences, each { en, fr }.
  const say = (kind, parts, params) => ({ kind, text: T(parts.map(x => x.en).join(' '), parts.map(x => x.fr).join(' ')), params });

  SCENES.push({
    id: 'placement',
    chapter: 'placement',
    chapterStart: true,
    star: true,
    minutes: 5,
    duration: 3000,
    title: T('Cluster, spread, partition: side by side', 'Cluster, spread, partition : côte à côte'),
    short: T('Compare', 'Comparer'),
    story: T('Twelve instances of the chain’s order system, launched in one subnet per Availability Zone. A placement group tells EC2 how to place them on the racks. Then a failure: one rack (power, network switch), or a whole AZ.',
      'Douze instances du système de commandes de la chaîne, lancées dans un subnet par zone de disponibilité. Un placement group indique à EC2 comment les placer sur les baies. Puis une panne : une baie (alimentation, switch réseau), ou une AZ entière.'),
    point: T('The AZ protects you from an AZ failure, and it comes from your subnets. The placement group decides what a rack failure takes: many (cluster), one (spread), one partition (partition).',
      'L’AZ vous protège d’une panne d’AZ, et elle vient de vos subnets. Le placement group décide de ce qu’emporte une panne de baie : beaucoup (cluster), une (spread), une partition (partition).'),
    controls: [
      { id: 'strategy', type: 'select', default: 'cluster', label: T('Placement', 'Placement'), options: Object.keys(STRAT).map(k => ({ value: k, label: STRAT[k] })) },
      azsControl('3'),
      failureControl('rack'),
    ],
    compute: s => EC2.compare(s),
    stage(s, r, f) {
      const isPart = s.strategy === 'partition';
      const on = failing(s.failure, f);
      const many = r.zones.length > 1;
      const region = regionView(r, {
        f, failing: on, parts: isPart,
        label: i => (isPart ? `P${r.partOf[i] + 1}` : String(i + 1)),
        ghostText: tr(T('do not launch: 7 per AZ at most in a spread group', 'ne démarrent pas : 7 par AZ au plus dans un groupe spread')),
        note: (z, a) => (s.strategy === 'cluster' && a > 0 ? tr(T('Empty: a cluster group can’t span Availability Zones.', 'Vide : un groupe cluster ne peut pas couvrir plusieurs zones de disponibilité.')) : ''),
      });
      const done = f >= 1;
      // Partition: after the failure, which partitions are hit and which are untouched.
      const chips = isPart && on && done ? `<div class="legend-row"><span>${esc(tr(T('After the failure:', 'Après la panne :')))}</span>${
        r.zones.map((z, a) => Array.from({ length: r.P }, (_, q) => {
          const name = `${many ? `${z.name}·` : ''}P${q + 1}`;
          return r.partsHit.indexOf(`${a}-${q}`) >= 0
            ? `<span class="chip wide blocked">${name} ✖</span>`
            : `<span class="chip wide ok">${name} ✓</span>`;
        }).join(' ')).join(' ')}</div>` : '';
      const max = {
        cluster: [T('Limited', 'Limité'), T('by what fits close together', 'par ce qui tient au même endroit')],
        spread: [T('7 per AZ', '7 par AZ'), T('{l} of {n} launched', '{l} sur {n} lancées')],
        account: [T('Hundreds', 'Des centaines'), T('only your account limits', 'seulement les limites du compte')],
      }[r.maxInstances];
      const promise = {
        none: [T('Nothing', 'Rien'), T('EC2 tries to spread them', 'EC2 essaie de les répartir')],
        cluster: [T('Close together', 'Serrées'), T('in one AZ, never more', 'dans une AZ, jamais plus')],
        spread: [T('One rack each', 'Une baie chacune'), T('never two on a rack', 'jamais deux sur une baie')],
        partition: [T('Racks per partition', 'Des baies par partition'), T('two partitions never share a rack', 'deux partitions ne partagent jamais une baie')],
      }[s.strategy];
      const lostSub = s.failure === 'az'
        ? (r.f.lost.length === r.launched ? T('everything was in that AZ', 'tout était dans cette AZ') : T('those of that AZ; the others carry on', 'celles de cette AZ ; les autres continuent'))
        : {
          none: T('which ones? nothing told you in advance', 'lesquelles ? rien ne le disait à l’avance'),
          cluster: T('close together: they share more', 'serrées : elles partagent davantage'),
          spread: T('one instance per rack', 'une instance par baie'),
          partition: T('all in the same partition', 'toutes dans la même partition'),
        }[s.strategy];
      const lostCls = s.failure === 'none' ? '' : r.f.lost.length === r.launched ? 'bad'
        : s.strategy === 'cluster' ? 'bad' : s.failure === 'rack' && s.strategy === 'none' && r.f.lost.length > 1 ? 'warn' : 'good';
      const tiles = done ? VIZ.tiles([
        { label: tr(T('EC2 guarantees', 'EC2 garantit')), value: tr(promise[0]), sub: tr(promise[1]) },
        { label: tr(s.failure === 'az' ? T('Lost when the AZ fails', 'Perdues quand l’AZ tombe') : T('Lost when one rack fails', 'Perdues quand une baie tombe')), value: s.failure !== 'none' ? `${num(r.f.lost.length)} / ${num(r.launched)}` : '—', sub: s.failure !== 'none' ? tr(lostSub) : '', cls: lostCls },
        { label: tr(T('How many instances?', 'Combien d’instances ?')), value: tr(max[0]), sub: tr(max[1], { l: num(r.launched), n: num(r.n) }), cls: r.refused ? 'bad' : '' },
        { label: tr(T('Bandwidth per flow, between them', 'Débit par flux, entre elles')), value: `${num(r.flowGbps)} ${tr(T('Gbps', 'Gbit/s'))}`, sub: tr(T('cluster: up to 10; otherwise up to 5', 'cluster : jusqu’à 10 ; sinon jusqu’à 5')), cls: r.flowGbps > 5 ? 'good' : '' },
      ]) : '';
      return `${region}${legend(isPart, true)}${chips}${tiles}`;
    },
    banner(s, r) {
      const A = r.A;
      const az = `\`${r.f.zone >= 0 ? r.zones[r.f.zone].name : 'a'}\``;
      const where = r.partsHit.length ? `${A > 1 ? `AZ ${az}, ` : ''}P${Number(r.partsHit[0].split('-')[1]) + 1}` : '';
      const params = { l: num(r.f.lost.length), n: num(r.launched), az, p: where };
      const subnetsSay = T('Against an AZ failure, your **subnets** protect you; against a rack failure, the **placement group** does.', 'Contre une panne d’AZ, ce sont vos **subnets** qui protègent ; contre une panne de baie, c’est le **placement group**.');
      const lostAll = T('AZ {az} fails: **all {n}** lost. One AZ is one basket: launch in several subnets, in several AZs.', 'L’AZ {az} tombe : **les {n}** perdues. Une seule AZ, c’est un seul panier : lancez dans plusieurs subnets, dans plusieurs AZ.');
      if (s.strategy === 'cluster') {
        const parts = [];
        if (s.failure === 'rack') parts.push(T('Close together: the fastest network between them, and **{l} of {n}** down with a single rack.', 'Serrées : le réseau le plus rapide entre elles, et **{l} sur {n}** à terre pour une seule baie.'));
        if (s.failure === 'az') parts.push(T('AZ {az} fails: **all {n}** lost. A cluster group lives in **one AZ**: it can’t span AZs, even with subnets elsewhere.', 'L’AZ {az} tombe : **les {n}** perdues. Un groupe cluster vit dans **une seule AZ** : il ne peut pas en couvrir plusieurs, même avec des subnets ailleurs.'));
        if (s.failure === 'none') parts.push(T('Close together: the fastest network between them.', 'Serrées : le réseau le plus rapide entre elles.'));
        if (A > 1 && s.failure !== 'az') parts.push(T('All in AZ `a`: a cluster group can’t span AZs.', 'Toutes dans l’AZ `a` : un groupe cluster ne peut pas couvrir plusieurs AZ.'));
        parts.push(T('For HPC jobs that can restart, not for what must stay up.', 'Pour des calculs HPC qui peuvent repartir, pas pour ce qui doit rester debout.'));
        return say(s.failure === 'none' ? 'info' : 'warn', parts, params);
      }
      if (s.failure === 'az' && A === 1) return say('warn', [lostAll], params);
      if (s.strategy === 'spread') {
        const parts = [];
        if (r.refused) parts.push(T('Only **{n} of 12** launch: a spread group holds **7 running instances per AZ**. With 3 AZs: 21.', 'Seules **{n} sur 12** démarrent : un groupe spread accepte **7 instances en marche par AZ**. Avec 3 AZ : 21.'));
        if (s.failure === 'rack') parts.push(T('A rack fails: **one** instance lost, each has its own rack.', 'Une baie tombe : **une** instance perdue, chacune a sa baie.'));
        if (s.failure === 'az') parts.push(T('AZ {az} fails: **{l}** lost, those of that AZ; the other AZs carry on.', 'L’AZ {az} tombe : **{l}** perdues, celles de cette AZ ; les autres AZ continuent.'), subnetsSay);
        if (s.failure === 'none') parts.push(T('One rack each, in each AZ. For a few critical instances.', 'Une baie chacune, dans chaque AZ. Pour quelques instances critiques.'));
        return say(r.refused ? 'warn' : s.failure === 'none' ? 'info' : 'ok', parts, params);
      }
      if (s.strategy === 'partition') {
        if (s.failure === 'rack') return say('ok', [T('All 12 launch, in partitions with their own racks. A rack fails: **{l} instances, all in {p}**; the other partitions are untouched, and you knew in advance who is where. Keep one copy of your data per partition and nothing stops.', 'Les 12 démarrent, dans des partitions qui ont leurs propres baies. Une baie tombe : **{l} instances, toutes dans {p}** ; les autres partitions sont intactes, et on savait à l’avance qui est où. Gardez une copie des données par partition et rien ne s’arrête.')], params);
        if (s.failure === 'az') return say('ok', [T('AZ {az} fails: **{l}** lost, the partitions of that AZ; the other AZs carry on.', 'L’AZ {az} tombe : **{l}** perdues, les partitions de cette AZ ; les autres AZ continuent.'), subnetsSay], params);
        return say('info', [T('All 12 launch, in partitions with their own racks. Choose a failure.', 'Les 12 démarrent, dans des partitions qui ont leurs propres baies. Choisissez une panne.')], params);
      }
      if (s.failure === 'rack') return say('info', [T('EC2 **tries** to spread your instances, without a guarantee: here **{l}** of them share a rack, and nothing told you which ones.', 'EC2 **essaie** de répartir vos instances, sans garantie : ici **{l}** d’entre elles partagent une baie, et rien ne vous disait lesquelles.')], params);
      if (s.failure === 'az') return say('info', [T('AZ {az} fails: **{l}** lost. Your subnets already spread them across AZs: no placement group is needed for that.', 'L’AZ {az} tombe : **{l}** perdues. Vos subnets les répartissent déjà sur les AZ : pas besoin de placement group pour ça.'), subnetsSay], params);
      return say('info', [T('Without a placement group, EC2 **tries** to spread your instances across hardware, without a guarantee.', 'Sans placement group, EC2 **essaie** de répartir vos instances sur le matériel, sans garantie.')], params);
    },
    code(s) {
      const cl = s.strategy === 'cluster';
      const nets = cl ? ['subnet-aaa'] : subnets(s.azs);
      const create = s.strategy === 'none' ? '# No placement group: EC2 tries to spread the instances, with no guarantee'
        : cpg(s.strategy, 'orders', s.strategy === 'partition' ? ' --partition-count 3' : '');
      const head = nets.length > 1 ? '# One subnet per AZ: the AZ comes from the subnet (or an Auto Scaling group over the 3 subnets)'
        : cl && Number(s.azs) > 1 ? '# A cluster group can\'t span AZs: one subnet, one AZ' : '# One subnet: one AZ';
      const per = 12 / nets.length;
      const pg = s.strategy === 'none' ? '' : ' \\\n    --placement GroupName=orders';
      if (nets.length === 1) return `${create}\n${head}\naws ec2 run-instances --instance-type m7i.large --count 12 --subnet-id ${nets[0]} \\\n  --image-id ami-0123456789abcdef0${pg.replace('    ', '  ')}`;
      return `${create}\n${head}\nfor subnet in ${nets.join(' ')}; do\n  aws ec2 run-instances --instance-type m7i.large --count ${per} --subnet-id $subnet \\\n    --image-id ami-0123456789abcdef0${pg}\ndone`;
    },
    facts: [
      T('Placement groups are optional. *“If you don’t launch your instances into a placement group, EC2 tries to place the instances in such a way that all of your instances are spread out across the underlying hardware to minimize correlated failures.”*', 'Les placement groups sont facultatifs. *« If you don’t launch your instances into a placement group, EC2 tries to place the instances in such a way that all of your instances are spread out across the underlying hardware to minimize correlated failures. »*'),
      T('**The AZ comes from the subnet**, not from the placement group: a subnet lives in one AZ. To use several AZs, launch into several subnets (or an Auto Scaling group over them). A placement group works on racks, inside each AZ.', '**L’AZ vient du subnet**, pas du placement group : un subnet vit dans une seule AZ. Pour utiliser plusieurs AZ, lancez dans plusieurs subnets (ou un Auto Scaling group qui les couvre). Un placement group travaille sur les baies, à l’intérieur de chaque AZ.'),
      T('**Cluster**: a single AZ, it *can’t span multiple Availability Zones* (it can span peered VPCs in the same Region). Up to 10 Gbps per flow between its instances, 5 Gbps outside the group, and 5 Gbps to the internet or Direct Connect. Launch all the instances in one request, with the same instance type, or risk an insufficient capacity error. No burstable instances (T2, T3…).', '**Cluster** : une seule AZ, il *can’t span multiple Availability Zones* (il peut couvrir des VPC appairés de la même Région). Jusqu’à 10 Gbit/s par flux entre ses instances, 5 Gbit/s hors du groupe, et 5 Gbit/s vers Internet ou Direct Connect. Lancez toutes les instances en une seule requête, avec le même type d’instance, sous peine d’erreur de capacité insuffisante. Pas d’instances burstable (T2, T3…).'),
      T('**Spread**: each instance on a different rack, *with its own network and power source*. It can span several AZs of a Region, with at most **7 running instances per AZ** per group: the 8th does not launch. Host-level spread exists only on AWS Outposts. Not available for Dedicated Instances.', '**Spread** : chaque instance sur une baie différente, *with its own network and power source*. Il peut couvrir plusieurs AZ d’une Région, avec au plus **7 instances en marche par AZ** et par groupe : la 8e ne démarre pas. Le spread au niveau hôte n’existe que sur AWS Outposts. Pas disponible pour les Dedicated Instances.'),
      T('**Partition**: each partition has *its own set of racks*. Up to **7 partitions per AZ** (2 with Dedicated Instances), it can span several AZs, and the number of instances is limited only by your account. EC2 tries to spread the instances evenly across the partitions, without a guarantee. You can launch into a specific partition and see which instance is in which partition: HDFS, HBase, Cassandra or Kafka use it to place their copies.', '**Partition** : chaque partition a *its own set of racks*. Jusqu’à **7 partitions par AZ** (2 avec des Dedicated Instances), il peut couvrir plusieurs AZ, et le nombre d’instances n’est limité que par le compte. EC2 essaie de répartir les instances équitablement entre les partitions, sans garantie. On peut lancer dans une partition précise et voir quelle instance est dans quelle partition : HDFS, HBase, Cassandra ou Kafka s’en servent pour placer leurs copies.'),
      T('**For all of them**: free; one placement group per instance; groups can’t be merged; to move an instance into another group, stop it first (`modify-instance-placement`). Not with Dedicated Hosts, nor with Spot Instances that stop or hibernate on interruption. Capacity Reservations work in cluster groups, not in spread or partition groups.', '**Pour tous** : gratuit ; un seul placement group par instance ; on ne fusionne pas des groupes ; pour changer une instance de groupe, arrêtez-la d’abord (`modify-instance-placement`). Pas avec des Dedicated Hosts, ni avec des Spot Instances qui s’arrêtent ou hibernent à l’interruption. Les Capacity Reservations fonctionnent dans les groupes cluster, pas dans les groupes spread ou partition.'),
      T('In the picture: AWS promises nothing about racks *inside* a partition, so the demo puts two instances of a partition on a rack. Partitions are drawn P1 to P3 in each AZ: a rack never spans two AZs; the documentation doesn’t say how partition numbers relate across AZs. The racks themselves are a picture: AWS doesn’t say how many there are.', 'Dans le dessin : AWS ne promet rien des baies *à l’intérieur* d’une partition, donc la démo met deux instances d’une partition sur une baie. Les partitions sont dessinées P1 à P3 dans chaque AZ : une baie n’est jamais à cheval sur deux AZ ; la documentation ne dit pas comment les numéros de partition se correspondent d’une AZ à l’autre. Les baies elles-mêmes sont une image : AWS n’en donne pas le nombre.'),
    ],
  });

  // --- Scene 12: cluster ---------------------------------------------------------------------------

  SCENES.push({
    id: 'cluster',
    chapter: 'placement',
    minutes: 3,
    duration: 2800,
    title: T('Cluster: close together, for speed', 'Cluster : serrées, pour la vitesse'),
    short: T('Cluster', 'Cluster'),
    story: T('Every night, the chain forecasts tomorrow’s sales per café: an HPC job whose instances exchange a lot of data. Close together, they talk faster. Then the team decides to add 4 more instances.',
      'Chaque nuit, la chaîne prévoit les ventes du lendemain par café : un calcul HPC dont les instances échangent beaucoup de données. Serrées, elles se parlent plus vite. Puis l’équipe décide d’ajouter 4 instances.'),
    point: T('Low latency and high throughput inside one AZ. Launch all the instances in one request, with the same instance type.', 'Faible latence et fort débit dans une seule AZ. Lancez toutes les instances en une seule requête, avec le même type d’instance.'),
    controls: [
      { id: 'n', type: 'select', default: '8', label: T('Instances at launch', 'Instances au lancement'), options: ['8', '16'].map(v => ({ value: v, label: v })) },
      { id: 'launch', type: 'select', default: 'twice', label: T('Launch', 'Lancement'), options: [
        { value: 'once', label: T('All in one request', 'Toutes en une requête') },
        { value: 'twice', label: T('Then 4 more, a week later', 'Puis 4 de plus, une semaine après') }] },
      { id: 'failure', type: 'toggle', default: false, label: T('💥 One rack fails', '💥 Une baie tombe') },
    ],
    compute(s) {
      const r = EC2.cluster(s);
      r.error = r.later ? 'later' : null;
      return r;
    },
    stage(s, r, f) {
      const fail = failNow(s.failure, f) ? r.f.rack : -1;
      const ghosts = r.later && f >= 0.8 ? [0, 1, 2, 3].map(i => ({ label: `+${i + 1}`, title: 'InsufficientInstanceCapacity' })) : [];
      const az = azView(r.p, { fail, shown: shownAt(f, r.count), ghosts, ghostText: tr(T('4 more, a week later: no room left next to the others', '4 de plus, une semaine après : plus de place à côté des autres')) });
      const done = f >= 1;
      const tiles = done ? VIZ.tiles([
        { label: tr(T('Bandwidth per flow', 'Débit par flux')), value: `10 ${tr(T('Gbps', 'Gbit/s'))}`, sub: tr(T('5 outside a cluster group', '5 hors d’un groupe cluster')), cls: 'good' },
        { label: tr(T('Forecast job (illustrative)', 'Calcul de prévision (indicatif)')), value: `${num(r.jobMin.inside)} min`, sub: tr(T('{o} min without the group', '{o} min sans le groupe'), { o: num(r.jobMin.outside) }), cls: 'good' },
        s.failure ? { label: tr(T('Lost when one rack fails', 'Perdues quand une baie tombe')), value: `${num(r.f.lost.length)} / ${num(r.count)}`, cls: 'bad' } : null,
      ]) : '';
      return `${az}${legend(false)}${tiles}`;
    },
    error: () => ({
      title: 'InsufficientInstanceCapacity',
      explain: T('The 4 extra instances must land close to the others, and the space next to them is gone. AWS advises to launch all the instances in one request; if it happens anyway, stop and start all the instances of the group, which may move them to hardware with enough room, then launch again.',
        'Les 4 instances de plus doivent atterrir près des autres, et la place à côté a été prise. AWS conseille de tout lancer en une seule requête ; si ça arrive quand même, arrêtez puis redémarrez toutes les instances du groupe, ce qui peut les déplacer vers du matériel qui a la place, puis relancez.'),
    }),
    banner(s, r) {
      if (s.failure) return { kind: 'warn', text: T('Close together also means sharing more: **{l} instances** stopped with one rack. Fine for a job that can restart, not for a website.', 'Serrées veut aussi dire partager davantage : **{l} instances** arrêtées avec une baie. Acceptable pour un calcul qui peut repartir, pas pour un site web.'), params: { l: num(r.f.lost.length) } };
      if (r.later) return { kind: 'warn', text: T('Launching in two steps is the classic trap. Plan the final size, and launch it in one request.', 'Lancer en deux fois est le piège classique. Prévoyez la taille finale, et lancez-la en une seule requête.') };
      return { kind: 'ok', text: T('One request, one instance type: EC2 finds a place where all of them fit together.', 'Une requête, un type d’instance : EC2 trouve un endroit où elles tiennent toutes ensemble.') };
    },
    code: s => `${cpg('cluster', 'forecast-hpc')}\naws ec2 run-instances --instance-type m7i.large --count ${s.n} --image-id ami-0123456789abcdef0 \\\n  --placement GroupName=forecast-hpc${s.launch === 'twice' ? '\n# A week later: InsufficientInstanceCapacity\naws ec2 run-instances --instance-type m7i.large --count 4 --image-id ami-0123456789abcdef0 \\\n  --placement GroupName=forecast-hpc' : ''}`,
    facts: [
      T('A cluster placement group is a logical grouping of instances **within a single Availability Zone**; it can span peered VPCs in the same Region.', 'Un cluster placement group regroupe des instances **dans une seule zone de disponibilité** ; il peut couvrir des VPC appairés de la même Région.'),
      T('Inside the group, single-flow traffic can reach 10 Gbps (5 Gbps outside), with enhanced networking. Traffic to the internet or Direct Connect stays limited to 5 Gbps.', 'Dans le groupe, un flux unique peut atteindre 10 Gbit/s (5 Gbit/s dehors), avec le réseau amélioré. Le trafic vers Internet ou Direct Connect reste limité à 5 Gbit/s.'),
      T('Stopping and starting an instance of the group can fail too, if there isn’t enough capacity next to the others.', 'Arrêter puis démarrer une instance du groupe peut aussi échouer, s’il n’y a plus assez de place à côté des autres.'),
      T('The job durations are illustrative; the bandwidth figures come from the AWS documentation.', 'Les durées du calcul sont indicatives ; les débits viennent de la documentation AWS.'),
    ],
  });

  // --- Scene 13: spread ----------------------------------------------------------------------------

  SCENES.push({
    id: 'spread',
    chapter: 'placement',
    minutes: 3,
    duration: 2800,
    title: T('Spread: never two on the same rack', 'Spread : jamais deux sur la même baie'),
    short: T('Spread', 'Spread'),
    story: T('The chain’s loyalty database runs on a few critical instances: a primary, standbys, a witness. Losing two at once would stop the service. Then someone asks for an eighth instance in the same zone.',
      'La base de données fidélité de la chaîne tourne sur quelques instances critiques : un primaire, des secours, un témoin. En perdre deux d’un coup arrêterait le service. Puis quelqu’un demande une huitième instance dans la même zone.'),
    point: T('A small number of critical instances, each on its own rack: at most 7 running instances per Availability Zone and per group.', 'Un petit nombre d’instances critiques, chacune sur sa baie : 7 instances en marche au plus par zone de disponibilité et par groupe.'),
    controls: [
      { id: 'n', type: 'select', default: '8', label: T('Instances', 'Instances'), options: ['3', '7', '8'].map(v => ({ value: v, label: v })) },
      azsControl('1'),
      failureControl('rack'),
    ],
    compute: s => EC2.spread(s),
    stage(s, r, f) {
      const region = regionView(r, {
        f, failing: failing(s.failure, f), parts: false,
        label: i => String(i + 1),
        ghostText: tr(T('does not launch: 7 per AZ at most', 'ne démarre pas : 7 par AZ au plus')),
      });
      const done = f >= 1;
      const tiles = done ? VIZ.tiles([
        { label: tr(T('Running', 'En marche')), value: `${num(r.launched)} / ${num(r.count)}`, sub: tr(T('capacity of the group: {c}', 'capacité du groupe : {c}'), { c: num(r.capacity) }), cls: r.refused ? 'bad' : 'good' },
        s.failure !== 'none' ? {
          label: tr(s.failure === 'az' ? T('Lost when the AZ fails', 'Perdues quand l’AZ tombe') : T('Lost when one rack fails', 'Perdues quand une baie tombe')),
          value: `${num(r.lost)} / ${num(r.launched)}`,
          sub: tr(s.failure === 'az' ? T('the instances of that AZ', 'les instances de cette AZ') : T('one instance per rack', 'une instance par baie')),
          cls: r.lost === r.launched ? 'bad' : 'good',
        } : null,
      ]) : '';
      return `${region}${legend(false)}${tiles}`;
    },
    banner(s, r) {
      const params = { l: num(r.lost), n: num(r.launched), az: `\`${r.f.zone >= 0 ? r.zones[r.f.zone].name : 'a'}\`` };
      if (r.refused) return { kind: 'warn', text: T('The 8th instance does not launch: a spread group holds **7 running instances per AZ**. Spread the group over several AZs: 3 AZs, 21 instances.', 'La 8e instance ne démarre pas : un groupe spread accepte **7 instances en marche par AZ**. Étendez le groupe à plusieurs AZ : 3 AZ, 21 instances.') };
      if (s.failure === 'az' && r.A === 1) return { kind: 'warn', text: T('AZ {az} fails: **all {n}** lost. One rack each doesn’t help when the whole AZ goes: launch in subnets of 3 AZs.', 'L’AZ {az} tombe : **les {n}** perdues. Une baie chacune n’aide pas quand toute l’AZ tombe : lancez dans des subnets de 3 AZ.'), params };
      if (s.failure === 'az') return { kind: 'ok', text: T('AZ {az} fails: **{l}** lost, those of that AZ; the others carry on. Your subnets protect you from an AZ failure, the spread group from a rack failure.', 'L’AZ {az} tombe : **{l}** perdues, celles de cette AZ ; les autres continuent. Vos subnets protègent d’une panne d’AZ, le groupe spread d’une panne de baie.'), params };
      if (s.failure === 'rack') return { kind: 'ok', text: T('One rack down, **one** instance lost: the others are on racks with their own power and network.', 'Une baie à terre, **une** instance perdue : les autres sont sur des baies avec leur propre alimentation et leur propre réseau.') };
      return { kind: 'info', text: T('Each instance on its own rack. Choose a failure.', 'Chaque instance sur sa baie. Choisissez une panne.') };
    },
    code: s => {
      const nets = subnets(s.azs);
      const per = Math.ceil(Number(s.n) / nets.length);
      if (nets.length === 1) return `${cpg('spread', 'loyalty-db', ' --spread-level rack')}\naws ec2 run-instances --instance-type m7i.large --count ${s.n} --subnet-id ${nets[0]} \\\n  --image-id ami-0123456789abcdef0 --placement GroupName=loyalty-db`;
      return `${cpg('spread', 'loyalty-db', ' --spread-level rack')}\n# One subnet per AZ: the AZ comes from the subnet\nfor subnet in ${nets.join(' ')}; do\n  aws ec2 run-instances --instance-type m7i.large --count ${per} --subnet-id $subnet \\\n    --image-id ami-0123456789abcdef0 --placement GroupName=loyalty-db\ndone`;
    },
    facts: [
      T('*“Each instance is placed on a different rack, where each rack has its own network and power source.”*', '*« Each instance is placed on a different rack, where each rack has its own network and power source. »*'),
      T('A rack-level spread group supports a maximum of **seven running instances per Availability Zone**, and can span several AZs of a Region: 3 AZs, 21 instances. *“If you try to start an eighth instance in an Availability Zone that already has seven instances, the instance does not launch.”*', 'Un groupe spread au niveau baie accepte au plus **sept instances en marche par zone de disponibilité**, et peut couvrir plusieurs AZ d’une Région : 3 AZ, 21 instances. *« If you try to start an eighth instance in an Availability Zone that already has seven instances, the instance does not launch. »*'),
      T('The AZs come from the subnets you launch into, not from the group. The group keeps the instances one per rack inside each AZ.', 'Les AZ viennent des subnets dans lesquels on lance, pas du groupe. Le groupe garde les instances une par baie à l’intérieur de chaque AZ.'),
      T('Host-level spread exists on AWS Outposts only. Spread groups are not available for Dedicated Instances. Capacity Reservations don’t reserve capacity in a spread group.', 'Le spread au niveau hôte n’existe que sur AWS Outposts. Les groupes spread ne sont pas disponibles pour les Dedicated Instances. Les Capacity Reservations ne réservent pas de capacité dans un groupe spread.'),
    ],
  });

  // --- Scene 14: partition ------------------------------------------------------------------------

  SCENES.push({
    id: 'partition',
    chapter: 'placement',
    minutes: 4,
    duration: 3000,
    title: T('Partition: groups of racks, and you know who is where', 'Partition : des groupes de baies, et on sait qui est où'),
    short: T('Partition', 'Partition'),
    story: T('The chain’s orders flow through a Kafka cluster. Each of its 24 topic partitions is kept in 3 copies, on 3 brokers; writes need 2 copies alive (min.insync.replicas = 2). The brokers run in a partition placement group.',
      'Les commandes de la chaîne passent par un cluster Kafka. Chacune de ses 24 partitions de topic est gardée en 3 copies, sur 3 brokers ; les écritures exigent 2 copies vivantes (min.insync.replicas = 2). Les brokers tournent dans un partition placement group.'),
    point: T('Each placement partition has its own racks. The application must use that knowledge: one copy per partition, and a rack failure never takes two copies.', 'Chaque partition de placement a ses propres baies. L’application doit s’en servir : une copie par partition, et une panne de baie n’emporte jamais deux copies.'),
    controls: [
      azsControl('1'),
      { id: 'replicas', type: 'select', default: 'random', label: T('Kafka places its copies', 'Kafka place ses copies'), options: s => [
        { value: 'random', label: T('At random among the brokers', 'Au hasard parmi les brokers') },
        { value: 'aware', label: T('One per partition number', 'Une par numéro de partition') },
      ].concat(s.azs === '3' ? [{ value: 'az', label: T('One per AZ', 'Une par AZ') }] : []) },
      { id: 'partitions', type: 'select', default: '3', label: T('Placement partitions (per AZ)', 'Partitions de placement (par AZ)'), options: [{ value: '3', label: '3' }, { value: '7', label: T('7 (the maximum per AZ)', '7 (le maximum par AZ)') }] },
      { id: 'nodes', type: 'select', default: '30', label: T('Brokers', 'Brokers'), options: [{ value: '12', label: '12' }, { value: '30', label: '30' }] },
      failureControl('rack'),
    ],
    compute: s => EC2.partition(s),
    stage(s, r, f) {
      const on = failing(s.failure, f);
      const reg = r.reg;
      const many = r.A > 1;
      const region = regionView(reg, { f, failing: on, parts: true, label: i => `b${i + 1}` });
      const down = new Set(on ? r.down : []);
      const chips = r.blocks.map((copies, b) => {
        const hit = copies.filter(i => down.has(i)).length;
        const cls = hit >= 2 ? 'blocked' : hit === 1 ? 'under' : 'ok';
        const where = copies.map(i => `b${i + 1}·${many ? `${reg.zones[reg.azOf[i]].name}·` : ''}P${reg.partOf[i] + 1}`).join(' ');
        return `<span class="chip ${cls}" title="${esc(where)}">${b + 1}</span>`;
      }).join('');
      const done = f >= 1;
      const tiles = done && s.failure !== 'none' ? VIZ.tiles([
        { label: tr(T('Topic partitions blocked for writes', 'Partitions de topic bloquées en écriture')), value: `${num(r.blocked)} / 24`, sub: tr(T('2 copies or more in the failure', '2 copies ou plus dans la panne')), cls: r.blocked ? 'bad' : 'good' },
        { label: tr(T('Still writable, one copy short', 'Encore inscriptibles, une copie en moins')), value: `${num(r.underReplicated)} / 24`, sub: tr(T('Kafka re-replicates them', 'Kafka les re-réplique')) },
        { label: tr(T('Unreadable: no copy left', 'Illisibles : plus aucune copie')), value: num(r.lostData), cls: r.lostData ? 'bad' : 'good' },
      ]) : '';
      return `${region}${legend(true)}<div class="card"><div class="card-title">${tr(T('The 24 topic partitions (hover: where the 3 copies are)', 'Les 24 partitions de topic (survol : où sont les 3 copies)'))}</div>
        <div class="chips">${chips}</div>
        <div class="legend-row"><span><span class="chip ok mini"></span> ${tr(T('3 copies alive', '3 copies vivantes'))}</span><span><span class="chip under mini"></span> ${tr(T('2 alive: writes go on', '2 vivantes : les écritures continuent'))}</span><span><span class="chip blocked mini"></span> ${tr(T('1 or 0 alive: writes stop', '1 ou 0 vivante : les écritures s’arrêtent'))}</span></div></div>${tiles}`;
    },
    banner(s, r) {
      const params = { b: num(r.blocked), az: `\`${r.f.zone >= 0 ? r.reg.zones[r.f.zone].name : 'a'}\`` };
      if (s.failure === 'none') return { kind: 'info', text: T('Each colour is a placement partition, on its own racks. Choose a failure.', 'Chaque couleur est une partition de placement, sur ses propres baies. Choisissez une panne.') };
      if (s.failure === 'az' && r.A === 1) return { kind: 'warn', text: T('AZ {az} fails: **every broker** goes, whatever the copies. A cluster in one AZ is one basket: switch to **3 AZs**.', 'L’AZ {az} tombe : **tous les brokers** partent, quelles que soient les copies. Un cluster dans une seule AZ, c’est un seul panier : passez à **3 AZ**.'), params };
      if (s.replicas === 'az') return { kind: 'ok', text: T('One copy per AZ (`broker.rack` = the AZ): a rack or a whole AZ fails, at most **one copy** of each topic partition goes. Nothing stops. Across AZs, this is the usual Kafka setup; the partition group pays off when the brokers share one AZ.', 'Une copie par AZ (`broker.rack` = l’AZ) : qu’une baie ou une AZ entière tombe, **une copie** au plus de chaque partition de topic s’en va. Rien ne s’arrête. Sur plusieurs AZ, c’est le réglage Kafka habituel ; le partition group sert quand les brokers partagent une AZ.'), params };
      if (s.replicas === 'aware' && s.failure === 'az') return r.blocked
        ? { kind: 'warn', text: T('`broker.rack` = the partition number only: two copies can sit in the same AZ, in different partitions. AZ {az} fails: **{b} topic partitions** stop accepting writes. Across AZs, the rack must name the AZ: switch to **one per AZ**.', '`broker.rack` = le numéro de partition seul : deux copies peuvent se trouver dans la même AZ, dans des partitions différentes. L’AZ {az} tombe : **{b} partitions de topic** n’acceptent plus d’écritures. Sur plusieurs AZ, le rack doit nommer l’AZ : passez à **une par AZ**.'), params }
        : { kind: 'info', text: T('Lucky this time: no two copies shared the failed AZ. The partition number says nothing about the AZ.', 'Chanceux cette fois : aucune paire de copies ne partageait l’AZ tombée. Le numéro de partition ne dit rien de l’AZ.'), params };
      if (s.replicas === 'aware') return { kind: 'ok', text: T('One copy per placement partition: a rack failure takes **at most one copy** of each topic partition. Nothing stops.', 'Une copie par partition de placement : une panne de baie emporte **au plus une copie** de chaque partition de topic. Rien ne s’arrête.') };
      if (r.blocked) return { kind: 'warn', text: s.failure === 'az'
        ? T('Copies placed at random: **{b} topic partitions** had two copies in AZ {az}, and stop accepting writes. Switch to **one per AZ**.', 'Copies placées au hasard : **{b} partitions de topic** avaient deux copies dans l’AZ {az}, et n’acceptent plus d’écritures. Passez à **une par AZ**.')
        : T('Copies placed at random: **{b} topic partitions** had two copies on the same rack, and stop accepting writes. The placement group did its job; Kafka didn’t use it. Switch to **one per placement partition**.', 'Copies placées au hasard : **{b} partitions de topic** avaient deux copies sur la même baie, et n’acceptent plus d’écritures. Le placement group a fait son travail ; Kafka ne s’en est pas servi. Passez à **une par partition de placement**.'), params };
      return { kind: 'info', text: T('Lucky this time: no two copies shared the failure. Random placement gives no guarantee.', 'Chanceux cette fois : aucune paire de copies ne partageait la panne. Le hasard ne garantit rien.') };
    },
    code: s => {
      const nets = subnets(s.azs);
      const per = Math.ceil(Number(s.nodes) / nets.length / Number(s.partitions));
      return `${cpg('partition', 'orders-kafka', ` --partition-count ${s.partitions}`)}\n# ${per} brokers per partition${nets.length > 1 ? ' and per AZ (one subnet per AZ)' : ''}: repeat for each PartitionNumber${nets.length > 1 ? ' and each subnet' : ''}\naws ec2 run-instances --instance-type m7i.large --count ${per} --subnet-id ${nets[0]} \\\n  --image-id ami-0123456789abcdef0 --placement "GroupName=orders-kafka,PartitionNumber=1"\n# On a broker: which placement partition am I in? (IMDSv2)\nTOKEN=$(curl -sX PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")\ncurl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/partition-number\n${s.replicas === 'az' ? '# Kafka: broker.rack=<the AZ, e.g. eu-west-1a>, so copies go to different AZs' : '# Kafka: broker.rack=<partition number>, so copies go to different partitions'}`;
    },
    facts: [
      T('*“Amazon EC2 ensures that each partition within a placement group has its own set of racks.”* No two partitions share a rack.', '*« Amazon EC2 ensures that each partition within a placement group has its own set of racks. »* Deux partitions ne partagent jamais une baie.'),
      T('Up to **seven partitions per Availability Zone**; the group can span several AZs of a Region. The number of instances is limited only by your account limits. EC2 tries to spread the instances evenly across the partitions, without a guarantee.', 'Jusqu’à **sept partitions par zone de disponibilité** ; le groupe peut couvrir plusieurs AZ d’une Région. Le nombre d’instances n’est limité que par les limites du compte. EC2 essaie de répartir les instances équitablement entre les partitions, sans garantie.'),
      T('You can launch instances into a specific partition, and see which instance is in which partition: topology-aware applications (HDFS, HBase, Cassandra, Kafka) use it to place their copies.', 'On peut lancer des instances dans une partition précise, et voir quelle instance est dans quelle partition : les applications qui connaissent leur topologie (HDFS, HBase, Cassandra, Kafka) s’en servent pour placer leurs copies.'),
      T('Kafka’s `broker.rack` setting is what makes replica placement rack-aware. Across AZs, it usually names the AZ; inside one AZ, the partition number gives it something to say.', 'Le réglage `broker.rack` de Kafka est ce qui rend le placement des copies conscient des baies. Sur plusieurs AZ, il nomme d’habitude l’AZ ; dans une seule AZ, le numéro de partition lui donne quelque chose à dire.'),
      T('The documentation doesn’t say how partition numbers relate across AZs: the demo draws P1 to P3 in each AZ, each on its own racks. Either way, the partition number alone doesn’t tell the AZ.', 'La documentation ne dit pas comment les numéros de partition se correspondent d’une AZ à l’autre : la démo dessine P1 à P3 dans chaque AZ, chacune sur ses baies. Dans tous les cas, le numéro de partition seul ne dit pas l’AZ.'),
    ],
  });
})(window);
