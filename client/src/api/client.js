import axios from 'axios';

const api = axios.create({
  baseURL: '/api/reports',
  timeout: 15000,
});

export async function fetchParameters() {
  const { data } = await api.get('/parameters');
  return data;
}

export async function fetchMachines() {
  const { data } = await api.get('/machines');
  return data;
}

export async function fetchReports(params = {}) {
  const { data } = await api.get('/', { params });
  return data;
}

export async function fetchTargets() {
  const { data } = await api.get('/targets');
  return data;
}

export async function saveTargetSpec(payload) {
  const { data } = await api.put('/targets', payload);
  return data;
}
