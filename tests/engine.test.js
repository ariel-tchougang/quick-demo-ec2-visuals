'use strict';
// Run from quick-demo-ec2-visuals/:  node --test tests/
// One test per behaviour the page claims. Facts checked in the AWS documentation on 2026-12-12.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../assets/engine.js');

const close = (a, b, eps) => assert.ok(Math.abs(a - b) < (eps || 1e-6), `${a} != ${b}`);

// ------------------------------------------------------------------ scene 5: choose

test('an interruptible, steady workload fits Savings Plans and Spot', () => {
  const r = E.choose({ interrupt: 'yes', pattern: 'steady', constraint: 'none' });
  assert.deepEqual(r.best.sort(), ['savings', 'spot']);
});

test('an unknown pattern fits On-Demand, and nothing that needs a commitment', () => {
  const r = E.choose({ interrupt: 'no', pattern: 'unknown', constraint: 'none' });
  assert.deepEqual(r.best, ['ondemand']);
  assert.equal(r.fit.savings, 'no');
  assert.equal(r.fit.reserved, 'no');
  assert.equal(r.fit.spot, 'no');
});

test('compliance points to Dedicated Instances, per-core licences to Dedicated Hosts', () => {
  assert.deepEqual(E.choose({ interrupt: 'no', pattern: 'steady', constraint: 'compliance' }).best, ['dedicated']);
  assert.deepEqual(E.choose({ interrupt: 'no', pattern: 'steady', constraint: 'licences' }).best, ['host']);
});

// ------------------------------------------------------------------ scene 6: On-Demand

test('office hours run 45 hours a week and cost about a quarter of 24/7', () => {
  const office = E.onDemand({ schedule: 'office', tests: 'none' });
  const always = E.onDemand({ schedule: 'always', tests: 'none' });
  assert.equal(office.hoursWeek, 45);
  assert.equal(always.hoursWeek, 168);
  close(always.total, always.ref);
  close(office.compute / always.compute, 45 / 168);
});

test('forgetting to stop on Friday runs the instance all weekend', () => {
  assert.equal(E.onDemand({ schedule: 'forgot', tests: 'none' }).hoursWeek, 36 + 72);
});

test('a stopped instance still pays for its EBS volume', () => {
  const office = E.onDemand({ schedule: 'office', tests: 'none' });
  assert.ok(office.ebs > 0);
  close(office.total, office.compute + office.ebs);
});

test('a 40-second run is billed 60 seconds (per-second billing, 60-second minimum)', () => {
  const r = E.onDemand({ schedule: 'office', tests: 'short' });
  assert.equal(r.usedSec, r.runs * 40);
  assert.equal(r.billedSec, r.runs * 60);
});

// ------------------------------------------------------------------ scene 7: commitment

test('without any change, the average published discounts apply', () => {
  const one = E.commitment({ term: 1, event: 'none' });
  const three = E.commitment({ term: 3, event: 'none' });
  const s = (r, id) => r.rows.find(x => x.id === id).saving;
  close(s(one, 'std'), 0.40); close(s(one, 'conv'), 0.31);
  close(s(three, 'std'), 0.60); close(s(three, 'conv'), 0.54);
  close(s(three, 'ec2sp'), s(three, 'std')); close(s(three, 'computesp'), s(three, 'conv'));
});

test('moving to Graviton: Standard RI and EC2 Instance SP stop applying, Convertible and Compute SP follow', () => {
  const r = E.commitment({ term: 3, event: 'graviton' });
  const row = id => r.rows.find(x => x.id === id);
  assert.equal(row('std').covered, false);
  assert.equal(row('ec2sp').covered, false);
  assert.ok(row('std').waste > 0, 'the unused commitment is still paid');
  assert.equal(row('conv').covered, true);
  assert.equal(row('computesp').covered, true);
});

test('moving Region or to Fargate/Lambda: only the Compute Savings Plan follows', () => {
  ['region', 'serverless'].forEach(event => {
    const r = E.commitment({ term: 1, event });
    assert.deepEqual(r.rows.filter(x => x.id !== 'od' && x.covered).map(x => x.id), ['computesp']);
    assert.equal(r.best, 'computesp');
  });
});

// ------------------------------------------------------------------ scene 8: layers

test('no commitment and the batch On-Demand: the bill is the all On-Demand bill', () => {
  const r = E.layers({ commit: 0, term: 1, batch: 'od' });
  close(r.cost, r.ref);
  assert.equal(r.wasted, 0);
});

test('a commitment at or below the floor is never wasted', () => {
  const r = E.layers({ commit: 6, term: 1, batch: 'spot' });
  assert.equal(r.floor, 6);
  assert.equal(r.wasted, 0);
  assert.ok(r.saving > 0);
});

test('committing to the peak wastes money, and on 1 year costs more than On-Demand', () => {
  const r = E.layers({ commit: 20, term: 1, batch: 'spot' });
  assert.ok(r.wasted > 0);
  assert.ok(r.cost > E.layers({ commit: 0, term: 1, batch: 'spot' }).cost);
});

