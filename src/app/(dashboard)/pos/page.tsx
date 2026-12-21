import { redirect } from 'next/navigation';

/** The counter billing screen (with its table view) is the POS home. */
export default function PosIndexPage() {
  redirect('/pos/billing');
}
