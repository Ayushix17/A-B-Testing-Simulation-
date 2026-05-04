/**
 * Phase 3 — Hypothesis Testing Layer
 * Sits between Phase 2 (simulation) and Phase 5 (assumptions).
 * Takes raw trial output → structured test decisions.
 * Depends on: Phase 1 (stats.js), Phase 2 (simulation.js)
 */

const stats = require('../phase1/stats');
const sim   = require('../phase2/simulation');

// ─── 1. SINGLE TRIAL DECISION ───────────────────────────────────────────────
// Given one pair of observed proportions, run the full z-test and return
// a rich decision object. Used by runExperimentTest internally.
//
// Returns:
//   z, pVal, significant, tail, alpha,
//   rejectionRegion: { lower, upper } — the critical z-values
//   effectDirection: 'positive' | 'negative' | 'none'
//
function testOneTrial({ obsA, obsB }, nA, nB, alpha = 0.05, tail = 'two') {
  const z    = stats.zStat(obsA, obsB, nA, nB);
  const pVal = stats.pValue(z, tail);

  const zCrit = tail === 'two'
    ? stats.normalInv(1 - alpha / 2)
    : stats.normalInv(1 - alpha);

  const significant = pVal < alpha;

  return {
    obsA, obsB,
    z, pVal, alpha, tail, significant,
    rejectionRegion: tail === 'two'
      ? { lower: -zCrit, upper: zCrit }
      : tail === 'right' ? { lower: null, upper: zCrit }
      :                    { lower: -zCrit, upper: null },
    effectDirection: obsB > obsA ? 'positive' : obsB < obsA ? 'negative' : 'none',
  };
}

// ─── 2. FULL EXPERIMENT TEST ─────────────────────────────────────────────────
// Runs the complete experiment: simulate → test → aggregate.
// This is the primary entry point for Phase 3.
//
// Returns everything Phase 6 needs to render Results tab:
//   canonical      — single representative test result (using mean obs values)
//   trialResults   — per-trial { z, pVal, significant }
//   pValues        — array of all p-values
//   zStats         — array of all z-statistics
//   empiricalPower — fraction of trials that rejected H₀
//   typeIRate      — false positive rate (should ≈ alpha under H₀)
//   typeIIRate     — false negative rate (1 - empirical power)
//   effectSize     — Cohen's h for proportion difference
//
function runExperimentTest(config) {
  const { alpha = 0.05, tail = 'two' } = config;
  const { nA, nB } = config;

  // Run simulation (Phase 2)
  const simOut  = sim.runSimulation(config);
  const testOut = sim.applyTests(simOut, alpha, tail);

  // Canonical result — uses mean observed values across all trials
  const canonical = testOneTrial(
    { obsA: simOut.meanObsA, obsB: simOut.meanObsB },
    nA, nB, alpha, tail
  );

  // Effect size — Cohen's h: 2*arcsin(√p)
  const cohensH = 2 * Math.asin(Math.sqrt(simOut.meanObsB)) -
                  2 * Math.asin(Math.sqrt(simOut.meanObsA));

  // Confidence intervals
  const ciA    = stats.proportionCI(simOut.meanObsA, nA, alpha);
  const ciB    = stats.proportionCI(simOut.meanObsB, nB, alpha);
  const ciDiff = stats.differenceCI(simOut.meanObsA, simOut.meanObsB, nA, nB, alpha);

  // Power
  const empiricalPower  = testOut.sigRate;
  const theoretPower    = stats.theoreticalPower(config.crA, config.crB, nA, nB, alpha, tail);
  const mde             = stats.minimumDetectableEffect(config.crA, nA, nB, alpha, 0.8, tail);

  return {
    // Core test result
    canonical,
    ciA, ciB, ciDiff,

    // Distribution data (for histograms)
    pValues:  testOut.pValues,
    zStats:   testOut.zStats,

    // Error rates
    empiricalPower,
    theoretPower,
    typeIRate:  config.crA === config.crB ? empiricalPower : null,  // only meaningful under H₀
    typeIIRate: 1 - empiricalPower,

    // Effect metrics
    absoluteLift: simOut.meanObsB - simOut.meanObsA,
    relativeLift: config.crA > 0 ? (simOut.meanObsB - simOut.meanObsA) / config.crA : 0,
    cohensH,
    mde,

    // Raw simulation (for Phase 5 assumption checks)
    simOut,
    config,
  };
}

