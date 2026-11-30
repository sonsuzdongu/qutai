/**
 * The comparison table: the single source for both languages. Facts (state, source, date) are shared;
 * only labels and notes are translated.
 *
 * Updating it
 * - Qutai's column (`QUTAI`) follows the app's code and the owner's checklist (`checklist.md` at the repo root).
 *   When a feature changes there, change the cell's state and its notes here.
 * - A competitor cell must come from the vendor's own current page (feature page, help centre, pricing page or
 *   the app's store listing) about the MOBILE app. Put the URL in `source` and the day you read it in `checked`.
 *   Exception: the owner's own test of the mobile app, with no `source`, a note that says it was our test, and
 *   the test's day in `checked` (the `agent` cells of Brave and Opera, 25 Nov 2026).
 *   If no such page settles it, use `unknown` (shown as a neutral dash, never as "no").
 * - Only the mobile app counts: a feature that exists only in the desktop version is `no` for that row.
 * - Write notes in your own words; never copy a vendor's text.
 * - Change `CHECKED` (the date shown above the table) when you re-check the table.
 */
export type State = 'yes' | 'partial' | 'no' | 'unknown';
export type Lang = 'en' | 'tr';
type Text = { en: string; tr: string };

export type Cell = {
  state: State;
  /** For the price row, a short value shown instead of a state label. */
  value?: Text;
  note?: Text;
  source?: string;
  checked?: string;
};

export type RowId =
  | 'agent'
  | 'research'
  | 'phoneHandoffs'
  | 'memoryForms'
  | 'byok'
  | 'noAccount'
  | 'directToProvider'
  | 'confirmations'
  | 'openSource'
  | 'adblock'
  | 'reader'
  | 'backgroundAudio'
  | 'sync'
  | 'availability'
  | 'price';

export type Group = { id: string; label: Text; rows: { id: RowId; label: Text }[] };

export const CHECKED = '2026-11-14';
export const REPO = 'https://github.com/sonsuzdongu/qutai';

export const GROUPS: Group[] = [
  {
    id: 'assistant',
    label: { en: 'The assistant', tr: 'Asistan' },
    rows: [
      {
        id: 'agent',
        label: { en: 'Acts on web pages for you (taps, types, fills forms)', tr: 'Sayfalarda sizin için işlem yapar (dokunur, yazar, form doldurur)' },
      },
      {
        id: 'research',
        label: { en: 'Research across pages or tabs, with sources', tr: 'Sayfalar ya da sekmeler arasında kaynaklı araştırma' },
      },
      {
        id: 'phoneHandoffs',
        label: { en: 'Calendar, calls and messages from the assistant', tr: 'Asistandan takvim, arama ve mesaj' },
      },
      {
        id: 'memoryForms',
        label: { en: 'Remembers your details and uses them in forms', tr: 'Bilgilerinizi hatırlayıp formlarda kullanır' },
      },
    ],
  },
  {
    id: 'control',
    label: { en: 'Your AI, your data', tr: 'Yapay zekânız, verileriniz' },
    rows: [
      {
        id: 'byok',
        label: { en: 'Your own AI key or model, or a choice of models', tr: 'Kendi yapay zekâ anahtarınızı ya da modelinizi kullanma veya model seçebilme' },
      },
      { id: 'noAccount', label: { en: 'The assistant works without an account', tr: 'Asistan hesap olmadan çalışır' } },
      {
        id: 'directToProvider',
        label: {
          en: 'AI requests can go straight to a provider you choose, with no server in between',
          tr: 'Yapay zekâ istekleri, isterseniz aracı sunucu olmadan seçtiğiniz sağlayıcıya gider',
        },
      },
      {
        id: 'confirmations',
        label: {
          en: 'Asks before actions; per-site permissions for the assistant',
          tr: 'İşlemden önce sorar; asistan için site bazında izinler',
        },
      },
      { id: 'openSource', label: { en: 'Open-source app', tr: 'Açık kaynak uygulama' } },
    ],
  },
  {
    id: 'browser',
    label: { en: 'Browser', tr: 'Tarayıcı' },
    rows: [
      { id: 'adblock', label: { en: 'Built-in ad and tracker blocking', tr: 'Yerleşik reklam ve izleyici engelleme' } },
      { id: 'reader', label: { en: 'Reader mode or read aloud', tr: 'Okuma modu ya da sesli okuma' } },
      { id: 'backgroundAudio', label: { en: 'Keeps playing in the background', tr: 'Arka planda çalmaya devam eder' } },
    ],
  },
  {
    id: 'availability',
    label: { en: 'Availability', tr: 'Erişim' },
    rows: [
      { id: 'sync', label: { en: 'Sync across devices', tr: 'Cihazlar arası eşitleme' } },
      { id: 'availability', label: { en: 'In the App Store or Google Play', tr: 'App Store’da ya da Google Play’de' } },
      { id: 'price', label: { en: 'Price of the AI features', tr: 'Yapay zekâ özelliklerinin fiyatı' } },
    ],
  },
];

export type Product = {
  id: string;
  name: string;
  platforms: Text;
  cells: Record<RowId, Cell>;
};

const t = (en: string, tr: string): Text => ({ en, tr });
const src = (path: string) => `${REPO}/blob/main/${path}`;

