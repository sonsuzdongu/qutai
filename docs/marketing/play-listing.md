# Google Play listing (2026-11-30)

Store text for Play Console › Grow users › Store presence › Main store listing. It leads with the website's three
highlights (`WEB-19`): an assistant that gets to know you and does your chores, ad blocking with video ads included,
and planning with your calendar, reminders and contacts. Every claim is from the app as it is today (docs/design/).

## What the live listing gets wrong (checked 2026-11-30)

1. **The three highlights are not up front.** The opening and the first section are about forms, shopping and research.
   "Gets to know you" is the third section, ad blocking is the last line of the privacy section (no video ads at all),
   and the calendar and contacts are scattered across other sections.
2. **The Turkish is Google's machine translation, and it has errors:**
   - "books" was translated as "kitap okur" / "kitap okuyan" (reading books) in both the opening and the short
     description. It means booking a table.
   - The bullets are imperatives addressed to the reader ("Sekmelerinizde çalışın", "Sizin için alışveriş yapın"), as if
     the reader were the assistant.
   - It says "Qutai'nin"; the site and app say "Qutai'ın".
   - The title on the Turkish page is in English.
3. **"What's new" shows in English on the Turkish page.** Release notes need their own Turkish text in each release.
4. **The privacy policy link is the English page** in the Turkish description. It should be /tr/privacy-policy/.
5. **The English text uses markdown** ("**GİZLİLİK TASARIMI**" shows with asterisks in Turkish). Play shows plain text;
   use capitals for section titles, no asterisks.

## What to change

- Replace the English (en-US) title, short description and full description with the text below.
- Add Turkish as its own translation (Store listing › Manage translations › Turkish), pasting the Turkish below.
  Turn off the machine translation for Turkish.
