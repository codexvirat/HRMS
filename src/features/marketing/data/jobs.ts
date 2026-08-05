export interface JobOpening {
  slug: string;
  title: string;
  department: string;
  location: string;
  type: string;
  description: string;
}

export const jobOpenings: JobOpening[] = [
  {
    slug: 'senior-fullstack-engineer',
    title: 'Senior Full Stack Engineer',
    department: 'Engineering',
    location: 'Remote',
    type: 'Full-time',
    description:
      'Build core PMS and POS features on our Next.js + PostgreSQL platform, working closely with product and design on enterprise-grade hospitality workflows.',
  },
  {
    slug: 'product-designer-enterprise-ux',
    title: 'Product Designer, Enterprise UX',
    department: 'Design',
    location: 'Remote',
    type: 'Full-time',
    description:
      'Design premium, data-dense dashboards for hotel and restaurant operators, balancing information density with clarity.',
  },
  {
    slug: 'customer-success-manager',
    title: 'Customer Success Manager',
    department: 'Customer Success',
    location: 'Hybrid',
    type: 'Full-time',
    description:
      'Own onboarding and retention for our hotel and restaurant customers, from single-property owners to multi-property franchise groups.',
  },
];
