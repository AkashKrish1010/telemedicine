import { Link } from 'react-router-dom';
import { Logo } from '@/components/layout';

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white">
      <header className="mx-auto max-w-6xl px-4 py-6 flex justify-between items-center">
        <Logo />
        <div className="flex gap-3">
          <Link to="/login" className="btn-secondary">Log in</Link>
          <Link to="/register/patient" className="btn-primary">Register</Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-16 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-800 tracking-tight">
          Quality healthcare, <span className="text-primary-600">wherever you are</span>
        </h1>
        <p className="mt-5 text-lg text-slate-600 max-w-2xl mx-auto">
          MediConnect brings patients and doctors together for secure video consultations,
          electronic health records, e-prescriptions, and consent-controlled data sharing —
          built on HL7 FHIR R4 interoperable records.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/register/patient" className="btn-primary px-6 py-3 text-base">I'm a patient</Link>
          <Link to="/register/doctor" className="btn-secondary px-6 py-3 text-base">I'm a doctor</Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { title: 'Book appointments', desc: 'Find approved doctors by specialization and pick an available slot in seconds.' },
          { title: 'Video consultations', desc: 'Secure 1:1 video calls with role-verified access, no third-party plugins.' },
          { title: 'E-Health Records', desc: 'Your conditions, vitals, labs and medications in one FHIR R4 compatible record.' },
          { title: 'Consent control', desc: 'You decide which doctor can access your health record, and can revoke anytime.' },
          { title: 'E-prescriptions', desc: 'Doctors issue digital prescriptions you can download as PDF after the visit.' },
          { title: 'Secure payments', desc: 'Pay consultation fees through a fully sandboxed test gateway.' },
        ].map((f) => (
          <div key={f.title} className="card">
            <h3 className="text-lg">{f.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        MediConnect · B.Tech Software Testing Capstone · All patient data on this platform is synthetic.
      </footer>
    </div>
  );
}
