/**
 * Integration Example: A/B Testing Experiment Workflow
 * 
 * This demonstrates a complete workflow:
 * 1. Planning: Calculate required sample size
 * 2. Running: Execute the experiment
 * 3. Analysis: Interpret results
 */

const stats = require('./phase1/stats');
const sim = require('./phase2/simulation');
const hypothesis = require('./phase3/hypothesis');

console.log('═══════════════════════════════════════════════════════════════');
console.log('     A/B TESTING FRAMEWORK — Integration Example');
console.log('═══════════════════════════════════════════════════════════════\n');

// ─────────────────────────────────────────────────────────────────────────
// PHASE 1: EXPERIMENT PLANNING
// ─────────────────────────────────────────────────────────────────────────

console.log('PHASE 1: EXPERIMENT PLANNING');
console.log('─────────────────────────────────────────────────────────────\n');

const baselineConversionRate = 0.10;  // 10% current rate
const minDetectableEffect = 0.015;     // 1.5 percentage point improvement
const significanceLevel = 0.05;        // 95% confidence (5% Type I error)
const targetPower = 0.80;              // 80% power (20% Type II error)

const requiredN = hypothesis.requiredSampleSize(
  baselineConversionRate,
  minDetectableEffect,
  significanceLevel,
  targetPower,
  'two'
);

console.log(`Baseline conversion rate: ${(baselineConversionRate * 100).toFixed(1)}%`);
console.log(`Minimum detectable effect: ${(minDetectableEffect * 100).toFixed(1)}pp`);
console.log(`Significance level (α): ${significanceLevel}`);
console.log(`Target power (1 - β): ${targetPower}`);
console.log(`\n→ REQUIRED SAMPLE SIZE: ${requiredN.toLocaleString()} per group\n`);

// ─────────────────────────────────────────────────────────────────────────
// PHASE 2: EXPERIMENT SIMULATION
// ─────────────────────────────────────────────────────────────────────────

console.log('PHASE 2: EXPERIMENT SIMULATION');
console.log('─────────────────────────────────────────────────────────────\n');

const experimentConfig = {
  // True parameters
  crA: 0.10,                    // Control: 10% conversion
  crB: 0.13,                    // Treatment: 13% conversion (3pp lift)
  
  // Sample sizes (using calculated n for this example)
  nA: requiredN,
  nB: requiredN,
  
  // Analysis parameters
  alpha: significanceLevel,
  tail: 'two',
  
  // Simulation
  nSim: 1000,                   // Run 1000 Monte Carlo trials
  
  // Bias simulation
  noise: 0,                     // No measurement noise
  biasPct: 0,                   // No selection bias
  noveltyPct: 0,                // No novelty decay
};

const experimentResult = hypothesis.runExperimentTest(experimentConfig);

console.log(`Running ${experimentConfig.nSim} Monte Carlo simulations...`);
console.log(`Each simulation: ${experimentConfig.nA.toLocaleString()} samples per group\n`);

// ─────────────────────────────────────────────────────────────────────────
// PHASE 3: RESULT ANALYSIS
// ─────────────────────────────────────────────────────────────────────────

console.log('PHASE 3: RESULT ANALYSIS');
console.log('─────────────────────────────────────────────────────────────\n');

const r = experimentResult;

// Statistical significance
console.log('STATISTICAL SIGNIFICANCE:');
console.log(`  Z-statistic: ${r.canonical.z.toFixed(3)}`);
console.log(`  P-value: ${r.canonical.pVal.toFixed(6)}`);
console.log(`  Significant (α=0.05): ${r.canonical.significant ? 'YES ✓' : 'NO ✗'}`);
console.log();

// Effect size
console.log('EFFECT SIZE:');
console.log(`  Observed control rate: ${(r.ciA.estimate * 100).toFixed(2)}%`);
console.log(`  Observed treatment rate: ${(r.ciB.estimate * 100).toFixed(2)}%`);
console.log(`  Absolute lift: ${(r.absoluteLift * 100).toFixed(2)}pp`);
console.log(`  Relative lift: ${(r.relativeLift * 100).toFixed(1)}%`);
console.log(`  Cohen's h: ${r.cohensH.toFixed(3)}`);
console.log();

// Confidence intervals (95%)
console.log('CONFIDENCE INTERVALS (95%):');
console.log(`  Control: [${(r.ciA.lower * 100).toFixed(2)}%, ${(r.ciA.upper * 100).toFixed(2)}%]`);
console.log(`  Treatment: [${(r.ciB.lower * 100).toFixed(2)}%, ${(r.ciB.upper * 100).toFixed(2)}%]`);
console.log(`  Difference: [${(r.ciDiff.lower * 100).toFixed(2)}pp, ${(r.ciDiff.upper * 100).toFixed(2)}pp]`);
console.log(`  Contains zero: ${r.ciDiff.containsZero ? 'YES' : 'NO'}`);
console.log();

