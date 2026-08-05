export interface CustomerStory {
  slug: string;
  customer: string;
  industry: string;
  summary: string;
  quote: string;
  quoteAuthor: string;
  results: string[];
}

export const customerStories: CustomerStory[] = [
  {
    slug: 'coastal-hospitality-group',
    customer: 'Coastal Hospitality Group',
    industry: 'Resort chain, 6 properties',
    summary:
      'Consolidated six separate booking systems onto one multi-property platform, cutting reconciliation time significantly.',
    quote:
      'We finally have one dashboard for occupancy and revenue across all six resorts instead of six spreadsheets.',
    quoteAuthor: 'Operations Director',
    results: ['6 properties unified', 'Faster month-end close', 'Single guest loyalty program'],
  },
  {
    slug: 'urban-cloud-kitchens',
    customer: 'Urban Cloud Kitchens',
    industry: 'Cloud kitchen network',
    summary:
      'Used recipe-level inventory tracking to cut food wastage and standardize costing across 12 kitchen brands.',
    quote:
      'Recipe costing gave us visibility we never had — we know the margin on every dish, every day.',
    quoteAuthor: 'Head of Operations',
    results: ['12 brands on one platform', 'Reduced wastage', 'Standardized recipe costing'],
  },
];
