import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireGuest } from '@/components/guards';
import { Toaster } from '@/components/Toaster';
import LandingPage from '@/pages/landing/Landing';
import LoginPage from '@/pages/auth/Login';
import RegisterPatientPage from '@/pages/auth/RegisterPatient';
import RegisterDoctorPage from '@/pages/auth/RegisterDoctor';
import PatientLayout from '@/pages/patient/Layout';
import PatientDashboard from '@/pages/patient/Dashboard';
import PatientAppointments from '@/pages/patient/Appointments';
import PatientEhr from '@/pages/patient/Ehr';
import PatientBilling from '@/pages/patient/Billing';
import PatientConsent from '@/pages/patient/Consent';
import PatientPrescriptions from '@/pages/patient/Prescriptions';
import DoctorLayout from '@/pages/doctor/Layout';
import DoctorDashboard from '@/pages/doctor/Dashboard';
import DoctorAppointments from '@/pages/doctor/Appointments';
import DoctorPatients from '@/pages/doctor/Patients';
import AdminLayout from '@/pages/admin/Layout';
import AdminDashboard from '@/pages/admin/Dashboard';
import AdminDoctors from '@/pages/admin/Doctors';
import AdminAuditLogs from '@/pages/admin/AuditLogs';
import TestingLayout from '@/pages/testing/Layout';
import TestingDashboard from '@/pages/testing/Dashboard';
import TestingCases from '@/pages/testing/Cases';
import TestingRuns from '@/pages/testing/Runs';
import TestingDefects from '@/pages/testing/Defects';

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<RequireGuest><LoginPage /></RequireGuest>} />
        <Route path="/register/patient" element={<RequireGuest><RegisterPatientPage /></RequireGuest>} />
        <Route path="/register/doctor" element={<RequireGuest><RegisterDoctorPage /></RequireGuest>} />

        <Route path="/patient" element={<RequireAuth roles={['patient']}><PatientLayout /></RequireAuth>}>
          <Route index element={<PatientDashboard />} />
          <Route path="appointments" element={<PatientAppointments />} />
          <Route path="ehr" element={<PatientEhr />} />
          <Route path="prescriptions" element={<PatientPrescriptions />} />
          <Route path="billing" element={<PatientBilling />} />
          <Route path="consent" element={<PatientConsent />} />
        </Route>

        <Route path="/doctor" element={<RequireAuth roles={['doctor']}><DoctorLayout /></RequireAuth>}>
          <Route index element={<DoctorDashboard />} />
          <Route path="appointments" element={<DoctorAppointments />} />
          <Route path="patients" element={<DoctorPatients />} />
        </Route>

        <Route path="/admin" element={<RequireAuth roles={['admin']}><AdminLayout /></RequireAuth>}>
          <Route index element={<AdminDashboard />} />
          <Route path="doctors" element={<AdminDoctors />} />
          <Route path="audit-logs" element={<AdminAuditLogs />} />
        </Route>

        <Route path="/testing" element={<RequireAuth roles={['admin']}><TestingLayout /></RequireAuth>}>
          <Route index element={<TestingDashboard />} />
          <Route path="cases" element={<TestingCases />} />
          <Route path="runs" element={<TestingRuns />} />
          <Route path="defects" element={<TestingDefects />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
