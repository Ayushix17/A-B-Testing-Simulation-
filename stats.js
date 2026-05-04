/**
 * Phase 1 — Statistical Foundation
 * Pure math kernel. Zero dependencies. Zero DOM.
 * Every function is deterministic (except randn) and unit-testable.
 */

// ─── 1. NORMAL CDF ──────────────────────────────────────────────────────────
// Converts a z-score to a cumulative probability P(Z ≤ z).
// Uses Abramowitz & Stegun rational approximation (error < 1.5e-7).
//
// Why no Math.erf? It's not available in all JS environments (Node < 12).
// This approximation is battle-tested and faster than series expansion.
//
function normalCDF(z) {
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;

  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;

  // Horner's method for polynomial evaluation — numerically stable
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return 0.5 * (1 + sign * y);
}

// ─── 2. NORMAL INVERSE (quantile / percent-point function) ──────────────────
// Converts a probability back to a z-score. normalInv(normalCDF(z)) === z.
// Uses Peter Acklam's rational approximation (error < 1.15e-9).
//
// When you need the critical value for a given alpha, you call:
//   normalInv(0.975) → 1.96   (two-tailed 95% CI)
//   normalInv(0.95)  → 1.645  (one-tailed 95%)
//
function normalInv(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return  Infinity;

  // Coefficients from Acklam 2010
  const a = [-3.969683028665376e+01,  2.209460984245205e+02,
             -2.759285104469687e+02,  1.383577518672690e+02,
             -3.066479806614716e+01,  2.506628277459239e+00];
  const b = [-5.447609879822406e+01,  1.615858368580409e+02,
             -1.556989798598866e+02,  6.680131188771972e+01,
             -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01,
             -2.400758277161838e+00, -2.549732539343734e+00,
              4.374664141464968e+00,  2.938163982698783e+00];
  const d = [ 7.784695709041462e-03,  3.224671290700398e-01,
              2.445134137142996e+00,  3.754408661907416e+00];

  const pLow  = 0.02425;
  const pHigh = 1 - pLow;

  let q, r;

  if (p < pLow) {
    // Lower tail region — use log transform for numerical stability
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]*q + c[1])*q + c[2])*q + c[3])*q + c[4])*q + c[5]) /
           ((((d[0]*q + d[1])*q + d[2])*q + d[3])*q + 1);
  }

  if (p <= pHigh) {
    // Central region — direct rational approximation
    q = p - 0.5;
    r = q * q;
    return (((((a[0]*r + a[1])*r + a[2])*r + a[3])*r + a[4])*r + a[5]) * q /
           (((((b[0]*r + b[1])*r + b[2])*r + b[3])*r + b[4])*r + 1);
  }

  // Upper tail — mirror of lower tail by symmetry
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0]*q + c[1])*q + c[2])*q + c[3])*q + c[4])*q + c[5]) /
           ((((d[0]*q + d[1])*q + d[2])*q + d[3])*q + 1);
}

