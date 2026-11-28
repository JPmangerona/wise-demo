import axios from 'axios';

interface ApiErrorBody {
  message?: string | string[];
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return error instanceof Error ? error.message : fallback;
  }

  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  return message || fallback;
}

export function getEventSaveError(error: unknown): string {
  const fallback = 'Não foi possível salvar o evento. Tente novamente em instantes.';
  if (!axios.isAxiosError(error)) return fallback;
  if (!error.response) return 'Não foi possível conectar ao servidor. Confira sua conexão e tente novamente.';
  if (error.response.status >= 500) return fallback;
  return getApiErrorMessage(error, fallback);
}

// Instância centralizada do Axios apontando para o backend NestJS
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de Request: Injeta o token JWT automaticamente em cada requisição
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de Response: Redireciona para /login em caso de 401 (não autenticado)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Ignora a própria rota de login: ali o 401 significa "senha errada"
    // e o erro deve ser exibido no formulário, sem recarregar a página.
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
