# A/B Testing Simulation Experimental Framework

A comprehensive, modular framework for designing, simulating, and analyzing A/B testing experiments with rigorous statistical hypothesis testing.

## Project Overview

This framework implements a **three-phase architecture** for A/B testing:

### **Phase 1: Statistical Foundation** (`phase1/stats.js`)
Pure mathematical kernel with zero dependencies. Contains:
- **Normal Distribution Functions**: CDF, inverse CDF (quantile function)
- **Z-Test Statistics**: Two-proportion z-tests with proper pooled standard errors
- **Confidence Intervals**: Single proportions and differences between proportions
- **Power Analysis**: Theoretical and empirical power calculations
- **Sample Size Planning**: Minimum detectable effect (MDE) calculations

### **Phase 2: Simulation Engine** (`phase2/simulation.js`)
Monte Carlo simulation core. Implements:
- **Single Trial Simulation**: Samples observed proportions with noise, bias, and novelty decay
- **Full Simulation Loop**: Runs N independent trials and aggregates statistics
- **Hypothesis Testing**: Applies z-tests to all trials to estimate empirical power
- **Summary Statistics**: Computes effect sizes, confidence intervals, and power metrics

### **Phase 3: Hypothesis Testing Layer** (`phase3/hypothesis.js`)
High-level experiment orchestration. Provides:
- **Experiment Test Runner**: Complete end-to-end experiment simulation
- **Sequential Testing**: Demonstrates alpha inflation from result peeking
- **Multiple Testing Correction**: Bonferroni and Benjamini-Hochberg adjustments
- **Sample Size Calculator**: Determines required sample sizes for target MDE and power

### **Python Component** (`ab_testing_phase3.py`)
Parallel Python implementation of hypothesis testing with:
- Two-proportion z-tests
- Monte Carlo power estimation
- Visualization (z-distribution, p-value distribution, power curves)

## Project Structure

```
.
├── phase1/
│   └── stats.js           # Statistical foundation (No dependencies)
├── phase2/
│   └── simulation.js      # Simulation engine (Depends: phase1)
├── phase3/
│   └── hypothesis.js      # Hypothesis testing layer (Depends: phase1, phase2)
├── ab_testing_phase3.py   # Python implementation with visualization
├── stats.test.js          # Phase 1 unit tests
├── simulation.test.js     # Phase 2 unit tests
├── hypothesis.test.js     # Phase 3 unit tests
├── package.json           # Node.js configuration
├── requirements.txt       # Python dependencies
├── ab_phase3_results.png  # Sample visualization output
└── README.md              # This file
```

## Installation

### JavaScript/Node.js
```bash
# Ensure you have Node.js >= 14.0.0
node --version

# No additional dependencies needed - pure JavaScript!
```

### Python
```bash
# Create a virtual environment (recommended)
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

## Quick Start

### Run Tests

```bash
# Run all tests
npm test

