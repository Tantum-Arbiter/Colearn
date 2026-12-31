import type { Metadata } from 'next';
import EducatorsHero from '@/components/educators/EducatorsHero';
import ProductCards from '@/components/educators/ProductCards';
import FactStrip from '@/components/educators/FactStrip';
import Reasons from '@/components/educators/Reasons';
import Promise from '@/components/educators/Promise';
import SchoolForm from '@/components/educators/SchoolForm';

export const metadata: Metadata = {
  title: 'Early Roots for Schools | Stories, Music and Reading for Young Learners',
  description:
    'Bring Early Roots into your classroom or nursery: picture books to read together, wind instruments played by blowing, and a gentle week of short activities. No adverts.',
  alternates: { canonical: '/educators' },
};

export default function EducatorsPage() {
  return (
    <>
      <EducatorsHero />
      <ProductCards />
      <FactStrip />
      <Reasons />
      <Promise />
      <SchoolForm />
    </>
  );
}
