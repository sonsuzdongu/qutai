import { Comparison } from './components/Comparison';
import { Download, Film, Highlights, HomeHero, LearnMore } from './components/Home';
import {
  Agent,
  BrowserFeatures,
  Footer,
  GetStarted,
  Header,
  Hero,
  Memory,
  OpenSource,
  Privacy,
  Statement,
  Status,
} from './components/Sections';

/** Which page the shared app is: the short home page (`/<lang>/`) or the whole tour of Qutai (`/<lang>/more/`, WEB-19). */
export type AppPage = 'home' | 'more';

export function App({ page = 'home' }: { page?: AppPage }) {
  if (page === 'more')
    return (
      <>
        <Header page="more/" />
        <main id="main">
          <Hero />
          <Statement />
          <Agent />
          <Memory />
          <Privacy />
          <BrowserFeatures />
          <Comparison />
          <GetStarted />
          <OpenSource />
          <Status />
        </main>
        <Footer />
      </>
    );
  return (
    <>
      <Header />
      <main id="main">
        <HomeHero />
        <Film />
        <Highlights />
        <Comparison />
        <LearnMore />
        <Download />
      </main>
      <Footer />
    </>
  );
}
