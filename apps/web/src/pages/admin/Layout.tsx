import { LayoutDashboard, ScrollText, UserCheck } from 'lucide-react';
import { AppLayout } from '@/components/layout';

export default function AdminLayout() {
  return (
    <AppLayout
      title="Administration Portal"
      subtitle="Practitioner credentialing, live metrics & immutable audit logs"
      nav={[
        { to: '/admin', label: 'System Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
        { to: '/admin/doctors', label: 'Doctor Approvals', icon: <UserCheck className="w-4 h-4" /> },
        { to: '/admin/audit-logs', label: 'Audit Logs', icon: <ScrollText className="w-4 h-4" /> },
      ]}
    />
  );
}
