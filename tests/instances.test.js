'use strict';
// Run from quick-demo-ec2-visuals/:  node --test
// Chapter 1 (choosing an instance). Facts checked in the AWS documentation on 2026-12-13.
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../assets/instances.js');

const kinds = d => d.parts.map(p => `${p.text}:${p.kind}`).join(' ');

// ------------------------------------------------------------------ scene 1: decode

test('c7gn.xlarge, the AWS example: series c, generation 7, options g and n, size xlarge', () => {
  const d = I.decode('c7gn.xlarge');
  assert.ok(d.ok);
  assert.equal(kinds(d), 'c:series 7:gen g:proc n:option xlarge:size');
  assert.equal(d.cat, 'compute');
  assert.equal(d.arch, 'arm64');
  assert.deepEqual([d.spec.vcpu, d.spec.mem], [4, 8]);
});

test('the processor letter: i Intel and a AMD are x86_64, g Graviton is arm64', () => {
  assert.equal(I.decode('m7i.large').arch, 'x86_64');
  assert.equal(I.decode('m7a.large').arch, 'x86_64');
  assert.equal(I.decode('m7g.large').arch, 'arm64');
});

test('longest series first: inf2 is Inf, im4gn is Im, is4gen is Is with g, e and n', () => {
  assert.equal(I.decode('inf2.xlarge').series, 'inf');
  assert.equal(I.decode('im4gn.large').series, 'im');
  const d = I.decode('is4gen.medium');
  assert.equal(kinds(d), 'is:series 4:gen g:proc e:option n:option medium:size');
});

test('special names: u-6tb1, u7i-12tb, mac2-m2pro, -flex, metal-24xl, p6-b200', () => {
  assert.equal(kinds(I.decode('u-6tb1.112xlarge')), 'u:series -6tb:option 1:gen 112xlarge:size');
  assert.equal(kinds(I.decode('u7i-12tb.224xlarge')), 'u:series 7:gen i:proc -12tb:option 224xlarge:size');
  assert.equal(I.decode('mac2-m2pro.metal').arch, 'arm64');
  assert.ok(I.decode('m7i-flex.large').flex);
  assert.ok(I.decode('m7i.metal-24xl').metal);
  assert.equal(I.decode('p6-b200.48xlarge').cat, 'accelerated');
});

test('Nxlarge is 4 x N vCPU in C, M and R, with 2, 4 and 8 GiB per vCPU', () => {
  assert.deepEqual(I.decode('m7i.12xlarge').spec, { vcpu: 48, mem: 192, cpu: 'Intel Xeon Sapphire Rapids', cores: undefined, tpc: undefined, accel: undefined });
  const r = I.decode('r7iz.2xlarge');
  assert.equal(r.specFrom, 'rule');
  assert.deepEqual(r.spec, { vcpu: 8, mem: 64 });
  assert.deepEqual(I.decode('c6i.8xlarge').spec, { vcpu: 32, mem: 64 });
});

test('the table wins over the rule, and the rule stays out of families it does not fit', () => {
  assert.equal(I.decode('m7i.large').specFrom, 'table');
  assert.equal(I.decode('x2iedn.xlarge').spec.mem, 128);
  assert.equal(I.decode('d3en.xlarge').spec, null); // D: no rule
  assert.equal(I.decode('m4.large').spec, null); // before generation 5: no rule
  assert.ok(I.decode('m4.large').previous);
  assert.ok(!I.decode('t3.micro').previous);
});

test('bad names say why', () => {
  assert.equal(I.decode('').reason, 'empty');
  assert.equal(I.decode('m7i').reason, 'dot');
  assert.equal(I.decode('foo.large').reason, 'series');
  assert.equal(I.decode('m7i.huge').reason, 'size');
  assert.equal(I.decode('m7i.large; rm').reason, 'chars');
});

test('an unknown letter is shown, flagged, and computes nothing', () => {
  const d = I.decode('u7inh-32tb.480xlarge');
  assert.ok(d.ok);
  assert.deepEqual(d.warnings, ['letter']);
  assert.equal(d.spec, null);
});

// ------------------------------------------------------------------ scene 2: families

test('the cache fits R with the least idle; C needs 32 vCPU for 48 GiB', () => {
  const f = I.fit('cache');
  const byFam = Object.fromEntries(f.rows.map(r => [r.family, r]));
  assert.equal(byFam.r.type, 'r7i.2xlarge');
  assert.ok(byFam.r.lean);
  assert.equal(byFam.c.type, 'c7i.8xlarge');
  assert.equal(byFam.c.idleVcpu, 28);
});

test('encoding fits C, the website fits M exactly', () => {
  assert.ok(I.fit('encode').rows.find(r => r.family === 'c').lean);
  const m = I.fit('web').rows.find(r => r.family === 'm');
  assert.ok(m.lean);
  assert.equal(m.idleVcpu + m.idleMem, 0);
});

