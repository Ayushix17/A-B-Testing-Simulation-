/**
 * Phase 3 — Unit Tests
 * Run with: node hypothesis.test.js
 */

const { testOneTrial, runExperimentTest, sequentialTest, multipleTestingCorrection, requiredSampleSize } = require('./phase3/hypothesis');

let pass = 0, fail = 0;
function assert(label, cond, extra='') {
  if (cond) { console.log(`  ✓  ${label}`); pass++; }
  else { console.error(`  ✗  ${label}  ${extra}`); fail++; }
}
function near(a, b, tol=0.01) { return Math.abs(a-b) < tol; }

const BASE = { crA:0.10, crB:0.13, nA:2000, nB:2000, noise:0, biasPct:0, noveltyPct:0, nSim:1000, alpha:0.05, tail:'two' };

// ── testOneTrial ─────────────────────────────────────────────────────────────
console.log('\n[testOneTrial]');
{
  const r = testOneTrial({ obsA:0.10, obsB:0.13 }, 2000, 2000, 0.05, 'two');
  assert('Has z', typeof r.z === 'number');
  assert('Has pVal', r.pVal >= 0 && r.pVal <= 1);
  assert('Has significant (boolean)', typeof r.significant === 'boolean');
  assert('Has rejectionRegion', r.rejectionRegion !== undefined);
  assert('effectDirection positive when B>A', r.effectDirection === 'positive');
  assert('effectDirection negative when B<A', testOneTrial({obsA:0.13,obsB:0.10},2000,2000).effectDirection === 'negative');
  assert('effectDirection none when equal', testOneTrial({obsA:0.10,obsB:0.10},2000,2000).effectDirection === 'none');

  // Two-tailed rejection region symmetric
  const rr = r.rejectionRegion;
  assert('Two-tail RR is symmetric', near(Math.abs(rr.lower), Math.abs(rr.upper)));

  // One-tailed right — lower is null
  const r1 = testOneTrial({obsA:0.10,obsB:0.13},2000,2000,0.05,'right');
  assert('One-tail right: lower is null', r1.rejectionRegion.lower === null);

  // Large effect → significant
  const big = testOneTrial({obsA:0.10,obsB:0.25},5000,5000,0.05,'two');
  assert('Large effect is significant', big.significant);
  assert('p near 0 for large effect', big.pVal < 0.0001);

  // No effect → not significant
  const none = testOneTrial({obsA:0.10,obsB:0.10},2000,2000,0.05,'two');
  assert('No effect: z = 0', none.z === 0);
  assert('No effect: p = 1 (two-tailed)', near(none.pVal, 1.0));
}

// ── runExperimentTest ────────────────────────────────────────────────────────
console.log('\n[runExperimentTest]');
{
  const r = runExperimentTest(BASE);
  assert('Has canonical', r.canonical && typeof r.canonical.z === 'number');
  assert('Has ciA lower/upper', 'lower' in r.ciA && 'upper' in r.ciA);
  assert('Has ciB lower/upper', 'lower' in r.ciB && 'upper' in r.ciB);
  assert('Has ciDiff', 'lower' in r.ciDiff && 'containsZero' in r.ciDiff);
  assert('pValues array (length 1000)', r.pValues.length === BASE.nSim);
  assert('zStats array (length 1000)', r.zStats.length === BASE.nSim);
  assert('empiricalPower in [0,1]', r.empiricalPower >= 0 && r.empiricalPower <= 1);
  assert(`empiricalPower > 0.7 for 3pp lift (got ${r.empiricalPower.toFixed(3)})`, r.empiricalPower > 0.7);
  assert('theoretPower in [0,1]', r.theoretPower >= 0 && r.theoretPower <= 1);
  assert('typeIIRate = 1 - empiricalPower', near(r.typeIIRate, 1 - r.empiricalPower, 1e-9));
  assert('absoluteLift ≈ 0.03', near(r.absoluteLift, 0.03, 0.01));
  assert('relativeLift ≈ 0.30', near(r.relativeLift, 0.30, 0.05));
  assert('cohensH is a number', typeof r.cohensH === 'number');
  assert('mde > 0', r.mde > 0);
  assert('simOut attached', r.simOut && r.simOut.trials);

  // Under null → typeIRate ≈ alpha
  const nullR = runExperimentTest({...BASE, crB:0.10});
  assert(`Null typeIRate ≈ alpha (got ${nullR.empiricalPower.toFixed(3)})`, near(nullR.empiricalPower, 0.05, 0.03));

  // Large effect → power near 1
  const bigR = runExperimentTest({...BASE, crB:0.20, nSim:500});
  assert('Large effect: empiricalPower near 1', bigR.empiricalPower > 0.95);
}