/** Qutai: what is in the code today (on Google Play, App Store in beta; not every feature tried on every device). */
export const QUTAI: Product = {
  id: 'qutai',
  name: 'Qutai',
  platforms: t('iPhone, iPad, Mac and Android', 'iPhone, iPad, Mac ve Android'),
  cells: {
    agent: {
      state: 'yes',
      note: t(
        'Taps, types, selects, navigates and fixes form errors. It only posts or pays after you approve in Qutai’s own window, and paying is off by default.',
        'Dokunur, yazar, seçer, gezinir, form hatalarını düzeltir. Paylaşım ve ödemeyi ancak siz Qutai’ın penceresinde onayladıktan sonra yapar (ödeme varsayılan olarak kapalı).',
      ),
      source: src('src/agent/tools.ts'),
    },
    research: {
      state: 'yes',
      note: t('Deep research with sources; reads other tabs and PDFs without switching.', 'Kaynak gösteren derin araştırma; diğer sekmeleri ve PDF’leri, onlara geçmeden okur.'),
      source: src('README.md'),
    },
    phoneHandoffs: {
      state: 'yes',
      note: t(
        'Reads and writes to your calendar with your approval. Calls, texts, WhatsApp and email, even to a contact it looks up by name, come as a button or a draft, and you do the sending.',
        'Onayınızla takviminizi okur ve takviminize yazar. Arama, SMS, WhatsApp ve e-postada (rehberden adıyla bulduğu kişiye bile) yalnızca bir düğme ya da taslak hazırlar; göndermeyi siz yaparsınız.',
      ),
      source: src('src/agent/tools.ts'),
    },
    memoryForms: {
      state: 'yes',
      note: t(
        'Kept on the phone. It asks on each site before entering your details, ID numbers reach the AI only as a label, and it never fills in passwords or cards.',
        'Telefonda saklanır. Bilgilerinizi girmeden önce her site için ayrı sorar. Kimlik numaraları yapay zekâya yalnızca etiket olarak gider; şifre ve kart asla.',
      ),
      source: src('src/agent/personalData.ts'),
    },
    byok: {
      state: 'yes',
      note: t(
        'Anthropic, OpenAI, Gemini, OpenRouter or your own server; pick a model for each conversation.',
        'Anthropic, OpenAI, Gemini, OpenRouter ya da kendi sunucunuz; modeli her sohbet için ayrı seçebilirsiniz.',
      ),
      source: src('README.md'),
    },
    noAccount: {
      state: 'yes',
      note: t('No Qutai account needed with your own key. Qutai Credits, the optional paid service, need one.', 'Kendi anahtarınızla Qutai hesabı gerekmez; isteğe bağlı, ücretli hizmet olan Qutai Kredileri için hesap gerekir.'),
      source: src('README.md'),
    },
    directToProvider: {
      state: 'yes',
      note: t(
        'With your own key, requests go from the phone straight to your provider, with no Qutai server in between. With Qutai Credits, they pass through Qutai’s server, which doesn’t store or log them.',
        'Kendi anahtarınızla istekler telefondan doğrudan sağlayıcınıza gider; arada Qutai sunucusu olmaz. Qutai Kredileriyle istekler Qutai sunucusundan geçer; orada saklanmaz, kayda geçirilmez.',
      ),
      source: src('src/ai/providers.ts'),
    },
    confirmations: {
      state: 'yes',
      note: t('Per site: allow, ask, read only or blocked.', 'Site bazında: izin ver, sor, salt okunur ya da engelli.'),
      source: src('src/agent/sitePolicy.ts'),
    },
    openSource: { state: 'yes', note: t('Apache License 2.0.', 'Apache Lisansı 2.0.'), source: src('LICENSE') },
    adblock: {
      state: 'yes',
      note: t(
        'Pick filter lists (EasyList, EasyPrivacy, AdGuard Turkish) or add one by its address. It blocks whole domains, and you can add your own rules.',
        'Filtre listelerini siz seçersiniz (EasyList, EasyPrivacy, AdGuard Turkish) ya da adresini girip eklersiniz. Alan adlarını bütünüyle engeller; kendi kurallarınızı da ekleyebilirsiniz.',
      ),
      source: src('README.md'),
    },
    reader: {
      state: 'yes',
      note: t('Both. Read aloud uses whatever language the text is written in.', 'İkisi de var; sesli okuma, metin hangi dilde yazılmışsa o dilde.'),
      source: src('README.md'),
    },
    backgroundAudio: {
      state: 'partial',
      note: t(
        'On iPhone, a video keeps playing as sound only, though some sites, such as YouTube, still stop it.',
        'iPhone’da videonun yalnızca sesi çalmaya devam eder; YouTube gibi bazı siteler yine de durdurur.',
      ),
      source: src('README.md'),
    },
    sync: {
      state: 'partial',
      note: t(
        'No live sync, but there’s an encrypted backup. In the official builds it’s kept in your Qutai account (daily, if you turn that on) and can be restored on another device. In every build you can export it as a file and import it elsewhere.',
        'Canlı eşitleme yok, şifreli yedek var: resmî sürümlerde Qutai hesabınızda saklanır (isterseniz her gün kendiliğinden) ve başka bir cihazda geri yüklenir; her sürümde dosya olarak dışa verip başka yerde içe aktarabilirsiniz.',
      ),
      source: src('docs/design/36-server-backup.md'),
    },
    availability: { state: 'yes', note: t('Google Play; the App Store in beta testing (TestFlight).', 'Google Play’de; App Store’da beta testinde (TestFlight).') },
    price: {
      state: 'yes',
      value: t('Free app, pay as you use', 'Uygulama ücretsiz, kullandıkça ödersiniz'),
      note: t(
        'The app is free and open source. For the AI, either use your own provider and pay them for what you use, or buy Qutai Credits in the app.',
        'Uygulama ücretsiz ve açık kaynak. Yapay zekâ için dilerseniz kendi sağlayıcınızı kullanır, kullandığınız kadarını ona ödersiniz; dilerseniz de Qutai Kredilerini uygulamanın içinden satın alırsınız.',
      ),
      source: src('README.md'),
    },
  },
};

