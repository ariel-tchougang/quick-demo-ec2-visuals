/* Chapter 1, scenes 1-4: choosing an instance. The rules come from instances.js. No prices here. */
(function (global) {
  'use strict';

  const { tr, esc, md, num } = global.H;
  const { INST, VIZ } = global;
  const SCENES = global.SCENES = global.SCENES || [];

  const T = (en, fr) => ({ en, fr });
  const say = (kind, parts, params) => ({ kind, text: T(parts.map(x => x.en).join(' '), parts.map(x => x.fr).join(' ')), params });
  const cat = k => INST.CATEGORIES[k];
  const gib = v => `${num(v)} ${tr(T('GiB', 'Gio'))}`;

  // --- Scene 1: read an instance type name ----------------------------------------------------------

  const KIND = {
    series: T('Series', 'Série'),
    gen: T('Generation', 'Génération'),
    proc: T('Processor', 'Processeur'),
    option: T('Option', 'Option'),
    size: T('Size', 'Taille'),
    unknown: T('Unknown', 'Inconnu'),
  };

  const REASON = {
    empty: T('Type a name, for example `m7i.large`.', 'Tapez un nom, par exemple `m7i.large`.'),
    chars: T('A type name only has letters, digits, a dot and sometimes a dash.', 'Un nom de type n’a que des lettres, des chiffres, un point et parfois un tiret.'),
    dot: T('A type name has exactly one dot: the family, a dot, the size (`m7i.large`).', 'Un nom de type a exactement un point : la famille, un point, la taille (`m7i.large`).'),
    series: T('`{head}` doesn’t start with a known series (M, T, C, R, X, U, I, D, P, G, Inf, Trn, Hpc…) followed by a generation number.', '`{head}` ne commence pas par une série connue (M, T, C, R, X, U, I, D, P, G, Inf, Trn, Hpc…) suivie d’un numéro de génération.'),
    gen: T('After the series comes a generation number: `m7`, `c8`…', 'Après la série vient un numéro de génération : `m7`, `c8`…'),
    letters: T('After the generation, only letters (the options) are expected.', 'Après la génération, on n’attend que des lettres (les options).'),
    size: T('`{size}` is not a size: nano, micro, small, medium, large, xlarge, 2xlarge, 4xlarge… or metal.', '`{size}` n’est pas une taille : nano, micro, small, medium, large, xlarge, 2xlarge, 4xlarge… ou metal.'),
  };

  const SAMPLES = INST.EXAMPLES.concat(['', 'foo.large', 'm7i', 'm7i.huge', 'u7inh-32tb.480xlarge', 'm4.large', 'p6-b200.48xlarge', 'mac-m4.metal', 'is4gen.medium', 'r7iz.2xlarge', 'c7i.8xlarge', 'x2idn.16xlarge']);

  function specLine(r) {
    if (!r.spec) return '';
    return tr(T(' ({v} vCPU, {m})', ' ({v} vCPU, {m})'), { v: num(r.spec.vcpu), m: gib(r.spec.mem) });
  }

  SCENES.push({
    id: 'decode',
    chapter: 'instances',
    chapterStart: true,
    star: true,
    minutes: 3,
    duration: 2600,
    title: T('Read an instance type name', 'Lire un nom de type d’instance'),
    short: T('Name', 'Le nom'),
    story: T('In the console, the coffee chain’s servers are called `c7gn.xlarge`, `m7i.large` or `r7iz.2xlarge`. It looks like a code, and it is one. Type a name or pick one below, let the room guess each part, then press **Run**.',
      'Dans la console, les serveurs de la chaîne de cafés s’appellent `c7gn.xlarge`, `m7i.large` ou `r7iz.2xlarge`. On dirait un code, et c’en est un. Tapez un nom ou choisissez-en un ci-dessous, laissez la salle deviner chaque partie, puis appuyez sur **Lancer**.'),
    point: T('A name reads in four parts: the **series** (the category), the **generation**, the **options** (processor, local disks, network…), then the **size** after the dot. Each size up doubles vCPU and memory.',
      'Un nom se lit en quatre parties : la **série** (la catégorie), la **génération**, les **options** (processeur, disques locaux, réseau…), puis la **taille** après le point. Chaque taille au-dessus double les vCPU et la mémoire.'),
    controls: [
      { id: 'name', type: 'text', default: 'c7gn.xlarge', label: T('Instance type', 'Type d’instance'), samples: SAMPLES },
    ],
    compute: s => INST.decode(s.name),
    stage(s, r, f) {
      const chips = `<div class="ex-row"><span class="muted">${tr(T('Examples:', 'Exemples :'))}</span>
        ${INST.EXAMPLES.map(n => `<button type="button" class="ex-chip${n === r.name ? ' sel' : ''}" data-set="name=${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
      if (!r.ok) {
        return `${chips}<div class="card warn-edge"><div class="name-big">${esc(r.name || '…')}</div>
          <p>${md(tr(REASON[r.reason] || REASON.letters, { head: r.head || r.name, size: r.sizeText || '' }))}</p></div>`;
      }
      const n = r.parts.length;
      const shown = f >= 1 ? n : Math.floor(f * (n + 1));
      // The name, cut into its parts: the dot sits before the size.
      const big = r.parts.map((p, i) => `${p.kind === 'size' ? '<span class="nm-dot">.</span>' : ''}<span class="nm k-${p.kind}${i < shown ? ' on' : ''}">${esc(p.text)}</span>`).join('');
      const cards = r.parts.map((p, i) => `<div class="part-card k-${p.kind}${i < shown ? ' on' : ''}">
          <div class="pc-kind">${tr(KIND[p.kind])}</div>
          <div class="pc-text"><code>${esc(p.text)}</code></div>
          <div class="pc-means">${i < shown ? md(tr(p.means)) : '?'}</div></div>`).join('');
      let detail = '';
      if (f >= 1) {
        const c = cat(r.cat);
        const from = r.specFrom === 'table'
          ? T('from the AWS specification table', 'selon la fiche AWS')
          : r.specFrom === 'rule' ? T('computed: xlarge = 4 vCPU, then doubling; C 2, M 4, R 8 GiB per vCPU', 'calculé : xlarge = 4 vCPU, puis doublement ; C 2, M 4, R 8 Gio par vCPU')
            : T('not in this page’s table: see `describe-instance-types`', 'absent de la table de cette page : voir `describe-instance-types`');
        detail = `<div class="cols2 wide-right">
            <div class="card cat-card"><div class="cat-icon">${c.icon}</div><div class="card-title">${tr(c.name)}</div>
              <p class="muted">${md(tr(c.use))}</p>
              ${r.previous ? `<span class="tag">${tr(T('previous generation', 'génération précédente'))}</span>` : ''}</div>
            <div>${VIZ.tiles([
              { label: 'vCPU', value: r.spec ? num(r.spec.vcpu) : '—', sub: tr(from) },
              { label: tr(T('Memory', 'Mémoire')), value: r.spec ? gib(r.spec.mem) : '—', sub: r.spec ? tr(T('{x} GiB per vCPU', '{x} Gio par vCPU'), { x: num(r.spec.mem / r.spec.vcpu, r.spec.mem % r.spec.vcpu ? 1 : 0) }) : '' },
              { label: tr(T('Processor', 'Processeur')), value: r.spec && r.spec.cpu ? r.spec.cpu : (r.proc ? { i: 'Intel', a: 'AMD', g: 'Graviton' }[r.proc] : '—'), sub: r.arch ? tr(T('architecture {a}', 'architecture {a}'), { a: r.arch }) : tr(T('no letter: see the type’s page', 'pas de lettre : voir la fiche du type')) },
              r.spec && r.spec.accel ? { label: tr(T('Accelerators', 'Accélérateurs')), value: r.spec.accel, cls: 'sel' } : null,
            ])}</div></div>`;
      }
      return `${chips}<div class="card"><div class="name-big">${big}</div><div class="part-cards">${cards}</div></div>${detail}`;
    },
    banner(s, r) {
      if (!r.ok) return { kind: 'warn', text: REASON[r.reason] || REASON.letters, params: { head: r.head || r.name, size: r.sizeText || '' } };
      const c = cat(r.cat);
      const gen = r.gen !== undefined ? tr(T(', generation {g}', ', génération {g}'), { g: r.gen }) : '';
      const base = say(r.warnings.length ? 'info' : 'ok', [
        T('`{name}`: **{cat}**{gen}, size `{size}`{spec}.', '`{name}` : **{cat}**{gen}, taille `{size}`{spec}.'),
      ].concat(r.warnings.length ? [T('One part isn’t in the naming table: the decoding stops there, check the type’s page.', 'Une partie n’est pas dans la table de nommage : le décodage s’arrête là, voir la fiche du type.')] : [])
        .concat(r.specFrom !== 'table' ? [T('Decoded by the convention: a well-formed name doesn’t prove the type exists.', 'Décodé selon la convention : un nom bien formé ne prouve pas que le type existe.')] : []),
      { name: r.name, cat: tr(c.name), gen, size: r.size, spec: specLine(r) });
      return base;
    },
    code(s, r) {
      const n = r.ok ? r.name : 'm7i.large';
      return [
        '# The source of truth for a type: its specification',
        `aws ec2 describe-instance-types --instance-types ${n} \\`,
        '  --query "InstanceTypes[0].[VCpuInfo.DefaultVCpus, MemoryInfo.SizeInMiB, ProcessorInfo.SupportedArchitectures]"',
        '',
        '# Which types of a family exist in this Region?',
        `aws ec2 describe-instance-types --filters "Name=instance-type,Values=${r.ok ? r.name.split('.')[0] : 'm7i'}.*" \\`,
        '  --query "InstanceTypes[].InstanceType"',
      ].join('\n');
    },
    facts: [
      T('*“The first position of the instance family indicates the series, for example c. The second position indicates the generation, for example 7. The third position indicates the options, for example gn. After the period (.) is the instance size.”* (Amazon EC2 instance types guide, example `c7gn.xlarge`)', '*« The first position of the instance family indicates the series, for example c. The second position indicates the generation, for example 7. The third position indicates the options, for example gn. After the period (.) is the instance size. »* (guide des types d’instance EC2, exemple `c7gn.xlarge`)'),
      T('Processor letters: `a` AMD, `g` AWS Graviton, `i` Intel. Option letters: `b` block storage (EBS) optimized, `d` local instance store disks, `e` extra storage, memory or GPU memory, `n` network and EBS optimized, `q` Qualcomm accelerators, `z` high CPU frequency, `flex` Flex instance.', 'Lettres de processeur : `a` AMD, `g` AWS Graviton, `i` Intel. Lettres d’options : `b` optimisé stockage bloc (EBS), `d` disques locaux (instance store), `e` stockage, mémoire ou mémoire GPU en plus, `n` optimisé réseau et EBS, `q` accélérateurs Qualcomm, `z` haute fréquence CPU, `flex` instance Flex.'),
      T('Sizes: nano, micro, small, medium, large, xlarge, then 2xlarge, 4xlarge… In C, M and R, `xlarge` = 4 vCPU and `Nxlarge` = 4 × N vCPU (`m7i.12xlarge` = 48 vCPU). `metal` is the physical server, without virtualization.', 'Tailles : nano, micro, small, medium, large, xlarge, puis 2xlarge, 4xlarge… En C, M et R, `xlarge` = 4 vCPU et `Nxlarge` = 4 × N vCPU (`m7i.12xlarge` = 48 vCPU). `metal`, c’est le serveur physique, sans virtualisation.'),
      T('Six categories: General purpose (M, T, Mac), Compute optimized (C), Memory optimized (R, X, U, z1d), Storage optimized (I, D, H), Accelerated computing (P, G, Inf, Trn, F…), High-performance computing (Hpc).', 'Six catégories : usage général (M, T, Mac), optimisé calcul (C), optimisé mémoire (R, X, U, z1d), optimisé stockage (I, D, H), calcul accéléré (P, G, Inf, Trn, F…), calcul haute performance (Hpc).'),
      T('Some names break the pattern: `u-6tb1.112xlarge` (6 TiB of memory, generation 1), `u7i-12tb`, `mac2-m2pro.metal`, `m7i-flex.large`, `p6-b200.48xlarge`.', 'Certains noms sortent du moule : `u-6tb1.112xlarge` (6 Tio de mémoire, génération 1), `u7i-12tb`, `mac2-m2pro.metal`, `m7i-flex.large`, `p6-b200.48xlarge`.'),
      T('Previous generations stay supported, but AWS *“encourage[s] you to use the latest generation of instances to get the best performance”*.', 'Les générations précédentes restent prises en charge, mais AWS *« encourage you to use the latest generation of instances to get the best performance »*.'),
    ],
  });

  // --- Scene 2: the big families, and which one fits ------------------------------------------------

  const WORK = {
    web: T('The ordering website', 'Le site de commande'),
    backoffice: T('Back-office, mostly idle', 'Back-office, presque toujours au repos'),
    encode: T('Encoding training videos', 'Encodage des vidéos de formation'),
    cache: T('Loyalty cache (Redis)', 'Cache fidélité (Redis)'),
    analytics: T('Sales analytics, 2 TiB in memory', 'Analyse des ventes, 2 Tio en mémoire'),
    nosql: T('Orders database on local NVMe', 'Base des commandes sur NVMe local'),
    forecast: T('Training the forecast model', 'Entraînement du modèle de prévision'),
    roast: T('Roaster airflow simulation', 'Simulation de l’air d’un torréfacteur'),
  };
  const PLUS = {
    burst: T(', idle most of the day', ', au repos presque toute la journée'),
    tb: T('', ''),
    nvme: T(' + fast local disks (IOPS)', ' + des disques locaux rapides (IOPS)'),
    accel: T(' + an accelerator', ' + un accélérateur'),
    efa: T(' per node, on many nodes that talk all the time', ' par nœud, sur beaucoup de nœuds qui se parlent sans cesse'),
  };

  const NEED = {
    burst: T('fits the numbers, but sits idle most of the day: a burstable **T** earns CPU credits while idle (scene 4)', 'couvre les chiffres, mais reste presque toujours au repos : une **T** burstable gagne des crédits CPU au repos (scène 4)'),
    tb: T('even the largest size has too little memory', 'même la plus grande taille a trop peu de mémoire'),
    nvme: T('no fast local NVMe disks built for IOPS (a `d` variant adds some; the **I** family is made for it)', 'pas de disques NVMe locaux taillés pour les IOPS (une variante `d` en ajoute ; la famille **I** est faite pour ça)'),
    accel: T('no accelerator: training would crawl on CPUs', 'pas d’accélérateur : l’entraînement se traînerait sur les CPU'),
    efa: T('fits one node, but the simulation spans many nodes that talk constantly: the **Hpc** family has EFA networking', 'tient sur un nœud, mais la simulation s’étale sur beaucoup de nœuds qui se parlent sans cesse : la famille **Hpc** a le réseau EFA'),
  };

  const WHY = {
    web: T('vCPU and memory grow together: **M**, balanced, fits exactly. C needs 8 vCPU to reach 16 GiB (4 sit idle); R carries 16 GiB for nothing.', 'vCPU et mémoire montent ensemble : **M**, équilibrée, tombe juste. C demande 8 vCPU pour atteindre 16 Gio (4 ne font rien) ; R porte 16 Gio pour rien.'),
    backoffice: T('An **M** fits the numbers, but the CPU waits most of the day. A burstable **T** (`t3.large`, 2 vCPU, 8 GiB) runs on credits earned while idle.', 'Une **M** couvre les chiffres, mais le CPU attend presque toute la journée. Une **T** burstable (`t3.large`, 2 vCPU, 8 Gio) vit des crédits gagnés au repos.'),
    encode: T('CPU runs out first: **C** gives 2 GiB per vCPU and fits with the least left idle. In M or R, you carry memory nobody uses.', 'Le CPU s’épuise en premier : **C** donne 2 Gio par vCPU et tombe juste avec le moins d’inutilisé. En M ou R, on transporte de la mémoire que personne n’utilise.'),
    cache: T('Memory runs out first: **R** gives 8 GiB per vCPU. To get 48 GiB, C needs 32 vCPU, of which 28 sit idle.', 'La mémoire s’épuise en premier : **R** donne 8 Gio par vCPU. Pour 48 Gio, C demande 32 vCPU, dont 28 ne font rien.'),
    analytics: T('Terabytes in memory: beyond R, the **X** (about 16 GiB per vCPU, `x2idn.32xlarge` = 2 TiB) and **U** (up to tens of TiB) families.', 'Des téraoctets en mémoire : au-delà de R, les familles **X** (environ 16 Gio par vCPU, `x2idn.32xlarge` = 2 Tio) et **U** (jusqu’à des dizaines de Tio).'),
    nosql: T('The bottleneck is the disk: **I** (`i4i`) carries local NVMe SSD for very high IOPS. Remember: instance store is lost when the instance stops.', 'Le goulot, c’est le disque : **I** (`i4i`) porte des SSD NVMe locaux pour des IOPS très élevées. À retenir : le stockage d’instance est perdu à l’arrêt de l’instance.'),
    forecast: T('Training wants an accelerator: **Accelerated computing**, with NVIDIA GPUs (P, G) or AWS chips (Trainium for training, Inferentia for inference).', 'L’entraînement veut un accélérateur : **Calcul accéléré**, avec des GPU NVIDIA (P, G) ou des puces AWS (Trainium pour entraîner, Inferentia pour l’inférence).'),
    roast: T('Many nodes that exchange data all the time: **Hpc** (`hpc7g`), with EFA networking, in a cluster placement group (scene 12).', 'Beaucoup de nœuds qui échangent sans cesse : **Hpc** (`hpc7g`), avec le réseau EFA, dans un cluster placement group (scène 12).'),
  };

  function fitBar(used, idle) {
    const tot = used + idle || 1;
    return `<span class="fitbar"><span class="fb-used" style="width:${(used / tot * 100).toFixed(1)}%"></span><span class="fb-idle" style="width:${(idle / tot * 100).toFixed(1)}%"></span></span>`;
  }

  SCENES.push({
    id: 'families',
    chapter: 'instances',
    star: true,
    minutes: 4,
    duration: 2400,
    title: T('The big families, and which one fits', 'Les grandes familles, et laquelle choisir'),
    short: T('Families', 'Familles'),
    story: T('The coffee chain has very different workloads. For each one, which family? The page tries the same need in C, M and R, at the smallest size that fits, and shows what would sit idle.',
      'La chaîne de cafés a des charges très différentes. Pour chacune, quelle famille ? La page essaie le même besoin en C, M et R, à la plus petite taille qui suffit, et montre ce qui resterait inutilisé.'),
    point: T('Choose the family by the resource that runs out first: CPU (C), memory (R, X, U), local disks (I, D), an accelerator (P, G, Inf, Trn), a fast network between nodes (Hpc). Balanced or unsure: M. Mostly idle: T.',
      'On choisit la famille d’après la ressource qui s’épuise en premier : CPU (C), mémoire (R, X, U), disques locaux (I, D), un accélérateur (P, G, Inf, Trn), un réseau rapide entre nœuds (Hpc). Équilibré ou incertain : M. Presque toujours au repos : T.'),
    controls: [
      { id: 'workload', type: 'select', default: 'cache', label: T('Workload', 'Charge'), options: Object.keys(WORK).map(k => ({ value: k, label: WORK[k] })) },
    ],
    compute: s => INST.fit(s.workload),
    stage(s, r, f) {
      const lit = f >= 0.25;
      const cards = INST.CATEGORY_ORDER.map(k => {
        const c = cat(k);
        const fitCls = !lit ? '' : k === r.cat ? ' fit-best' : f >= 1 ? ' fit-no' : '';
        return `<div class="opt-card fam${fitCls}">
          <div class="opt-head"><span class="opt-icon" aria-hidden="true">${c.icon}</span><span class="opt-name">${tr(c.name)}</span>
            ${lit && k === r.cat ? '<span class="opt-badge">✅</span>' : ''}</div>
          <div class="chips">${c.series.map(x => `<span class="chip wide fam-chip">${esc(x)}</span>`).join('')}</div>
          <div class="opt-why">${md(tr(c.use))}</div>
          ${lit && k === r.cat ? `<div class="pick">→ <code>${esc(r.w.pick)}</code></div>` : ''}
        </div>`;
      }).join('');
      const shownRows = f >= 1 ? 3 : Math.floor(Math.max(0, f - 0.4) / 0.6 * 4);
      const rows = r.rows.map((x, i) => {
        if (i >= shownRows) return `<tr class="ghosted"><th><code>${x.family.toUpperCase()}</code></th><td colspan="4">…</td></tr>`;
        const verdict = !x.fits ? `✖ ${tr(NEED.tb)}`
          : r.need ? `➖ ${tr(NEED[r.need])}`
            : x.lean ? `✅ ${tr(T('the least left idle', 'le moins d’inutilisé'))}` : '';
        return `<tr class="${x.lean && !r.need ? 'sel' : ''}">
          <th><code>${esc(x.type)}</code></th>
          <td>${num(x.vcpu)} vCPU ${fitBar(x.vcpu - x.idleVcpu, x.idleVcpu)}<div class="muted">${x.fits ? tr(T('{n} idle', '{n} inutilisés'), { n: num(x.idleVcpu) }) : ''}</div></td>
          <td>${gib(x.mem)} ${fitBar(x.mem - x.idleMem, x.idleMem)}<div class="muted">${x.fits ? tr(T('{n} idle', '{n} inutilisés'), { n: gib(x.idleMem) }) : ''}</div></td>
          <td>${md(verdict)}</td></tr>`;
      }).join('');
      const need = tr(T('Need: **{v} vCPU, {m}**{plus}', 'Besoin : **{v} vCPU, {m}**{plus}'), { v: num(r.w.vcpu), m: gib(r.w.mem), plus: r.need ? tr(PLUS[r.need]) : '' });
      return `<div class="opt-grid">${cards}</div>
        <div class="card"><div class="card-title">${tr(T('The same need in C, M and R (7th generation, Intel)', 'Le même besoin en C, M et R (7ᵉ génération, Intel)'))}</div>
          <p class="need">${tr(WORK[s.workload])} · ${md(need)}</p>
          <div class="table-wrap"><table class="cmp fit-table"><thead><tr><th>${tr(T('Smallest size that fits', 'Plus petite taille qui suffit'))}</th><th>vCPU</th><th>${tr(T('Memory', 'Mémoire'))}</th><th>${tr(T('Verdict', 'Verdict'))}</th></tr></thead>
          <tbody>${rows}</tbody></table></div>
          <div class="legend-row"><span><span class="fitbar sw"><span class="fb-used" style="width:100%"></span></span> ${tr(T('used by the workload', 'utilisé par la charge'))}</span>
            <span><span class="fitbar sw"><span class="fb-idle" style="width:100%"></span></span> ${tr(T('paid for, left idle', 'payé, inutilisé'))}</span></div></div>`;
    },
    banner(s, r) {
      const why = WHY[s.workload];
      return { kind: 'ok', text: T(`**{cat}**: ${why.en}`, `**{cat}** : ${why.fr}`), params: { cat: tr(cat(r.cat).name) } };
    },
    code(s, r) {
      const w = r.w;
      const req = [`VCpuCount={Min=${w.vcpu}}`, `MemoryMiB={Min=${w.mem * 1024}}`];
      if (r.need === 'nvme') req.push('LocalStorage=required', 'LocalStorageTypes=ssd');
      if (r.need === 'accel') req.push('AcceleratorCount={Min=1}');
      if (r.need === 'burst') req.push('BurstablePerformance=required');
      return [
        '# Describe the need, let EC2 list the types that match it',
        'aws ec2 get-instance-types-from-instance-requirements \\',
        '  --architecture-types x86_64 --virtualization-types hvm \\',
        `  --instance-requirements "${req.join(',')}"`,
      ].concat(r.need === 'efa' ? ['', '# HPC: the Hpc family, EFA networking, a cluster placement group (scene 12)'] : []).join('\n');
    },
    facts: [
      T('Memory per vCPU, from the AWS tables: **C** 2 GiB, **M** 4 GiB, **R** 8 GiB (`c7i.large` 4 GiB, `m7i.large` 8 GiB, `r7i.large` 16 GiB, all 2 vCPU). X goes to about 16 GiB per vCPU, U to tens of TiB.', 'Mémoire par vCPU, d’après les tables AWS : **C** 2 Gio, **M** 4 Gio, **R** 8 Gio (`c7i.large` 4 Gio, `m7i.large` 8 Gio, `r7i.large` 16 Gio, tous à 2 vCPU). X monte à environ 16 Gio par vCPU, U à des dizaines de Tio.'),
      T('Storage optimized (I, D, H) means **local** disks (instance store): fast, but their data is lost when the instance stops. Durable data lives on EBS or S3.', 'Optimisé stockage (I, D, H) veut dire disques **locaux** (stockage d’instance) : rapides, mais leurs données sont perdues à l’arrêt de l’instance. Les données durables vont sur EBS ou S3.'),
      T('Accelerated computing: NVIDIA GPUs (P for training and HPC, G for graphics and inference), AWS Trainium (Trn) and Inferentia (Inf), FPGA (F), video transcoding (VT).', 'Calcul accéléré : GPU NVIDIA (P pour l’entraînement et le HPC, G pour le graphisme et l’inférence), AWS Trainium (Trn) et Inferentia (Inf), FPGA (F), transcodage vidéo (VT).'),
      T('HPC instances all support EFA (Elastic Fabric Adapter), the low-latency network between nodes.', 'Les instances HPC prennent toutes en charge EFA (Elastic Fabric Adapter), le réseau à faible latence entre nœuds.'),
      T('Not sure? Start with M, measure (CloudWatch), then adjust: AWS Compute Optimizer recommends instance types from the measured use.', 'Pas sûr ? Commencez en M, mesurez (CloudWatch), puis ajustez : AWS Compute Optimizer recommande des types d’instance d’après l’usage mesuré.'),
    ],
  });
  // --- Scene 3: processors and generations ----------------------------------------------------------

  const PROC = {
    i: T('`i` Intel', '`i` Intel'),
    a: T('`a` AMD', '`a` AMD'),
    g: T('`g` AWS Graviton', '`g` AWS Graviton'),
  };
  const AMI = {
    x86_64: T('Amazon Linux 2023, x86_64', 'Amazon Linux 2023, x86_64'),
    arm64: T('Amazon Linux 2023, arm64', 'Amazon Linux 2023, arm64'),
    windows: T('Windows Server 2022 (x86_64)', 'Windows Server 2022 (x86_64)'),
  };
  const SSM = {
    x86_64: 'resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64',
    arm64: 'resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64',
    windows: 'resolve:ssm:/aws/service/ami-windows-latest/Windows_Server-2022-English-Full-Base',
  };

  function coresView(spec) {
    if (!spec || !spec.cores) return '';
    const cores = [];
    for (let c = 0; c < spec.cores; c++) {
      const th = [];
      for (let t = 0; t < spec.tpc; t++) th.push('<span class="vcpu">vCPU</span>');
      cores.push(`<span class="core"><span class="core-label">${tr(T('core', 'cœur'))}</span>${th.join('')}</span>`);
    }
    return `<div class="cores">${cores.join('')}</div>
      <div class="muted small">${tr(spec.tpc === 2 ? T('{c} core × 2 threads = {v} vCPU', '{c} cœur × 2 threads = {v} vCPU') : T('{c} cores × 1 thread = {v} vCPU', '{c} cœurs × 1 thread = {v} vCPU'), { c: spec.cores, v: spec.vcpu })}</div>`;
  }

  SCENES.push({
    id: 'processors',
    chapter: 'instances',
    minutes: 3,
    duration: 2000,
    title: T('Intel, AMD or Graviton? And which generation?', 'Intel, AMD ou Graviton ? Et quelle génération ?'),
    short: T('Processors', 'Processeurs'),
    story: T('The ordering website runs on `m7i.large`. Someone suggests `m7g.large`: same size, AWS Graviton processor. One letter changes. What changes with it?',
      'Le site de commande tourne sur `m7i.large`. Quelqu’un propose `m7g.large` : même taille, processeur AWS Graviton. Une lettre change. Qu’est-ce qui change avec elle ?'),
    point: T('The letter after the generation names the processor: `i` Intel, `a` AMD, `g` AWS Graviton. Same size, same vCPU and memory. But Graviton is **Arm (arm64)**: it needs an arm64 AMI and software built for Arm, and runs Linux only.',
      'La lettre après la génération désigne le processeur : `i` Intel, `a` AMD, `g` AWS Graviton. Même taille, mêmes vCPU et mémoire. Mais Graviton, c’est **Arm (arm64)** : il faut une AMI arm64 et des logiciels compilés pour Arm, et seulement Linux.'),
    controls: [
      { id: 'proc', type: 'select', default: 'g', label: T('Processor', 'Processeur'), options: Object.keys(PROC).map(k => ({ value: k, label: PROC[k] })) },
      { id: 'ami', type: 'select', default: 'x86_64', label: T('AMI (the system image)', 'AMI (l’image système)'), options: Object.keys(AMI).map(k => ({ value: k, label: AMI[k] })) },
      { id: 'gen', type: 'select', default: '7', label: T('Generation (family M)', 'Génération (famille M)'), options: ['5', '6', '7', '8', '9'].map(v => ({ value: v, label: v })) },
    ],
    compute: s => INST.processor(s),
    stage(s, r, f) {
      const cols = r.columns.map(c => `<div class="unit-col proc-col${c.proc === r.proc ? ' sel' : ''}${c.spec ? '' : ' ghosted'}">
          <div class="unit-title">${md(tr(PROC[c.proc]))}</div>
          <div class="unit-big"><code>${esc(c.name)}</code></div>
          ${c.spec ? `<div class="unit-split">${esc(c.spec.cpu)} · <strong>${c.arch}</strong></div>
            <div class="unit-split">${num(c.spec.vcpu)} vCPU · ${gib(c.spec.mem)}</div>
            ${f >= 0.4 ? coresView(c.spec) : ''}`
            : `<div class="unit-split">${tr(T('Not in the AWS tables for this generation', 'Absent des tables AWS pour cette génération'))}</div>`}
        </div>`).join('');
      const ok = r.launch === 'ok';
      const lamp = f < 0.7 ? '⏳' : ok ? '✅' : '✖';
      const launchText = {
        ok: T('Launches: the AMI and the processor share the architecture {a}.', 'Démarre : l’AMI et le processeur ont la même architecture {a}.'),
        arch: T('Refused: an {ami} AMI can’t boot on an {a} processor.', 'Refusé : une AMI {ami} ne démarre pas sur un processeur {a}.'),
        windows: T('Refused: AWS Graviton supports Linux only.', 'Refusé : AWS Graviton ne prend en charge que Linux.'),
        missing: T('No `{name}` in the AWS tables: pick another generation or processor.', 'Pas de `{name}` dans les tables AWS : choisissez une autre génération ou un autre processeur.'),
      }[r.launch];
      const flow = `<div class="card"><div class="flow">
          <span class="node">💿 ${tr(AMI[r.ami])}</span><span class="flow-line${f >= 0.7 ? ' moving' : ''}">${tr(T('launch on', 'lancée sur'))}</span>
          <span class="node"><code>${esc(r.name)}</code> · ${r.arch}</span><span class="lamp">${lamp}</span></div>
          ${f >= 0.7 ? `<p class="note">${md(tr(launchText, { a: r.arch, ami: r.amiArch, name: r.name }))}</p>` : ''}</div>`;
      const line = `<div class="card"><div class="card-title">${tr(T('Same processor, generation after generation', 'Le même processeur, génération après génération'))}</div>
        <div class="gen-line">${r.line.map(x => `<div class="gen-step${x.gen === r.gen ? ' sel' : ''}${x.spec ? '' : ' ghosted'}">
          <code>${esc(x.name)}</code><span class="muted">${x.spec ? esc(x.spec.cpu) : '—'}</span></div>`).join('<span class="gen-arrow">→</span>')}</div></div>`;
      return `<div class="unit-cols">${cols}</div>${flow}${line}`;
    },
    banner(s, r) {
      if (r.launch === 'missing') return { kind: 'info', text: T('No `{name}` in the AWS tables (checked 2026-12-13). Graviton starts at generation 6 in the M family (`m6g`, Graviton2); the 9th generation is Graviton only so far.', 'Pas de `{name}` dans les tables AWS (vérifié le 2026-12-13). Graviton commence à la 6ᵉ génération dans la famille M (`m6g`, Graviton2) ; la 9ᵉ génération n’existe pour l’instant qu’en Graviton.'), params: { name: r.name } };
      if (r.launch === 'windows') return { kind: 'warn', text: T('Graviton runs **Linux only**: Windows stays on Intel or AMD (`i` or `a`).', 'Graviton ne fait tourner **que Linux** : Windows reste sur Intel ou AMD (`i` ou `a`).') };
      if (r.launch === 'arch') return { kind: 'warn', text: T('`{name}` is **{a}**, the AMI is **{ami}**: the launch is refused. Choose the AMI built for the processor\'s architecture, and check that your software exists for it.', '`{name}` est en **{a}**, l’AMI en **{ami}** : le lancement est refusé. Choisissez l’AMI faite pour l’architecture du processeur, et vérifiez que vos logiciels existent pour elle.'), params: { name: r.name, a: r.arch, ami: r.amiArch } };
      return { kind: 'ok', text: T('`{name}`: {cpu}, {v} vCPU, {m}, architecture **{a}**. Same size in another letter = same vCPU and memory; only the processor changes.', '`{name}` : {cpu}, {v} vCPU, {m}, architecture **{a}**. Même taille avec une autre lettre = mêmes vCPU et mémoire ; seul le processeur change.'), params: { name: r.name, cpu: r.spec.cpu, v: r.spec.vcpu, m: gib(r.spec.mem), a: r.arch } };
    },
    code(s, r) {
      return [
        '# Which architecture does a type need?',
        `aws ec2 describe-instance-types --instance-types ${r.name} \\`,
        '  --query "InstanceTypes[0].[ProcessorInfo.SupportedArchitectures, VCpuInfo]"',
        '',
        '# Launch with the AMI of the matching architecture (public SSM parameter)',
        `aws ec2 run-instances --instance-type ${r.name} \\`,
        `  --image-id ${SSM[r.ami]}`,
      ].join('\n');
    },
    facts: [
      T('*“Each thread is represented as a virtual CPU (vCPU) on the instance.”* On Intel and on AMD up to the 6th generation, 1 core = 2 threads = 2 vCPU; on Graviton and on AMD from `m7a`, 1 core = 1 vCPU (AWS tables).', '*« Each thread is represented as a virtual CPU (vCPU) on the instance. »* Sur Intel et sur AMD jusqu’à la 6ᵉ génération, 1 cœur = 2 threads = 2 vCPU ; sur Graviton et sur AMD depuis `m7a`, 1 cœur = 1 vCPU (tables AWS).'),
      T('Graviton generations in the M family: `m6g` Graviton2, `m7g` Graviton3, `m8g` Graviton4, `m9g` Graviton5. `c7gn` and `hpc7g` use Graviton3E.', 'Générations Graviton dans la famille M : `m6g` Graviton2, `m7g` Graviton3, `m8g` Graviton4, `m9g` Graviton5. `c7gn` et `hpc7g` utilisent Graviton3E.'),
      T('*“Linux instances with AWS Graviton processors have the following additional requirements: An AMI with 64-bit ARM architecture.”* and *“AWS Graviton processors only support Linux operating systems.”* (AWS Nitro System page)', '*« Linux instances with AWS Graviton processors have the following additional requirements: An AMI with 64-bit ARM architecture. »* et *« AWS Graviton processors only support Linux operating systems. »* (page AWS Nitro System)'),
      T('No processor letter in older names: `m5.large` is Intel (Xeon Platinum 8175), `m5a.large` AMD. Some newer series have no letter either (`g6`, `p5`, `inf2`: AMD): the type’s page tells.', 'Pas de lettre de processeur dans les anciens noms : `m5.large` est Intel (Xeon Platinum 8175), `m5a.large` AMD. Certaines séries récentes n’en ont pas non plus (`g6`, `p5`, `inf2` : AMD) : la fiche du type le dit.'),
      T('Previous generations *“are still fully supported”*; AWS recommends the latest one for the best performance.', 'Les générations précédentes *« are still fully supported »* ; AWS recommande la dernière pour les meilleures performances.'),
    ],
  });

  // --- Scene 4: burstable T instances, CPU credits ------------------------------------------------------

  const LOAD = {
    calm: T('Calm all day (about 5 %)', 'Calme toute la journée (environ 5 %)'),
    lunch: T('A 4-hour rush at lunch (85 %)', 'Un coup de feu de 4 heures à midi (85 %)'),
    busy: T('Busy all day (40 %)', 'Occupé toute la journée (40 %)'),
  };
  const hh = i => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`;

  SCENES.push({
    id: 'credits',
    chapter: 'instances',
    minutes: 4,
    duration: 3200,
    title: T('Burstable T instances: CPU credits', 'Instances burstable T : les crédits CPU'),
    short: T('T credits', 'Crédits T'),
    story: T('The head office back-office runs on a `t3`. It is quiet most of the day, then the lunch orders arrive. A T instance runs under a **baseline** and earns credits; above it, it spends them.',
      'Le back-office du siège tourne sur une `t3`. Il est calme presque toute la journée, puis les commandes de midi arrivent. Une instance T tourne sous un **socle** et gagne des crédits ; au-dessus, elle les dépense.'),
    point: T('A T instance earns CPU credits all the time and spends them above its baseline. **Standard**: no credits left, back down to the baseline. **Unlimited** (the default for T3): it keeps going on surplus credits, billed if the 24-hour average stays above the baseline.',
      'Une instance T gagne des crédits CPU en continu et les dépense au-dessus de son socle. **Standard** : plus de crédits, retour au socle. **Unlimited** (le défaut pour T3) : elle continue avec des crédits surplus, facturés si la moyenne sur 24 h reste au-dessus du socle.'),
    controls: [
      { id: 'size', type: 'select', default: 't3.micro', label: T('Instance', 'Instance'), options: Object.keys(INST.T3).map(k => ({ value: k, label: T(`${k} (baseline ${Math.round(INST.T3[k].base * 100)} %)`, `${k} (socle ${Math.round(INST.T3[k].base * 100)} %)`) })) },
      { id: 'mode', type: 'select', default: 'unlimited', label: T('Credit mode', 'Mode de crédits'), options: [
        { value: 'unlimited', label: T('Unlimited (default for T3)', 'Unlimited (défaut pour T3)') },
        { value: 'standard', label: T('Standard', 'Standard') }] },
      { id: 'load', type: 'select', default: 'lunch', label: T('The day', 'La journée'), options: Object.keys(LOAD).map(k => ({ value: k, label: LOAD[k] })) },
      { id: 'start', type: 'select', default: 'full', label: T('At midnight, the balance is', 'À minuit, la réserve est'), options: [
        { value: 'full', label: T('Full (quiet for a day before)', 'Pleine (au calme la veille)') },
        { value: 'empty', label: T('Empty (just launched: no launch credits on T3)', 'Vide (lancée à l’instant : pas de crédits de lancement en T3)') }] },
    ],
    compute: s => INST.credits(s),
    stage(s, r, f) {
      const t = r.t;
      const x = { n: r.steps, progress: f, xTicks: [0, 24, 48, 72, 95], xFmt: i => hh(i) };
      const cpu = VIZ.chart(Object.assign({}, x, {
        h: 190, yMax: 1, yTicks: [0, 0.25, 0.5, 0.75, 1], yFmt: v => `${num(v * 100)} %`,
        series: [
          { kind: 'gap', cls: 's-throttled', data: r.demand, base: r.got, label: tr(T('Throttled (asked, not served)', 'Bridé (demandé, non servi)')) },
          { kind: 'area', cls: 's-served', data: r.got, label: tr(T('CPU obtained', 'CPU obtenu')) },
          { kind: 'line', cls: 's-demand', data: r.demand, label: tr(T('CPU asked for', 'CPU demandé')) },
        ],
        refs: [{ v: t.base, label: tr(T('baseline {b} %', 'socle {b} %'), { b: num(t.base * 100) }) }],
        title: tr(T('CPU use over the day ({s}, {m})', 'Utilisation CPU sur la journée ({s}, {m})'), { s: s.size, m: s.mode }),
      }));
      const top = Math.max(t.max, ...r.sur);
      const bal = VIZ.chart(Object.assign({}, x, {
        h: 150, yMax: VIZ.niceMax(top), yTicks: VIZ.ticks(VIZ.niceMax(top), 3), yFmt: v => num(v),
        series: [
          { kind: 'area', cls: 's-run', data: r.bal, label: tr(T('Credit balance', 'Réserve de crédits')) },
        ].concat(s.mode === 'unlimited' ? [{ kind: 'area', cls: 's-waste', data: r.sur, label: tr(T('Surplus credits spent (owed)', 'Crédits surplus dépensés (dus)')) }] : []),
        refs: [{ v: t.max, label: tr(T('maximum: 24 h of earnings ({m})', 'maximum : 24 h de gains ({m})'), { m: num(t.max) }) }],
        title: tr(T('Credits (1 credit = 1 vCPU at 100 % for 1 minute)', 'Crédits (1 crédit = 1 vCPU à 100 % pendant 1 minute)')),
      }));
      const done = f >= 1;
      const tiles = VIZ.tiles([
        { label: tr(T('Baseline', 'Socle')), value: `${num(t.base * 100)} %`, sub: tr(T('per vCPU, {v} vCPU', 'par vCPU, {v} vCPU'), { v: t.vcpu }) },
        { label: tr(T('Credits earned', 'Crédits gagnés')), value: `${num(t.perHour)} / h`, sub: tr(T('max balance {m}', 'réserve max {m}'), { m: num(t.max) }) },
        { label: tr(T('Average asked', 'Moyenne demandée')), value: `${num(r.avg * 100)} %`, sub: tr(r.aboveBaseline ? T('above the baseline', 'au-dessus du socle') : T('under the baseline', 'sous le socle')), cls: r.aboveBaseline ? 'bad' : 'good' },
        s.mode === 'standard'
          ? { label: tr(T('Time throttled', 'Temps bridé')), value: done ? `${num(r.throttledMin)} min` : '…', cls: done && r.throttledMin ? 'bad' : done ? 'good' : '' }
          : { label: tr(T('Surplus owed at midnight', 'Surplus dû à minuit')), value: done ? num(Math.round(r.surplusEnd)) : '…', sub: tr(T('billed if the instance stops now', 'facturé si l’instance s’arrête maintenant')), cls: done && r.surplusEnd > 0 ? 'bad' : done ? 'good' : '' },
        s.mode === 'unlimited' ? { label: tr(T('Surplus already billed', 'Surplus déjà facturé')), value: done ? num(Math.round(r.charged)) : '…', sub: tr(T('above 24 h of earnings, at the end of each hour', 'au-delà de 24 h de gains, à la fin de chaque heure')), cls: done && r.charged > 0 ? 'bad' : '' } : null,
      ]);
      return `${tiles}<div class="card">${cpu}</div><div class="card">${bal}</div>`;
    },
    banner(s, r) {
      if (s.mode === 'standard') {
        if (r.throttledMin) return { kind: 'warn', text: T('Standard: the credits ran out, the CPU fell back to the **{b} % baseline** for **{m} min**. Users felt it. A bigger T, Unlimited mode, or a fixed-performance M.', 'Standard : plus de crédits, le CPU est retombé au **socle de {b} %** pendant **{m} min**. Les utilisateurs l’ont senti. Une T plus grande, le mode Unlimited, ou une M à performance fixe.'), params: { b: num(r.t.base * 100), m: num(r.throttledMin) } };
        return { kind: 'ok', text: T('Standard: the balance covered the day, never throttled. Credits left at midnight: {c}.', 'Standard : la réserve a couvert la journée, jamais bridée. Crédits restants à minuit : {c}.'), params: { c: num(Math.round(r.balanceEnd)) } };
      }
      if (r.charged > 0) return { kind: 'warn', text: T('Unlimited: never throttled, but the day averages **{a} %** for a **{b} %** baseline. **{c}** surplus credits are already billed: the T is the wrong family for a steady load, take an M.', 'Unlimited : jamais bridée, mais la journée tourne en moyenne à **{a} %** pour un socle de **{b} %**. **{c}** crédits surplus sont déjà facturés : la T n’est pas la bonne famille pour une charge régulière, prenez une M.'), params: { a: num(r.avg * 100), b: num(r.t.base * 100), c: num(Math.round(r.charged)) } };
      if (r.surplusEnd > 0.5) return { kind: 'info', text: T('Unlimited: never throttled. The rush spent **{c}** surplus credits; the quiet hours that follow pay them back with earned credits. Billed only if the instance stops first.', 'Unlimited : jamais bridée. Le coup de feu a dépensé **{c}** crédits surplus ; les heures calmes qui suivent les remboursent avec les crédits gagnés. Facturés seulement si l’instance s’arrête avant.'), params: { c: num(Math.round(r.surplusEnd)) } };
      return { kind: 'ok', text: T('The balance covered the day: no throttling, no surplus. Mostly idle with short bursts: exactly what T is for.', 'La réserve a couvert la journée : ni bridage, ni surplus. Presque toujours au repos avec de courtes pointes : exactement ce pour quoi la T est faite.') };
    },
    code(s) {
      return [
        '# Switch the credit mode (unlimited is the default for T3)',
        'aws ec2 modify-instance-credit-specification \\',
        `  --instance-credit-specifications "InstanceId=i-0123456789abcdef0,CpuCredits=${s.mode}"`,
        '',
        '# Watch the balance: CPUCreditBalance, CPUSurplusCreditBalance, CPUSurplusCreditsCharged',
        'aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUCreditBalance \\',
        '  --dimensions Name=InstanceId,Value=i-0123456789abcdef0 --statistics Average --period 300 \\',
        '  --start-time 2026-12-13T00:00:00Z --end-time 2026-12-14T00:00:00Z',
      ].join('\n');
    },
    facts: [
      T('AWS: `1 CPU credit = 1 vCPU * 100% utilization * 1 minute`. The balance is capped at the credits earned in 24 hours.', 'AWS : `1 CPU credit = 1 vCPU * 100% utilization * 1 minute`. La réserve est plafonnée aux crédits gagnés en 24 heures.'),
      T('T3 table: `t3.micro` 12 credits/h (baseline 10 %), `t3.small` and `t3.medium` 24/h (20 %), `t3.large` 36/h (30 %), all 2 vCPU. Same values for T3a and T4g.', 'Table T3 : `t3.micro` 12 crédits/h (socle 10 %), `t3.small` et `t3.medium` 24/h (20 %), `t3.large` 36/h (30 %), tous à 2 vCPU. Mêmes valeurs pour T3a et T4g.'),
      T('T3, T3a and T4g launch as **unlimited** by default and earn no launch credits (T2 standard gets 30 per vCPU).', 'T3, T3a et T4g démarrent en **unlimited** par défaut et ne reçoivent pas de crédits de lancement (T2 standard en reçoit 30 par vCPU).'),
      T('Unlimited: surplus credits are paid back by later earnings, and charged when they exceed 24 hours of earnings (at the end of the hour), when the instance stops or terminates, or when it switches to standard. A flat rate per vCPU-hour.', 'Unlimited : les crédits surplus sont remboursés par les gains suivants, et facturés quand ils dépassent 24 heures de gains (à la fin de l’heure), quand l’instance s’arrête ou est résiliée, ou quand elle passe en standard. Un tarif fixe par vCPU-heure.'),
      T('Accrued credits of T3 survive a stop for seven days; T2 loses them at stop.', 'Les crédits accumulés d’une T3 survivent sept jours à un arrêt ; une T2 les perd à l’arrêt.'),
      T('In between: Flex instances (`m7i-flex`, `c7i-flex`) have a 40 % baseline and *“deliver up to 100 percent CPU performance for 95 percent of the time over a 24-hour window”*, without credits to manage.', 'Entre les deux : les instances Flex (`m7i-flex`, `c7i-flex`) ont un socle de 40 % et *« deliver up to 100 percent CPU performance for 95 percent of the time over a 24-hour window »*, sans crédits à gérer.'),
    ],
  });
})(window);
