import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore, type AuthUser } from '@/store/auth';
import { api } from '@/lib/api';

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (vars: { email: string; password: string }) => {
      return api.post<{
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      }>('/auth/login', vars);
    },
    onSuccess: (data) => {
      setSession(data.user, data.accessToken, data.refreshToken);
      const routeByRole: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        admin: '/admin',
      };
      navigate(routeByRole[data.user.role] ?? '/');
    },
  });
}

export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  return useMutation({
    mutationFn: async () => {
      await api.post('/auth/logout', {}).catch(() => undefined);
    },
    onSettled: () => {
      clearSession();
      window.location.href = '/';
    },
  });
}