// Power analysis
console.log('POWER ANALYSIS:');
console.log(`  Empirical power (Monte Carlo): ${(r.empiricalPower * 100).toFixed(1)}%`);
console.log(`  Theoretical power: ${(r.theoreticalPower * 100).toFixed(1)}%`);
console.log(`  Type II error rate (β): ${(r.typeIIRate * 100).toFixed(1)}%`);
console.log();

// Decision
console.log('DECISION:');
if (r.canonical.significant) {
  console.log('  ✓ REJECT NULL HYPOTHESIS (H₀: pA = pB)');
  console.log(`  The treatment shows statistically significant improvement (p = ${r.canonical.pVal.toFixed(6)})`);
  console.log(`  We are ${(100 * (1 - r.canonical.pVal)).toFixed(1)}% confident this isn't due to chance.`);
} else {
  console.log('  ✗ FAIL TO REJECT NULL HYPOTHESIS');
  console.log(`  No statistically significant evidence of difference (p = ${r.canonical.pVal.toFixed(6)})`);
}

// ─────────────────────────────────────────────────────────────────────────
// ADVANCED: SEQUENTIAL TESTING (Peeking Analysis)
// ─────────────────────────────────────────────────────────────────────────

console.log('\n═══════════════════════════════════════════════════════════════');
console.log('ADVANCED: SEQUENTIAL TESTING (Peeking Analysis)');
console.log('═══════════════════════════════════════════════════════════════\n');

const peekingConfig = {
  crA: 0.10,
  crB: 0.13,
  nA: 500,
  nB: 500,
  alpha: 0.05,
  tail: 'two',
};

const sequentialResults = hypothesis.sequentialTest(peekingConfig, [100, 200, 500, 1000]);

console.log('Simulating repeated checking of results (common mistake):');
console.log(`Checkpoints: ${[100, 200, 500, 1000].join(', ')} samples\n`);
console.log('Checkpoint | p-value | Significant? | Cumulative Power');
console.log('─────────────────────────────────────────────────────────');
for (const result of sequentialResults) {
  const sig = result.pVal < 0.05 ? 'YES ✓' : 'NO';
  console.log(
    `${result.trialsSoFar.toString().padStart(10)} | ` +
    `${result.pVal.toFixed(4).padStart(7)} | ` +
    `${sig.padStart(12)} | ${(result.cumulativePower * 100).toFixed(1)}%`
  );
}

const falsePositives = sequentialResults.filter(r => r.significant).length;
console.log(`\n⚠ Without correction: ${falsePositives} false positives (inflated Type I error)`);
console.log('This is why peeking is dangerous! Always decide on sample size upfront.\n');

// ─────────────────────────────────────────────────────────────────────────
// ADVANCED: MULTIPLE TESTING CORRECTION
// ─────────────────────────────────────────────────────────────────────────

console.log('═══════════════════════════════════════════════════════════════');
console.log('ADVANCED: MULTIPLE TESTING CORRECTION');
console.log('═══════════════════════════════════════════════════════════════\n');

const multiMetricPValues = [0.001, 0.015, 0.045, 0.12, 0.08];
const corrected = hypothesis.multipleTestingCorrection(multiMetricPValues, 0.05);

console.log('Testing 5 metrics simultaneously with raw p-values:');
console.log(`  [${multiMetricPValues.map(p => p.toFixed(3)).join(', ')}]\n`);

console.log('Significance decisions (α = 0.05):');
console.log(`  Uncorrected: ${corrected.sigOriginal.map(s => s ? '✓' : '✗').join(' ')} (${corrected.inflationOriginal} significant)`);
console.log(`  Bonferroni:  ${corrected.sigBonferroni.map(s => s ? '✓' : '✗').join(' ')} (${corrected.inflationBonferroni} significant)`);
console.log(`  Benjamini-Hochberg: ${corrected.sigBH.map(s => s ? '✓' : '✗').join(' ')} (${corrected.inflationBH} significant)`);

console.log('\nNote: Benjamini-Hochberg controls False Discovery Rate (less conservative)');
console.log('      Bonferroni controls Family-Wise Error Rate (more conservative)');

console.log('\n═══════════════════════════════════════════════════════════════');
console.log('Example complete! All framework components demonstrated.');
console.log('═══════════════════════════════════════════════════════════════\n');
