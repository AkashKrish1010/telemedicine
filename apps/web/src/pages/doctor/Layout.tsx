import { Calendar, LayoutDashboard, Users } from 'lucide-react';
import { AppLayout } from '@/components/layout';

export default function DoctorLayout() {
  return (
    <AppLayout
      title="Doctor Workspace"
      subtitle="Consultations, tele-visits, EHR charting & prescriptions"
      nav={[
        { to: '/doctor', label: 'Practice Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
        { to: '/doctor/appointments', label: 'Consultations', icon: <Calendar className="w-4 h-4" /> },
        { to: '/doctor/patients', label: 'Consented Patients', icon: <Users className="w-4 h-4" /> },
      ]}
    />
  );
}