- **Screenshots:** make the first three show the three highlights, in this order, each with a short caption on the
  image: the assistant using what it knows about you on a form or a cart ("Tell it once, it handles the rest" /
  "Bir kez anlatın, gerisini o halletsin"), a video page with no ad and the blocking settings ("No ads, not even
  before the video" / "Reklam yok, videodan önce bile"), and the assistant adding an event or reminder from a chat
  ("It plans around your calendar" / "Takviminize göre plan yapar"). The rest can follow as they are.
- **Release notes:** write each release's "What's new" in both English and Turkish.

Play's rules (Metadata policy): no other app or brand names (no "Comet alternative"; that belongs on the website), no
"best", "#1" or "free" in the title, no keyword lists or repetition, no emoji or capitals for attention. Limits: title
30 characters, short description 80, full description 4,000. Don't name the video site that video ad blocking works on
(`BLK-29`): say "supported video sites".

## English (en-US)

**App name** (25): `Qutai: Agentic AI Browser`

**Short description** (77): `The AI browser that knows you, blocks ads, even in videos, and plans your day`

**Full description:**

```
Qutai is a browser with an AI assistant that gets to know you. Tell it once where you live, what size you wear and how you like things, and it remembers. After that, filling in a form, booking a table or getting an order ready is mostly a matter of asking.

IT GETS TO KNOW YOU, THEN DOES THE CHORES
So much of what we do in a browser is the same few chores: typing your address again, picking your size again, filling in yet another form. Tell Qutai about yourself once, by typing or just talking. From then on you only say what you want: "order these trainers again in my size", "fill in this application", "find a table for four on Friday". You watch it work in your tabs, step by step, and you can stop it whenever you like.
• What it knows about you stays on your phone, and you can see, change or delete any of it
• It asks before using your details on a new site
• It stops at the payment step so you press the last button yourself
• It never types passwords, card numbers or one-time codes

NO ADS, NOT EVEN BEFORE THE VIDEO
Qutai blocks ads and trackers with well-known filter lists it downloads to your phone (EasyList, EasyPrivacy, AdGuard Turkish, or your own), and hides the cookie banners that cover half the page. On supported video sites it also gets rid of the ads before and during a video.
• Each kind of blocking has its own switch, and you can turn it off for a single site
• Spot an empty ad box? Ask the assistant to hide it, and it becomes one of your own rules

IT PLANS AROUND YOUR CALENDAR
Ask "am I free on Thursday evening?" and it checks your calendar. Book a table and it offers to put it in your calendar. Say "remind me to call the landlord at six" and your phone reminds you at six. It can find someone in your contacts and get a call, a text, a WhatsApp message or an email ready for you to send.
• You see every event and reminder before it's added
• Messages are drafts: you're always the one who sends them
• Phone numbers and email addresses from your contacts are never sent to the AI

AND MORE
• Deep research: it searches the web, reads page after page and writes a report with its sources
• Saved tasks you can run again by name
• "What was sent to the AI" lists every request: time, provider, model, site and content
• Tab groups, reader mode and read-aloud, incognito tabs with an optional biometric lock
• Voice input, QR code scanning, save pages as PDF, a home screen widget
• Encrypted backup to a single password-protected file
• Ten interface languages, including English and Turkish

YOUR AI, YOUR CHOICE
Use your own key from Anthropic, OpenAI, Google Gemini or OpenRouter, or your own OpenAI-compatible server (such as Ollama, LM Studio or vLLM). Requests go straight from your phone to the provider, and Qutai charges nothing. Or skip keys and buy Qutai Credits in the app, from $1, with no subscription. Credits never expire.

Tabs, history, bookmarks, chats and the assistant's memory are stored on your phone. There's no advertising in the app.

Qutai is open source under the Apache-2.0 licence: https://github.com/sonsuzdongu/qutai

AI can make mistakes, and hidden instructions on web pages can try to mislead it. Check its answers, and look over bookings, messages and other important actions before they're done.

Privacy Policy: https://qutai.sonsuzdongu.com/en/privacy-policy/
```

## Türkçe (tr-TR)

**Uygulama adı** (28): `Qutai: Yapay Zekâlı Tarayıcı`

**Kısa açıklama** (73): `Sizi tanır, reklamları videoda bile engeller, takviminize göre plan yapar`

**Tam açıklama:**

```
Qutai, sizi tanıyan bir yapay zekâ asistanıyla gelen bir tarayıcı. Adresinizi, bedeninizi, neyi nasıl sevdiğinizi bir kez söyleyin, o aklında tutar. Sonra form doldurmak, masa ayırtmak ya da sipariş hazırlamak çoğu zaman tek cümleyle hallolur.

SİZİ TANIR, ANGARYAYI O YAPAR
Tarayıcıda yaptığımız işlerin çoğu hep aynı angaryalar: adresi yeniden yazmak, bedeni yeniden seçmek, bir form daha doldurmak. Kendinizi Qutai'a bir kez anlatın, ister yazarak ister konuşarak. Sonrasında yalnızca ne istediğinizi söylersiniz: "Bu ayakkabıdan benim bedenimde yine sipariş ver", "Şu başvuru formunu doldur", "Cuma akşamı dört kişilik bir masa bul." Sekmelerinizde adım adım nasıl çalıştığını izler, istediğiniz an durdurursunuz.
• Sizin hakkınızda bildikleri telefonunuzda durur; istediğinizi görüp düzeltebilir ya da silebilirsiniz
• Bilgilerinizi yeni bir sitede kullanmadan önce sorar
• Ödeme adımında durur, son düğmeye siz basarsınız
• Şifrenizi, kart numaranızı ya da tek kullanımlık kodları asla kendisi yazmaz

REKLAM YOK, VİDEODAN ÖNCE BİLE
Qutai, telefonunuza indirdiği bilinen filtre listeleriyle (EasyList, EasyPrivacy, AdGuard Türkçe ya da kendi listeniz) reklamları ve izleyicileri engeller, sayfanın yarısını kaplayan çerez uyarılarını da gizler. Desteklenen video sitelerinde videodan önce ve video sırasında çıkan reklamlardan da sizi kurtarır.
• Her engelleme türünün kendi düğmesi var; bir site için engellemeyi kapatabilirsiniz
• Boş bir reklam kutusu mu gördünüz? Asistana gizlemesini söyleyin, bu artık kendi kurallarınızdan biri olur

TAKVİMİNİZE GÖRE PLAN YAPAR
"Perşembe akşamı boş muyum?" diye sorun, takviminize bakar. Bir masa ayırtın, takviminize eklemeyi önerir. "Saat altıda ev sahibini aramamı hatırlat" deyin, telefonunuz altıda size hatırlatır. Rehberinizden birini bulup arama, SMS, WhatsApp mesajı ya da e-posta hazırlar; göndermek size kalır.
• Her etkinliği ve hatırlatıcıyı eklenmeden önce görürsünüz
• Mesajlar taslak olarak hazırlanır; gönderen her zaman sizsiniz
• Rehberinizdeki telefon numaraları ve e-posta adresleri yapay zekâya hiç gönderilmez

DAHA FAZLASI
• Derin araştırma: web'de arar, sayfa sayfa okur ve kaynaklarını gösteren bir rapor yazar
• Kaydettiğiniz görevleri adıyla yeniden çalıştırırsınız
• "Yapay zekâya gönderilenler" her isteği listeler: zaman, sağlayıcı, model, site ve içerik
• Sekme grupları, okuma modu ve sesli okuma; isterseniz biyometrik kilitle korunan gizli sekmeler
• Sesle yazma, QR kod tarama, sayfaları PDF olarak kaydetme, ana ekran widget'ı
• Parolayla korunan tek bir dosyaya şifreli yedek
• On arayüz dili; Türkçe ve İngilizce de aralarında

YAPAY ZEKÂYI SİZ SEÇERSİNİZ
Anthropic, OpenAI, Google Gemini ya da OpenRouter'dan aldığınız kendi anahtarınızı, ya da kendi OpenAI uyumlu sunucunuzu (Ollama, LM Studio, vLLM gibi) kullanabilirsiniz. İstekler telefonunuzdan doğrudan sağlayıcıya gider, Qutai'a hiçbir şey ödemezsiniz. Anahtarla uğraşmak istemezseniz uygulamadan 1 dolardan başlayan paketlerle Qutai Kredisi alırsınız; abonelik yok, kredilerin süresi dolmaz.

Sekmeler, geçmiş, yer imleri, sohbetler ve asistanın hafızası telefonunuzda saklanır. Uygulamada reklam yok.

Qutai, Apache-2.0 lisansıyla açık kaynaktır: https://github.com/sonsuzdongu/qutai

Yapay zekâ hata yapabilir; web sayfalarındaki gizli talimatlar da onu yanıltmaya çalışabilir. Yanıtlarını kontrol edin; rezervasyon, mesaj gibi önemli işlemleri tamamlanmadan önce gözden geçirin.

Gizlilik Politikası: https://qutai.sonsuzdongu.com/tr/privacy-policy/
```

## Also in Play Console

- **Category:** keep Communication.
- **Tags** (Store settings › App tags): the closest to "Browser", "AI assistant" and "Productivity" the list offers.
- **Contact website:** https://qutai.sonsuzdongu.com
