/* The arithmetic behind every scene: pricing options and placement groups.
   No DOM here: the scenes render, this file only computes (and runs under Node for the tests).
   Every amount is in US dollars for the reference instance; the page shows it either as an index
   (On-Demand = 100) or in dollars. */
(function (global) {
  'use strict';

  // --- Facts checked in the AWS documentation and pricing pages on 2026-12-12 ----------------

  // The reference instance, for the dollar mode only. Ratios below do not depend on it.
  const REF = {
    type: 'm7i.large',
    region: 'us-east-1',
    os: 'Linux',
    vcpu: 2,
    odHour: 0.1008, // On-Demand list price, $/hour
    checked: '2026-12-12',
  };

  const FACTS = {
    hoursPerMonth: 730,
    minBillSeconds: 60, // per-second billing, 60-second minimum
    spotNoticeSeconds: 120, // Spot interruption notice
    regionFeeHour: 2, // Dedicated Instances: $2 per hour per Region while at least one runs
    winPerVcpuHour: 0.046, // licence-included Windows Server, per vCPU-hour
    ebsGbMonth: 0.08, // gp3, us-east-1
    hostSlots: 96, // m7i Dedicated Host: 2 sockets, 96 physical cores, 96 x m7i.large
    hostSockets: 2,
    hostCores: 96,
    spreadMaxPerAz: 7,
    partitionMaxPerAz: 7,
    flowGbpsCluster: 10, // single-flow bandwidth inside a cluster placement group
    flowGbpsOutside: 5,
    maxDiscount: { std: 0.72, conv: 0.66, ec2sp: 0.72, computesp: 0.66, spot: 0.90 },
  };

  // Average discounts published by AWS on the Reserved Instances pricing page:
  // Standard 40 % (1 year) / 60 % (3 years), Convertible 31 % / 54 %. Savings Plans are aligned on
  // their RI counterparts (same maximum discounts: EC2 Instance SP = Standard, Compute SP =
  // Convertible). This is the page's simplification: real rates depend on the instance.
  const RATE = {
    std: { 1: 0.60, 3: 0.40 },
    conv: { 1: 0.69, 3: 0.46 },
    ec2sp: { 1: 0.60, 3: 0.40 },
    computesp: { 1: 0.69, 3: 0.46 },
  };

  // Illustrative values, labelled as such on the page.
  const ILLU = {
    spotAvg: 0.42, // Spot price as a share of On-Demand (a snapshot was about 0.42 for m7i.large)
    dedicatedPremium: 1.10, // Dedicated Instance hourly rate versus shared tenancy
    hostPremium: 1.10, // a Dedicated Host versus 96 shared instances
    gravitonRatio: 0.81, // m7g.large / m7i.large On-Demand list prices
  };

  const money = (units) => units * REF.odHour; // On-Demand instance-hours -> $
  const monthOf = (perHour) => perHour * FACTS.hoursPerMonth;

  // Deterministic randomness (mulberry32), so a scene replays identically.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Scene 5: which option for which workload -------------------------------------------------

  const OPTIONS = ['ondemand', 'savings', 'reserved', 'spot', 'dedicated', 'host'];

  // interrupt: yes | no; pattern: steady | peaks | unknown; constraint: none | compliance | licences
  function choose({ interrupt, pattern, constraint }) {
    const fit = {};
    const isolated = constraint !== 'none';
    fit.ondemand = pattern === 'unknown' ? 'best' : 'ok';
    fit.savings = pattern === 'steady' ? 'best' : pattern === 'peaks' ? 'ok' : 'no';
    fit.reserved = pattern === 'unknown' ? 'no' : 'ok';
    fit.spot = interrupt === 'yes' && !isolated ? 'best' : interrupt === 'yes' ? 'ok' : 'no';
    fit.dedicated = constraint === 'compliance' ? 'best' : constraint === 'licences' ? 'ok' : 'no';
    fit.host = constraint === 'licences' ? 'best' : constraint === 'compliance' ? 'ok' : 'no';
    // A dedicated need overrides the shared-tenancy pricing models: they become "on top of".
    if (isolated) ['ondemand', 'savings', 'reserved'].forEach(k => { if (fit[k] === 'best') fit[k] = 'ok'; });
    return { fit, best: OPTIONS.filter(k => fit[k] === 'best') };
  }

  // --- Scene 6: On-Demand, billed per second ----------------------------------------------------

  // 168 hours, Monday 00:00 first. 1 = running.
  function weekSchedule(kind) {
    const out = [];
    for (let h = 0; h < 168; h++) {
      const day = Math.floor(h / 24);
      const hour = h % 24;
      const office = day < 5 && hour >= 9 && hour < 18;
      if (kind === 'always') out.push(1);
      else if (kind === 'office') out.push(office ? 1 : 0);
      else out.push(office || h >= 4 * 24 + 9 || h < 9 ? 1 : 0); // forgot: Friday 9:00 -> Monday 9:00
    }
    return out;
  }

  // schedule: always | office | forgot; tests: none | short (10 runs of 40 s per weekday)
  function onDemand({ schedule, tests }) {
    const week = weekSchedule(schedule);
    const hoursWeek = week.reduce((a, b) => a + b, 0);
    const weeksPerMonth = FACTS.hoursPerMonth / 168;
    const compute = money(hoursWeek * weeksPerMonth);
    const ebs = 30 * FACTS.ebsGbMonth; // a 30 GB volume, billed even while the instance is stopped
    const runs = tests === 'short' ? 10 * 5 : 0;
    const usedSec = runs * 40;
    const billedSec = runs * Math.max(40, FACTS.minBillSeconds);
    const testCost = money(billedSec / 3600 * weeksPerMonth);
    const ref = money(FACTS.hoursPerMonth) + ebs;
    return {
      week, hoursWeek, compute, ebs, testCost, usedSec, billedSec, runs,
      total: compute + ebs + testCost, ref,
      saved: 1 - (compute + ebs) / ref,
    };
  }

  // --- Scene 7: the commitment ------------------------------------------------------------------

  const COMMIT_OPTIONS = ['od', 'std', 'conv', 'ec2sp', 'computesp'];
  // Does the discount still apply after the event?
  const COVERS = {
    none: { od: true, std: true, conv: true, ec2sp: true, computesp: true },
    graviton: { od: true, std: false, conv: true, ec2sp: false, computesp: true },
    region: { od: true, std: false, conv: false, ec2sp: false, computesp: true },
    serverless: { od: true, std: false, conv: false, ec2sp: false, computesp: true },
  };
  const NEW_OD = { none: 1, graviton: ILLU.gravitonRatio, region: 1, serverless: 1 };

  // term: 1 | 3 (years); event: none | graviton | region | serverless. A fleet of 10 instances, 24/7.
  function commitment({ term, event }) {
    const t = Number(term);
    const months = t * 12;
    const at = event === 'none' ? months : (t === 1 ? 6 : 12);
    const fleet = 10;
    const perMonth = u => monthOf(money(u)); // instance-hours per hour -> $ per month
    const rows = COMMIT_OPTIONS.map(id => {
      const r = id === 'od' ? 1 : RATE[id][t];
      const commit = id === 'od' ? 0 : fleet * r; // in On-Demand instance-hours per hour
      const monthly = [];
      let waste = 0;
      for (let m = 0; m < months; m++) {
        const after = m >= at;
        const newOd = after ? fleet * NEW_OD[event] : fleet; // usage, at On-Demand prices
        let cost;
        if (id === 'od') cost = newOd;
        else if (!after) cost = commit;
        else if (!COVERS[event][id]) { cost = commit + newOd; waste += perMonth(commit); }
        else if (id === 'conv') cost = commit; // exchanged for RIs of equal or greater value
        else { // Compute Savings Plan: the $/hour commitment is spent on the new usage at SP rates
          const used = newOd * r;
          cost = commit + Math.max(0, newOd - commit / r); // usage beyond it at On-Demand rates
          if (used < commit) waste += perMonth(commit - used);
        }
        monthly.push(perMonth(cost));
      }
      const total = monthly.reduce((a, b) => a + b, 0);
      return { id, rate: r, covered: COVERS[event][id], monthly, total, waste };
    });
    const ref = rows[0].total;
    rows.forEach(x => { x.saving = 1 - x.total / ref; });
    const best = rows.reduce((a, b) => (b.total < a.total ? b : a));
    return { rows, ref, months, at, best: best.id };
  }

  // --- Scene 8: cover the curve -----------------------------------------------------------------

  // The coffee chain's steady fleet (web, loyalty app), instances per hour of the week.
  const DAY_SHAPE = [6, 6, 6, 6, 6, 6, 7, 10, 12, 14, 14, 16, 20, 20, 14, 14, 14, 14, 12, 12, 12, 8, 8, 6];
  const BATCH = { from: 1, to: 5, size: 16 }; // nightly statistics, 01:00-05:00, interruptible

  function weekLoad() {
    const steady = [];
    const batch = [];
    for (let h = 0; h < 168; h++) {
      const day = Math.floor(h / 24);
      const hour = h % 24;
      let v = DAY_SHAPE[hour];
      if (day >= 5 && hour >= 10 && hour < 17) v += 2; // weekend brunch
      steady.push(v);
      batch.push(hour >= BATCH.from && hour < BATCH.to ? BATCH.size : 0);
    }
    return { steady, batch };
  }

  // A gentle, deterministic Spot price around the average (share of On-Demand).
  function spotSeries(n, seed, avg) {
    const r = rng(seed);
    const out = [];
    let v = avg;
    for (let i = 0; i < n; i++) {
      v += (r() - 0.5) * 0.02 + (avg - v) * 0.05;
      out.push(Math.max(0.2, Math.min(0.9, v)));
    }
    return out;
  }

  // One hour of the week: cost in On-Demand instance-hours, and its parts.
  function layerHour(steady, batch, commit, r, batchOnSpot, spot) {
    const eligible = steady + (batchOnSpot ? 0 : batch); // Savings Plans don't apply to Spot
    const covered = Math.min(eligible, commit);
    const overflow = Math.max(0, eligible - commit);
    const wasted = Math.max(0, commit - eligible);
    const spotCost = batchOnSpot ? batch * spot : 0;
    return { cost: commit * r + overflow + spotCost, covered, overflow, wasted: wasted * r, spotCost };
  }

  function layersCost(commit, r, batchOnSpot, load, spot) {
    let cost = 0; let wasted = 0; let covered = 0; let overflow = 0; let spotCost = 0;
    for (let h = 0; h < 168; h++) {
      const x = layerHour(load.steady[h], load.batch[h], commit, r, batchOnSpot, spot[h]);
      cost += x.cost; wasted += x.wasted; covered += x.covered; overflow += x.overflow; spotCost += x.spotCost;
    }
    const k = FACTS.hoursPerMonth / 168;
    return { cost: money(cost * k), wasted: money(wasted * k), covered, overflow, spotCost: money(spotCost * k) };
  }

  // commit: instances covered by a Compute Savings Plan; term: 1 | 3; batch: od | spot
  function layers({ commit, term, batch }) {
    const load = weekLoad();
    const spot = spotSeries(168, 7, ILLU.spotAvg);
    const r = RATE.computesp[Number(term)];
    const c = Number(commit);
    const onSpot = batch === 'spot';
    const res = layersCost(c, r, onSpot, load, spot);
    const ref = money((load.steady.reduce((a, b) => a + b, 0) + load.batch.reduce((a, b) => a + b, 0)) * FACTS.hoursPerMonth / 168);
    let best = { commit: 0, cost: Infinity };
    for (let x = 0; x <= 30; x++) {
      const y = layersCost(x, r, onSpot, load, spot).cost;
      if (y < best.cost - 1e-9) best = { commit: x, cost: y };
    }
    const floor = Math.min.apply(null, load.steady);
    const usage = load.steady.map((v, h) => v + (onSpot ? 0 : load.batch[h]));
    const used = load.steady.reduce((a, v, h) => a + Math.min(c, usage[h]), 0);
    return Object.assign(res, {
      load, spot, usage, rate: r, commit: c, ref, best, floor,
      saving: 1 - res.cost / ref,
      utilisation: c ? used / (c * 168) : 1,
    });
  }

  // --- Scene 9: Spot ----------------------------------------------------------------------------

  // Six hours, one point per minute. Pool A (one instance type in one AZ) is reclaimed at minute
  // 150: On-Demand demand comes back. Its price also climbs gently from minute 100.
  const SPOT = { minutes: 360, reclaimAt: 150, restartDelay: 5, jobMinutes: 240, lowMax: 0.45 };

  function spotPools() {
    const n = SPOT.minutes;
    const pools = ['A', 'B', 'C', 'D'].map((id, i) => ({ id, price: spotSeries(n, 11 + i, [0.40, 0.43, 0.41, 0.44][i]) }));
    // Pool A: the price drifts up as spare capacity shrinks (gradually, never a jump).
    for (let m = 100; m < n; m++) pools[0].price[m] = Math.min(0.62, pools[0].price[m] + (Math.min(m, 220) - 100) * 0.0015);
    return pools;
  }

  // workload: web1 | batch | batchCkpt | fleet; maxPrice: none | low
  function spot({ workload, maxPrice }) {
    const pools = spotPools();
    const n = SPOT.minutes;
    // When is pool A interrupted? Capacity first; or the price above a low maximum price.
    let priceCross = -1;
    if (maxPrice === 'low') priceCross = pools[0].price.findIndex(p => p > SPOT.lowMax);
    const byPrice = priceCross >= 0 && priceCross < SPOT.reclaimAt;
    const stopAt = byPrice ? priceCross + 2 : SPOT.reclaimAt; // the notice comes two minutes before
    const noticeAt = stopAt - FACTS.spotNoticeSeconds / 60;
    const reason = byPrice ? 'price' : 'capacity';

    const capacity = []; // share of the wanted capacity that runs, per minute
    const progress = []; // job progress, 0..1 (batch workloads)
    let downtime = 0;
    let lostMinutes = 0;
    let finishedAt = -1;
    let done = 0;
    let instanceMinutes = 0;
    let cost = 0; // in On-Demand instance-minutes
    for (let m = 0; m < n; m++) {
      let cap;
      if (workload === 'fleet') {
        // Four instances, one per pool. Pool A's instance goes; the fleet starts a replacement in
        // pool B, ready a few minutes later.
        const aRuns = m < stopAt;
        const replacement = m >= stopAt + SPOT.restartDelay - 2;
        const running = 3 + (aRuns || replacement ? 1 : 0);
        cap = running / 4;
        cost += pools[1].price[m] + pools[2].price[m] + pools[3].price[m]
          + (aRuns ? pools[0].price[m] : replacement ? pools[1].price[m] : 0);
        instanceMinutes += running;
      } else {
        const down = m >= stopAt && m < stopAt + SPOT.restartDelay + (workload === 'web1' ? 3 : 0);
        cap = down ? 0 : 1;
        const p = m < stopAt ? pools[0].price[m] : pools[1].price[m];
        if (!down && (workload === 'web1' || done < SPOT.jobMinutes)) { cost += p; instanceMinutes += 1; }
      }
      if (cap < 1 && workload !== 'batch' && workload !== 'batchCkpt') downtime += 1 - cap;
      if (workload === 'batch' || workload === 'batchCkpt') {
        if (m === stopAt) {
          if (workload === 'batch') { lostMinutes = done; done = 0; } // no checkpoint: start over
          // batchCkpt saves its state during the two-minute notice: nothing to redo
        }
        if (cap === 1 && done < SPOT.jobMinutes) {
          done += 1;
          if (done === SPOT.jobMinutes) finishedAt = m + 1;
        }
        progress.push(done / SPOT.jobMinutes);
      }
      capacity.push(cap);
    }
    const odCost = instanceMinutes; // the same instance-minutes at On-Demand prices
    return {
      pools, noticeAt, stopAt, reason, capacity, progress, downtime, lostMinutes, finishedAt,
      cost: money(cost / 60), ref: money(odCost / 60),
      saving: 1 - cost / odCost,
      interrupted: true,
    };
  }

  // --- Scene 10: tenancy -------------------------------------------------------------------------

  // tenancy: shared | dedicated | host; n: instances; licence: included | byol (licences you own)
  function tenancy({ tenancy: t, n, licence }) {
    const count = Number(n);
    const hours = FACTS.hoursPerMonth;
    const licIncluded = monthOf(count * REF.vcpu * FACTS.winPerVcpuHour);
    const byolAllowed = t === 'host'; // Windows Server BYOL needs visible physical cores
    let compute;
    let hosts = 0;
    let fee = 0;
    if (t === 'shared') compute = monthOf(money(count));
    else if (t === 'dedicated') { compute = monthOf(money(count * ILLU.dedicatedPremium)); fee = FACTS.regionFeeHour * hours; }
    else { hosts = Math.ceil(count / FACTS.hostSlots); compute = monthOf(money(hosts * FACTS.hostSlots * ILLU.hostPremium)); }
    const lic = licence === 'byol' && byolAllowed ? 0 : licIncluded;
    const ref = monthOf(money(count)) + licIncluded;
    const total = compute + fee + lic;
    return {
      count, compute, fee, lic, hosts, total, ref,
      error: licence === 'byol' && !byolAllowed ? 'byol' : null,
      emptySlots: t === 'host' ? hosts * FACTS.hostSlots - count : 0,
      ratio: total / ref,
    };
  }

  // --- Placement groups -------------------------------------------------------------------------

  const AZ = { racks: 12, slots: 8 };
  const AZ_NAMES = 'abc';

  // Other customers' instances, so the racks look like a real, shared data centre.
  function neighbours(seed, racks, slots, density) {
    const r = rng(seed);
    const grid = [];
    for (let k = 0; k < racks; k++) {
      const row = [];
      for (let s = 0; s < slots; s++) row.push(r() < density ? 'other' : null);
      grid.push(row);
    }
    return grid;
  }

  // Puts `who` in the first free slot of rack k; false when the rack is full.
  function put(grid, k, who) {
    const s = grid[k].indexOf(null);
    if (s === -1) return false;
    grid[k][s] = who;
    return true;
  }

  // All the racks in a spread-out order: odd ones first, then even ones.
  function spreadOrder(R) {
    const o = [];
    for (let k = 1; k < R; k += 2) o.push(k);
    for (let k = 0; k < R; k += 2) o.push(k);
    return o;
  }

  // One Availability Zone. strategy: none | cluster | spread | partition.
  // stack (partition only): how many instances of one partition the demo puts on each of its
  // racks. AWS promises nothing about racks *inside* a partition, only between partitions.
  function place({ strategy, n, partitions, racks, slots, seed, density, stack }) {
    const R = racks || AZ.racks;
    const S = slots || AZ.slots;
    const grid = neighbours(seed || 3, R, S, density === undefined ? 0.35 : density);
    const where = []; // rack of each instance, or -1 when it didn't launch
    const partOf = []; // partition of each instance (partition strategy)
    const rackPart = []; // partition of each rack (partition strategy)
    let error = null;
    if (strategy === 'cluster') {
      // Close together: the same network segment (two neighbouring racks here). EC2 places the
      // request where it fits: the segment has exactly enough free slots for it.
      // A cluster placement group is not "one rack": the instances share a segment, so a failure
      // nearby can hit several of them at once.
      const seg = [Math.floor(R / 2) - 1, Math.floor(R / 2)];
      const fit = Math.min(n, seg.length * S);
      const freeIn = [Math.ceil(fit / 2), Math.floor(fit / 2)];
      seg.forEach((k, j) => { for (let s = 0; s < S; s++) grid[k][s] = s < freeIn[j] ? null : 'other'; });
      for (let i = 0; i < n; i++) {
        const k = [seg[i % 2], seg[(i + 1) % 2]].find(x => grid[x].indexOf(null) !== -1);
        if (k === undefined) { where.push(-1); error = error || 'capacity'; continue; }
        put(grid, k, i);
        where.push(k);
      }
    } else if (strategy === 'spread') {
      const order = spreadOrder(R);
      for (let i = 0; i < n; i++) {
        if (i >= FACTS.spreadMaxPerAz) { where.push(-1); error = error || 'spreadLimit'; continue; }
        const k = order[i]; // one rack each, never two on the same rack
        if (grid[k].indexOf(null) === -1) grid[k][0] = null; // the demo keeps one slot free per rack
        put(grid, k, i);
        where.push(k);
      }
    } else if (strategy === 'partition') {
      const P = Math.min(partitions || 3, FACTS.partitionMaxPerAz);
      for (let k = 0; k < R; k++) rackPart.push(Math.floor(k * P / R));
      for (let i = 0; i < n; i++) {
        const p = i % P;
        const mine = [];
        for (let k = 0; k < R; k++) if (rackPart[k] === p) mine.push(k);
        const j = Math.floor(i / P); // rank of the instance inside its partition
        let k = mine[Math.floor(j / (stack || 1)) % mine.length];
        let tries = 0;
        while (grid[k].indexOf(null) === -1 && tries < mine.length) { k = mine[(mine.indexOf(k) + 1) % mine.length]; tries++; }
        if (grid[k].indexOf(null) === -1) grid[k][0] = null;
        put(grid, k, i);
        where.push(k);
        partOf.push(p);
      }
    } else {
      // No placement group: EC2 tries to spread the instances, without a guarantee. The demo shows
      // the case where two of them happen to share a rack: the 3rd lands next to the 1st.
      const order = spreadOrder(R);
      for (let i = 0; i < n; i++) {
        const k = i === 2 ? order[0] : order[(i < 2 ? i : i - 1) % R];
        if (grid[k].indexOf(null) === -1) grid[k][0] = null;
        put(grid, k, i);
        where.push(k);
      }
    }
    const perRack = new Array(R).fill(0);
    where.forEach(k => { if (k >= 0) perRack[k]++; });
    const worstRack = perRack.indexOf(Math.max.apply(null, perRack));
    const launched = where.filter(k => k >= 0).length;
    return { grid, where, partOf, rackPart, perRack, worstRack, launched, error, racks: R };
  }

  // The failure of one rack in one AZ: the one that hurts the most.
  function rackFailure(p) {
    const k = p.worstRack;
    const lost = p.where.map((w, i) => (w === k ? i : -1)).filter(i => i >= 0);
    return { rack: k, lost };
  }

  // A Region: n instances over `azs` Availability Zones, one subnet per AZ, so instance i goes to
  // AZ i % azs (the AZ comes from the subnet, not from the placement group). A cluster group can't
  // span AZs: all of it stays in the first one.
  // failure: none | rack | az. The failure drawn is the one that hurts the most, scored by
  // score(lost instances) (default: how many); ties keep the first one.
  function region({ strategy, n, azs, partitions, racks, slots, stack, density, seed, failure, score }) {
    const A = Number(azs) || 1;
    const zones = [];
    for (let a = 0; a < A; a++) zones.push({ name: AZ_NAMES[a], ids: [] });
    for (let i = 0; i < n; i++) zones[strategy === 'cluster' ? 0 : i % A].ids.push(i);
    zones.forEach((z, a) => {
      z.p = place({ strategy: z.ids.length ? strategy : 'none', n: z.ids.length, partitions, racks, slots, stack, density, seed: (seed || 20) + a });
    });
    // For each instance: its AZ, its rack (-1: didn't launch), its partition (-1: none).
    const azOf = [];
    const rackOf = [];
    const partOf = [];
    zones.forEach((z, a) => z.ids.forEach((id, j) => {
      azOf[id] = a;
      rackOf[id] = z.p.where[j];
      partOf[id] = z.p.partOf.length ? z.p.partOf[j] : -1;
    }));
    const launched = rackOf.filter(k => k >= 0).length;
    const downIn = (a, k) => rackOf.map((r, i) => (azOf[i] === a && r >= 0 && (k < 0 || r === k) ? i : -1)).filter(i => i >= 0);
    const sc = score || (l => l.length);
    const kind = failure || 'none';
    let f = { kind, zone: -1, rack: -1, lost: [] };
    let best = -Infinity;
    const consider = (zone, rack) => {
      const lost = downIn(zone, rack);
      const v = sc(lost);
      if (v > best) { best = v; f = { kind, zone, rack, lost }; }
    };
    if (kind === 'rack') zones.forEach((z, a) => { for (let k = 0; k < z.p.racks; k++) consider(a, k); });
    if (kind === 'az') zones.forEach((z, a) => consider(a, -1));
    return { zones, azOf, rackOf, partOf, launched, refused: n - launched, f, A };
  }

  // Scene 11: the strategies side by side, 12 instances in 1 or 3 AZs. Enough to see spread's
  // limit of 7 per AZ, and the partitions as groups (2 instances of a partition per rack).
  function compare({ strategy, azs, failure }) {
    const n = 12;
    const P = 3;
    const r = region({ strategy, n, azs, partitions: P, racks: 8, slots: 6, stack: 2, failure });
    // Partition: which partitions the failure touched ("AZ-partition" keys).
    const partsHit = strategy === 'partition'
      ? Array.from(new Set(r.f.lost.map(i => `${r.azOf[i]}-${r.partOf[i]}`))) : [];
    return Object.assign(r, {
      n, P, partsHit,
      flowGbps: strategy === 'cluster' ? FACTS.flowGbpsCluster : FACTS.flowGbpsOutside,
      maxInstances: strategy === 'spread' ? 'spread' : strategy === 'cluster' ? 'cluster' : 'account',
    });
  }

  // Scene 12: cluster, one AZ. launch: once | twice (n now, 4 more later).
  // An HPC job (sales forecast) that exchanges a lot between instances: time is illustrative.
  function cluster({ n, launch, failure }) {
    const count = Number(n);
    const p = place({ strategy: 'cluster', n: count, seed: 5 });
    // At launch, EC2 found a segment with room for the request. Later, other launches took the rest.
    let later = null;
    if (launch === 'twice') later = { asked: 4, launched: 0, error: 'InsufficientInstanceCapacity' };
    const f = failure ? rackFailure(p) : { rack: -1, lost: [] };
    const jobMin = { inside: count === 8 ? 40 : 24, outside: count === 8 ? 64 : 39 };
    return { p, later, f, count, jobMin };
  }

  // Scene 13: spread, in 1 or 3 AZs. failure: none | rack | az.
  function spread({ n, azs, failure }) {
    const count = Number(n);
    const r = region({ strategy: 'spread', n: count, azs, racks: 8, slots: 6, seed: 20, failure });
    return Object.assign(r, { lost: r.f.lost.length, count, capacity: FACTS.spreadMaxPerAz * r.A });
  }

  // Scene 14: partition. A Kafka-like cluster keeps 3 copies of each of its 24 topic partitions.
  // replicas: random | aware (broker.rack = the placement partition number) | az (broker.rack = the AZ)
  // azs: 1 | 3. failure: none | rack | az.
  function partition({ partitions, nodes, replicas, azs, failure }) {
    const P = Number(partitions);
    const N = Number(nodes);
    const A = Number(azs) || 1;
    // One AZ: two racks per placement partition. Three AZs: one per partition and per AZ.
    const layout = { strategy: 'partition', n: N, azs: A, partitions: P, racks: A === 1 ? P * 2 : P, slots: 8, density: 0.12, seed: 9 };
    const base = region(layout);
    const r = rng(42);
    const members = test => base.partOf.map((x, i) => (test(i) ? i : -1)).filter(i => i >= 0);
    const blocks = [];
    for (let b = 0; b < 24; b++) {
      let copies;
      if (replicas === 'aware') {
        // Three different placement partition numbers, chosen in turn; inside each, any broker:
        // Kafka knows the partition number only, not the AZ.
        // (Only the partitions that hold brokers: 4 brokers per AZ leave some of 7 empty.)
        const used = Array.from(new Set(base.partOf)).sort((x, y) => x - y);
        copies = [0, 1, 2].map(j => {
          const m = members(i => base.partOf[i] === used[(b + j) % used.length]);
          return m[Math.floor(r() * m.length)];
        });
      } else if (replicas === 'az' && A > 1) {
        // One copy in each AZ.
        copies = [0, 1, 2].map(j => {
          const m = members(i => base.azOf[i] === j % A);
          return m[(b + j * 7) % m.length];
        });
      } else {
        copies = [];
        while (copies.length < 3) {
          const i = Math.floor(r() * N);
          if (copies.indexOf(i) === -1) copies.push(i);
        }
      }
      blocks.push(copies);
    }
    const hitsOf = down => blocks.map(c => c.filter(i => down.has(i)).length);
    // The failure drawn is the one that hurts the most for this layout: blocked first, then lost.
    const score = lost => {
      const h = hitsOf(new Set(lost));
      return h.filter(x => x >= 2).length * 100 + h.filter(x => x >= 3).length;
    };
    const reg = region(Object.assign({}, layout, { failure, score }));
    const down = new Set(reg.f.lost);
    const hits = hitsOf(down);
    return {
      reg, p: reg.zones[0].p, blocks, f: reg.f, down: Array.from(down), hits,
      underReplicated: hits.filter(h => h === 1).length,
      blocked: hits.filter(h => h >= 2).length, // min.insync.replicas = 2: writes stop
      lostData: hits.filter(h => h >= 3).length,
      P, N, A,
    };
  }

  global.EC2 = {
    REF, FACTS, RATE, ILLU, OPTIONS, money, monthOf, rng,
    choose, weekSchedule, onDemand, commitment, COMMIT_OPTIONS, COVERS,
    weekLoad, spotSeries, layers, layerHour, SPOT, spot,
    tenancy, AZ, place, rackFailure, region, compare, cluster, spread, partition,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.EC2;
})(typeof window !== 'undefined' ? window : globalThis);
