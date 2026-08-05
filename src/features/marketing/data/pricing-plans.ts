export interface PricingPlan {
  slug: string;
  name: string;
  description: string;
  monthlyPrice: number;
  highlighted?: boolean;
  features: string[];
}

export const pricingPlans: PricingPlan[] = [
  {
    slug: 'starter',
    name: 'Starter',
    description: 'For single-property hotels or restaurants getting started.',
    monthlyPrice: 49,
    features: ['1 property', 'Hotel PMS or Restaurant POS', 'Basic inventory', 'Email support'],
  },
  {
    slug: 'growth',
    name: 'Growth',
    description: 'For growing businesses running both hotel and restaurant operations.',
    monthlyPrice: 149,
    highlighted: true,
    features: [
      'Up to 5 properties',
      'Hotel PMS + Restaurant POS',
      'Full inventory & finance',
      'CRM & loyalty',
      'Priority support',
    ],
  },
  {
    slug: 'enterprise',
    name: 'Enterprise',
    description: 'For chains and franchises that need multi-property scale.',
    monthlyPrice: 0,
    features: [
      'Unlimited properties',
      'All modules included',
      'AI forecasting & BI',
      'Dedicated account manager',
      'Custom integrations',
    ],
  },
];
