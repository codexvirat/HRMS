import type { Metadata } from 'next';
import { formatMoney } from '@/lib/money';
import { notFound } from 'next/navigation';

import { getPublicMenu } from '@/features/pos/data/menu';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const menu = await getPublicMenu(slug);
  return { title: menu ? `${menu.organizationName} — Menu` : 'Menu' };
}

export default async function PublicMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const menu = await getPublicMenu(slug);

  if (!menu) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">{menu.organizationName}</h1>
      <p className="text-muted-foreground mt-1 text-sm">Menu</p>

      {menu.categories.length === 0 ? (
        <p className="text-muted-foreground mt-8 text-sm">The menu isn&apos;t available yet.</p>
      ) : (
        <div className="mt-8 grid gap-8">
          {menu.categories.map((category) => (
            <div key={category.id}>
              <h2 className="text-lg font-semibold">{category.name}</h2>
              <ul className="mt-3 grid gap-3">
                {category.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      {item.description && (
                        <p className="text-muted-foreground text-sm">{item.description}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-medium">{formatMoney(item.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
