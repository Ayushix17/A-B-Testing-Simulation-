/**
 * API Client — Centralized API communication
 */

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export const api = {
  // Experiments
  listExperiments: () =>
    fetch(`${API_BASE}/experiments`).then(r => r.json()),

  getExperiment: (id) =>
    fetch(`${API_BASE}/experiments/${id}`).then(r => r.json()),

  createExperiment: (data) =>
    fetch(`${API_BASE}/experiments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then(r => r.json()),

  updateExperiment: (id, data) =>
    fetch(`${API_BASE}/experiments/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then(r => r.json()),

  deleteExperiment: (id) =>
    fetch(`${API_BASE}/experiments/${id}`, { method: 'DELETE' }).then(r => r.json()),

  simulateExperiment: (id) =>
    fetch(`${API_BASE}/experiments/${id}/simulate`, { method: 'POST' }).then(r => r.json()),

  getSampleSize: (id) =>
    fetch(`${API_BASE}/experiments/${id}/sample-size`).then(r => r.json()),
};