test('the best commitment sits between the floor and the peak, higher for a deeper discount', () => {
  const one = E.layers({ commit: 0, term: 1, batch: 'spot' });
  const three = E.layers({ commit: 0, term: 3, batch: 'spot' });
  assert.ok(one.best.commit >= one.floor && one.best.commit < 22);
  assert.ok(three.best.commit >= one.best.commit);
});

test('the nightly batch on Spot costs less than on On-Demand', () => {
  assert.ok(E.layers({ commit: 6, term: 1, batch: 'spot' }).cost < E.layers({ commit: 6, term: 1, batch: 'od' }).cost);
});

// ------------------------------------------------------------------ scene 9: Spot

test('the interruption notice comes two minutes before the instance stops', () => {
  const r = E.spot({ workload: 'web1', maxPrice: 'none' });
  assert.equal(r.stopAt - r.noticeAt, 2);
  assert.equal(r.reason, 'capacity');
});

test('the Spot price moves gradually: no jump from one minute to the next', () => {
  E.spot({ workload: 'web1', maxPrice: 'none' }).pools.forEach(p => {
    for (let m = 1; m < p.price.length; m++) assert.ok(Math.abs(p.price[m] - p.price[m - 1]) < 0.03);
  });
});

test('a low maximum price adds a reason to be interrupted, earlier', () => {
  const none = E.spot({ workload: 'web1', maxPrice: 'none' });
  const low = E.spot({ workload: 'web1', maxPrice: 'low' });
  assert.equal(low.reason, 'price');
  assert.ok(low.stopAt < none.stopAt);
});

test('a single Spot web server goes down; a diversified fleet keeps at least 75 %', () => {
  assert.ok(E.spot({ workload: 'web1', maxPrice: 'none' }).downtime > 0);
  const fleet = E.spot({ workload: 'fleet', maxPrice: 'none' });
  assert.ok(Math.min.apply(null, fleet.capacity) >= 0.75);
});

test('a batch without checkpoints starts over; with checkpoints it finishes', () => {
  const raw = E.spot({ workload: 'batch', maxPrice: 'none' });
  const ckpt = E.spot({ workload: 'batchCkpt', maxPrice: 'none' });
  assert.equal(raw.lostMinutes, raw.stopAt);
  assert.equal(ckpt.lostMinutes, 0);
  assert.ok(ckpt.finishedAt > 0 && ckpt.finishedAt < E.SPOT.minutes);
  assert.ok(raw.finishedAt === -1 || raw.finishedAt > ckpt.finishedAt);
});

test('Spot stays well below On-Demand', () => {
  ['web1', 'batch', 'batchCkpt', 'fleet'].forEach(w => {
    const r = E.spot({ workload: w, maxPrice: 'none' });
    assert.ok(r.saving > 0.4 && r.saving <= 0.9, `${w}: ${r.saving}`);
  });
});

// ------------------------------------------------------------------ scene 10: tenancy

test('Dedicated Instances pay a $2 per hour fee per Region, whatever the count', () => {
  const r = E.tenancy({ tenancy: 'dedicated', n: 4, licence: 'included' });
  close(r.fee, 2 * 730);
  close(E.tenancy({ tenancy: 'dedicated', n: 96, licence: 'included' }).fee, r.fee);
});

test('a Dedicated Host is billed whole: 96 m7i.large slots, paid even when empty', () => {
  const r = E.tenancy({ tenancy: 'host', n: 24, licence: 'included' });
  assert.equal(r.hosts, 1);
  assert.equal(r.emptySlots, 72);
  assert.equal(E.tenancy({ tenancy: 'host', n: 97, licence: 'included' }).hosts, 2);
});

test('Windows Server licences you own (BYOL) need a Dedicated Host', () => {
  assert.equal(E.tenancy({ tenancy: 'shared', n: 24, licence: 'byol' }).error, 'byol');
  assert.equal(E.tenancy({ tenancy: 'dedicated', n: 24, licence: 'byol' }).error, 'byol');
  assert.equal(E.tenancy({ tenancy: 'host', n: 24, licence: 'byol' }).error, null);
});

test('a full host with your own licences beats licence-included shared tenancy', () => {
  assert.ok(E.tenancy({ tenancy: 'host', n: 96, licence: 'byol' }).ratio < 1);
  assert.ok(E.tenancy({ tenancy: 'host', n: 4, licence: 'byol' }).ratio > 1);
});

// ------------------------------------------------------------------ placement groups

test('spread: never two instances on the same rack, and at most 7 per AZ', () => {
  const r = E.spread({ n: 8, azs: 1, failure: 'rack' });
  const where = r.zones[0].p.where.filter(k => k >= 0);
  assert.equal(new Set(where).size, where.length);
  assert.equal(r.launched, 7);
  assert.equal(r.refused, 1);
  assert.equal(r.lost, 1);
});

test('spread across 3 AZs holds up to 21 instances; an AZ failure takes only that AZ', () => {
  const r = E.spread({ n: 8, azs: 3, failure: 'none' });
  assert.equal(r.capacity, 21);
  assert.equal(r.refused, 0);
  const az = E.spread({ n: 8, azs: 3, failure: 'az' });
  assert.equal(az.lost, 3);
  assert.equal(E.spread({ n: 7, azs: 1, failure: 'az' }).lost, 7);
});

