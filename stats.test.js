/**
 * Phase 1 — Unit Tests
 * Run with: node stats.test.js
 * All tests should PASS. If any fail, the math kernel is broken.
 */

const {
  normalCDF, normalInv, randn,
  sampleProportion, pooledSE, zStat,
  pValue, proportionCI, differenceCI,
  theoreticalPower, minimumDetectableEffect,
} = require('./phase1/stats');

let pass = 0, fail = 0;

function assert(label, condition, extra = '') {
  if (condition) {
    console.log(`  ✓  ${label}`);
    pass++;
  } else {
    console.error(`  ✗  ${label}  ${extra}`);
    fail++;
  }
}

function near(a, b, tol = 1e-4) {
  return Math.abs(a - b) < tol;
}

// ── normalCDF ────────────────────────────────────────────────────────────────
console.log('\n[normalCDF]');
assert('P(Z ≤ 0) = 0.5',            near(normalCDF(0),    0.5));
assert('P(Z ≤ 1.96) ≈ 0.975',       near(normalCDF(1.96), 0.975, 0.001));
assert('P(Z ≤ -1.96) ≈ 0.025',      near(normalCDF(-1.96),0.025, 0.001));
assert('P(Z ≤ 1.645) ≈ 0.95',       near(normalCDF(1.645),0.95,  0.001));
assert('P(Z ≤ 3.0) ≈ 0.9987',       near(normalCDF(3.0),  0.9987,0.001));
assert('P(Z ≤ -∞) ≈ 0',             normalCDF(-10) < 1e-10);
assert('Symmetry: CDF(z)+CDF(-z)=1',near(normalCDF(2.5) + normalCDF(-2.5), 1));

// ── normalInv ───────────────────────────────────────────────────────────────
console.log('\n[normalInv]');
assert('normalInv(0.5) = 0',         near(normalInv(0.5),    0));
assert('normalInv(0.975) ≈ 1.96',    near(normalInv(0.975),  1.96,  0.01));
assert('normalInv(0.025) ≈ -1.96',   near(normalInv(0.025), -1.96,  0.01));
assert('normalInv(0.95) ≈ 1.645',    near(normalInv(0.95),   1.645, 0.01));
assert('normalInv(0.8) ≈ 0.842',     near(normalInv(0.8),    0.842, 0.01));
assert('Round-trip: inv(CDF(2)) ≈ 2',near(normalInv(normalCDF(2)), 2));
assert('Round-trip: inv(CDF(-1.5))', near(normalInv(normalCDF(-1.5)), -1.5));

// ── randn ────────────────────────────────────────────────────────────────────
console.log('\n[randn — Monte Carlo convergence]');
{
  const N = 50000;
  let sum = 0, sumSq = 0;
  for (let i = 0; i < N; i++) { const x = randn(); sum += x; sumSq += x * x; }
  const mean = sum / N;
  const variance = sumSq / N - mean * mean;
  assert(`Mean ≈ 0 (got ${mean.toFixed(4)})`,        Math.abs(mean) < 0.02);
  assert(`Variance ≈ 1 (got ${variance.toFixed(4)})`, Math.abs(variance - 1) < 0.02);
}

// ── sampleProportion ────────────────────────────────────────────────────────
console.log('\n[sampleProportion]');
{
  const N = 20000;
  let sum = 0;
  for (let i = 0; i < N; i++) sum += sampleProportion(0.1, 2000);
  const mean = sum / N;
  assert(`Mean ≈ true p=0.1 (got ${mean.toFixed(4)})`, Math.abs(mean - 0.1) < 0.003);
  assert('Output in (0, 1)', sampleProportion(0.5, 100) > 0 && sampleProportion(0.5, 100) < 1);
}

// ── pooledSE ─────────────────────────────────────────────────────────────────
console.log('\n[pooledSE]');
{
  const se = pooledSE(0.1, 0.12, 1000, 1000);
  // p_pool = 0.11, SE = sqrt(0.11*0.89*(1/1000+1/1000)) = sqrt(0.000196) ≈ 0.01399
  assert(`Correct pooled SE (got ${se.toFixed(5)})`, near(se, 0.01399, 0.0005));
}

