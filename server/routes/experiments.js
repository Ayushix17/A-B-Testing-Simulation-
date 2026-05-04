/**
 * Experiments API Routes
 * Handles CRUD operations and simulation execution
 */

const express = require('express');
const { getAsync, allAsync, runAsync } = require('../db/database');
const hypothesis = require('../../phase3/hypothesis');

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────
// GET /api/experiments — List all experiments
// ─────────────────────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const experiments = await allAsync(
      'SELECT * FROM experiments ORDER BY createdAt DESC'
    );
    res.json(experiments);
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// GET /api/experiments/:id — Get specific experiment with latest results
// ─────────────────────────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const experiment = await getAsync(
      'SELECT * FROM experiments WHERE id = ?',
      [req.params.id]
    );

    if (!experiment) {
      return res.status(404).json({ error: 'Experiment not found' });
    }

    const results = await getAsync(
      'SELECT * FROM results WHERE experimentId = ? ORDER BY createdAt DESC LIMIT 1',
      [req.params.id]
    );

    // Parse JSON fields if they exist
    if (results) {
      results.ciA = JSON.parse(results.ciA || '{}');
      results.ciB = JSON.parse(results.ciB || '{}');
      results.ciDiff = JSON.parse(results.ciDiff || '{}');
      results.pValues = JSON.parse(results.pValues || '[]');
      results.zStats = JSON.parse(results.zStats || '[]');
    }

    res.json({ experiment, results });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// POST /api/experiments — Create new experiment
// ─────────────────────────────────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      description,
      crA,
      crB,
      nA,
      nB,
      alpha = 0.05,
      tail = 'two',
      nSim = 1000,
      noise = 0,
      biasPct = 0,
      noveltyPct = 0,
    } = req.body;

    // Validation
    if (!name || crA === undefined || crB === undefined || !nA || !nB) {
      return res.status(400).json({
        error: 'Missing required fields: name, crA, crB, nA, nB',
      });
    }

    const result = await runAsync(
      `INSERT INTO experiments 
       (name, description, crA, crB, nA, nB, alpha, tail, nSim, noise, biasPct, noveltyPct, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, description, crA, crB, nA, nB, alpha, tail, nSim, noise, biasPct, noveltyPct, 'draft']
    );

    const experiment = await getAsync('SELECT * FROM experiments WHERE id = ?', [result.id]);
    res.status(201).json(experiment);
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Experiment name already exists' });
    }
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// POST /api/experiments/:id/simulate — Run simulation for experiment
// ─────────────────────────────────────────────────────────────────────────
router.post('/:id/simulate', async (req, res, next) => {
  try {
    const experiment = await getAsync(
      'SELECT * FROM experiments WHERE id = ?',
      [req.params.id]
    );

    if (!experiment) {
      return res.status(404).json({ error: 'Experiment not found' });
    }

    // Run simulation
    const config = {
      crA: experiment.crA,
      crB: experiment.crB,
      nA: experiment.nA,
      nB: experiment.nB,
      alpha: experiment.alpha,
      tail: experiment.tail,
      nSim: experiment.nSim,
      noise: experiment.noise,
      biasPct: experiment.biasPct,
      noveltyPct: experiment.noveltyPct,
    };

    const result = hypothesis.runExperimentTest(config);

    // Store results in database
    await runAsync(
      `INSERT INTO results 
       (experimentId, zStatistic, pValue, significant, absoluteLift, relativeLift, cohensH, mde,
        ciA, ciB, ciDiff, empiricalPower, theoreticalPower, typeIRate, typeIIRate,
        obsA, obsB, pValues, zStats)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        experiment.id,
        result.canonical.z,
        result.canonical.pVal,
        result.canonical.significant ? 1 : 0,
        result.absoluteLift,
        result.relativeLift,
        result.cohensH,
        result.mde,
        JSON.stringify(result.ciA),
        JSON.stringify(result.ciB),
        JSON.stringify(result.ciDiff),
        result.empiricalPower,
        result.theoreticalPower || null,
        result.typeIRate,
        result.typeIIRate,
        result.simOut.meanObsA,
        result.simOut.meanObsB,
        JSON.stringify(result.pValues),
        JSON.stringify(result.zStats),
      ]
    );

    // Update experiment status
    await runAsync(
      'UPDATE experiments SET status = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      ['completed', experiment.id]
    );

    res.json({
      experiment,
      results: {
        z: result.canonical.z,
        pVal: result.canonical.pVal,
        significant: result.canonical.significant,
        empiricalPower: result.empiricalPower,
        typeIIRate: result.typeIIRate,
        absoluteLift: result.absoluteLift,
        relativeLift: result.relativeLift,
        cohensH: result.cohensH,
        ciA: result.ciA,
        ciB: result.ciB,
        ciDiff: result.ciDiff,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// GET /api/experiments/:id/sample-size — Calculate required sample size
// ─────────────────────────────────────────────────────────────────────────
router.get('/:id/sample-size', async (req, res, next) => {
  try {
    const experiment = await getAsync(
      'SELECT * FROM experiments WHERE id = ?',
      [req.params.id]
    );

    if (!experiment) {
      return res.status(404).json({ error: 'Experiment not found' });
    }

    const mde = Math.abs(experiment.crB - experiment.crA);
    const requiredN = hypothesis.requiredSampleSize(
      experiment.crA,
      mde,
      experiment.alpha,
      0.8,
      experiment.tail
    );

    res.json({
      baseline: experiment.crA,
      target: experiment.crB,
      mde,
      requiredN,
      currentN: experiment.nA,
      sufficient: experiment.nA >= requiredN,
    });
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// PUT /api/experiments/:id — Update experiment
// ─────────────────────────────────────────────────────────────────────────
router.put('/:id', async (req, res, next) => {
  try {
    const { name, description, crA, crB, nA, nB, alpha, tail, nSim } = req.body;

    await runAsync(
      `UPDATE experiments 
       SET name = COALESCE(?, name),
           description = COALESCE(?, description),
           crA = COALESCE(?, crA),
           crB = COALESCE(?, crB),
           nA = COALESCE(?, nA),
           nB = COALESCE(?, nB),
           alpha = COALESCE(?, alpha),
           tail = COALESCE(?, tail),
           nSim = COALESCE(?, nSim),
           updatedAt = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, description, crA, crB, nA, nB, alpha, tail, nSim, req.params.id]
    );

    const experiment = await getAsync('SELECT * FROM experiments WHERE id = ?', [req.params.id]);
    res.json(experiment);
  } catch (error) {
    next(error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// DELETE /api/experiments/:id — Delete experiment
// ─────────────────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res, next) => {
  try {
    await runAsync('DELETE FROM experiments WHERE id = ?', [req.params.id]);
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
