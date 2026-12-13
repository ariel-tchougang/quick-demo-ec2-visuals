/* The rules behind chapter 1 (choosing an instance): decode an instance type name, map workloads to
   families, compare processors, simulate CPU credits. No DOM, no prices; runs under Node for the
   tests. Facts checked in the AWS documentation on 2026-12-13:
   - docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html (naming convention)
   - docs.aws.amazon.com/ec2/latest/instancetypes/instance-types.html, gp/co/mo/so/ac/hpc.html
   - docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-credits-baseline-concepts.html and the
     standard / unlimited mode pages
   - docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-optimize-cpu.html (a vCPU is a thread) */
(function (global) {
  'use strict';

  const T = (en, fr) => ({ en, fr });

  // --- The six categories ------------------------------------------------------------------------

  const CATEGORIES = {
    general: { icon: '⚖️', name: T('General purpose', 'Usage général'), series: ['M', 'T', 'Mac'],
      use: T('A balance of compute, memory and network: web servers, code repositories, small and medium databases.', 'Un équilibre calcul, mémoire, réseau : serveurs web, dépôts de code, bases petites et moyennes.') },
    compute: { icon: '⚡', name: T('Compute optimized', 'Optimisé calcul'), series: ['C'],
      use: T('Compute-bound work: batch processing, video encoding, game servers, scientific modelling.', 'Le calcul avant tout : traitements par lots, encodage vidéo, serveurs de jeu, modélisation.') },
    memory: { icon: '🧠', name: T('Memory optimized', 'Optimisé mémoire'), series: ['R', 'X', 'U', 'z1d'],
      use: T('Large data sets in memory: in-memory databases and caches, real-time analytics.', 'De gros volumes en mémoire : bases et caches en mémoire, analyses en temps réel.') },
    storage: { icon: '💽', name: T('Storage optimized', 'Optimisé stockage'), series: ['I', 'D', 'H', 'Im', 'Is'],
      use: T('Lots of fast reads and writes on local disks: NoSQL databases, data warehouses, distributed file systems.', 'Beaucoup de lectures et écritures rapides sur disques locaux : bases NoSQL, entrepôts de données, systèmes de fichiers distribués.') },
    accelerated: { icon: '🎮', name: T('Accelerated computing', 'Calcul accéléré'), series: ['P', 'G', 'Inf', 'Trn', 'F', 'DL', 'VT'],
      use: T('Hardware accelerators (GPU, AWS chips, FPGA): machine learning, graphics, video.', 'Des accélérateurs matériels (GPU, puces AWS, FPGA) : machine learning, graphisme, vidéo.') },
    hpc: { icon: '🌪️', name: T('High-performance computing', 'Calcul haute performance (HPC)'), series: ['Hpc'],
      use: T('Large simulations on many nodes, with a fast network (EFA): fluid dynamics, weather, genomics.', 'De grandes simulations sur beaucoup de nœuds, avec un réseau rapide (EFA) : mécanique des fluides, météo, génomique.') },
  };
  const CATEGORY_ORDER = ['general', 'compute', 'memory', 'storage', 'accelerated', 'hpc'];

  // --- The series (first position of the name) -----------------------------------------------------
  // ratio: GiB of memory per vCPU, where the family keeps it across sizes (C, M, R from generation 5).

  const SERIES = {
    m: { cat: 'general', ratio: 4, means: T('General purpose: balanced', 'Usage général : équilibré') },
    t: { cat: 'general', burst: true, means: T('General purpose, burstable: runs on CPU credits', 'Usage général, burstable : fonctionne avec des crédits CPU') },
    mac: { cat: 'general', means: T('macOS, on Apple hardware', 'macOS, sur du matériel Apple') },
    a: { cat: 'general', arm: true, means: T('Arm-based, the first AWS Graviton (previous generation)', 'Arm, le premier AWS Graviton (génération précédente)') },
    c: { cat: 'compute', ratio: 2, means: T('Compute optimized', 'Optimisé calcul') },
    r: { cat: 'memory', ratio: 8, means: T('Memory optimized', 'Optimisé mémoire') },
    x: { cat: 'memory', means: T('Memory intensive', 'Très gourmand en mémoire') },
    u: { cat: 'memory', means: T('High memory: terabytes of RAM', 'Haute mémoire : des téraoctets de RAM') },
    z: { cat: 'memory', means: T('High memory and high CPU frequency', 'Haute mémoire et haute fréquence CPU') },
    i: { cat: 'storage', means: T('Storage optimized: local NVMe SSD', 'Optimisé stockage : SSD NVMe locaux') },
    im: { cat: 'storage', means: T('Storage optimized, 1 vCPU to 4 GiB', 'Optimisé stockage, 1 vCPU pour 4 Gio') },
    is: { cat: 'storage', means: T('Storage optimized, 1 vCPU to 6 GiB', 'Optimisé stockage, 1 vCPU pour 6 Gio') },
    d: { cat: 'storage', means: T('Dense storage: many local hard disks', 'Stockage dense : beaucoup de disques durs locaux') },
    h: { cat: 'storage', means: T('Storage optimized: local hard disks, high throughput', 'Optimisé stockage : disques durs locaux, haut débit') },
    p: { cat: 'accelerated', means: T('GPU: machine learning training, HPC', 'GPU : entraînement de modèles, HPC') },
    g: { cat: 'accelerated', means: T('GPU: graphics, machine learning inference', 'GPU : graphisme, inférence de modèles') },
    inf: { cat: 'accelerated', means: T('AWS Inferentia: machine learning inference', 'AWS Inferentia : inférence de modèles') },
    trn: { cat: 'accelerated', means: T('AWS Trainium: machine learning training', 'AWS Trainium : entraînement de modèles') },
    f: { cat: 'accelerated', means: T('FPGA: programmable hardware', 'FPGA : matériel programmable') },
    dl: { cat: 'accelerated', means: T('Deep learning accelerators', 'Accélérateurs de deep learning') },
    vt: { cat: 'accelerated', means: T('Video transcoding', 'Transcodage vidéo') },
    hpc: { cat: 'hpc', means: T('High-performance computing', 'Calcul haute performance') },
  };
  // Longest first, so "inf2" is Inf, not I with an option "nf".
  const SERIES_KEYS = Object.keys(SERIES).sort((a, b) => b.length - a.length);

  const PROCESSORS = {
    i: { arch: 'x86_64', means: T('Intel processor', 'Processeur Intel') },
    a: { arch: 'x86_64', means: T('AMD processor', 'Processeur AMD') },
    g: { arch: 'arm64', means: T('AWS Graviton processor (Arm)', 'Processeur AWS Graviton (Arm)') },
  };

  const OPTIONS = {
    b: T('Block storage optimization (EBS)', 'Optimisé pour le stockage bloc (EBS)'),
    d: T('Instance store volumes: local disks', 'Volumes de stockage d’instance : disques locaux'),
    n: T('Network and EBS optimized', 'Optimisé réseau et EBS'),
    q: T('Qualcomm inference accelerators', 'Accélérateurs d’inférence Qualcomm'),
    z: T('High CPU frequency', 'Haute fréquence CPU'),
  };
  const EXTRA = {
    storage: T('Extra instance storage', 'Stockage d’instance en plus'),
    memory: T('Extra memory', 'Mémoire en plus'),
    accelerated: T('Extra GPU memory', 'Mémoire GPU en plus'),
    other: T('Extra: storage, memory or GPU memory, depending on the category', 'En plus : stockage, mémoire ou mémoire GPU, selon la catégorie'),
  };

  // Rows read in the AWS specification tables (vCPU, GiB, processor, cores, threads per core).
  const KNOWN = {};
  const row = (name, vcpu, mem, cpu, cores, tpc, accel) => { KNOWN[name] = { vcpu, mem, cpu, cores, tpc, accel }; };
  row('m5.large', 2, 8, 'Intel Xeon Platinum 8175', 1, 2);
  row('m5a.large', 2, 8, 'AMD EPYC 7571', 1, 2);
  row('m6i.large', 2, 8, 'Intel Xeon Ice Lake', 1, 2);
  row('m6a.large', 2, 8, 'AMD EPYC 7R13', 1, 2);
  row('m6g.large', 2, 8, 'AWS Graviton2', 2, 1);
  row('m7i.large', 2, 8, 'Intel Xeon Sapphire Rapids', 1, 2);
  row('m7a.large', 2, 8, 'AMD EPYC 9R14', 2, 1);
  row('m7g.large', 2, 8, 'AWS Graviton3', 2, 1);
  row('m8i.large', 2, 8, 'Intel Xeon Granite Rapids', 1, 2);
  row('m8a.large', 2, 8, 'AMD EPYC 9R45', 2, 1);
  row('m8g.large', 2, 8, 'AWS Graviton4', 2, 1);
  row('m9g.large', 2, 8, 'AWS Graviton5', 2, 1);
  [['xlarge', 4], ['2xlarge', 8], ['4xlarge', 16], ['8xlarge', 32], ['12xlarge', 48], ['16xlarge', 64], ['24xlarge', 96], ['48xlarge', 192], ['metal-24xl', 96], ['metal-48xl', 192]]
    .forEach(([s, v]) => row(`m7i.${s}`, v, v * 4, 'Intel Xeon Sapphire Rapids'));
  row('m7i-flex.large', 2, 8, 'Intel Xeon Sapphire Rapids');
  row('c5.large', 2, 4, 'Intel Xeon Platinum 8124M');
  row('r5.large', 2, 16, 'Intel Xeon Platinum 8175');
  [['large', 2], ['xlarge', 4], ['2xlarge', 8], ['4xlarge', 16]].forEach(([s, v]) => {
    row(`c7i.${s}`, v, v * 2, 'Intel Xeon Sapphire Rapids');
    row(`r7i.${s}`, v, v * 8, 'Intel Xeon Sapphire Rapids');
  });
  row('c7g.large', 2, 4, 'AWS Graviton3');
  row('r7g.large', 2, 16, 'AWS Graviton3');
  row('c8g.large', 2, 4, 'AWS Graviton4');
  row('r8g.large', 2, 16, 'AWS Graviton4');
  row('c7gn.xlarge', 4, 8, 'AWS Graviton3E');
  row('r7iz.large', 2, 16, 'Intel Xeon Sapphire Rapids');
  row('t3.micro', 2, 1, 'Intel Skylake P-8175', 1, 2);
  row('t3.small', 2, 2, 'Intel Skylake P-8175', 1, 2);
  row('t3.medium', 2, 4, 'Intel Skylake P-8175', 1, 2);
  row('t3.large', 2, 8, 'Intel Skylake P-8175', 1, 2);
  row('t3a.micro', 2, 1, 'AMD EPYC 7571', 1, 2);
  row('t4g.micro', 2, 1, 'AWS Graviton2', 2, 1);
  row('i4i.large', 2, 16, null);
  row('x2idn.16xlarge', 64, 1024, 'Intel Xeon Ice Lake', 32, 2);
  row('x2iedn.xlarge', 4, 128, 'Intel Xeon Ice Lake');
  row('u-6tb1.112xlarge', 448, 6144, 'Intel Xeon Platinum 8176M');
  row('u7i-12tb.224xlarge', 896, 12288, 'Intel Xeon Sapphire Rapids');
  row('mac2.metal', 8, 16, 'Apple M1');
  row('mac2-m2pro.metal', 12, 32, 'Apple M2 Pro');
  row('hpc7g.16xlarge', 64, 128, 'AWS Graviton3E');
  row('hpc7a.96xlarge', 192, 768, 'AMD EPYC 9R14');
  row('inf2.xlarge', 4, 16, 'AMD EPYC 7R13', null, null, '1 × AWS Inferentia2');
  row('trn1.2xlarge', 8, 32, 'Intel Xeon Ice Lake 8375C', null, null, '1 × AWS Trainium');
  row('g6.xlarge', 4, 16, 'AMD EPYC 7R13', null, null, '1 × NVIDIA L4');
  row('g5g.xlarge', 4, 8, 'AWS Graviton2', null, null, '1 × NVIDIA T4G');
  row('p5.48xlarge', 192, 2048, 'AMD EPYC 7R13', null, null, '8 × NVIDIA H100');
  row('f2.6xlarge', 24, 256, 'AMD EPYC 7R13', null, null, '1 × FPGA Xilinx Virtex UltraScale+');
  row('dl1.24xlarge', 96, 768, 'Intel Xeon Platinum 8275CL', null, null, '8 × Habana Gaudi');
  row('vt1.3xlarge', 12, 24, 'Intel Cascade Lake P-8259CL', null, null, '1 × Xilinx U30');

  const EXAMPLES = ['c7gn.xlarge', 'm7i.large', 'm7i.2xlarge', 'r7iz.large', 'm7i-flex.large', 't3.micro', 'i4i.large',
    'd3en.xlarge', 'x2iedn.xlarge', 'u7i-12tb.224xlarge', 'mac2-m2pro.metal', 'g6.xlarge', 'p5.48xlarge', 'inf2.xlarge',
    'trn1.2xlarge', 'hpc7g.16xlarge', 'm7i.metal-24xl', 'm5.large'];

  // Previous-generation families named in the AWS docs (A1, M1-M4, T1, C1, C3, C4, R3, R4, I2, G3, P3dn).
  const PREVIOUS = ['a1', 'm1', 'm2', 'm3', 'm4', 't1', 'c1', 'c3', 'c4', 'r3', 'r4', 'i2', 'g3', 'p3dn'];

  const SIZE_WORDS = ['nano', 'micro', 'small', 'medium', 'large', 'xlarge'];
  const SIZE_VCPU = { medium: 1, large: 2, xlarge: 4 }; // C, M, R from generation 5

  // --- Decoding a name -----------------------------------------------------------------------------
  // Returns { ok, name, parts: [{ text, kind, means }], series, cat, gen, proc, arch, options,
  // size, spec, specFrom: 'table' | 'rule' | null, warnings, reason }.

  function decode(input) {
    const name = String(input === undefined || input === null ? '' : input).trim().toLowerCase().slice(0, 40);
    const out = { ok: false, name, parts: [], options: [], warnings: [], spec: null, specFrom: null };
    const fail = (reason, extra) => Object.assign(out, { ok: false, reason }, extra || {});
    if (!name) return fail('empty');
    if (!/^[a-z0-9.-]+$/.test(name)) return fail('chars');
    const dot = name.indexOf('.');
    if (dot < 1 || dot !== name.lastIndexOf('.') || dot === name.length - 1) return fail('dot');
    const fam = name.slice(0, dot);
    const sizeText = name.slice(dot + 1);
    const part = (text, kind, means) => out.parts.push({ text, kind, means });

    let m = /^u-(\d+)tb(\d)$/.exec(fam); // u-6tb1: series, memory, generation
    if (m) {
      out.series = 'u';
      out.gen = Number(m[2]);
      part('u', 'series', SERIES.u.means);
      part(`-${m[1]}tb`, 'option', T(`${m[1]} TiB of memory`, `${m[1]} Tio de mémoire`));
      part(m[2], 'gen', T(`Generation ${m[2]}`, `Génération ${m[2]}`));
    } else {
      const dash = fam.indexOf('-');
      const head = dash === -1 ? fam : fam.slice(0, dash);
      const suffix = dash === -1 ? '' : fam.slice(dash + 1);
      const key = SERIES_KEYS.find(k => head.indexOf(k) === 0 && (/^\d/.test(head.slice(k.length)) || (k === 'mac' && head === 'mac')));
      if (!key) return fail('series', { head });
      out.series = key;
      part(key, 'series', SERIES[key].means);
      const rest = head.slice(key.length);
      const g = /^\d+/.exec(rest);
      if (g) {
        out.gen = Number(g[0]);
        part(g[0], 'gen', T(`Generation ${g[0]}: higher is newer`, `Génération ${g[0]} : plus c’est grand, plus c’est récent`));
      } else if (key !== 'mac') return fail('gen');
      const letters = rest.slice(g ? g[0].length : 0);
      for (let i = 0; i < letters.length; i++) {
        const c = letters[i];
        if (i === 0 && PROCESSORS[c]) {
          out.proc = c;
          part(c, 'proc', PROCESSORS[c].means);
        } else if (c === 'e') {
          const cat = SERIES[key].cat;
          out.options.push(c);
          part(c, 'option', EXTRA[cat] || EXTRA.other);
        } else if (OPTIONS[c]) {
          out.options.push(c);
          part(c, 'option', OPTIONS[c]);
        } else if (/[a-z]/.test(c)) {
          out.options.push(c);
          part(c, 'unknown', T('A letter the naming page doesn’t list: check the type’s page', 'Une lettre que la page de nommage ne liste pas : voir la fiche du type'));
          out.warnings.push('letter');
        } else return fail('letters');
      }
      if (suffix) {
        if (suffix === 'flex') {
          out.flex = true;
          part('-flex', 'option', T('Flex: a 40 % baseline, up to 100 % of the CPU 95 % of the time', 'Flex : un socle de 40 %, jusqu’à 100 % du CPU 95 % du temps'));
        } else if ((m = /^(\d+)tb$/.exec(suffix))) {
          part(`-${suffix}`, 'option', T(`${m[1]} TiB of memory`, `${m[1]} Tio de mémoire`));
        } else if ((m = /^m(\d+)(pro)?$/.exec(suffix))) {
          part(`-${suffix}`, 'option', T(`Apple M${m[1]}${m[2] ? ' Pro' : ''} chip`, `Puce Apple M${m[1]}${m[2] ? ' Pro' : ''}`));
        } else if (/^g?b\d00$/.test(suffix)) {
          part(`-${suffix}`, 'option', T('Accelerated by NVIDIA Blackwell GPUs', 'Accéléré par des GPU NVIDIA Blackwell'));
        } else {
          part(`-${suffix}`, 'unknown', T('A suffix this page doesn’t know: check the type’s page', 'Un suffixe que cette page ne connaît pas : voir la fiche du type'));
          out.warnings.push('suffix');
        }
      }
    }

    // The size, after the dot.
    let n = null;
    if (SIZE_WORDS.indexOf(sizeText) !== -1) {
      part(sizeText, 'size', T('Size: each step up doubles vCPU and memory', 'Taille : chaque cran double les vCPU et la mémoire'));
    } else if ((m = /^(\d+)xlarge$/.exec(sizeText))) {
      n = Number(m[1]);
      part(sizeText, 'size', T(`Size: ${n} × xlarge`, `Taille : ${n} × xlarge`));
    } else if ((m = /^metal(?:-(\d+)xl)?$/.exec(sizeText))) {
      out.metal = true;
      if (m[1]) n = Number(m[1]);
      part(sizeText, 'size', m[1]
        ? T(`Bare metal, the size of a ${m[1]}xlarge: the physical server, no virtualization`, `Bare metal, de la taille d’un ${m[1]}xlarge : le serveur physique, sans virtualisation`)
        : T('Bare metal: the physical server, no virtualization', 'Bare metal : le serveur physique, sans virtualisation'));
    } else return fail('size', { sizeText });
    out.size = sizeText;

    const s = SERIES[out.series];
    out.cat = s.cat;
    out.arch = out.proc ? PROCESSORS[out.proc].arch : s.arm || out.series === 'mac' ? 'arm64' : null;
    out.previous = PREVIOUS.indexOf(fam) !== -1;

    if (KNOWN[name]) {
      out.spec = KNOWN[name];
      out.specFrom = 'table';
    } else if (s.ratio && out.gen >= 5 && out.options.every(o => 'bdnz'.indexOf(o) !== -1) && out.warnings.length === 0) {
      const vcpu = n ? 4 * n : SIZE_VCPU[sizeText];
      if (vcpu) {
        out.spec = { vcpu, mem: vcpu * s.ratio };
        out.specFrom = 'rule';
      }
    }
    if (out.spec && !out.arch && out.spec.cpu) out.arch = /Graviton|Apple/.test(out.spec.cpu) ? 'arm64' : 'x86_64';
    out.ok = true;
    return out;
  }

  // --- Scene 2: which family for which workload -----------------------------------------------------

  const CMR_SIZES = [['large', 2], ['xlarge', 4], ['2xlarge', 8], ['4xlarge', 16], ['8xlarge', 32], ['12xlarge', 48], ['16xlarge', 64], ['24xlarge', 96], ['48xlarge', 192]];

  // need: what the C, M and R rows can't give. pick: the family to suggest, with a real type.
  const WORKLOADS = {
    web: { vcpu: 4, mem: 16, cat: 'general', pick: 'm7i.xlarge' },
    backoffice: { vcpu: 2, mem: 8, cat: 'general', pick: 't3.large', need: 'burst' },
    encode: { vcpu: 16, mem: 24, cat: 'compute', pick: 'c7i.4xlarge' },
    cache: { vcpu: 4, mem: 48, cat: 'memory', pick: 'r7i.2xlarge' },
    analytics: { vcpu: 64, mem: 2048, cat: 'memory', pick: 'x2idn.32xlarge', need: 'tb' },
    nosql: { vcpu: 8, mem: 64, cat: 'storage', pick: 'i4i.2xlarge', need: 'nvme' },
    forecast: { vcpu: 8, mem: 32, cat: 'accelerated', pick: 'trn1.2xlarge', need: 'accel' },
    roast: { vcpu: 64, mem: 128, cat: 'hpc', pick: 'hpc7g.16xlarge', need: 'efa' },
  };

  function fit(workload) {
    const w = WORKLOADS[workload] || WORKLOADS.web;
    const rows = ['c', 'm', 'r'].map(f => {
      const ratio = SERIES[f].ratio;
      const hit = CMR_SIZES.find(([, v]) => v >= w.vcpu && v * ratio >= w.mem);
      if (!hit) {
        const [size, v] = CMR_SIZES[CMR_SIZES.length - 1];
        return { family: f, type: `${f}7i.${size}`, vcpu: v, mem: v * ratio, fits: false, short: 'mem', idleVcpu: 0, idleMem: 0 };
      }
      const [size, v] = hit;
      return { family: f, type: `${f}7i.${size}`, vcpu: v, mem: v * ratio, fits: true, idleVcpu: v - w.vcpu, idleMem: v * ratio - w.mem };
    });
    // The least idle capacity, counted in vCPU-equivalents of the M ratio (4 GiB = 1 vCPU).
    const fitting = rows.filter(r => r.fits);
    const waste = r => r.idleVcpu + r.idleMem / 4;
    const lean = fitting.length ? fitting.reduce((a, b) => (waste(b) < waste(a) ? b : a)) : null;
    rows.forEach(r => { r.lean = lean === r; });
    return { w, rows, lean, cat: w.cat, need: w.need || null };
  }

  // --- Scene 3: processors and generations (family M, size large, rows from the AWS table) ---------

  function processor({ gen, proc, ami }) {
    const g = Number(gen);
    const letter = g === 5 && proc === 'i' ? '' : proc;
    const name = `m${g}${letter}.large`;
    const spec = KNOWN[name] || null;
    const arch = PROCESSORS[proc].arch;
    const amiArch = ami === 'arm64' ? 'arm64' : 'x86_64';
    let launch = 'ok';
    if (!spec) launch = 'missing';
    else if (ami === 'windows' && arch === 'arm64') launch = 'windows';
    else if (amiArch !== arch) launch = 'arch';
    const column = p => {
      const l = g === 5 && p === 'i' ? '' : p;
      const n = `m${g}${l}.large`;
      return { proc: p, name: n, spec: KNOWN[n] || null, arch: PROCESSORS[p].arch };
    };
    const line = ['5', '6', '7', '8', '9'].map(x => {
      const l = x === '5' && proc === 'i' ? '' : proc;
      const n = `m${x}${l}.large`;
      return { gen: Number(x), name: n, spec: KNOWN[n] || null };
    });
    return { name, spec, arch, amiArch, ami, launch, columns: ['i', 'a', 'g'].map(column), line, gen: g, proc };
  }

  // --- Scene 4: CPU credits of burstable instances (T3, from the AWS credit table) ------------------

  const T3 = {
    't3.micro': { vcpu: 2, mem: 1, perHour: 12, max: 288, base: 0.10 },
    't3.small': { vcpu: 2, mem: 2, perHour: 24, max: 576, base: 0.20 },
    't3.medium': { vcpu: 2, mem: 4, perHour: 24, max: 576, base: 0.20 },
    't3.large': { vcpu: 2, mem: 8, perHour: 36, max: 864, base: 0.30 },
  };
  const STEPS = 96; // 24 hours of 15 minutes
  const STEP_MIN = 15;

  // CPU asked for, as a share of all the instance's vCPUs, every 15 minutes of a day.
  function profile(kind) {
    const out = [];
    for (let i = 0; i < STEPS; i++) {
      const h = i / 4;
      const wave = 0.02 * Math.sin(i * 1.7) + 0.015 * Math.sin(i * 0.43); // a little life, deterministic
      let v;
      if (kind === 'calm') v = 0.05 + wave;
      else if (kind === 'busy') v = 0.40 + wave;
      else v = (h >= 11 && h < 15) ? 0.85 + wave : (h >= 7 && h < 9) ? 0.25 + wave : 0.07 + wave;
      out.push(Math.max(0, Math.min(1, v)));
    }
    return out;
  }

  // One credit = one vCPU at 100 % for one minute. Earned continuously at the rate of the table;
  // the balance is capped at 24 hours of earnings. Standard: no credits left, back to the baseline.
  // Unlimited: keeps the demand, spends surplus credits, paid down by later earnings; surplus above
  // 24 hours of earnings is charged at the end of the hour, the rest when the instance stops.
  function credits({ size, mode, load, start }) {
    const t = T3[size] || T3['t3.micro'];
    const demand = profile(load);
    const earn = t.perHour * STEP_MIN / 60;
    let balance = start === 'empty' ? 0 : t.max;
    let surplus = 0;
    let charged = 0;
    const got = [];
    const bal = [];
    const sur = [];
    let throttled = 0;
    let lostCpu = 0;
    demand.forEach((d, i) => {
      const want = t.vcpu * d * STEP_MIN;
      if (mode === 'standard') {
        const avail = balance + earn;
        const cpu = want <= avail ? d : Math.max(t.base, avail / (t.vcpu * STEP_MIN));
        const gotCpu = Math.min(d, cpu);
        if (gotCpu < d - 1e-9) { throttled++; lostCpu += d - gotCpu; }
        balance = Math.min(t.max, Math.max(0, avail - t.vcpu * gotCpu * STEP_MIN));
        got.push(gotCpu);
      } else {
        let net = earn - want;
        if (net >= 0) {
          const pay = Math.min(surplus, net); // earned credits pay the surplus down first
          surplus -= pay;
          balance = Math.min(t.max, balance + net - pay);
        } else if (balance + net >= 0) {
          balance += net;
        } else {
          surplus += -(balance + net);
          balance = 0;
        }
        // End of the hour: surplus above 24 hours of earnings is charged.
        if ((i + 1) % 4 === 0 && surplus > t.max) {
          charged += surplus - t.max;
          surplus = t.max;
        }
        got.push(d);
      }
      bal.push(balance);
      sur.push(surplus);
    });
    const avg = demand.reduce((a, b) => a + b, 0) / STEPS;
    return {
      t, size, mode, load, start, demand, got, bal, sur,
      baseline: t.base, avg,
      throttledMin: throttled * STEP_MIN,
      lostCpu,
      surplusEnd: sur[STEPS - 1],
      charged,
      balanceEnd: bal[STEPS - 1],
      aboveBaseline: avg > t.base,
      steps: STEPS, stepMin: STEP_MIN,
    };
  }

  const API = {
    CATEGORIES, CATEGORY_ORDER, SERIES, PROCESSORS, OPTIONS, KNOWN, EXAMPLES, WORKLOADS, T3,
    decode, fit, processor, profile, credits,
  };
  global.INST = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
