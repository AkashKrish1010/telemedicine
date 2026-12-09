import { AppLayout } from '@/components/layout';

export default function PatientLayout() {
  return (
    <AppLayout
      title="Patient portal"
      nav={[
        { to: '/patient', label: 'Dashboard' },
        { to: '/patient/appointments', label: 'Appointments' },
        { to: '/patient/ehr', label: 'Health record' },
        { to: '/patient/prescriptions', label: 'Prescriptions' },
        { to: '/patient/billing', label: 'Billing' },
        { to: '/patient/consent', label: 'Consent' },
      ]}
    />
  );
}
