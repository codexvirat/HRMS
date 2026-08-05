export interface FaqItem {
  question: string;
  answer: string;
}

export const faqItems: FaqItem[] = [
  {
    question: 'What types of businesses can use this platform?',
    answer:
      'Hotels, resorts, hostels, villas, restaurants, cafes, cloud kitchens, and multi-property or franchise businesses that need PMS, POS, inventory, and finance in one place.',
  },
  {
    question: 'Can I run both a hotel and a restaurant on the same account?',
    answer:
      'Yes. The Growth and Enterprise plans include both Hotel PMS and Restaurant POS modules under a single multi-tenant organization.',
  },
  {
    question: 'Is my data isolated from other organizations?',
    answer:
      'Yes. Every organization is fully isolated at the data layer, with role-based access control and audit logging on every account.',
  },
  {
    question: 'Do you support GST and tax compliance?',
    answer:
      'The Finance module is GST-ready out of the box, with tax reports, invoices, and credit notes built in.',
  },
  {
    question: 'Can I integrate with booking channels like Booking.com or Airbnb?',
    answer:
      'Channel integrations (Booking.com, Airbnb, Goibibo, Agoda, Expedia) are on the roadmap as part of the Integrations module.',
  },
  {
    question: 'How do I get started?',
    answer:
      'Book a demo and our team will walk you through setup for your specific property type and business size.',
  },
];