# Run individual phase tests
npm run test:phase1  # Test statistical foundation
npm run test:phase2  # Test simulation engine
npm run test:phase3  # Test hypothesis testing layer
```

### Run a Demo

```bash
npm run demo
```

This runs a sample experiment with:
- Control: 10% conversion rate
- Treatment: 13% conversion rate
- 2000 samples per group
- 500 simulation trials

**Expected Output:**
```
Test Result: {
  "z": "2.672",
  "pVal": "0.0075",
  "empiricalPower": "0.752"
}
```

### Run Python Experiments

```bash
python ab_testing_phase3.py
```

This generates:
- Statistical summaries with all intermediate values
- Visualization with z-distribution, p-values, and power curve
- Output saved to `ab_phase3_results.png`

## Core Concepts

### Configuration Object

All experiments use a standard configuration:

```javascript
const config = {
  // True conversion rates
  crA: 0.10,        // Control conversion rate (10%)
  crB: 0.13,        // Treatment conversion rate (13%)
  
  // Sample sizes
  nA: 2000,         // Samples in control group
  nB: 2000,         // Samples in treatment group
  
  // Experiment parameters
  alpha: 0.05,      // Significance level (5% Type I error)
  tail: 'two',      // 'two' | 'right' | 'left'
  nSim: 1000,       // Number of Monte Carlo trials
  
  // Bias/noise simulation
  noise: 0,         // Measurement noise (0-1)
  biasPct: 0,       // Selection bias (%)
  noveltyPct: 0,    // Novelty effect decay (%)
};
```

### Key Outputs

After running an experiment, you get:

```javascript
{
  // Core test result
  canonical: {
    z: number,                    // Z-statistic
    pVal: number,                 // P-value (0-1)
    significant: boolean,         // Reject H₀?
    rejectionRegion: {            // Critical values
      lower: number,
      upper: number
    },
    effectDirection: string,      // 'positive'|'negative'|'none'
  },
  
  // Confidence intervals
  ciA: { lower, upper, se },     // Control CI
  ciB: { lower, upper, se },     // Treatment CI
  ciDiff: {                        // Difference CI
    lower, upper,
    containsZero: boolean,
    se: number
  },
  
  // Power analysis
  empiricalPower: number,         // Fraction of trials that rejected H₀
  theoreticalPower: number,       // Theoretical power given effect size
  typeIIRate: number,             // 1 - power (false negative rate)
  
  // Effect sizes
  absoluteLift: number,           // pB - pA
  relativeLift: number,           // (pB - pA) / pA
  cohensH: number,                // Cohen's h effect size
  mde: number,                    // Minimum detectable effect
  
  // Distribution data for visualization
  pValues: number[],              // All p-values from trials
  zStats: number[],               // All z-statistics from trials
}
```

## Example: Planning a New Experiment

### 1. Determine Required Sample Size

```javascript
const hypothesis = require('./phase3/hypothesis');

// What sample size do we need?
const n = hypothesis.requiredSampleSize(
  baselineCR = 0.10,  // Current conversion rate
  mde = 0.015,        // Minimum effect: 1.5 percentage points
  alpha = 0.05,       // Type I error
  targetPower = 0.80, // Type II error (1 - power = 0.20)
  tail = 'two'
);

console.log(`Required samples per group: ${n}`);
```

### 2. Estimate Power at a Given Sample Size

```javascript
const stats = require('./phase1/stats');

const power = stats.theoreticalPower(
  pA = 0.10,      // Control
  pB = 0.13,      // Treatment
  nA = 2000,      // Samples per group
  nB = 2000,
  alpha = 0.05,
  tail = 'two'
);

console.log(`Power with 2000/group: ${(power * 100).toFixed(1)}%`);
```

### 3. Run a Full Experiment

```javascript
const hypothesis = require('./phase3/hypothesis');

const config = {
  crA: 0.10, crB: 0.13,
  nA: 2000, nB: 2000,
  nSim: 1000,
  alpha: 0.05,
  tail: 'two',
};

const result = hypothesis.runExperimentTest(config);

console.log(`
  Canonical Result:
    z-statistic: ${result.canonical.z.toFixed(3)}
    p-value: ${result.canonical.pVal.toFixed(4)}
    Significant: ${result.canonical.significant}
  
  Effect Size:
    Absolute Lift: ${(result.absoluteLift * 100).toFixed(2)}pp
    Relative Lift: ${(result.relativeLift * 100).toFixed(1)}%
    Cohen's h: ${result.cohensH.toFixed(3)}
  
  Power:
    Empirical: ${(result.empiricalPower * 100).toFixed(1)}%
    Theoretical: ${(result.theoreticalPower * 100).toFixed(1)}%
  
  Confidence Intervals (95%):
    Control: [${result.ciA.lower.toFixed(4)}, ${result.ciA.upper.toFixed(4)}]
    Treatment: [${result.ciB.lower.toFixed(4)}, ${result.ciB.upper.toFixed(4)}]
    Difference: [${result.ciDiff.lower.toFixed(4)}, ${result.ciDiff.upper.toFixed(4)}]
`);
```

## Advanced Features

### Sequential Testing (Peeking)

Demonstrates how checking results multiple times inflates Type I error:

```javascript
const result = hypothesis.sequentialTest(config, [100, 200, 500, 1000, 2000]);

