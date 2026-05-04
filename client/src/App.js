import React, { useState, useEffect } from 'react';
import { api } from './api';
import './App.css';

// ──────────────────────────────────────────────────────────────────────
// Main App Component
// ──────────────────────────────────────────────────────────────────────

function App() {
  const [currentPage, setCurrentPage] = useState('list'); // 'list' | 'create' | 'view'
  const [selectedExperiment, setSelectedExperiment] = useState(null);
  const [experiments, setExperiments] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadExperiments();
  }, []);

  const loadExperiments = async () => {
    try {
      setLoading(true);
      const data = await api.listExperiments();
      setExperiments(data);
    } catch (error) {
      console.error('Failed to load experiments:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="App">
      <Header />
      <Navigation currentPage={currentPage} setCurrentPage={setCurrentPage} />

      <main className="main-content">
        {currentPage === 'list' && (
          <ExperimentsList
            experiments={experiments}
            onSelect={(exp) => {
              setSelectedExperiment(exp);
              setCurrentPage('view');
            }}
            onRefresh={loadExperiments}
            loading={loading}
          />
        )}

        {currentPage === 'create' && (
          <CreateExperiment
            onCreated={() => {
              setCurrentPage('list');
              loadExperiments();
            }}
          />
        )}

        {currentPage === 'view' && selectedExperiment && (
          <ViewExperiment
            experimentId={selectedExperiment.id}
            onBack={() => {
              setCurrentPage('list');
              loadExperiments();
            }}
          />
        )}
      </main>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Header Component
// ──────────────────────────────────────────────────────────────────────

function Header() {
  return (
    <header className="header">
      <div className="header-content">
        <h1>📊 A/B Testing Platform</h1>
        <p>Statistical Hypothesis Testing with Monte Carlo Simulations</p>
      </div>
    </header>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Navigation Component
// ──────────────────────────────────────────────────────────────────────

function Navigation({ currentPage, setCurrentPage }) {
  return (
    <nav className="navbar">
      <button
        className={`nav-btn ${currentPage === 'list' ? 'active' : ''}`}
        onClick={() => setCurrentPage('list')}
      >
        📋 Experiments
      </button>
      <button
        className={`nav-btn ${currentPage === 'create' ? 'active' : ''}`}
        onClick={() => setCurrentPage('create')}
      >
        ➕ New Experiment
      </button>
    </nav>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Experiments List Component
// ──────────────────────────────────────────────────────────────────────

function ExperimentsList({ experiments, onSelect, onRefresh, loading }) {
  const handleDelete = async (id) => {
    if (window.confirm('Delete this experiment?')) {
      try {
        await api.deleteExperiment(id);
        onRefresh();
      } catch (error) {
        alert('Failed to delete experiment');
      }
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h2>My Experiments</h2>
        <button className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
          {loading ? 'Loading...' : '🔄 Refresh'}
        </button>
      </div>

      {experiments.length === 0 ? (
        <div className="empty-state">
          <p>No experiments yet. Create one to get started!</p>
        </div>
      ) : (
        <div className="experiments-grid">
          {experiments.map((exp) => (
            <div key={exp.id} className="experiment-card">
              <div className="card-header">
                <h3>{exp.name}</h3>
                <span className={`badge badge-${exp.status}`}>{exp.status}</span>
              </div>

              <div className="card-body">
                <p className="description">{exp.description || 'No description'}</p>

                <div className="experiment-details">
                  <div className="detail-item">
                    <span className="label">Control</span>
                    <span className="value">{(exp.crA * 100).toFixed(2)}%</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Treatment</span>
                    <span className="value">{(exp.crB * 100).toFixed(2)}%</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Sample/Group</span>
                    <span className="value">{exp.nA.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="card-footer">
                <button className="btn btn-primary" onClick={() => onSelect(exp)}>
                  View →
                </button>
                <button className="btn btn-danger" onClick={() => handleDelete(exp.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Create Experiment Component
// ──────────────────────────────────────────────────────────────────────

function CreateExperiment({ onCreated }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    crA: 0.1,
    crB: 0.13,
    nA: 2000,
    nB: 2000,
    alpha: 0.05,
    tail: 'two',
    nSim: 1000,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: name === 'name' || name === 'description' || name === 'tail' 
        ? value 
        : parseFloat(value) || parseInt(value),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.createExperiment(formData);
      onCreated();
    } catch (err) {
      setError(err.message || 'Failed to create experiment');
    } finally {
      setLoading(false);
    }
  };

  const mde = Math.abs(formData.crB - formData.crA);
  const lift = formData.crA > 0 ? ((formData.crB - formData.crA) / formData.crA * 100) : 0;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Create New Experiment</h2>
      </div>

      <form onSubmit={handleSubmit} className="form">
        {error && <div className="alert alert-error">{error}</div>}

        <div className="form-section">
          <h3>Experiment Details</h3>

          <div className="form-group">
            <label>Experiment Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g., Checkout Button Color Test"
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the experiment..."
              rows="3"
            />
          </div>
        </div>

        <div className="form-section">
          <h3>Conversion Rates</h3>

          <div className="form-row">
            <div className="form-group">
              <label>Control CR (%) *</label>
              <input
                type="number"
                name="crA"
                value={formData.crA * 100}
                onChange={(e) => setFormData({ ...formData, crA: parseFloat(e.target.value) / 100 })}
                step="0.1"
                min="0"
                max="100"
                required
              />
            </div>

            <div className="form-group">
              <label>Treatment CR (%) *</label>
              <input
                type="number"
                name="crB"
                value={formData.crB * 100}
                onChange={(e) => setFormData({ ...formData, crB: parseFloat(e.target.value) / 100 })}
                step="0.1"
                min="0"
                max="100"
                required
              />
            </div>
          </div>

          <div className="info-box">
            <p><strong>MDE:</strong> {(mde * 100).toFixed(2)} pp</p>
            <p><strong>Relative Lift:</strong> {lift.toFixed(1)}%</p>
          </div>
        </div>

        <div className="form-section">
          <h3>Sample Sizes</h3>

          <div className="form-row">
            <div className="form-group">
              <label>Control Samples *</label>
              <input
                type="number"
                name="nA"
                value={formData.nA}
                onChange={handleChange}
                min="10"
                required
              />
            </div>

            <div className="form-group">
              <label>Treatment Samples *</label>
              <input
                type="number"
                name="nB"
                value={formData.nB}
                onChange={handleChange}
                min="10"
                required
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Analysis Parameters</h3>

          <div className="form-row">
            <div className="form-group">
              <label>Significance Level (α)</label>
              <input
                type="number"
                name="alpha"
                value={formData.alpha}
                onChange={handleChange}
                step="0.01"
                min="0.01"
                max="0.1"
              />
            </div>

            <div className="form-group">
              <label>Test Tail</label>
              <select name="tail" value={formData.tail} onChange={handleChange}>
                <option value="two">Two-tailed</option>
                <option value="right">Right-tailed</option>
                <option value="left">Left-tailed</option>
              </select>
            </div>

            <div className="form-group">
              <label>Simulations</label>
              <input
                type="number"
                name="nSim"
                value={formData.nSim}
                onChange={handleChange}
                min="100"
                step="100"
              />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-large" disabled={loading}>
            {loading ? 'Creating...' : '✓ Create Experiment'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// View Experiment Component
// ──────────────────────────────────────────────────────────────────────

function ViewExperiment({ experimentId, onBack }) {
  const [experiment, setExperiment] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [sampleSize, setSampleSize] = useState(null);

  useEffect(() => {
    loadExperiment();
  }, [experimentId]);

  const loadExperiment = async () => {
    try {
      setLoading(true);
      const data = await api.getExperiment(experimentId);
      setExperiment(data.experiment);
      setResults(data.results);

      const ssData = await api.getSampleSize(experimentId);
      setSampleSize(ssData);
    } catch (error) {
      console.error('Failed to load experiment:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async () => {
    try {
      setSimulating(true);
      const data = await api.simulateExperiment(experimentId);
      setResults(data.results);
      loadExperiment(); // Reload to get updated status
    } catch (error) {
      alert('Simulation failed: ' + error.message);
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <div className="page"><p>Loading...</p></div>;
  if (!experiment) return <div className="page"><p>Experiment not found</p></div>;

  return (
    <div className="page">
      <div className="page-header">
        <button className="btn btn-secondary" onClick={onBack}>
          ← Back
        </button>
        <h2>{experiment.name}</h2>
      </div>

      {experiment.description && <p className="description">{experiment.description}</p>}

      <div className="grid-2">
        {/* Configuration Card */}
        <div className="card">
          <h3>Configuration</h3>
          <div className="details">
            <div className="detail-row">
              <span>Control CR</span>
              <strong>{(experiment.crA * 100).toFixed(2)}%</strong>
            </div>
            <div className="detail-row">
              <span>Treatment CR</span>
              <strong>{(experiment.crB * 100).toFixed(2)}%</strong>
            </div>
            <div className="detail-row">
              <span>Samples/Group</span>
              <strong>{experiment.nA.toLocaleString()}</strong>
            </div>
            <div className="detail-row">
              <span>Significance (α)</span>
              <strong>{experiment.alpha}</strong>
            </div>
            <div className="detail-row">
              <span>Test Tail</span>
              <strong>{experiment.tail}</strong>
            </div>
            <div className="detail-row">
              <span>Simulations</span>
              <strong>{experiment.nSim.toLocaleString()}</strong>
            </div>
          </div>
        </div>

        {/* Sample Size Card */}
        {sampleSize && (
          <div className="card">
            <h3>Sample Size Analysis</h3>
            <div className="details">
              <div className="detail-row">
                <span>Required (80% power)</span>
                <strong>{sampleSize.requiredN.toLocaleString()}</strong>
              </div>
              <div className="detail-row">
                <span>Current</span>
                <strong>{sampleSize.currentN.toLocaleString()}</strong>
              </div>
              <div className="detail-row">
                <span>Status</span>
                <strong className={sampleSize.sufficient ? 'text-success' : 'text-warning'}>
                  {sampleSize.sufficient ? '✓ Sufficient' : '⚠ Insufficient'}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Simulation Section */}
      <div className="card" style={{ marginTop: '20px' }}>
        <h3>Simulation</h3>
        {experiment.status === 'draft' ? (
          <p style={{ marginBottom: '15px' }}>Ready to run simulation. Click the button below to execute.</p>
        ) : (
          <p style={{ marginBottom: '15px' }}>Simulation completed. Click to run again.</p>
        )}
        <button
          className="btn btn-primary btn-large"
          onClick={handleSimulate}
          disabled={simulating}
        >
          {simulating ? '⏳ Running Simulation...' : '▶ Run Simulation'}
        </button>
      </div>

      {/* Results Section */}
      {results && (
        <div className="grid-2" style={{ marginTop: '20px' }}>
          {/* Statistical Significance */}
          <div className="card">
            <h3>Statistical Significance</h3>
            <div className="details">
              <div className="detail-row">
                <span>Z-Statistic</span>
                <strong>{results && (results.z !== undefined ? results.z.toFixed(3) : results.zStatistic !== undefined ? results.zStatistic.toFixed(3) : 'N/A')}</strong>
              </div>
              <div className="detail-row">
                <span>P-Value</span>
                <strong>{results && (results.pVal !== undefined ? results.pVal.toFixed(6) : results.pValue !== undefined ? results.pValue.toFixed(6) : 'N/A')}</strong>
              </div>
              <div className="detail-row">
                <span>Significant</span>
                <strong className={results && results.significant ? 'text-success' : 'text-danger'}>
                  {results && results.significant !== undefined ? (results.significant ? '✓ Yes' : '✗ No') : 'N/A'}
                </strong>
              </div>
            </div>
          </div>

          {/* Effect Size */}
          <div className="card">
            <h3>Effect Size</h3>
            <div className="details">
              <div className="detail-row">
                <span>Absolute Lift</span>
                <strong>{results && results.absoluteLift !== undefined ? (results.absoluteLift * 100).toFixed(2) + 'pp' : 'N/A'}</strong>
              </div>
              <div className="detail-row">
                <span>Relative Lift</span>
                <strong>{results && results.relativeLift !== undefined ? (results.relativeLift * 100).toFixed(1) + '%' : 'N/A'}</strong>
              </div>
              <div className="detail-row">
                <span>Cohen's h</span>
                <strong>{results && results.cohensH !== undefined ? results.cohensH.toFixed(3) : 'N/A'}</strong>
              </div>
            </div>
          </div>

          {/* Power Analysis */}
          <div className="card">
            <h3>Power Analysis</h3>
            <div className="details">
              <div className="detail-row">
                <span>Empirical Power</span>
                <strong>{results && results.empiricalPower !== undefined ? (results.empiricalPower * 100).toFixed(1) + '%' : 'N/A'}</strong>
              </div>
              <div className="detail-row">
                <span>Type II Error</span>
                <strong>{results && results.typeIIRate !== undefined ? (results.typeIIRate * 100).toFixed(1) + '%' : 'N/A'}</strong>
              </div>
            </div>
          </div>

          {/* Confidence Intervals */}
          <div className="card">
            <h3>Confidence Intervals (95%)</h3>
            <div className="details">
              <div className="detail-row">
                <span>Control</span>
                <strong>
                  {results && results.ciA ? 
                    `[${(results.ciA.lower * 100).toFixed(2)}%, ${(results.ciA.upper * 100).toFixed(2)}%]` 
                    : 'N/A'}
                </strong>
              </div>
              <div className="detail-row">
                <span>Treatment</span>
                <strong>
                  {results && results.ciB ? 
                    `[${(results.ciB.lower * 100).toFixed(2)}%, ${(results.ciB.upper * 100).toFixed(2)}%]` 
                    : 'N/A'}
                </strong>
              </div>
              <div className="detail-row">
                <span>Difference</span>
                <strong>
                  {results && results.ciDiff ? 
                    `[${(results.ciDiff.lower * 100).toFixed(2)}pp, ${(results.ciDiff.upper * 100).toFixed(2)}pp]` 
                    : 'N/A'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