const U: Cell = { state: 'unknown' };
const D = CHECKED;

export const COMPETITORS: Product[] = [
  {
    id: 'comet',
    name: 'Perplexity Comet',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'partial',
        note: t(
          'Perplexity says it can finish tasks like shopping or trying promo codes on Android, and fill in sign-up forms on iPhone. On iPhone it does this in a browser on Perplexity’s servers, which is given your cookies for the task. In our own test, it couldn’t fill in a form for us.',
          'Perplexity’ye göre Android’de alışveriş yapmak ya da indirim kodu denemek gibi görevleri bitirebiliyor; iPhone’da kayıt formlarını doldurabiliyor, ama bunu Perplexity’nin sunucusundaki bir tarayıcıda, o iş için çerezlerinizi oraya aktararak yapıyor. Bizim denememizde ise form dolduramadı.',
        ),
        source: 'https://www.perplexity.ai/help-center/comet/en/articles/12875447-comet-for-android-quick-start-and-key-features',
        checked: '2026-11-26',
      },
      research: {
        state: 'yes',
        note: t('Deep Research with cited sources; can answer using your open tabs.', 'Kaynak gösteren Deep Research; açık sekmelere bakarak yanıt veriyor.'),
        source: 'https://www.perplexity.ai/hub/blog/meet-comet-for-ios',
        checked: D,
      },
      phoneHandoffs: {
        state: 'partial',
        note: t(
          'On iPhone it can read calendar events and share a summary by email. Adding events, calls and texts are not documented.',
          'iPhone’da takvim etkinliklerini okuyup özeti e-postayla paylaşabiliyor; etkinlik ekleme, arama ve SMS belgelenmemiş.',
        ),
        source: 'https://www.perplexity.ai/hub/blog/meet-comet-for-ios',
        checked: '2026-11-15',
      },
      memoryForms: {
        state: 'partial',
        note: t(
          'Uses your Perplexity account memory across devices; filling forms from it is not documented.',
          'Perplexity hesabındaki hafızayı cihazlar arasında kullanıyor; bununla form doldurma belgelenmemiş.',
        ),
        source: 'https://www.perplexity.ai/help-center/comet/en/articles/12658438-comet-memory',
        checked: '2026-11-15',
      },
      byok: U,
      noAccount: {
        state: 'partial',
        note: t('Basic AI features without an account; the assistant needs a paid plan.', 'Temel yapay zekâ özellikleri hesap olmadan kullanılabiliyor; asistan için ücretli plan gerekiyor.'),
        source: 'https://www.perplexity.ai/help-center/comet/en/articles/11583823-do-i-need-a-perplexity-account-to-use-comet',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t('Requests and page context go to Perplexity’s servers.', 'İstekler ve sayfa bağlamı Perplexity sunucularına gidiyor.'),
        source: 'https://www.perplexity.ai/comet/resources/articles/comet-data-privacy-security-faq-s',
        checked: D,
      },
      confirmations: {
        state: 'yes',
        note: t(
          'Asks before an agent first runs, and the assistant can be blocked on chosen sites.',
          'Bir ajan ilk kez çalışmadan önce soruyor; asistan seçilen sitelerde engellenebiliyor.',
        ),
        source: 'https://www.perplexity.ai/help-center/comet/en/articles/12867415-comet-assistant-privacy-data-use',
        checked: '2026-11-15',
      },
      openSource: {
        state: 'no',
        note: t(
          'Proprietary licence; only bundled third-party parts are open source.',
          'Tescilli lisans; yalnızca içindeki üçüncü taraf parçalar açık kaynak.',
        ),
        source: 'https://www.perplexity.ai/hub/legal/comet-terms-of-service',
        checked: '2026-11-15',
      },
      adblock: {
        state: 'yes',
        note: t('Standard and Aggressive levels; also hides leftover ad slots and cookie banners.', 'Standart ve Agresif düzeyler; boş kalan reklam alanlarını ve çerez uyarılarını da gizliyor.'),
        source: 'https://apps.apple.com/us/app/id6748622471',
        checked: D,
      },
      reader: {
        state: 'yes',
        note: t('Reader mode on iOS.', 'iOS’ta okuma modu.'),
        source: 'https://apps.apple.com/us/app/id6748622471',
        checked: D,
      },
      backgroundAudio: {
        state: 'yes',
        note: t('Video keeps playing after you leave the app (iOS listing).', 'Uygulamadan çıkınca video çalmaya devam ediyor (iOS sayfası).'),
        source: 'https://apps.apple.com/us/app/id6748622471',
        checked: D,
      },
      sync: {
        state: 'partial',
        note: t('Research threads and history carry over between devices.', 'Araştırmalar ve geçmiş cihazlar arasında taşınıyor.'),
        source: 'https://www.perplexity.ai/hub/blog/meet-comet-for-ios',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://www.perplexity.ai/comet',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plans', 'Ücretsiz + ücretli planlar'),
        note: t('The assistant needs Pro or Max.', 'Asistan için Pro ya da Max gerekiyor.'),
        source: 'https://www.perplexity.ai/help-center/en/articles/11187416-which-perplexity-subscription-plan-is-right-for-you',
        checked: D,
      },
    },
  },
  {
    id: 'sigma',
    name: 'Sigma AI Browser',
    platforms: t('iOS; Android on a waitlist', 'iOS; Android için bekleme listesi'),
    cells: {
      agent: U,
      research: {
        state: 'yes',
        note: t('A Deep Research mode on mobile, with answers based on sources.', 'Mobilde kaynaklara dayalı yanıt veren Deep Research modu.'),
        source: 'https://www.sigmabrowser.com/updates',
        checked: D,
      },
      phoneHandoffs: U,
      memoryForms: U,
      byok: {
        state: 'yes',
        note: t(
          'Local models on the phone, or your own model with an API key.',
          'Telefonda yerel modeller ya da API anahtarıyla kendi modeliniz.',
        ),
        source: 'https://sigmabrowser.com/local-ai',
        checked: '2026-11-15',
      },
      noAccount: U,
      directToProvider: {
        state: 'partial',
        note: t(
          'The default AI is Sigma’s own service; only local models stay on the phone.',
          'Varsayılan yapay zekâ Sigma’nın kendi hizmeti; yalnızca yerel modeller telefonda kalıyor.',
        ),
        source: 'https://sigmabrowser.com/plans',
        checked: '2026-11-15',
      },
      confirmations: U,
      openSource: U,
      adblock: {
        state: 'yes',
        note: t(
          'Built-in ad and tracker blocker on iPhone.',
          'iPhone’da yerleşik reklam ve izleyici engelleyici.',
        ),
        source: 'https://sigmabrowser.com/browser-for-iphone',
        checked: '2026-11-15',
      },
      reader: U,
      backgroundAudio: U,
      sync: {
        state: 'yes',
        note: t('History, bookmarks and settings (App Store listing).', 'Geçmiş, yer imleri ve ayarlar (App Store sayfası).'),
        source: 'https://apps.apple.com/us/app/sigma-ai-browser/id6670252712',
        checked: D,
      },
      availability: {
        state: 'partial',
        note: t('App Store only so far.', 'Şimdilik yalnızca App Store.'),
        source: 'https://www.sigmabrowser.com/',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plans', 'Ücretsiz + ücretli planlar'),
        note: t('A free tier with limits, and Plus and Pro plans.', 'Sınırlı ücretsiz kullanım; Plus ve Pro planları.'),
        source: 'https://www.sigmabrowser.com/plans',
        checked: D,
      },
    },
  },
  {
    id: 'brave',
    name: 'Brave (Leo)',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'no',
        note: t(
          'Our own test of the mobile app: Leo could not tap, type or fill in forms on a page.',
          'Mobil uygulamada kendi denememiz: Leo bir sayfada dokunamadı, yazamadı, form dolduramadı.',
        ),
        checked: '2026-11-25',
      },
      research: {
        state: 'yes',
        note: t(
          'Leo’s answers can link to Brave Search results, and on Android it can use tabs you mention.',
          'Leo’nun yanıtlarında Brave Search sonuçlarına bağlantı olabiliyor; Android’de sözünü ettiğiniz sekmelerden de yararlanabiliyor.',
        ),
        source: 'https://brave.com/blog/leo-real-time-results/',
        checked: '2026-11-15',
      },
      phoneHandoffs: U,
      memoryForms: {
        state: 'partial',
        note: t(
          'On Android, Leo can keep your name and interests to tailor its answers. Form filling is not documented.',
          'Android’de Leo yanıtları kişiselleştirmek için adınızı ve ilgi alanlarınızı tutabiliyor; form doldurma belgelenmemiş.',
        ),
        source: 'https://brave.com/whats-new/android/',
        checked: '2026-11-15',
      },
      byok: {
        state: 'partial',
        note: t('A choice of Leo models; the mobile app doesn’t let you use your own.', 'Leo’nun modelleri arasından seçebiliyorsunuz; mobil uygulamada kendi modelinizi kullanamıyorsunuz.'),
        source: 'https://brave.com/whats-new/android/',
        checked: D,
      },
      noAccount: {
        state: 'yes',
        note: t('Free Leo needs no account.', 'Ücretsiz Leo hesap istemiyor.'),
        source: 'https://brave.com/leo/',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t('Requests go to Leo’s servers through an anonymising proxy.', 'İstekler anonimleştiren bir vekil sunucu üzerinden Leo sunucularına gidiyor.'),
        source: 'https://brave.com/leo/',
        checked: D,
      },
      confirmations: {
        state: 'partial',
        note: t(
          'Release notes say Leo needs your approval before using tools on Android; the details are not documented.',
          'Sürüm notlarına göre Android’de Leo’nun araç istekleri onayınıza bağlı; ayrıntıları belgelenmemiş.',
        ),
        source: 'https://brave.com/latest/',
        checked: '2026-11-15',
      },
      openSource: {
        state: 'yes',
        note: t('MPL-2.0.', 'MPL-2.0.'),
        source: 'https://github.com/brave/brave-browser',
        checked: D,
      },
      adblock: {
        state: 'yes',
        note: t('Brave Shields, on by default.', 'Brave Shields, varsayılan olarak açık.'),
        source: 'https://apps.apple.com/us/app/brave-private-web-browser-vpn/id1052879175',
        checked: D,
      },
      reader: {
        state: 'partial',
        note: t(
          'Reader Mode is documented for iOS.',
          'Okuma modu iOS için belgelenmiş.',
        ),
        source: 'https://brave.com/latest/',
        checked: '2026-11-15',
      },
      backgroundAudio: {
        state: 'yes',
        note: t('Background and lock-screen playback; Playlist on iOS.', 'Arka planda ve kilit ekranında çalma; iOS’ta Playlist.'),
        source: 'https://brave.com/whats-new/android/',
        checked: D,
      },
      sync: {
        state: 'yes',
        note: t('Encrypted Brave Sync.', 'Şifreli Brave Sync.'),
        source: 'https://apps.apple.com/us/app/brave-private-web-browser-vpn/id1052879175',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://brave.com/leo/',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plan', 'Ücretsiz + ücretli plan'),
        note: t('Leo is free with limits; Leo Premium costs more.', 'Leo belli sınırlar içinde ücretsiz; Leo Premium ücretli.'),
        source: 'https://brave.com/premium/',
        checked: D,
      },
    },
  },
  {
    id: 'edge',
    name: 'Microsoft Edge (Copilot)',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'no',
        note: t(
          '“Browse with Copilot”, which acts on sites for you, is only in Edge for desktop, with Microsoft 365 Premium in the US. The mobile app doesn’t have it.',
          'Copilot’un sitelerde sizin yerinize işlem yaptığı özellik (“Browse with Copilot”) yalnızca masaüstündeki Edge’de, ABD’de Microsoft 365 Premium abonelerine açık; mobil uygulamada böyle bir özellik yok.',
        ),
        source: 'https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/',
        checked: D,
      },
      research: {
        state: 'partial',
        note: t('Answers across open tabs; linked sources not documented.', 'Açık sekmelere bakarak yanıt veriyor; kaynak bağlantıları belgelenmemiş.'),
        source: 'https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/',
        checked: D,
      },
      phoneHandoffs: U,
      memoryForms: {
        state: 'partial',
        note: t('Remembers past chats; using them in forms is not documented.', 'Geçmiş sohbetleri hatırlıyor; bunları formlarda kullanıp kullanmadığı belgelenmemiş.'),
        source: 'https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/',
        checked: D,
      },
      byok: U,
      noAccount: {
        state: 'yes',
        note: t('Basic use without signing in; longer chats need an account.', 'Temel kullanım için oturum açmak gerekmiyor; uzun sohbetler için hesap gerekiyor.'),
        source: 'https://www.microsoft.com/en-us/edge/learning-center/how-to-use-copilot-in-edge-on-your-phone',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t(
          'Copilot in the app is Microsoft’s own AI service.',
          'Uygulamadaki Copilot Microsoft’un kendi yapay zekâ hizmeti.',
        ),
        source: 'https://explore.microsoft.com/en-us/edge/terms',
        checked: '2026-11-15',
      },
      confirmations: U,
      openSource: {
        state: 'no',
        note: t(
          'The iOS and Android apps are under proprietary licence terms.',
          'iOS ve Android uygulamaları tescilli lisans koşullarıyla dağıtılıyor.',
        ),
        source: 'https://explore.microsoft.com/en-us/edge/terms',
        checked: '2026-11-15',
      },
      adblock: {
        state: 'yes',
        note: t('Adblock Plus and tracking prevention.', 'Adblock Plus ve izleme önleme.'),
        source: 'https://apps.apple.com/us/app/microsoft-edge-ai-browser/id1288723196',
        checked: D,
      },
      reader: {
        state: 'yes',
        note: t('Read Aloud.', 'Sesli okuma (Read Aloud).'),
        source: 'https://apps.apple.com/us/app/microsoft-edge-ai-browser/id1288723196',
        checked: D,
      },
      backgroundAudio: U,
      sync: {
        state: 'yes',
        note: t('Tabs, favourites and passwords, when signed in.', 'Oturum açıkken sekmeler, sık kullanılanlar ve şifreler.'),
        source: 'https://explore.microsoft.com/en-us/edge/mobile',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://explore.microsoft.com/en-us/edge/mobile',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plan', 'Ücretsiz + ücretli plan'),
        note: t('Copilot is free; Microsoft 365 Premium adds more.', 'Copilot ücretsiz; Microsoft 365 Premium ile daha fazlası geliyor.'),
        source: 'https://apps.apple.com/us/app/microsoft-edge-ai-browser/id1288723196',
        checked: D,
      },
    },
  },
  {
    id: 'chrome',
    name: 'Google Chrome (Gemini)',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'partial',
        note: t(
          'Auto browse: Android only, with a paid Google AI plan, in some countries.',
          'Auto browse: yalnızca Android’de, ücretli Google AI planıyla, bazı ülkelerde.',
        ),
        source: 'https://support.google.com/chrome/answer/16821166?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      research: {
        state: 'partial',
        note: t('Uses the current and recent tabs; linked sources not documented.', 'Baktığınız sekmeyi ve son açtığınız sekmeleri kullanıyor; kaynak bağlantıları belgelenmemiş.'),
        source: 'https://support.google.com/chrome/answer/16283624?co=GENIE.Platform%3DiOS&hl=en',
        checked: D,
      },
      phoneHandoffs: {
        state: 'partial',
        note: t('Adds events to Google Calendar on Android.', 'Android’de Google Takvim’e etkinlik ekliyor.'),
        source: 'https://blog.google/products-and-platforms/products/chrome/bringing-chrome-ai-to-android/',
        checked: D,
      },
      memoryForms: {
        state: 'partial',
        note: t(
          'Autofill powered by Gemini suggests details from Gmail in forms. US only, with Personal Intelligence turned on.',
          'Gemini destekli otomatik doldurma formlarda Gmail’deki bilgileri öneriyor; yalnızca ABD’de, Personal Intelligence açıkken.',
        ),
        source: 'https://blog.google/products-and-platforms/products/chrome/enhanced-autofill-gmail/',
        checked: '2026-11-15',
      },
      byok: U,
      noAccount: {
        state: 'no',
        note: t('Gemini in Chrome needs you to sign in to Chrome.', 'Chrome’daki Gemini’yi kullanmak için Chrome’da oturum açmanız gerekiyor.'),
        source: 'https://support.google.com/chrome/answer/16283624?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t('Uses Google’s Gemini; no other provider can be chosen.', 'Google’ın Gemini’sini kullanıyor; başka sağlayıcı seçilemiyor.'),
        source: 'https://support.google.com/chrome/answer/16283624?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      confirmations: {
        state: 'yes',
        note: t('Auto browse asks before sensitive steps.', 'Auto browse hassas adımlardan önce soruyor.'),
        source: 'https://support.google.com/chrome/answer/16821166?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      openSource: {
        state: 'partial',
        note: t('Built on the open-source Chromium project; Chrome has its own terms.', 'Açık kaynak Chromium projesine dayanıyor; Chrome’un kendi koşulları var.'),
        source: 'https://www.chromium.org/chromium-projects/',
        checked: D,
      },
      adblock: {
        state: 'partial',
        note: t('Removes ads only on sites that fail the Better Ads Standards.', 'Reklamları yalnızca Better Ads Standards’a uymayan sitelerde kaldırıyor.'),
        source: 'https://support.google.com/chrome/answer/7632919?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      reader: {
        state: 'yes',
        note: t('Listen to this page (Android).', 'Bu sayfayı dinle (Android).'),
        source: 'https://support.google.com/chrome/answer/14768725?hl=en',
        checked: D,
      },
      backgroundAudio: {
        state: 'partial',
        note: t('Read-aloud continues with the screen locked; other media not documented.', 'Sesli okuma ekran kilitliyken de sürüyor; diğer medya için belgelenmemiş.'),
        source: 'https://support.google.com/chrome/answer/14768725?hl=en',
        checked: D,
      },
      sync: {
        state: 'yes',
        note: t('With a Google Account.', 'Google Hesabı ile.'),
        source: 'https://support.google.com/chrome/answer/165139?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://play.google.com/store/apps/details?id=com.android.chrome',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plans', 'Ücretsiz + ücretli planlar'),
        note: t('Auto browse needs a paid Google AI plan.', 'Auto browse ücretli Google AI planı istiyor.'),
        source: 'https://support.google.com/chrome/answer/16821166?co=GENIE.Platform%3DAndroid&hl=en',
        checked: D,
      },
    },
  },
  {
    id: 'opera',
    name: 'Opera (Opera AI)',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'no',
        note: t(
          'Our own test of the mobile app: Opera AI could not fill in forms or tap links on a page.',
          'Mobil uygulamada kendi denememiz: Opera AI bir sayfada form dolduramadı, bağlantılara dokunamadı.',
        ),
        checked: '2026-11-25',
      },
      research: {
        state: 'partial',
        note: t('Answers with links, using up-to-date web information; research across several tabs is not documented.', 'Güncel web bilgisiyle, bağlantı vererek yanıtlıyor; birden çok sekmede araştırma belgelenmemiş.'),
        source: 'https://blogs.opera.com/mobile/2026/01/say-hello-to-opera-browser-ai-on-opera-for-android/',
        checked: D,
      },
      phoneHandoffs: U,
      memoryForms: {
        state: 'partial',
        note: t(
          'The browser’s own autofill for addresses and cards; no AI memory is documented.',
          'Adres ve kartlar için tarayıcının kendi otomatik doldurması var; yapay zekâ hafızası belgelenmemiş.',
        ),
        source: 'https://help.opera.com/en/mobile/android/',
        checked: '2026-11-15',
      },
      byok: {
        state: 'no',
        note: t(
          'Opera’s service picks the model for each request.',
          'Her istek için modeli Opera’nın hizmeti seçiyor.',
        ),
        source: 'https://blogs.opera.com/news/2025/12/opera-upgrades-ai-experience-for-android/',
        checked: '2026-11-15',
      },
      noAccount: {
        state: 'yes',
        note: t('No account or sign-up needed.', 'Hesap ya da kayıt gerekmiyor.'),
        source: 'https://www.opera.com/features/aria',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t('Requests go to Opera’s own AI Engine.', 'İstekler Opera’nın kendi AI Engine’ine gidiyor.'),
        source: 'https://blogs.opera.com/mobile/2026/01/say-hello-to-opera-browser-ai-on-opera-for-android/',
        checked: D,
      },
      confirmations: U,
      openSource: {
        state: 'no',
        note: t('Proprietary licence.', 'Tescilli lisans.'),
        source: 'https://www.opera.com/eula/mobile',
        checked: D,
      },
      adblock: {
        state: 'yes',
        note: t('Ad and tracker blocking built in.', 'Reklam ve izleyici engelleme yerleşik.'),
        source: 'https://www.opera.com/features/ad-blocker',
        checked: D,
      },
      reader: U,
      backgroundAudio: {
        state: 'partial',
        note: t('Background media playback documented for iOS.', 'Arka planda medya çalma iOS için belgelenmiş.'),
        source: 'https://apps.apple.com/us/app/opera-ai-browser-with-vpn/id1411869974',
        checked: D,
      },
      sync: {
        state: 'yes',
        note: t('History, bookmarks and tabs, with an Opera account.', 'Opera hesabıyla geçmiş, yer imleri ve sekmeler.'),
        source: 'https://play.google.com/store/apps/details?id=com.opera.browser',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://apps.apple.com/us/app/opera-ai-browser-with-vpn/id1411869974',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free', 'Ücretsiz'),
        source: 'https://www.opera.com/features/aria',
        checked: D,
      },
    },
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo (Duck.ai)',
    platforms: t('iOS and Android', 'iOS ve Android'),
    cells: {
      agent: {
        state: 'no',
        note: t(
          'Its AI features are the Duck.ai chat and Search Assist answers.',
          'Yapay zekâ özellikleri Duck.ai sohbeti ve Search Assist yanıtlarından ibaret.',
        ),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/duckai/approach-to-ai',
        checked: '2026-11-15',
      },
      research: {
        state: 'partial',
        note: t('Search answers link to one or two sources.', 'Arama yanıtları bir iki kaynağa bağlantı veriyor.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/results/ai-assisted-answers',
        checked: D,
      },
      phoneHandoffs: U,
      memoryForms: {
        state: 'partial',
        note: t(
          'The browser’s own on-device autofill; Duck.ai does not fill forms.',
          'Tarayıcının cihazda çalışan kendi otomatik doldurması var; Duck.ai form doldurmuyor.',
        ),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/passwords-autofill',
        checked: '2026-11-15',
      },
      byok: {
        state: 'partial',
        note: t('A choice of models from several providers; you can’t use your own key.', 'Birkaç sağlayıcının modelleri arasından seçebiliyorsunuz; kendi anahtarınızı kullanamıyorsunuz.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/duckai/chat-models',
        checked: D,
      },
      noAccount: {
        state: 'yes',
        note: t('Free, no account needed.', 'Ücretsiz, hesap gerekmiyor.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/duckai/approach-to-ai',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t('Requests pass through DuckDuckGo, which removes metadata such as your IP address.', 'İstekler DuckDuckGo üzerinden geçiyor; DuckDuckGo, IP adresiniz gibi üst verileri siliyor.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/duckai/ai-chat-privacy',
        checked: D,
      },
      confirmations: U,
      openSource: {
        state: 'yes',
        note: t('Apache 2.0.', 'Apache 2.0.'),
        source: 'https://github.com/duckduckgo/apple-browsers',
        checked: D,
      },
      adblock: {
        state: 'yes',
        note: t('Blocks most ads and third-party trackers.', 'Reklamların ve üçüncü taraf izleyicilerin çoğunu engelliyor.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/ad-blocking',
        checked: D,
      },
      reader: U,
      backgroundAudio: U,
      sync: {
        state: 'partial',
        note: t('Bookmarks, passwords and Duck.ai chats.', 'Yer imleri, şifreler ve Duck.ai sohbetleri.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/sync-and-backup',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('App Store and Google Play.', 'App Store ve Google Play.'),
        source: 'https://apps.apple.com/us/app/duckduckgo-browser-w-duck-ai/id663592361',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free + paid plans', 'Ücretsiz + ücretli planlar'),
        note: t('Free with a daily limit; paid plans add more models and higher limits.', 'Günlük bir sınırla ücretsiz; ücretli planlarda ek modeller ve daha geniş sınırlar var.'),
        source: 'https://duckduckgo.com/duckduckgo-help-pages/duckai/chat-models',
        checked: D,
      },
    },
  },
  {
    id: 'samsung',
    name: 'Samsung Internet',
    platforms: t('Android', 'Android'),
    cells: {
      agent: {
        state: 'partial',
        note: t(
          'Browsing assist manages tabs and history; clicking or filling in forms is not documented. US and South Korea.',
          'Browsing assist sekmeleri ve geçmişi yönetiyor; tıklama ya da form doldurma belgelenmemiş. ABD ve Güney Kore.',
        ),
        source: 'https://news.samsung.com/global/samsung-takes-its-browser-beyond-mobile-extending-agentic-ai-across-devices',
        checked: D,
      },
      research: {
        state: 'partial',
        note: t('Summarises and compares across tabs; linked sources not documented.', 'Sekmeleri özetleyip birbiriyle karşılaştırıyor; kaynak bağlantıları belgelenmemiş.'),
        source: 'https://news.samsung.com/global/samsung-takes-its-browser-beyond-mobile-extending-agentic-ai-across-devices',
        checked: D,
      },
      phoneHandoffs: {
        state: 'no',
        note: t(
          'Browsing assist only summarises, translates and reads highlights aloud.',
          'Browsing assist yalnızca özetliyor, çeviriyor ve öne çıkanları sesli okuyor.',
        ),
        source: 'https://www.samsung.com/us/support/answer/ANS10012964/',
        checked: '2026-11-15',
      },
      memoryForms: {
        state: 'partial',
        note: t(
          'The browser’s own autofill; Browsing assist does not keep personal details.',
          'Tarayıcının kendi otomatik doldurması var; Browsing assist kişisel bilgi tutmuyor.',
        ),
        source: 'https://www.samsung.com/us/support/answer/ANS00076953',
        checked: '2026-11-15',
      },
      byok: U,
      noAccount: {
        state: 'no',
        note: t('Browsing assist needs a Samsung Account.', 'Browsing assist Samsung Hesabı istiyor.'),
        source: 'https://news.samsung.com/global/samsung-takes-its-browser-beyond-mobile-extending-agentic-ai-across-devices',
        checked: D,
      },
      directToProvider: {
        state: 'no',
        note: t(
          'Browsing assist is Samsung’s Galaxy AI service and needs a Samsung account.',
          'Browsing assist Samsung’un Galaxy AI hizmeti ve Samsung Hesabı istiyor.',
        ),
        source: 'https://www.samsung.com/au/support/mobile-devices/how-to-set-up-and-use-the-browsing-assist-features-on-the-galaxy-s24',
        checked: '2026-11-15',
      },
      confirmations: U,
      openSource: {
        state: 'no',
        note: t(
          'Samsung’s terms describe the browser as proprietary.',
          'Samsung’un koşulları tarayıcıyı tescilli yazılım olarak tanımlıyor.',
        ),
        source: 'https://www.internet.apps.samsung.com/tos/us/index.html',
        checked: '2026-11-15',
      },
      adblock: {
        state: 'partial',
        note: t('Anti-tracking built in; ad blocking needs a separate blocker app.', 'İzleme önleme yerleşik; reklamları engellemek için ayrı bir engelleyici uygulama gerekiyor.'),
        source: 'https://play.google.com/store/apps/details?id=com.sec.android.app.sbrowser',
        checked: D,
      },
      reader: {
        state: 'yes',
        note: t('Reads selected text aloud.', 'Seçili metni sesli okuyor.'),
        source: 'https://www.samsung.com/us/support/answer/ANS10012964/',
        checked: D,
      },
      backgroundAudio: {
        state: 'yes',
        note: t(
          'Has a Background play setting, though some sites, such as YouTube, may not support it.',
          'Arka planda oynatma ayarı var; YouTube gibi bazı siteler desteklemeyebiliyor.',
        ),
        source: 'https://www.samsung.com/us/support/troubleshoot/TSG10010305/',
        checked: '2026-11-15',
      },
      sync: {
        state: 'yes',
        note: t('Bookmarks and history, with a Samsung Account.', 'Samsung Hesabıyla yer imleri ve geçmiş.'),
        source: 'https://news.samsung.com/global/samsung-takes-its-browser-beyond-mobile-extending-agentic-ai-across-devices',
        checked: D,
      },
      availability: {
        state: 'yes',
        note: t('Google Play; no iOS app.', 'Google Play; iOS uygulaması yok.'),
        source: 'https://play.google.com/store/apps/details?id=com.sec.android.app.sbrowser',
        checked: D,
      },
      price: {
        state: 'yes',
        value: t('Free (basic Galaxy AI)', 'Ücretsiz (temel Galaxy AI)'),
        note: t(
          'Samsung says basic Galaxy AI features are free; enhanced ones may cost extra.',
          'Samsung temel Galaxy AI özelliklerinin ücretsiz olduğunu, gelişmiş olanların ücretli olabileceğini söylüyor.',
        ),
        source: 'https://www.samsung.com/us/support/answer/ANS10012964/',
        checked: '2026-11-15',
      },
    },
  },
];

/** On the competitors list but not in the table, with the reason (shown under the table). */
export const EXCLUDED: { name: string; reason: Text; source: string; checked: string }[] = [
  {
    name: 'Arc Search',
    reason: t(
      'its AI features are being switched off on 23 November 2026',
      'yapay zekâ özellikleri 23 Kasım 2026’da kapatılıyor',
    ),
    source: 'https://arc.net/search',
    checked: D,
  },
  {
    name: 'Hyperweb',
    reason: t('we found no Hyperweb mobile browser', 'Hyperweb’in mobil tarayıcısını bulamadık'),
    source: 'https://hyperweb.ai/',
    checked: D,
  },
];

/** The competitor shown first on small screens, where one at a time is compared with Qutai. */
export const DEFAULT_PICK = 'comet';
