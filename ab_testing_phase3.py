"""
A/B Testing Simulation — Phase 3: Hypothesis Testing Layer
===========================================================
Two-proportion z-test with Monte Carlo power estimation.

Formulae
--------
  p̂       = (x_A + x_B) / (n_A + n_B)          pooled proportion
  SE      = sqrt(p̂(1−p̂)(1/n_A + 1/n_B))        pooled standard error
  z       = (p̂_B − p̂_A) / SE                   test statistic
  p-value branches on tail:
    two-tailed      → 2 * (1 − Φ(|z|))
    one-tailed right→ 1 − Φ(z)
    one-tailed left → Φ(z)
  Empirical power = P(p < α) across N simulation trials
"""

import numpy as np
from scipy import stats
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
from dataclasses import dataclass, field
from typing import Literal


# ---------------------------------------------------------------------------
# Data structures
# ---------------------------------------------------------------------------

@dataclass
class TrialResult:
    """Holds every intermediate quantity for one simulated trial."""
    x_A: int
    x_B: int
    phat_A: float
    phat_B: float
    p_pool: float
    se: float
    z_stat: float
    p_value: float
    rejected: bool


@dataclass
class SimulationReport:
    """Aggregated results across all N trials."""
    n_trials: int
    empirical_power: float
    type1_rate: float           # estimated from a parallel null run
    mean_abs_z: float
    median_p: float
    trials: list[TrialResult] = field(repr=False)


# ---------------------------------------------------------------------------
# Core statistical functions
# ---------------------------------------------------------------------------

def two_proportion_z_test(
    x_A: int,
    x_B: int,
    n_A: int,
    n_B: int,
    tail: Literal["two", "right", "left"] = "two",
    alpha: float = 0.05,
) -> TrialResult:
    """
    Run a single two-proportion z-test given observed counts.

    Parameters
    ----------
    x_A, x_B : observed successes in each arm
    n_A, n_B : sample sizes
    tail     : 'two', 'right', or 'left'
    alpha    : significance level

    Returns
    -------
    TrialResult with all intermediate values populated.
    """
    phat_A = x_A / n_A
    phat_B = x_B / n_B

    # Pooled proportion
    p_pool = (x_A + x_B) / (n_A + n_B)

    # Pooled standard error
    se = np.sqrt(p_pool * (1 - p_pool) * (1 / n_A + 1 / n_B))

    if se == 0:
        z_stat, p_value = 0.0, 1.0
    else:
        z_stat = (phat_B - phat_A) / se

        # P-value: branch on tail type
        if tail == "two":
            p_value = 2 * (1 - stats.norm.cdf(abs(z_stat)))
        elif tail == "right":
            p_value = 1 - stats.norm.cdf(z_stat)
        else:  # left
            p_value = stats.norm.cdf(z_stat)

    return TrialResult(
        x_A=x_A,
        x_B=x_B,
        phat_A=phat_A,
        phat_B=phat_B,
        p_pool=p_pool,
        se=se,
        z_stat=z_stat,
        p_value=p_value,
        rejected=p_value < alpha,
    )


# ---------------------------------------------------------------------------
# Monte Carlo simulation
# ---------------------------------------------------------------------------

def run_simulation(
    p_A: float,
    p_B: float,
    n_A: int,
    n_B: int,
    n_trials: int = 1_000,
    alpha: float = 0.05,
    tail: Literal["two", "right", "left"] = "two",
    seed: int | None = 42,
) -> SimulationReport:
    """
    Run N Monte Carlo trials to estimate empirical power.

    Each trial:
      1. Samples x_A ~ Binomial(n_A, p_A) and x_B ~ Binomial(n_B, p_B)
      2. Computes the z-test
      3. Records whether p < α

    Empirical power = fraction of trials where H₀ is rejected.

    Parameters
    ----------
    p_A      : true conversion rate for control (group A)
    p_B      : true conversion rate for treatment (group B)
    n_A, n_B : sample sizes per arm
    n_trials : number of Monte Carlo iterations
    alpha    : significance threshold
    tail     : tail type for the p-value branch
    seed     : random seed for reproducibility
    """
    rng = np.random.default_rng(seed)

    # Vectorised binomial sampling for all trials at once
    x_A_all = rng.binomial(n_A, p_A, size=n_trials)
    x_B_all = rng.binomial(n_B, p_B, size=n_trials)

    trials = [
        two_proportion_z_test(x_A_all[i], x_B_all[i], n_A, n_B, tail, alpha)
        for i in range(n_trials)
    ]

    # Empirical power
    empirical_power = np.mean([t.rejected for t in trials])

    # Type I error rate — parallel null run (p_B = p_A)
    null_trials = min(n_trials, 500)
    x_A_null = rng.binomial(n_A, p_A, size=null_trials)
    x_B_null = rng.binomial(n_B, p_A, size=null_trials)   # same rate!
    type1_hits = sum(
        two_proportion_z_test(x_A_null[i], x_B_null[i], n_A, n_B, tail, alpha).rejected
        for i in range(null_trials)
    )
    type1_rate = type1_hits / null_trials

    z_vals = [abs(t.z_stat) for t in trials]
    p_vals = [t.p_value for t in trials]

    return SimulationReport(
        n_trials=n_trials,
        empirical_power=float(empirical_power),
        type1_rate=float(type1_rate),
        mean_abs_z=float(np.mean(z_vals)),
        median_p=float(np.median(p_vals)),
        trials=trials,
    )