test('2 TiB in memory fits no C, M or R size', () => {
  const f = I.fit('analytics');
  assert.ok(f.rows.every(r => !r.fits));
  assert.equal(f.cat, 'memory');
});

test('every workload names a category and a real-looking type', () => {
  Object.keys(I.WORKLOADS).forEach(k => {
    const f = I.fit(k);
    assert.ok(I.CATEGORIES[f.cat], k);
    assert.ok(I.decode(f.w.pick).ok, f.w.pick);
    assert.equal(I.decode(f.w.pick).cat === f.cat || f.cat === 'general', true, `${k}: ${f.w.pick}`);
  });
});

// ------------------------------------------------------------------ scene 3: processors

test('Graviton with an x86_64 AMI is refused, with an arm64 AMI it launches', () => {
  assert.equal(I.processor({ gen: '7', proc: 'g', ami: 'x86_64' }).launch, 'arch');
  assert.equal(I.processor({ gen: '7', proc: 'g', ami: 'arm64' }).launch, 'ok');
  assert.equal(I.processor({ gen: '7', proc: 'g', ami: 'windows' }).launch, 'windows');
  assert.equal(I.processor({ gen: '7', proc: 'i', ami: 'windows' }).launch, 'ok');
});

test('generation 5 Intel has no letter; no Graviton before generation 6; generation 9 is Graviton only', () => {
  assert.equal(I.processor({ gen: '5', proc: 'i', ami: 'x86_64' }).name, 'm5.large');
  assert.equal(I.processor({ gen: '5', proc: 'g', ami: 'arm64' }).launch, 'missing');
  assert.equal(I.processor({ gen: '9', proc: 'i', ami: 'x86_64' }).launch, 'missing');
  assert.equal(I.processor({ gen: '9', proc: 'g', ami: 'arm64' }).spec.cpu, 'AWS Graviton5');
});

test('same size, same vCPU and memory; Intel 1 core x 2 threads, Graviton and m7a 2 cores x 1 thread', () => {
  const cols = I.processor({ gen: '7', proc: 'i', ami: 'x86_64' }).columns;
  cols.forEach(c => assert.deepEqual([c.spec.vcpu, c.spec.mem], [2, 8]));
  assert.deepEqual(cols.map(c => [c.spec.cores, c.spec.tpc]), [[1, 2], [2, 1], [2, 1]]);
});

// ------------------------------------------------------------------ scene 4: credits

const day = o => I.credits(Object.assign({ size: 't3.micro', mode: 'unlimited', load: 'lunch', start: 'full' }, o));

test('the credit table: t3.micro earns 12 an hour (10 %), capped at 24 hours (288)', () => {
  assert.deepEqual(I.T3['t3.micro'], { vcpu: 2, mem: 1, perHour: 12, max: 288, base: 0.10 });
  Object.values(I.T3).forEach(t => {
    assert.equal(t.max, t.perHour * 24);
    assert.ok(Math.abs(t.perHour / t.vcpu / 60 - t.base) < 1e-9); // baseline = credits per vCPU per minute
  });
});

test('a calm day never throttles and never spends surplus', () => {
  ['standard', 'unlimited'].forEach(mode => {
    const r = day({ mode, load: 'calm' });
    assert.equal(r.throttledMin, 0);
    assert.equal(r.surplusEnd, 0);
    assert.equal(r.balanceEnd, 288);
  });
});

test('standard: the lunch rush empties a t3.micro and it falls back to the baseline', () => {
  const r = day({ mode: 'standard' });
  assert.ok(r.throttledMin > 0);
  r.got.forEach((g, i) => assert.ok(g >= Math.min(r.demand[i], r.baseline) - 1e-9));
  assert.equal(day({ mode: 'standard', size: 't3.small' }).throttledMin, 0);
});

test('unlimited: never throttled; the rush leaves surplus, paid down later by earnings', () => {
  const r = day({});
  assert.equal(r.throttledMin, 0);
  assert.deepEqual(r.got, r.demand);
  const peak = Math.max(...r.sur);
  assert.ok(peak > r.surplusEnd && r.surplusEnd > 0);
  assert.equal(r.charged, 0);
});

test('unlimited, busy all day above the baseline: surplus beyond 24 hours of earnings is charged', () => {
  const r = day({ load: 'busy', start: 'empty' });
  assert.ok(r.aboveBaseline);
  assert.ok(r.charged > 0);
  // Charged at the end of the hour: at each hour's end, the surplus owed is back under the cap.
  r.sur.forEach((v, i) => { if ((i + 1) % 4 === 0) assert.ok(v <= r.t.max + 1e-9); });
});

test('an empty balance (T3 has no launch credits) throttles earlier in standard', () => {
  assert.ok(day({ mode: 'standard', start: 'empty' }).throttledMin > day({ mode: 'standard' }).throttledMin);
});
