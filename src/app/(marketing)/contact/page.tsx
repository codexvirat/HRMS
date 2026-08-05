import type { Metadata } from 'next';

import { ContactForm } from '@/features/marketing/components/contact-form';
import { PageHeader } from '@/features/marketing/components/page-header';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with our team.',
};

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Get in touch"
        description="Have a question about the platform? Send us a message and we'll respond within one business day."
      />
      <div className="mx-auto max-w-lg px-6 pb-24">
        <ContactForm />
      </div>
    </>
  );
}
