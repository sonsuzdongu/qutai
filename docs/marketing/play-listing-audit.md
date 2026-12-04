# Google Play sayfası denetimi

5 Aralık 2026. Play Console'dan okundu (Default store listing, en-US ve tr-TR; Store settings; Ratings). Hiçbir şey
değiştirilmedi. Yöntem: [marketingskills](https://github.com/coreyhaines31/marketingskills) deposundaki `aso`
skill'inin ölçütleri ve ağırlıkları; puanlar yaklaşık, arama hacmi ve sıralama ücretli araç olmadan ölçülemedi.

## Puan kartı

| Boyut | Ağırlık | Puan | Kısaca |
|---|---|---|---|
| Başlık | %20 | 7/10 | 25/30 karakter, "AI Browser" iyi; "Agentic" az aranır. Türkçe sayfada da İngilizce başlık |
| Açıklama | %15 | 5/10 | Bellek iyi anlatılmış; ama kısa açıklama video reklam engellemeyle açılıyor, ödeme cümlesi eskimiş, uygulama yazma hiç yok |
| Görseller | %25 | 4/10 | 7 ekran görüntüsünün hepsi iPhone simülatöründen; başlık yazısı yok; ilk üçü zayıf; form doldurma, onay, bellek görünmüyor |
| Puanlar | %20 | 2/10 | Henüz puan yok (yeni uygulama için normal) |
| Meta ve güncellik | %10 | 6/10 | 3 Aralık'ta güncellendi; kategori Communication (tarayıcılar için olağan); etiket yok; yalnızca 2 dil, uygulama 10 dilde |
| Dönüşüm sinyalleri | %10 | 6/10 | Ücretsiz, reklamsız, kredi açıkça yazılı; son 28 günde 172 ziyaretçi, 74 kurulum tıklaması |

**Toplam ≈ 48/100 (D):** sayfanın temeli var, ama ekran görüntüleri ve kısa açıklama, uygulamanın asıl gücünü
(form doldurma, görevleri sizin yerinize yapma, sizi hatırlama) göstermiyor.

## Bir saatten kısa sürecek en etkili üç düzeltme

1. **Kısa açıklamayı değiştirin.** Şu an: "The AI browser that knows you, blocks ads, even in videos, and plans your
   day" (77). Video reklam engelleme, [store-review-risks.md](../store-review-risks.md) › 1.3'te Play için "kesin"
   riskli diye işaretli; onu vitrine koymak dikkati tam oraya çeker. Ajanı ve formları öne alın:
   - `An AI agent in your browser that fills in forms and does web tasks for you` (74)
   - `AI agent that fills in forms and finishes web tasks, and asks before it acts` (76)
   - `Your AI agent for the web: forms, orders, bookings. Remembers you, asks first` (77)
   - Türkçe: `Tarayıcınızdaki yapay zekâ ajanı: formları doldurur, işleri sizin yerinize yapar` (80)
   - Türkçe kısa: `Formları doldurup web işlerini sizin yerinize yapan, önce soran AI ajanı` (72)
2. **Uzun açıklamadaki eskimiş cümleyi düzeltin.** "It stops at the payment step so you press the last button
   yourself" / "Ödeme adımında durur, son düğmeye siz basarsınız" artık doğru değil: siteye göre ödemeyi siz
   yaparsınız ya da "Let the assistant complete payments" açıksa her ödeme Qutai'ın penceresinde onayınızı bekler.
   Öneri: "You choose who pays: press the last button yourself, or let the assistant pay after you approve each
   payment in Qutai's own window."
3. **Türkçe başlığı Türkçe yapın.** `Qutai: Yapay Zekâ Tarayıcısı` (28). Türkiye'de "yapay zeka tarayıcı" diye
   arayan İngilizce başlığı daha zor bulur.

## Ayrıntılar

### Başlık

"Qutai: Agentic AI Browser" (25/30). Marka + "AI Browser" doğru denge. "Agentic" bilinen ama az aranan bir kelime;
"AI Agent" daha çok aranır. Seçenekler: `Qutai: AI Agent Browser` (23), `Qutai: AI Browser & Agent` (25). Başlık
değişikliği marka tanınırlığını da etkiler; acele etmeyin, önce kısa açıklamayı değiştirip bir hafta ölçün.

### Uzun açıklama (3341/4000)

İyi olan: ilk paragraf belleği ve "tek cümleyle hallolur" fikrini anlatıyor; sınırlar ve açık kaynak dürüstçe
yazılmış; prompt injection uyarısı var.

Değişmesi gerekenler:
- **Sıra:** ikinci başlık "NO ADS, NOT EVEN BEFORE THE VIDEO". Bunu aşağı alın ya da video kısmını çıkarın (risk 1.3);
  yerine "IT DOES THE WORK IN YOUR TABS" gibi bir bölümle form doldurma, formun hatalarını düzeltme, siparişte ödemeye
  kadar gitme, onay pencereleri.
- **Eksik:** Qutai'ın uygulama yazması ("Make me an app where I can keep my notes", My apps, internetsiz ve ayrı
  çalışır). Bir paragraf ekleyin.