// ── zStat ────────────────────────────────────────────────────────────────────
console.log('\n[zStat]');
{
  const z = zStat(0.1, 0.12, 1000, 1000);
  assert(`z positive when pB > pA (got ${z.toFixed(3)})`, z > 0);
  assert(`z ≈ 1.43 (got ${z.toFixed(3)})`, near(z, 1.43, 0.05));
  assert('z = 0 when pA === pB', zStat(0.1, 0.1, 1000, 1000) === 0);
}

// ── pValue ──────────────────────────────────────────────────────────────────
console.log('\n[pValue]');
assert('Two-tailed p for z=1.96 ≈ 0.05',   near(pValue(1.96, 'two'),   0.05,  0.001));
assert('One-tail right p for z=1.645 ≈ 0.05', near(pValue(1.645,'right'),0.05,0.002));
assert('One-tail left p for z=-1.645 ≈ 0.05', near(pValue(-1.645,'left'),0.05,0.002));
assert('p = 1 when z = 0 (two-tailed)',     near(pValue(0, 'two'),      1.0,   0.001));
assert('p < 0.001 for z = 3.5',            pValue(3.5, 'two') < 0.001);

// ── proportionCI ────────────────────────────────────────────────────────────
console.log('\n[proportionCI]');
{
  const ci = proportionCI(0.1, 1000, 0.05);
  // SE = sqrt(0.1*0.9/1000) = 0.00949, zStar=1.96, margin=0.0186
  assert(`Lower ≈ 0.0814 (got ${ci.lower.toFixed(4)})`, near(ci.lower, 0.0814, 0.002));
  assert(`Upper ≈ 0.1186 (got ${ci.upper.toFixed(4)})`, near(ci.upper, 0.1186, 0.002));
  assert('Estimate preserved', ci.estimate === 0.1);
  assert('Lower < estimate < upper', ci.lower < ci.estimate && ci.estimate < ci.upper);
}

// ── differenceCI ────────────────────────────────────────────────────────────
console.log('\n[differenceCI]');
{
  const ci = differenceCI(0.1, 0.12, 1000, 1000, 0.05);
  assert(`Difference = 0.02 (got ${ci.difference.toFixed(4)})`, near(ci.difference, 0.02));
  assert('Lower < difference < upper', ci.lower < ci.difference && ci.difference < ci.upper);
  // With small difference and n=1000, CI likely contains zero
  // p=0.1→0.12 is marginal at n=1000
  const bigCI = differenceCI(0.1, 0.2, 5000, 5000, 0.05);
  assert('Large effect CI excludes zero', !bigCI.containsZero);
  const smallCI = differenceCI(0.1, 0.101, 500, 500, 0.05);
  assert('Tiny effect CI contains zero', smallCI.containsZero);
}

// ── theoreticalPower ─────────────────────────────────────────────────────────
console.log('\n[theoreticalPower]');
{
  const p = theoreticalPower(0.1, 0.15, 2000, 2000, 0.05, 'two');
  assert(`Power for 5pp lift, n=2000 is in [0.7,1] (got ${p.toFixed(3)})`, p > 0.7 && p <= 1);
  const pLow = theoreticalPower(0.1, 0.101, 500, 500, 0.05, 'two');
  assert(`Power for 0.1pp lift, n=500 is low (got ${pLow.toFixed(3)})`, pLow < 0.1);
  const pPerfect = theoreticalPower(0.1, 0.5, 1000, 1000, 0.05, 'two');
  assert(`Power for huge effect ≈ 1 (got ${pPerfect.toFixed(3)})`, pPerfect > 0.99);
}

// ── minimumDetectableEffect ──────────────────────────────────────────────────
console.log('\n[minimumDetectableEffect]');
{
  const mde = minimumDetectableEffect(0.1, 2000, 2000, 0.05, 0.8, 'two');
  assert(`MDE for n=2000 is small (got ${(mde*100).toFixed(3)}pp)`, mde < 0.05 && mde > 0);
  const mdeLarge = minimumDetectableEffect(0.1, 100, 100, 0.05, 0.8, 'two');
  assert(`MDE for n=100 is large (got ${(mdeLarge*100).toFixed(2)}pp)`, mdeLarge > mde);
}

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${pass} passed, ${fail} failed`);
if (fail === 0) console.log('All Phase 1 tests pass. Kernel is correct.\n');
else console.error(`${fail} test(s) FAILED — do not proceed to Phase 2.\n`);
process.exit(fail > 0 ? 1 : 0);
