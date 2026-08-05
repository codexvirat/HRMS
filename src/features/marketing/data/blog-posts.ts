export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  author: string;
  publishedAt: string;
  category: string;
}

export const blogPosts: BlogPost[] = [
  {
    slug: 'unifying-hotel-and-restaurant-operations',
    title: 'Why Hotels and Restaurants Are Unifying Their Operations Software',
    excerpt:
      'Running separate systems for rooms and dining creates blind spots. Here is what changes when both live in one platform.',
    content:
      'Running separate systems for rooms and dining creates blind spots in revenue, inventory, and guest experience. A unified platform gives operators a single view of occupancy, orders, and stock across every property, which is why more multi-property groups are consolidating onto one system instead of stitching together a PMS and a POS.',
    author: 'Platform Team',
    publishedAt: '2026-06-12',
    category: 'Industry',
  },
  {
    slug: 'gst-ready-invoicing-explained',
    title: 'GST-Ready Invoicing: What Hospitality Businesses Need to Know',
    excerpt: 'A practical breakdown of what "GST-ready" actually means for your finance workflows.',
    content:
      'GST-ready invoicing means tax calculation, credit notes, and reporting are handled automatically at the point of sale and reservation, not bolted on afterward. This post walks through how that reduces reconciliation work at month-end.',
    author: 'Finance Team',
    publishedAt: '2026-05-28',
    category: 'Finance',
  },
  {
    slug: 'reducing-food-wastage-with-recipe-costing',
    title: 'Reducing Food Wastage with Recipe-Level Costing',
    excerpt:
      'How tracking consumption at the recipe level helps kitchens cut wastage without cutting corners.',
    content:
      'When inventory is tracked at the recipe level instead of just the ingredient level, kitchens can see exactly where wastage happens — over-portioning, spoilage, or prep loss — and fix it with data instead of guesswork.',
    author: 'Product Team',
    publishedAt: '2026-04-15',
    category: 'Operations',
  },
];
