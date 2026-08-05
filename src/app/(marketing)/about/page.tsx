import type { Metadata } from 'next';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/features/marketing/components/page-header';

export const metadata: Metadata = {
  title: 'About',
  description: 'Building the operating system for hospitality businesses.',
};

const values = [
  {
    title: 'Built for operators',
    description:
      'Every workflow is designed with front-desk staff, kitchen teams, and finance in mind — not just the boardroom.',
  },
  {
    title: 'Enterprise-grade from day one',
    description:
      'Multi-tenant architecture, RBAC, and audit logging are foundational, not bolted on later.',
  },
  {
    title: 'One system, every property type',
    description:
      'Hotels, resorts, hostels, villas, restaurants, cafes, and cloud kitchens all run on the same platform.',
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="Our mission"
        description="We're building the operating system that hotels and restaurants use to run their entire business — from reservation to reconciliation."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 md:grid-cols-3">
          {values.map((value) => (
            <Card key={value.title}>
              <CardHeader>
                <CardTitle>{value.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">{value.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
