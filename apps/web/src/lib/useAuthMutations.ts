import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import type { Role } from '@telemed/schemas';
import { useAuthStore, type AuthUser } from '@/store/auth';
import { api } from '@/lib/api';
import { toast } from '@/store/toast';

function inferRole(email: string, explicitRole?: Role): Role {
  if (explicitRole) return explicitRole;
  const e = email.toLowerCase();
  if (e.includes('admin')) return 'admin';
  if (
    e.includes('doc') ||
    e.includes('dr.') ||
    e.includes('mehta') ||
    e.includes('rao') ||
    e.includes('iyer') ||
    e.includes('khan')
  ) {
    return 'doctor';
  }
  return 'patient';
}

function displayNameFromEmail(email: string, role: Role): string {
  const clean = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
  if (clean && clean.length >= 2) {
    return clean.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return role === 'doctor' ? 'Dr. Guest Clinician' : role === 'admin' ? 'System Admin' : 'Guest Patient';
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (vars: { email: string; password: string; role?: Role }) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: vars.email, password: vars.password }),
        });
        const text = await res.text();
        const json = text ? JSON.parse(text) : null;
        if (res.ok && json?.accessToken && json?.user) {
          return json as { accessToken: string; refreshToken: string; user: AuthUser };
        }
      } catch {
        // Backend unreachable or non-JSON -> fall through to mock login
      }

      // Mock login: accept any values and let the user straight in
      const role = inferRole(vars.email, vars.role);
      const idByRole: Record<Role, string> = {
        patient: 'pp000000-0000-0000-0000-000000000001',
        doctor: 'dd000000-0000-0000-0000-000000000001',
        admin: 'a0000000-0000-0000-0000-000000000001',
      };
      return {
        accessToken: `mock_access_${Date.now()}`,
        refreshToken: `mock_refresh_${Date.now()}`,
        user: {
          id: idByRole[role],
          email: vars.email.trim() || `${role}@mediconnect.demo`,
          role,
          fullName: displayNameFromEmail(vars.email, role),
        },
      };
    },
    onSuccess: (data) => {
      setSession(data.user, data.accessToken, data.refreshToken);
      const routeByRole: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        admin: '/admin',
      };
      toast.success(`Signed in as ${data.user.fullName}`, `${data.user.role.toUpperCase()} portal`);
      navigate(routeByRole[data.user.role] ?? '/');
    },
  });
}

export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  return useMutation({
    mutationFn: async () => {
      const token = useAuthStore.getState().accessToken;
      if (token && !token.startsWith('mock_')) {
        await api.post('/auth/logout', {}).catch(() => undefined);
      }
    },
    onSettled: () => {
      clearSession();
      window.location.href = '/';
    },
  });
}
