import {
  Calendar,
  CreditCard,
  FileText,
  HeartPulse,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { AppLayout } from '@/components/layout';

export default function PatientLayout() {
  return (
    <AppLayout
      title="Patient Portal"
      subtitle="Appointments, consent-gated EHR, prescriptions & billing"
      nav={[
        { to: '/patient', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
        { to: '/patient/appointments', label: 'Appointments', icon: <Calendar className="w-4 h-4" /> },
        { to: '/patient/ehr', label: 'Health Record', icon: <HeartPulse className="w-4 h-4" /> },
        { to: '/patient/prescriptions', label: 'Prescriptions', icon: <FileText className="w-4 h-4" /> },
        { to: '/patient/billing', label: 'Billing', icon: <CreditCard className="w-4 h-4" /> },
        { to: '/patient/consent', label: 'Consent Privacy', icon: <ShieldCheck className="w-4 h-4" /> },
      ]}
    />
  );
}