// ─── 3. STANDARD NORMAL RANDOM SAMPLER ─────────────────────────────────────
// Box-Muller transform: converts two uniform [0,1] samples into one N(0,1).
// Why Box-Muller over rejection sampling? Zero wasted draws, predictable cost.
//
// Usage: randn() gives one sample. To get N(mu, sigma): mu + sigma * randn()
//
function randn() {
  let u = 0, v = 0;
  // Guard against log(0) = -Infinity
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// ─── 4. BINOMIAL PROPORTION SAMPLER ────────────────────────────────────────
// Simulates observing k successes out of n Bernoulli trials with prob p.
// Uses the normal approximation (valid when np > 5 and n(1-p) > 5).
// Returns observed proportion, not raw count.
//
// For small n, replace with exact binomial: sum n calls to Math.random() < p
//
function sampleProportion(p, n) {
  const mu    = p;
  const sigma = Math.sqrt(p * (1 - p) / n);
  return Math.max(0.001, Math.min(0.999, mu + sigma * randn()));
}

// ─── 5. POOLED STANDARD ERROR ───────────────────────────────────────────────
// SE under H0 (null hypothesis that pA === pB).
// Pools both groups into one shared proportion estimate.
//
// Use this for the z-test statistic (not for CIs — use per-group SE for those).
//
function pooledSE(pA, pB, nA, nB) {
  const pPooled = (pA * nA + pB * nB) / (nA + nB);
  return Math.sqrt(pPooled * (1 - pPooled) * (1/nA + 1/nB));
}

// ─── 6. Z-STATISTIC ────────────────────────────────────────────────────────
// Measures how many standard errors the observed difference is from zero.
// Positive → treatment is higher. Negative → treatment is lower.
//
function zStat(pA, pB, nA, nB) {
  const se = pooledSE(pA, pB, nA, nB);
  return se > 0 ? (pB - pA) / se : 0;
}

// ─── 7. P-VALUE ─────────────────────────────────────────────────────────────
// Probability of observing a test statistic at least as extreme as z,
// assuming the null hypothesis is true.
//
// tail: 'two' | 'right' | 'left'
//
function pValue(z, tail = 'two') {
  if (tail === 'two')   return 2 * (1 - normalCDF(Math.abs(z)));
  if (tail === 'right') return 1 - normalCDF(z);
  if (tail === 'left')  return normalCDF(z);
  throw new Error(`Unknown tail: ${tail}`);
}

// ─── 8. CONFIDENCE INTERVAL (for a single proportion) ──────────────────────
// Wald interval: pHat ± z* * SE(pHat)
// Use unpooled SE here — you're estimating, not testing.
//
function proportionCI(pHat, n, alpha = 0.05) {
  const zStar = normalInv(1 - alpha / 2);
  const se    = Math.sqrt(pHat * (1 - pHat) / n);
  return {
    estimate: pHat,
    lower:    Math.max(0, pHat - zStar * se),
    upper:    Math.min(1, pHat + zStar * se),
    se,
    zStar,
  };
}

// ─── 9. CONFIDENCE INTERVAL (for the difference pB - pA) ───────────────────
// Combined unpooled SE for the difference.
// Key check: if lower > 0 → treatment is better with confidence.
//           if upper < 0 → control is better with confidence.
//           if lower ≤ 0 ≤ upper → cannot rule out no effect.
//
function differenceCI(pA, pB, nA, nB, alpha = 0.05) {
  const zStar  = normalInv(1 - alpha / 2);
  const seA    = Math.sqrt(pA * (1 - pA) / nA);
  const seB    = Math.sqrt(pB * (1 - pB) / nB);
  const seDiff = Math.sqrt(seA * seA + seB * seB);
  const diff   = pB - pA;
  return {
    difference:   diff,
    lower:        diff - zStar * seDiff,
    upper:        diff + zStar * seDiff,
    containsZero: (diff - zStar * seDiff) <= 0 && (diff + zStar * seDiff) >= 0,
    se:           seDiff,
  };
}

// ─── 10. THEORETICAL POWER ──────────────────────────────────────────────────
// Probability of correctly rejecting H0 when the true effect is delta.
// Power = Φ( |delta|/SE_effect − z_crit )
//
// A result < 0.8 means you risk missing real effects (Type II error).
//
function theoreticalPower(pA, pB, nA, nB, alpha = 0.05, tail = 'two') {
  const zCrit  = tail === 'two' ? normalInv(1 - alpha / 2) : normalInv(1 - alpha);
  const delta  = Math.abs(pB - pA);
  const seEff  = Math.sqrt(pA * (1 - pA) / nA + pB * (1 - pB) / nB);
  if (seEff === 0) return delta > 0 ? 1 : 0;
  return normalCDF(delta / seEff - zCrit);
}

// ─── 11. MINIMUM DETECTABLE EFFECT (MDE) ───────────────────────────────────
// The smallest true difference you can reliably detect given n, alpha, power.
// Useful for sample size planning before running an experiment.
//
// MDE = (z_alpha + z_beta) * SE_null
// where SE_null assumes pA applies to both groups (conservative).
//
function minimumDetectableEffect(pA, nA, nB, alpha = 0.05, power = 0.8, tail = 'two') {
  const zAlpha = tail === 'two' ? normalInv(1 - alpha / 2) : normalInv(1 - alpha);
  const zBeta  = normalInv(power);  // normalInv(0.8) ≈ 0.842
  const se     = Math.sqrt(pA * (1 - pA) * (1/nA + 1/nB));
  return (zAlpha + zBeta) * se;
}

// ─── EXPORTS ─────────────────────────────────────────────────────────────────
module.exports = {
  normalCDF,
  normalInv,
  randn,
  sampleProportion,
  pooledSE,
  zStat,
  pValue,
  proportionCI,
  differenceCI,
  theoreticalPower,
  minimumDetectableEffect,
};
