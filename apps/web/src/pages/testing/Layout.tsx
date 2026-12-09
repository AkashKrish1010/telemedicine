import { AppLayout } from '@/components/layout';

export default function TestingLayout() {
  return (
    <AppLayout
      title="Software Testing Dashboard"
      nav={[
        { to: '/testing', label: 'Overview' },
        { to: '/testing/cases', label: 'Test cases' },
        { to: '/testing/defects', label: 'Defects' },
      ]}
    />
  );
}
