import { redirect } from 'next/navigation';

export default function PmsIndexPage() {
  redirect('/pms/reservations');
}
