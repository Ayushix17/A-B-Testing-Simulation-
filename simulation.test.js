/**
 * Phase 2 — Unit Tests
 * Run with: node simulation.test.js
 */

const { runTrial, runSimulation, applyTests, computeSummary, runFullExperiment } = require('./phase2/simulation');

let pass = 0, fail = 0;

function assert(label, condition, extra = '') {
  if (condition) { console.log(`  ✓  ${label}`); pass++; }
  else { console.error(`  ✗  ${label}  ${extra}`); fail++; }
}
function near(a, b, tol = 0.01) { return Math.abs(a - b) < tol; }

const BASE = { crA: 0.10, crB: 0.13, nA: 2000, nB: 2000, noise: 0, biasPct: 0, noveltyPct: 0, nSim: 1000, alpha: 0.05, tail: 'two' };

// ── runTrial ─────────────────────────────────────────────────────────────────
console.log('\n[runTrial]');
{
  const t = runTrial(BASE);
  assert('Returns obsA and obsB', 'obsA' in t && 'obsB' in t);
  assert('obsA in (0,1)', t.obsA > 0 && t.obsA < 1);
  assert('obsB in (0,1)', t.obsB > 0 && t.obsB < 1);

  // Check means converge to true rates over many trials
  let sumA = 0, sumB = 0;
  for (let i = 0; i < 5000; i++) { const r = runTrial(BASE); sumA += r.obsA; sumB += r.obsB; }
  assert(`Mean obsA ≈ crA=0.10 (got ${(sumA/5000).toFixed(4)})`, near(sumA/5000, 0.10, 0.005));
  assert(`Mean obsB ≈ crB=0.13 (got ${(sumB/5000).toFixed(4)})`, near(sumB/5000, 0.13, 0.005));

  // Novelty decay: effective crB should be reduced
  let sumBN = 0;
  for (let i = 0; i < 5000; i++) sumBN += runTrial({...BASE, noveltyPct: 0.4}).obsB;
  assert('Novelty decay reduces obsB', sumBN/5000 < 0.13);

  // Bias inflates obsB
  let sumBBias = 0;
  for (let i = 0; i < 5000; i++) sumBBias += runTrial({...BASE, biasPct: 10}).obsB;
  assert('Selection bias inflates obsB', sumBBias/5000 > 0.13);
}

// ── runSimulation ────────────────────────────────────────────────────────────
console.log('\n[runSimulation]');
{
  const sim = runSimulation(BASE);
  assert('Returns trials array', Array.isArray(sim.trials));
  assert(`trials.length = nSim (${sim.trials.length})`, sim.trials.length === BASE.nSim);
  assert('Each trial has obsA, obsB', sim.trials.every(t => 'obsA' in t && 'obsB' in t));
  assert(`meanObsA ≈ 0.10 (got ${sim.meanObsA.toFixed(4)})`, near(sim.meanObsA, 0.10, 0.008));
  assert(`meanObsB ≈ 0.13 (got ${sim.meanObsB.toFixed(4)})`, near(sim.meanObsB, 0.13, 0.008));
  assert('stdObsA > 0', sim.stdObsA > 0);
  assert('stdObsB > 0', sim.stdObsB > 0);
  // SE of proportion = sqrt(p*(1-p)/n) ≈ sqrt(0.10*0.90/2000) ≈ 0.00671
  assert(`stdObsA ≈ 0.0067 (got ${sim.stdObsA.toFixed(4)})`, near(sim.stdObsA, 0.0067, 0.003));
  assert('config is attached', sim.config === BASE);
}

// ── applyTests ───────────────────────────────────────────────────────────────
console.log('\n[applyTests]');
{
  const sim = runSimulation(BASE);
  const out = applyTests(sim, 0.05, 'two');
  assert('results array length matches trials', out.results.length === BASE.nSim);
  assert('pValues array length matches', out.pValues.length === BASE.nSim);
  assert('zStats array length matches', out.zStats.length === BASE.nSim);
  assert('All pValues in [0,1]', out.pValues.every(p => p >= 0 && p <= 1));
  assert('sigRate in [0,1]', out.sigRate >= 0 && out.sigRate <= 1);

  // 3pp lift at n=2000 should give high power (>0.7)
  assert(`sigRate (empirical power) > 0.7 (got ${out.sigRate.toFixed(3)})`, out.sigRate > 0.7);

  // Under null (crA = crB), sigRate should be ≈ alpha (false positive rate)
  const nullSim = runSimulation({ ...BASE, crB: 0.10 });
  const nullOut = applyTests(nullSim, 0.05, 'two');
  assert(`Null sigRate ≈ alpha=0.05 (got ${nullOut.sigRate.toFixed(3)})`, near(nullOut.sigRate, 0.05, 0.03));

  // One-tailed test should be more powerful for correctly specified direction
  const rightOut = applyTests(sim, 0.05, 'right');
  assert('One-tailed right has ≥ power of two-tailed', rightOut.sigRate >= out.sigRate - 0.01);
}

// ── computeSummary ────────────────────────────────────────────────────────────
console.log('\n[computeSummary]');
{
  const sim = runSimulation(BASE);
  const tst = applyTests(sim, 0.05, 'two');
  const s   = computeSummary(sim, tst);
  assert('oA present', typeof s.oA === 'number');
  assert('oB present', typeof s.oB === 'number');
  assert('absoluteLift = oB - oA', near(s.absoluteLift, s.oB - s.oA, 1e-10));
  assert('relativeLift = lift / crA', near(s.relativeLift, (s.oB - s.oA) / BASE.crA, 0.01));
  assert('z is a number', typeof s.z === 'number');
  assert('pVal in [0,1]', s.pVal >= 0 && s.pVal <= 1);
  assert('significant is boolean', typeof s.significant === 'boolean');
  assert('ciA has lower/upper', 'lower' in s.ciA && 'upper' in s.ciA);
  assert('ciB has lower/upper', 'lower' in s.ciB && 'upper' in s.ciB);
  assert('ciDiff has lower/upper/containsZero', 'lower' in s.ciDiff && 'containsZero' in s.ciDiff);
  assert('theoreticalPower in [0,1]', s.theoreticalPower >= 0 && s.theoreticalPower <= 1);
  assert('empiricalPower = sigRate', s.empiricalPower === tst.sigRate);
  assert('mde > 0', s.mde > 0);
}

// ── runFullExperiment ────────────────────────────────────────────────────────
console.log('\n[runFullExperiment]');
{
  const r = runFullExperiment(BASE);
  assert('Has simOutput', r.simOutput && r.simOutput.trials);
  assert('Has testOutput', r.testOutput && r.testOutput.pValues);
  assert('Has summary', r.summary && 'significant' in r.summary);
  assert('Summary significant for 3pp lift at n=2000', r.summary.significant || r.summary.pVal < 0.1);

  // Large effect → always significant
  const big = runFullExperiment({ ...BASE, crB: 0.25, nSim: 500 });
  assert('Large effect is significant', big.summary.significant);
  assert('Large effect power near 1', big.summary.theoreticalPower > 0.99);

  // Tiny effect → usually not significant at n=2000
  const tiny = runFullExperiment({ ...BASE, crB: 0.1005, nSim: 500 });
  assert('Tiny effect power is low', tiny.summary.theoreticalPower < 0.1);
}

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${pass} passed, ${fail} failed`);
if (fail === 0) console.log('All Phase 2 tests pass. Ready for Phase 3.\n');
else console.error(`${fail} test(s) FAILED\n`);
process.exit(fail > 0 ? 1 : 0);
