import { Bug, ClipboardCheck, FlaskConical, PlayCircle } from 'lucide-react';
import { AppLayout } from '@/components/layout';

export default function TestingLayout() {
  return (
    <AppLayout
      title="QA Testing Studio"
      subtitle="Test case repository, interactive execution runs & defect lifecycle"
      nav={[
        { to: '/testing', label: 'QA Overview', icon: <FlaskConical className="w-4 h-4" /> },
        { to: '/testing/cases', label: 'Test Cases', icon: <ClipboardCheck className="w-4 h-4" /> },
        { to: '/testing/runs', label: 'Test Runs', icon: <PlayCircle className="w-4 h-4" /> },
        { to: '/testing/defects', label: 'Defect Tracker', icon: <Bug className="w-4 h-4" /> },
      ]}
    />
  );
}