# ---------------------------------------------------------------------------
# Power curve sweep
# ---------------------------------------------------------------------------

def power_curve(
    p_A: float,
    n_A: int,
    n_B: int,
    lifts: list[float] | None = None,
    n_trials: int = 500,
    alpha: float = 0.05,
    tail: Literal["two", "right", "left"] = "two",
    seed: int | None = 0,
) -> tuple[list[float], list[float]]:
    """
    Sweep over a range of lifts and return empirical power at each point.

    Returns (lifts, powers) for plotting.
    """
    if lifts is None:
        lifts = np.linspace(0, 0.10, 20).tolist()

    powers = []
    for i, lift in enumerate(lifts):
        p_B = min(p_A + lift, 0.999)
        report = run_simulation(
            p_A, p_B, n_A, n_B,
            n_trials=n_trials,
            alpha=alpha,
            tail=tail,
            seed=(seed + i) if seed is not None else None,
        )
        powers.append(report.empirical_power)

    return list(lifts), powers


# ---------------------------------------------------------------------------
# Visualisation
# ---------------------------------------------------------------------------

def plot_results(report: SimulationReport, alpha: float, p_A: float, p_B: float):
    """
    Three-panel figure:
      Left  — histogram of z-statistics with rejection regions shaded
      Centre— histogram of p-values (red bars = rejected)
      Right — power curve across lifts
    """
    fig = plt.figure(figsize=(15, 5))
    fig.patch.set_facecolor("#f9f9f8")
    gs = gridspec.GridSpec(1, 3, figure=fig, wspace=0.35)

    z_vals = [t.z_stat for t in report.trials]
    p_vals = [t.p_value for t in report.trials]

    # ── Panel 1: Z-statistic distribution ───────────────────────────────
    ax1 = fig.add_subplot(gs[0])
    ax1.set_facecolor("#f9f9f8")
    n_bins = min(40, report.n_trials // 20)
    counts, edges, patches = ax1.hist(
        z_vals, bins=n_bins, edgecolor="none", color="#b5d4f4"
    )
    crit = stats.norm.ppf(1 - alpha / 2)
    for patch, left in zip(patches, edges[:-1]):
        if abs(left + (edges[1] - edges[0]) / 2) >= crit:
            patch.set_facecolor("#3266ad")
    ax1.axvline(crit, color="#3266ad", linewidth=1.2, linestyle="--", alpha=0.7)
    ax1.axvline(-crit, color="#3266ad", linewidth=1.2, linestyle="--", alpha=0.7)
    ax1.set_title("Z-statistic distribution", fontsize=12, pad=10)
    ax1.set_xlabel("z", fontsize=10)
    ax1.set_ylabel("frequency", fontsize=10)
    ax1.text(
        0.97, 0.96,
        f"mean |z| = {report.mean_abs_z:.3f}",
        transform=ax1.transAxes,
        ha="right", va="top", fontsize=9, color="#444"
    )
    ax1.spines[["top", "right"]].set_visible(False)

    # ── Panel 2: P-value histogram ───────────────────────────────────────
    ax2 = fig.add_subplot(gs[1])
    ax2.set_facecolor("#f9f9f8")
    bin_edges = np.linspace(0, 1, 21)
    counts2, _ = np.histogram(p_vals, bins=bin_edges)
    bar_colors = ["#e24b4a" if e < alpha else "#b4b2a9" for e in bin_edges[:-1]]
    ax2.bar(bin_edges[:-1], counts2, width=0.05, color=bar_colors,
            align="edge", edgecolor="none")
    ax2.axvline(alpha, color="#e24b4a", linewidth=1.2, linestyle="--", alpha=0.8)
    ax2.set_title("P-value distribution", fontsize=12, pad=10)
    ax2.set_xlabel("p-value", fontsize=10)
    ax2.set_ylabel("frequency", fontsize=10)
    ax2.text(
        0.97, 0.96,
        f"median p = {report.median_p:.4f}",
        transform=ax2.transAxes,
        ha="right", va="top", fontsize=9, color="#444"
    )
    ax2.spines[["top", "right"]].set_visible(False)

    # ── Panel 3: Power curve ─────────────────────────────────────────────
    ax3 = fig.add_subplot(gs[2])
    ax3.set_facecolor("#f9f9f8")
    lifts, powers = power_curve(
        p_A=p_A,
        n_A=len(report.trials),      # proxy; use actual n via caller if needed
        n_B=len(report.trials),
        alpha=alpha,
        n_trials=300,
    )
    ax3.plot(lifts, [pw * 100 for pw in powers],
             color="#3266ad", linewidth=2, marker="o", markersize=4)
    ax3.axhline(80, color="#1D9E75", linewidth=1.2, linestyle="--", alpha=0.8,
                label="80% threshold")
    ax3.fill_between(lifts, [pw * 100 for pw in powers], 0,
                     alpha=0.08, color="#3266ad")
    ax3.set_ylim(0, 105)
    ax3.set_title("Empirical power vs. lift", fontsize=12, pad=10)
    ax3.set_xlabel("lift  (p̂_B − p̂_A)", fontsize=10)
    ax3.set_ylabel("power (%)", fontsize=10)
    ax3.legend(fontsize=9, frameon=False)
    ax3.spines[["top", "right"]].set_visible(False)

    # ── Super-title ──────────────────────────────────────────────────────
    fig.suptitle(
        f"Phase 3 — Hypothesis Testing  |  "
        f"p̂_A={p_A:.3f}  p̂_B={p_B:.3f}  "
        f"power={report.empirical_power*100:.1f}%  "
        f"α={alpha}  N={report.n_trials:,}",
        fontsize=11, y=1.02, color="#2c2c2a"
    )

    plt.savefig("/mnt/user-data/outputs/ab_phase3_results.png",
                dpi=150, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.show()
    print("Figure saved → ab_phase3_results.png")


# ---------------------------------------------------------------------------
# Pretty print
# ---------------------------------------------------------------------------

def print_report(report: SimulationReport, alpha: float):
    sep = "─" * 52
    print(f"\n{sep}")
    print("  Phase 3 — A/B Hypothesis Testing Report")
    print(sep)
    print(f"  Trials run        : {report.n_trials:,}")
    print(f"  Empirical power   : {report.empirical_power*100:.2f}%")
    power_label = (
        "✓ adequately powered" if report.empirical_power >= 0.80
        else "⚠ underpowered" if report.empirical_power >= 0.50
        else "✗ severely underpowered"
    )
    print(f"                      {power_label}")
    print(f"  Type I rate (null): {report.type1_rate*100:.2f}%  (expected ≈ {alpha*100:.1f}%)")
    print(f"  Mean |z|          : {report.mean_abs_z:.4f}")
    print(f"  Median p-value    : {report.median_p:.4f}")
    print(f"\n  Sample trial log (first 10):")
    print(f"  {'#':>3}  {'p̂_A':>6}  {'p̂_B':>6}  {'p̂_pool':>7}  {'SE':>7}  {'z':>7}  {'p-val':>7}  decision")
    for i, t in enumerate(report.trials[:10]):
        dec = "reject H₀" if t.rejected else "fail to reject"
        print(
            f"  {i+1:>3}  {t.phat_A:.4f}  {t.phat_B:.4f}  "
            f"{t.p_pool:.5f}  {t.se:.5f}  {t.z_stat:+.3f}  "
            f"{t.p_value:.4f}  {dec}"
        )
    print(sep)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":

    # ── Experiment parameters ─────────────────────────────────────────────
    P_A     = 0.10   # baseline conversion rate (control)
    LIFT    = 0.02   # minimum detectable effect
    P_B     = P_A + LIFT
    N_A     = 1_000  # control sample size
    N_B     = 1_000  # treatment sample size
    ALPHA   = 0.05   # significance level
    N_TRIALS= 1_000  # Monte Carlo iterations
    TAIL    = "two"  # 'two' | 'right' | 'left'

    # ── Run Phase 3 ───────────────────────────────────────────────────────
    report = run_simulation(
        p_A=P_A,
        p_B=P_B,
        n_A=N_A,
        n_B=N_B,
        n_trials=N_TRIALS,
        alpha=ALPHA,
        tail=TAIL,
        seed=42,
    )

    print_report(report, ALPHA)
    plot_results(report, ALPHA, P_A, P_B)
