import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:4001';

export const api = axios.create({ baseURL, headers: { 'Content-Type': 'application/json' } });

export function setAuthToken(token?: string) {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    localStorage.setItem('token', token);
  } else {
    delete api.defaults.headers.common['Authorization'];
    localStorage.removeItem('token');
  }
}

export function loadTokenFromStorage() {
  const t = localStorage.getItem('token');
  if (t) setAuthToken(t);
}

export type User = { id: string; name: string; email: string };
export type Project = { id: string; name: string; companyType: 'REAL_ESTATE'|'SOFTWARE'|'RETAIL' };
