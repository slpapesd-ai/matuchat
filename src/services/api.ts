import { API_URL } from '../constants';

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  return response;
};

export const getPosts = () => apiFetch('/posts').then(res => res.json());
export const getUser = (id: number) => apiFetch(`/users/${id}`).then(res => res.json());
export const login = (data: any) => apiFetch('/login', {
  method: 'POST',
  body: JSON.stringify(data),
}).then(res => res.json());

export const register = (data: any) => apiFetch('/register', {
  method: 'POST',
  body: JSON.stringify(data),
}).then(res => res.json());

export const createPost = (data: any) => apiFetch('/posts', {
  method: 'POST',
  body: JSON.stringify(data),
}).then(res => res.json());

// Add more as needed