// result = [
//   { trialsSoFar: 100, z: 1.23, pVal: 0.22, significant: false, ... },
//   { trialsSoFar: 200, z: 1.89, pVal: 0.06, significant: false, ... },
//   ...
// ]
```

### Multiple Testing Correction

When testing multiple metrics, correct for false positives:

```javascript
const pValues = [0.001, 0.02, 0.045, 0.08];
const corrected = hypothesis.multipleTestingCorrection(pValues, alpha = 0.05);

console.log('Original significant:', corrected.sigOriginal);     // [true, true, true, false]
console.log('Bonferroni significant:', corrected.sigBonferroni); // [false, false, false, false]
console.log('BH significant:', corrected.sigBH);                  // [true, true, false, false]
```

## Assumptions & Validation

This framework assumes:

✓ **Binomial proportions** — Each user either converts or doesn't  
✓ **Independent observations** — Trials are independent across groups  
✓ **Large sample approximation** — np > 5 and n(1-p) > 5 for normal approximation validity  
✓ **No sequential stopping** — Results are analyzed once, not repeatedly (unless explicitly testing for peeking bias)  

### Detecting Bias

Configure the simulation to test robustness against:

```javascript
// Novelty effect: treatment boost fades over time
noveltyPct: 0.4    // 40% decay in treatment lift

// Selection bias: treatment group gets better users
biasPct: 10        // 10% boost to treatment baseline

// Measurement noise: imprecise conversion tracking
noise: 0.5         // 50% noise level (0-1)
```

## Testing

All tests follow a simple assertion pattern:

```javascript
// stats.test.js: Tests mathematical correctness
// simulation.test.js: Tests Monte Carlo convergence
// hypothesis.test.js: Tests end-to-end experiment workflow

npm test  // Run all tests
```

**Expected Result:**
```
✓ normalCDF: P(Z ≤ 0) = 0.5
✓ normalInv: normalInv(0.975) ≈ 1.96
✓ randn: Mean ≈ 0, Variance ≈ 1
... (50+ more tests)
```

## Mathematical Background

### Two-Proportion Z-Test

For proportions $\hat{p}_A$ and $\hat{p}_B$:

$$
z = \frac{\hat{p}_B - \hat{p}_A}{SE_{\text{pooled}}}
$$

where pooled SE is:

$$
SE = \sqrt{\hat{p}_{\text{pool}}(1-\hat{p}_{\text{pool}})\left(\frac{1}{n_A} + \frac{1}{n_B}\right)}
$$

### Empirical Power

Estimated as the fraction of Monte Carlo trials where H₀ is rejected:

$$
\text{Power} = \frac{\#\{\text{trials with } p < \alpha\}}{N_{\text{trials}}}
$$

### Confidence Intervals (Wald)

For a single proportion:

$$
\hat{p} \pm z^* \sqrt{\frac{\hat{p}(1-\hat{p})}{n}}
$$

For the difference:

$$
(\hat{p}_B - \hat{p}_A) \pm z^* \sqrt{\frac{\hat{p}_A(1-\hat{p}_A)}{n_A} + \frac{\hat{p}_B(1-\hat{p}_B)}{n_B}}
$$

## Performance Notes

- **JavaScript**: Single test with 1000 trials: ~50ms
- **Python**: Single experiment with 1000 trials: ~200ms (includes visualization)
- Scales linearly with number of trials

## Contributing

This is a teaching/research framework. Feel free to extend it with:
- Additional test statistics (Welch's t-test, Mann-Whitney U, etc.)
- More complex experimental designs (factorial, multi-armed bandit, etc.)
- Bayesian approaches
- More sophisticated visualization

## License

MIT

## References

- Casella, G., & Berger, R. L. (2002). *Statistical Inference* (2nd ed.). Cengage Learning.
- Cohen, J. (1992). *A power primer*. Psychological Bulletin, 112(1), 155.
- Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and powerful approach to multiple testing.

## Contact

For questions or issues, check the test files for usage examples, or review the docstrings in each phase module.
