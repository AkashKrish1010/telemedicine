import { AppLayout } from '@/components/layout';

export default function AdminLayout() {
  return (
    <AppLayout
      title="Administration"
      nav={[
        { to: '/admin', label: 'Dashboard' },
        { to: '/admin/doctors', label: 'Doctor approvals' },
        { to: '/admin/audit-logs', label: 'Audit logs' },
        { to: '/testing', label: 'Testing dashboard' },
      ]}
    />
  );
}