- **Eskimiş:** ödeme cümlesi (yukarıda).
- **Anahtar kelimeler:** Google uzun açıklamayı aramada kullanıyor. Doğal biçimde birkaç kez geçsin: "AI agent",
  "AI browser", "fill in forms", "autofill", "ad blocker", "private browser", "AI assistant".

### Görseller

- **Ekran görüntüleri iPhone'dan.** Yedisinde de iOS durum çubuğu ve Dynamic Island var; dosya adları "Simulator
  Screenshot - iPhone 17". Android kullanıcısı bunu hemen fark eder. Android'de (emülatör ya da telefon) yeniden
  çekin.
- **Başlık yazısı yok.** Ekran görüntülerinin üstüne kısa bir başlık koyun ("Fills in forms for you", "Asks before
  it pays", "Remembers you, on your phone"). Google bu yazıları da okuyor.
- **İlk üçü zayıf.** Çoğu kişi üçüncüden sonrasını görmüyor; şu an ilk üç: tanıtım balonu olan yeni sekme, "Thinking…",
  boş sohbet. Önerilen sıra:
  1. Form doldurulurken (alanın etrafındaki halka, alttaki adım satırı)
  2. Kişisel bilgi izni ("Enter your personal information on …?")
  3. Ödeme onayı penceresi
  4. Bellek ekranı (kategoriler)
  5. Qutai'ın yazdığı bir uygulama
  6. Sesli görev (Q'ya basılı tutma)
  7. Reklam engelleme / okuma modu
  8. Ayarlar › kendi anahtar ya da Qutai Credits
- **Gerçek markalar.** 3. ve 4. görüntülerde Amazon ve Tommy Hilfiger görünüyor, cevapta da "sepete eklemedim"
  yazıyor (teslimat adresi Türkiye olduğu için). Hem marka riski hem başarısız bir görev. Demo sitelerle değiştirin.
- **Sekme karşılaştırması** iki görüntüde var; sizin de dediğiniz gibi asıl güç bu değil, bire indirin.
- **Öne çıkan görsel** ("Agentic Browser — An AI assistant that works in your tabs") temiz; kalabilir.
- **Video** iki dilde de YouTube bağlantısı olarak girilmiş. Play'de sessiz otomatik oynuyor; ilk 5 saniyede form
  doldurma görünmeli. İçeriğini buradan doğrulamadım; yeniden çekilecek video bu kurala göre kurgulanmalı.

### Puanlar

Henüz puan yok. Uygulama içinden Google'ın In-App Review penceresini, başarıyla biten bir görevden sonra ve seyrek
göstermek en etkili yol. Bu bir uygulama değişikliği ve bir karar gerektiriyor (tasarım kaydına girer); ayrı iş.

### Meta

- **Kategori:** Communication. Chrome ve Firefox da burada; doğru.
- **Etiketler:** hiç seçilmemiş. Store settings › Manage tags'tan tarayıcı ve AI asistanla ilgili olanları seçin
  (Play'in listesinden; en fazla 5).
- **Diller:** yalnızca İngilizce ve Türkçe. Uygulama 10 dilde; Almanca, İspanyolca, Brezilya Portekizcesi,
  Fransızca, Japonca, Korece, Rusça ve Endonezce sayfalar eklenirse o ülkelerde aramada görünür. Play'in "Import
  translations with AI" seçeneği var; çıktıyı bir okuyucuya kontrol ettirin.

## Ölçüm

Son 28 gün: 172 ziyaretçi, 74 kurulum tıklaması; varsayılan sayfanın dönüşümü %28. Değişikliklerden sonra 7–14 gün
bekleyip aynı sayıya bakın. Kısa açıklama ve ekran görüntüleri için Play'in **Store listing experiments**'ı kullanılabilir
(en az 7 gün), ama bu ziyaretçi sayısıyla anlamlı sonuç almak haftalar sürer; önce bariz düzeltmeleri yapın.
