import Hero from '@/components/Hero';
import FeatureStrip from '@/components/FeatureStrip';
import Stories from '@/components/Stories';
import Learn from '@/components/Learn';
import Music from '@/components/Music';
import Island from '@/components/Island';
import AppTour from '@/components/AppTour';
import ScreenTime from '@/components/ScreenTime';
import GrownUps from '@/components/GrownUps';
import Questions from '@/components/Questions';

export default function Home() {
  return (
    <>
      <Hero />
      <FeatureStrip />
      <Stories />
      <Learn />
      <Music />
      <Island />
      <AppTour />
      <ScreenTime />
      <GrownUps />
      <Questions />
    </>
  );
}
