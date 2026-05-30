import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true, // Importante per inviare/ricevere i cookie di sessione
});

export default api;
