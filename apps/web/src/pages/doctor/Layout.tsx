import { AppLayout } from '@/components/layout';

export default function DoctorLayout() {
  return (
    <AppLayout
      title="Doctor portal"
      nav={[
        { to: '/doctor', label: 'Dashboard' },
        { to: '/doctor/appointments', label: 'Appointments' },
        { to: '/doctor/patients', label: 'Patients' },
      ]}
    />
  );
}
