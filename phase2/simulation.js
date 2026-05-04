/**
 * Phase 2 — Simulation Engine
 * Monte Carlo core. Depends only on Phase 1 (stats.js).
 * Every function is pure — same config → reproducible distributions.
 */

const stats = require('../phase1/stats');

// ─── 1. SINGLE TRIAL ────────────────────────────────────────────────────────
// Simulates ONE observation of the experiment.
// Applies noise, selection bias, and novelty decay to raw true rates.
// Returns observed proportions only — no test decision here.
//
function runTrial(config) {
  const { crA, crB, nA, nB, noise = 0, biasPct = 0, noveltyPct = 0 } = config;

  // Novelty decay: treatment lift shrinks by noveltyPct over time
  const trueCrB = crB * (1 - noveltyPct * 0.5) + biasPct * 0.01;

  // Sample observed proportions + Gaussian measurement noise
  const obsA = stats.sampleProportion(crA, nA)       + noise * stats.randn() * 0.02;
  const obsB = stats.sampleProportion(trueCrB, nB)   + noise * stats.randn() * 0.02;

  return {
    obsA: Math.max(0.001, Math.min(0.999, obsA)),
    obsB: Math.max(0.001, Math.min(0.999, obsB)),
  };
}

// ─── 2. SIMULATION LOOP (Monte Carlo) ───────────────────────────────────────
// Runs N independent trials. Returns raw outputs + aggregate stats.
//
function runSimulation(config) {
  const { nSim = 1000 } = config;
  const trials = [];
  let sumA = 0, sumB = 0, sumSqA = 0, sumSqB = 0;

  for (let i = 0; i < nSim; i++) {
    const t = runTrial(config);
    trials.push(t);
    sumA += t.obsA; sumSqA += t.obsA * t.obsA;
    sumB += t.obsB; sumSqB += t.obsB * t.obsB;
  }

  const meanObsA = sumA / nSim;
  const meanObsB = sumB / nSim;
  const stdObsA  = Math.sqrt(sumSqA / nSim - meanObsA * meanObsA);
  const stdObsB  = Math.sqrt(sumSqB / nSim - meanObsB * meanObsB);

  return { trials, meanObsA, meanObsB, stdObsA, stdObsB, config };
}

// ─── 3. APPLY HYPOTHESIS TESTS ──────────────────────────────────────────────
// Runs the z-test on every trial. Returns per-trial decisions + aggregate.
// sigRate = fraction of trials that rejected H₀ = empirical power estimate.
//
function applyTests(simOutput, alpha = 0.05, tail = 'two') {
  const { trials, config } = simOutput;
  const { nA, nB } = config;
  const results = [];
  const pValues = [];
  const zStats  = [];
  let sigCount  = 0;

  for (const t of trials) {
    const z    = stats.zStat(t.obsA, t.obsB, nA, nB);
    const pVal = stats.pValue(z, tail);
    const significant = pVal < alpha;
    results.push({ ...t, z, pVal, significant });
    pValues.push(pVal);
    zStats.push(z);
    if (significant) sigCount++;
  }

  return { results, sigRate: sigCount / trials.length, pValues, zStats, alpha, tail };
}

// ─── 4. SUMMARY STATISTICS ──────────────────────────────────────────────────
// Everything the dashboard needs: lift, CIs, power, MDE.
//
function computeSummary(simOutput, testOutput) {
  const { meanObsA: oA, meanObsB: oB, config } = simOutput;
  const { nA, nB } = config;
  const { sigRate, alpha, tail } = testOutput;

  const z      = stats.zStat(oA, oB, nA, nB);
  const pVal   = stats.pValue(z, tail);
  const ciA    = stats.proportionCI(oA, nA, alpha);
  const ciB    = stats.proportionCI(oB, nB, alpha);
  const ciDiff = stats.differenceCI(oA, oB, nA, nB, alpha);
  const power  = stats.theoreticalPower(config.crA, config.crB, nA, nB, alpha, tail);
  const mde    = stats.minimumDetectableEffect(config.crA, nA, nB, alpha, 0.8, tail);

  return {
    oA, oB,
    absoluteLift: oB - oA,
    relativeLift: config.crA > 0 ? (oB - oA) / config.crA : 0,
    z, pVal,
    significant: pVal < alpha,
    ciA, ciB, ciDiff,
    theoreticalPower: power,
    empiricalPower:   sigRate,
    mde, alpha, tail,
  };
}

// ─── 5. FULL PIPELINE ───────────────────────────────────────────────────────
// config → { simOutput, testOutput, summary }
//
function runFullExperiment(config) {
  const simOutput  = runSimulation(config);
  const testOutput = applyTests(simOutput, config.alpha, config.tail);
  const summary    = computeSummary(simOutput, testOutput);
  return { simOutput, testOutput, summary };
}

module.exports = { runTrial, runSimulation, applyTests, computeSummary, runFullExperiment };
