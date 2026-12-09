/** Normalizes doctor display names so "Dr." is never duplicated. */
export function formatDoctorName(name?: string | null): string {
  const clean = (name ?? '').trim();
  if (!clean) return 'Doctor';
  return /^dr\.?\s+/i.test(clean) ? clean : `Dr. ${clean}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function appointmentBadge(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'badge-yellow';
    case 'CONFIRMED':
      return 'badge-green';
    case 'IN_CONSULT':
      return 'badge-teal';
    case 'COMPLETED':
      return 'badge-blue';
    case 'CANCELLED':
    case 'REJECTED':
      return 'badge-red';
    default:
      return 'badge-gray';
  }
}

export function initials(name?: string | null): string {
  const parts = (name ?? 'U').replace(/^dr\.?\s+/i, '').trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'U';
}