test('cluster: close together, 10 Gbps per flow inside versus 5 outside', () => {
  const c = E.compare({ strategy: 'cluster', azs: 1, failure: 'rack' });
  assert.equal(c.flowGbps, 10);
  assert.equal(E.compare({ strategy: 'spread', azs: 1, failure: 'rack' }).flowGbps, 5);
  assert.ok(c.f.lost.length >= 2, 'a failure nearby hits several instances');
  assert.equal(new Set(c.zones[0].p.where).size, 2, 'two neighbouring racks');
});

test('cluster: a single AZ, even with subnets in 3 AZs; an AZ failure takes everything', () => {
  const c = E.compare({ strategy: 'cluster', azs: 3, failure: 'az' });
  assert.equal(c.zones[0].ids.length, 12);
  assert.equal(c.zones[1].ids.length + c.zones[2].ids.length, 0);
  assert.equal(c.f.lost.length, 12);
  ['none', 'spread', 'partition'].forEach(st => {
    assert.equal(E.compare({ strategy: st, azs: 3, failure: 'az' }).f.lost.length, 4, st);
  });
});

test('cluster: adding instances later can fail with InsufficientInstanceCapacity', () => {
  assert.equal(E.cluster({ n: 8, launch: 'twice', failure: false }).later.error, 'InsufficientInstanceCapacity');
  assert.equal(E.cluster({ n: 8, launch: 'once', failure: false }).later, null);
});

test('side by side: spread stops at 7 in one AZ, partition keeps a rack failure inside one partition', () => {
  const sp = E.compare({ strategy: 'spread', azs: 1, failure: 'rack' });
  assert.equal(sp.launched, 7);
  assert.equal(sp.refused, 5);
  assert.equal(sp.f.lost.length, 1);
  ['1', '3'].forEach(azs => {
    const pa = E.compare({ strategy: 'partition', azs, failure: 'rack' });
    assert.equal(pa.launched, 12);
    assert.ok(pa.f.lost.length >= 2, 'instances of one partition can share a rack');
    assert.equal(pa.partsHit.length, 1, 'a rack belongs to one partition only');
  });
});

test('partition: no rack is shared between two partitions, 7 partitions at most', () => {
  ['1', '3'].forEach(azs => {
    const r = E.partition({ partitions: 7, nodes: 30, replicas: 'aware', azs, failure: 'none' });
    const partsOfRack = {};
    r.reg.rackOf.forEach((k, i) => { const key = `${r.reg.azOf[i]}-${k}`; (partsOfRack[key] = partsOfRack[key] || new Set()).add(r.reg.partOf[i]); });
    Object.values(partsOfRack).forEach(s => assert.equal(s.size, 1));
    assert.ok(Math.max.apply(null, r.reg.partOf) < E.FACTS.partitionMaxPerAz);
  });
});

test('partition-aware copies never lose two copies in one rack failure; random copies can', () => {
  [3, 7].forEach(P => [12, 30].forEach(N => ['1', '3'].forEach(azs => {
    const r = E.partition({ partitions: P, nodes: N, replicas: 'aware', azs, failure: 'rack' });
    assert.equal(r.blocked, 0, `P=${P} N=${N} azs=${azs}`);
    r.blocks.forEach(c => { assert.equal(new Set(c).size, 3); c.forEach(i => assert.ok(i >= 0 && i < N)); });
  })));
  assert.ok(E.partition({ partitions: 3, nodes: 30, replicas: 'random', azs: 1, failure: 'rack' }).blocked > 0);
});

test('across 3 AZs: one copy per AZ survives an AZ failure; the partition number alone does not', () => {
  [3, 7].forEach(P => [12, 30].forEach(N => {
    assert.equal(E.partition({ partitions: P, nodes: N, replicas: 'az', azs: 3, failure: 'az' }).blocked, 0);
    assert.equal(E.partition({ partitions: P, nodes: N, replicas: 'az', azs: 3, failure: 'rack' }).blocked, 0);
  }));
  assert.ok(E.partition({ partitions: 3, nodes: 30, replicas: 'aware', azs: 3, failure: 'az' }).blocked > 0);
  assert.equal(E.partition({ partitions: 3, nodes: 30, replicas: 'random', azs: 1, failure: 'az' }).blocked, 24);
});

test('without a placement group, two instances can share a rack (no guarantee)', () => {
  ['1', '3'].forEach(azs => assert.ok(E.compare({ strategy: 'none', azs, failure: 'rack' }).f.lost.length >= 2));
});

test('scenes replay identically', () => {
  assert.deepEqual(E.spot({ workload: 'fleet', maxPrice: 'low' }), E.spot({ workload: 'fleet', maxPrice: 'low' }));
  assert.deepEqual(E.partition({ partitions: 3, nodes: 30, replicas: 'random', azs: 3, failure: 'az' }),
    E.partition({ partitions: 3, nodes: 30, replicas: 'random', azs: 3, failure: 'az' }));
});
