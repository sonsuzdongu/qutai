import type { MessageKey } from '../i18n/en';
import { useI18n } from '../lib/i18n';
import { PLAY_URL } from '../lib/site';
import { Icon, type IconName } from './Icon';
import { Miniature, type ArtName } from './Miniature';
import { Beta } from './Sections';

// The home page (WEB-19): three things up front (the assistant that knows you, ad blocking, planning), the
// comparison table, and a link to everything else on /<lang>/more/.

export function HomeHero() {
  const { t, lang } = useI18n();
  const points: { key: MessageKey; icon: IconName }[] = [
    { key: 'home.chip1', icon: 'bookmark' },
    { key: 'home.chip2', icon: 'shield' },
    { key: 'home.chip3', icon: 'calendar' },
  ];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">{t('home.eyebrow')}</p>
        <h1 id="hero-title">{t('home.title')}</h1>
        <p className="tagline">{t('home.tagline')}</p>
        <p className="lede">{t('home.lede')}</p>
        <div className="hero-actions">
          <a className="play-badge" href={PLAY_URL}>
            <img src={`/img/google-play-${lang}.png`} alt={t('hero.play')} width={lang === 'tr' ? 646 : 564} height={lang === 'tr' ? 192 : 168} />
          </a>
          <a className="button primary" href="#beta">
            <Icon name="phone" size={20} />
            {t('hero.beta')}
          </a>
        </div>
      </div>
      <div className="hero-art">
        <div className="hero-art-frame">
          <Miniature name="hero" ratio="3x2" sizes="(min-width: 1200px) 1100px, 100vw" priority />
        </div>
        <div className="hero-plaque">
          <ul className="hero-points">
            {points.map((c) => (
              <li key={c.key}>
                <Icon name={c.icon} size={16} />
                {t(c.key)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

type HighlightId = 'assistant' | 'blocking' | 'planning';

const HIGHLIGHTS: { id: HighlightId; art?: ArtName; icons: [IconName, IconName, IconName]; band?: boolean }[] = [
  { id: 'assistant', art: 'memory', icons: ['phone', 'hand', 'key'] },
  { id: 'blocking', icons: ['shield', 'sliders', 'list'], band: true },
  { id: 'planning', art: 'booking', icons: ['calendar', 'call', 'check'] },
];

/** No painting for blocking: three plain tiles saying what goes away. */
function BlockedTiles() {
  const { t } = useI18n();
  const tiles: { icon: IconName; key: MessageKey }[] = [
    { icon: 'shield', key: 'home.blocking.tile1' },
    { icon: 'audio', key: 'home.blocking.tile2' },
    { icon: 'cookie', key: 'home.blocking.tile3' },
  ];
  return (
    <ul className="blocked-tiles" aria-label={t('home.blocking.tilesLabel')}>
      {tiles.map((x) => (
        <li key={x.key}>
          <Icon name={x.icon} size={28} />
          <span>{t(x.key)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Highlights() {
  const { t } = useI18n();
  return (
    <>
      {HIGHLIGHTS.map((h, i) => {
        const inner = (
          <div className={`memory highlight${i % 2 ? ' flip' : ''}`}>
            <div className="memory-art reveal">{h.art ? <Miniature name={h.art} /> : <BlockedTiles />}</div>
            <div className="reveal">
              <p className="kicker">{t(`home.${h.id}.kicker`)}</p>
              <h2 id={`${h.id}-title`}>{t(`home.${h.id}.title`)}</h2>
              <p className="memory-body">{t(`home.${h.id}.body`)}</p>
              <ul>
                {h.icons.map((icon, n) => (
                  <li key={icon}>
                    <Icon name={icon} size={20} />
                    <span>{t(`home.${h.id}.point${(n + 1) as 1 | 2 | 3}`)}</span>
                  </li>
                ))}
              </ul>
              {h.id === 'blocking' && <p className="highlight-note">{t('home.blocking.note')}</p>}
            </div>
          </div>
        );
        return (
          <section key={h.id} id={h.id} className={h.band ? 'band alt' : undefined} aria-labelledby={`${h.id}-title`}>
            {inner}
          </section>
        );
      })}
    </>
  );
}

export function LearnMore() {
  const { t, lang } = useI18n();
  return (
    <section id="more" className="section learn-more" aria-labelledby="more-title">
      <h2 id="more-title">{t('home.more.title')}</h2>
      <p className="lede">{t('home.more.body')}</p>
      <p className="learn-more-actions">
        <a className="button primary" href={`/${lang}/more/`}>
          {t('home.more.link')}
          <Icon name="arrow" size={18} />
        </a>
        <a className="button secondary" href={`/${lang}/features/`}>
          {t('home.more.features')}
        </a>
      </p>
    </section>
  );
}

export function Download() {
  const { t, lang } = useI18n();
  return (
    <section className="band dark start" aria-labelledby="get-title">
      <div className="section">
        <div className="section-head reveal">
          <p className="kicker">{t('home.get.kicker')}</p>
          <h2 id="get-title">{t('home.get.title')}</h2>
          <p className="lede">{t('home.get.body')}</p>
        </div>
        <p className="get-play reveal">
          <a className="play-badge" href={PLAY_URL}>
            <img src={`/img/google-play-${lang}.png`} alt={t('hero.play')} width={lang === 'tr' ? 646 : 564} height={lang === 'tr' ? 192 : 168} />
          </a>
        </p>
        <Beta />
      </div>
    </section>
  );
}

/** The promo film (WEB-21): the visitor's language, loaded only when played; the poster is the only thing fetched up front. */
export function Film() {
  const { t, lang } = useI18n();
  return (
    <section id="film" className="section film" aria-labelledby="film-title">
      <div className="section-head reveal">
        <p className="kicker">{t('home.film.kicker')}</p>
        <h2 id="film-title">{t('home.film.title')}</h2>
      </div>
      <div className="film-frame reveal">
        <video
          controls
          playsInline
          preload="none"
          poster={`/video/qutai-film-${lang}.jpg`}
          width={1280}
          height={720}
          aria-describedby="film-note"
        >
          <source src={`/video/qutai-film-${lang}.mp4`} type="video/mp4" />
        </video>
      </div>
      <p id="film-note" className="film-note">
        {t('home.film.note')}
      </p>
    </section>
  );
}