// ── sequentialTest ───────────────────────────────────────────────────────────
console.log('\n[sequentialTest]');
{
  const checkpoints = [200, 500, 1000, 2000];
  const seq = sequentialTest({...BASE, crB:0.13}, checkpoints);
  assert(`Returns ${checkpoints.length} checkpoints`, seq.length === checkpoints.length);
  assert('Each has trialsSoFar', seq.every(r => 'trialsSoFar' in r));
  assert('Each has pVal in [0,1]', seq.every(r => r.pVal >= 0 && r.pVal <= 1));
  assert('Each has significant (boolean)', seq.every(r => typeof r.significant === 'boolean'));
  assert('trialsSoFar matches checkpoints', seq.every((r,i) => r.trialsSoFar === checkpoints[i]));
  assert('cumulativePower grows with n', seq[seq.length-1].cumulativePower >= seq[0].cumulativePower);

  // Under null, peeking inflates false positives: run 200 experiments and track if ANY peek is sig
  let anyFalsePos = 0;
  for (let i = 0; i < 200; i++) {
    const s = sequentialTest({...BASE, crB:0.10}, [500, 1000, 2000]);
    if (s.some(r => r.significant)) anyFalsePos++;
  }
  // With 3 peeks at alpha=0.05, inflation expected ~14% vs 5%
  assert(`Peeking inflates FPR above alpha (got ${(anyFalsePos/200).toFixed(3)})`, anyFalsePos/200 > 0.05);
}

// ── multipleTestingCorrection ─────────────────────────────────────────────────
console.log('\n[multipleTestingCorrection]');
{
  const pVals = [0.01, 0.04, 0.08, 0.20, 0.45];
  const r = multipleTestingCorrection(pVals, 0.05);
  assert('Returns original', r.original === pVals);
  assert('Bonferroni length matches', r.bonferroni.length === pVals.length);
  assert('BH length matches', r.bh.length === pVals.length);
  assert('Bonferroni >= original', r.bonferroni.every((p,i) => p >= pVals[i]));
  assert('BH >= original', r.bh.every((p,i) => p >= pVals[i] - 1e-10));
  assert('Bonferroni: first p×5 = 0.05', near(r.bonferroni[0], pVals[0]*5, 0.001));
  assert('BH sig count ≤ original sig count', r.inflationBH <= r.inflationOriginal);
  assert('Bonferroni sig count ≤ BH sig count', r.inflationBonferroni <= r.inflationBH);

  // All pValues identical — should have consistent corrections
  const uniform = multipleTestingCorrection([0.01,0.01,0.01], 0.05);
  assert('Uniform p: BH <= Bonferroni (less conservative)', uniform.bh[0] <= uniform.bonferroni[0]);

  // Single p-value: no correction needed
  const single = multipleTestingCorrection([0.03], 0.05);
  assert('Single pValue: Bonferroni = original', near(single.bonferroni[0], 0.03));
}

// ── requiredSampleSize ────────────────────────────────────────────────────────
console.log('\n[requiredSampleSize]');
{
  const n = requiredSampleSize(0.10, 0.02, 0.05, 0.8, 'two');
  assert('Returns positive integer', Number.isInteger(n) && n > 0);
  assert(`n reasonable for 2pp MDE at CR=10% (got ${n})`, n > 2000 && n < 30000);

  // Larger MDE → smaller n
  const nBig   = requiredSampleSize(0.10, 0.05, 0.05, 0.8);
  const nSmall = requiredSampleSize(0.10, 0.01, 0.05, 0.8);
  assert('Larger MDE needs fewer users', nBig < nSmall);

  // Higher power → more users
  const n80 = requiredSampleSize(0.10, 0.02, 0.05, 0.80);
  const n90 = requiredSampleSize(0.10, 0.02, 0.05, 0.90);
  assert('Higher power target needs more users', n90 > n80);

  // Tighter alpha → more users
  const n05 = requiredSampleSize(0.10, 0.02, 0.05, 0.8);
  const n01 = requiredSampleSize(0.10, 0.02, 0.01, 0.8);
  assert('Tighter alpha needs more users', n01 > n05);

  // Verify round-trip: n returned should actually yield ≥ target power
  const crA = 0.10, mdeVal = 0.02;
  const nCalc = requiredSampleSize(crA, mdeVal, 0.05, 0.8);
  const { theoreticalPower } = require('./phase1/stats');
  const achievedPow = theoreticalPower(crA, crA+mdeVal, nCalc, nCalc, 0.05, 'two');
  assert(`Round-trip: achieved power ≥ 0.80 (got ${achievedPow.toFixed(3)})`, achievedPow >= 0.79);
}

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${pass} passed, ${fail} failed`);
if (fail === 0) console.log('All Phase 3 tests pass. Ready for Phase 4.\n');
else console.error(`${fail} test(s) FAILED\n`);
process.exit(fail > 0 ? 1 : 0);