// ─── 3. SEQUENTIAL TESTING (peek analysis) ──────────────────────────────────
// Simulates what happens when you check results repeatedly during the experiment
// (peeking). Demonstrates alpha inflation — a common bias in real A/B tests.
//
// Returns: array of { trialsSoFar, z, pVal, significant } at each checkpoint
//
function sequentialTest(config, checkpoints = [100, 200, 500, 1000, 2000]) {
  const { crA, crB, nA, nB, alpha = 0.05, noise = 0 } = config;
  const results = [];

  let cumulativeA = 0, cumulativeB = 0;
  let countA = 0, countB = 0;

  // Simulate user-level events and accumulate
  const maxN = Math.max(...checkpoints);
  for (let i = 0; i < maxN; i++) {
    cumulativeA += Math.random() < crA ? 1 : 0;
    cumulativeB += (Math.random() < crB ? 1 : 0) + noise * 0.001 * (Math.random() - 0.5);
    countA++;
    countB++;

    if (checkpoints.includes(i + 1)) {
      const pA = Math.max(0.001, Math.min(0.999, cumulativeA / countA));
      const pB = Math.max(0.001, Math.min(0.999, cumulativeB / countB));
      const z  = stats.zStat(pA, pB, countA, countB);
      const pV = stats.pValue(z, 'two');
      results.push({
        trialsSoFar: i + 1,
        pA, pB,
        z, pVal: pV,
        significant: pV < alpha,
        cumulativePower: stats.theoreticalPower(crA, crB, countA, countB, alpha, 'two'),
      });
    }
  }

  return results;
}

// ─── 4. MULTIPLE TESTING CORRECTION ─────────────────────────────────────────
// Given a list of p-values (one per metric), apply corrections.
// Returns corrected p-values under each method.
//
// Bonferroni: multiply each p by number of tests (conservative)
// BH (Benjamini-Hochberg): controls false discovery rate (FDR), less conservative
//
function multipleTestingCorrection(pValues, alpha = 0.05) {
  const n = pValues.length;

  // Bonferroni
  const bonferroni = pValues.map(p => Math.min(1, p * n));

  // Benjamini-Hochberg
  const indexed = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const bhAdjusted = new Array(n);
  let runningMin = 1;
  for (let k = n - 1; k >= 0; k--) {
    const adjusted = Math.min(1, (indexed[k].p * n) / (k + 1));
    runningMin = Math.min(runningMin, adjusted);
    bhAdjusted[indexed[k].i] = runningMin;
  }

  return {
    original:    pValues,
    bonferroni,
    bh:          bhAdjusted,
    // Significance decisions at alpha
    sigOriginal:    pValues.map(p => p < alpha),
    sigBonferroni:  bonferroni.map(p => p < alpha),
    sigBH:          bhAdjusted.map(p => p < alpha),
    // How many fewer significant after correction
    inflationOriginal:   pValues.filter(p => p < alpha).length,
    inflationBonferroni: bonferroni.filter(p => p < alpha).length,
    inflationBH:         bhAdjusted.filter(p => p < alpha).length,
  };
}

// ─── 5. SAMPLE SIZE CALCULATOR ───────────────────────────────────────────────
// Given a target MDE, baseline CR, alpha, and target power:
// returns the required n per group.
// Useful for experiment planning before running a single trial.
//
function requiredSampleSize(baselineCR, mde, alpha = 0.05, targetPower = 0.8, tail = 'two') {
  const zAlpha = tail === 'two'
    ? stats.normalInv(1 - alpha / 2)
    : stats.normalInv(1 - alpha);
  const zBeta  = stats.normalInv(targetPower);
  const crB    = baselineCR + mde;

  // Standard formula for two-proportion test
  const p1     = baselineCR;
  const p2     = crB;
  const pBar   = (p1 + p2) / 2;

  const numerator   = Math.pow(zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2);
  const denominator = Math.pow(p2 - p1, 2);

  return Math.ceil(numerator / denominator);
}

module.exports = {
  testOneTrial,
  runExperimentTest,
  sequentialTest,
  multipleTestingCorrection,
  requiredSampleSize,
};
