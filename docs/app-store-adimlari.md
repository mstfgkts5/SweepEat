# Kaydırak'ı App Store'a koyma adımları

Kod tarafı hazır (`ios-app-store` dalı). Aşağıdakiler senin yapman gereken işler, sırayla.
Şifre, kart, vergi ve banka bilgilerini her zaman kendin girersin.

## 1. Apple Developer hesabı (yıllık 99 dolar)

1. https://developer.apple.com/programs/enroll/ adresinden Apple kimliğinle "Bireysel" (Individual) olarak kaydol.
   Apple kimliğinde iki adımlı doğrulama açık olmalı. Onay genelde 1-2 gün sürer.
2. Onay gelince App Store Connect'e gir: https://appstoreconnect.apple.com
3. **Business** (Anlaşmalar, Vergi ve Bankacılık) bölümünde **Paid Apps** (Ücretli Uygulamalar) sözleşmesini kabul et,
   banka ve vergi bilgilerini doldur. Bu bitmeden uygulama içi satın alma çalışmaz (fiyatlar boş gelir).

## 2. App Store Connect'te uygulamayı aç

1. **Apps > + > New App**: Platform iOS, ad "Kaydırak", dil Türkçe,
   Bundle ID `com.mustafagoktas.sweepeat`, SKU örneğin `kaydirak-ios`.
   Bundle ID listede yoksa önce developer.apple.com > Certificates, IDs & Profiles > Identifiers'dan ekle;
   orada **Sign In with Apple** ve **In-App Purchase** yetkilerini işaretle.
2. **App Privacy** (Uygulama Gizliliği): gizlilik adresi `https://mstfgkts5.github.io/SweepEat/gizlilik.html`.
   Toplanan veriler: e-posta ve ad (hesap), yaklaşık konum (uygulama işlevi, kimliğe bağlı değil),
   satın alma geçmişi, cihaz kimliği (deneme/hediye), reklam verisi ve reklam kimliği (Google AdMob, "izleme" için evet).
3. **Age Rating** anketini doldur (şiddet vb. yok; reklam var).
4. Ekran görüntüleri: sadece iPhone için 6.9" (1320 x 2868) ya da 6.5" (1284 x 2778) boyutunda en az 3 tane.
   Uygulama sadece iPhone'a ayarlandı (iPad görüntüsü gerekmez).

## 3. Kaydırak Plus ürünleri (App Store Connect > uygulama > Monetization)

Apple'da Google Play'deki "base plan" yok: her plan ayrı bir ürün. Kimlikler kodla birebir aynı olmalı.

1. **Subscriptions > Subscription Group** oluştur: ad "Kaydırak Plus". İçine üç abonelik ekle:

   | Product ID | Süre | Görünen ad |
   |---|---|---|
   | `kaydirak_plus_aylik` | 1 ay | Kaydırak Plus Aylık |
   | `kaydirak_plus_uc_aylik` | 3 ay | Kaydırak Plus 3 Aylık |
   | `kaydirak_plus_yillik` | 1 yıl | Kaydırak Plus Yıllık |

   Hepsi aynı grupta olmalı, böylece kullanıcı aynı anda yalnızca birine sahip olur ve planlar arası geçiş yapabilir.
2. **In-App Purchases > +**: tür **Non-Consumable**, Product ID `kaydirak_plus_omur_boyu` (Ömür Boyu).
3. Her ürüne fiyat, Türkçe ad/açıklama ve bir inceleme ekran görüntüsü (Plus ekranının görüntüsü) ekle.
   İlk sürümde ürünleri uygulamayla birlikte incelemeye gönder (sürüm sayfasında "In-App Purchases and Subscriptions" bölümünden seç).
4. Not: Apple bir Product ID'yi silsen bile tekrar kullandırmaz, yazarken dikkat et.

## 4. Supabase'de Apple ile girişi aç

1. Supabase > proje > **Authentication > Sign In / Providers > Apple**'ı aç.
2. **Client IDs** alanına `com.mustafagoktas.sweepeat` yaz. (Sadece iPhone'daki yerel giriş kullanıldığı için
   Services ID ve gizli anahtar (secret key) gerekmez; web'de Apple düğmesi yok.)
3. Kaydet. Bu yapılmadan iPhone'da "Apple ile devam et" hata verir.

### Hesap silinince Apple jetonunun iptali

Apple, "Apple ile giriş" yapan biri hesabını silince Apple jetonlarının iptal edilmesini istiyor.
Kod hazır (`supabase/functions/delete-account/apple.ts`). Hesap silinirken iPhone Apple onay ekranını
açar, sunucu da jetonu iptal eder. Senin yapacakların:

1. developer.apple.com > Certificates, IDs & Profiles > **Keys > +**: bir ad ver, **Sign in with Apple**'ı
   işaretle, Configure'da uygulamanın App ID'sini seç, kaydet ve `.p8` dosyasını indir.
   Bu dosya yalnızca bir kez indirilebilir; güvenli bir yerde sakla, repoya koyma ve kimseyle paylaşma.
2. Supabase > **Edge Functions > Secrets** bölümüne üç gizli değer ekle:
   - `APPLE_TEAM_ID`: Apple Developer sayfasının sağ üstündeki 10 karakterlik Team ID
   - `APPLE_KEY_ID`: az önce oluşturduğun anahtarın Key ID'si
   - `APPLE_PRIVATE_KEY`: `.p8` dosyasının tüm içeriği (BEGIN ve END satırları dahil)
3. `delete-account` fonksiyonunun yeni hâli Supabase'e yüklenmeli (`index.ts` ve `apple.ts` birlikte).
   Bu değerler girilmezse hesap yine silinir, yalnızca Apple jetonu iptal edilmez.

## 5. AdMob'da iOS uygulaması

1. AdMob > **Apps > Add app** > iOS > "Kaydırak" (henüz mağazada değil dersen elle eklenir).
2. Uygulama kimliğini (`ca-app-pub-...~...`) kopyala ve bana ver ya da kendin
   `ios/App/App/Info.plist` içinde `GADApplicationIdentifier` değerini değiştir (şu an Google'ın test kimliği var).
3. **Ad units > Native advanced** birimi oluştur, kimliğini (`ca-app-pub-.../...`)
   `src/ads/ads.ts` içindeki `NATIVE_AD_UNIT_ID_IOS` değerine yaz. Boş kalırsa iPhone test reklamı gösterir.
4. AdMob > **Privacy & messaging**: GDPR mesajı zaten Android için varsa iOS uygulamasını da ekle; ayrıca
   **IDFA explainer** (izleme açıklama) mesajını açman önerilir.
5. Kendi reklamına tıklama: iPhone'unu AdMob > Settings > Test devices'a ekle.
6. Mağazaya çıkınca AdMob'da uygulamayı App Store kaydıyla bağla ve `app-ads.txt`'nin iOS için de geçerli olduğunu kontrol et.

## 6. Arkadaşının Mac'inde derleme ve yükleme

Mac'te bir kez:

1. App Store'dan **Xcode**'u kur (güncel sürüm), bir kez açıp ek bileşenleri yüklemesine izin ver.
2. **Node.js** (22 ya da üstü) kur: https://nodejs.org
3. Xcode > Settings > Accounts'a **kendi** Apple kimliğini ekle (arkadaşınınkini değil). İşin bitince silebilirsin.

Her yüklemede:

```bash
git clone https://github.com/mstfgkts5/SweepEat.git
cd SweepEat
git checkout ios-app-store   # birleştirildikten sonra: main
npm ci
npm run build
npx cap sync ios
npx cap open ios
```

Xcode açılınca:

1. Soldan **App** projesi > **App** hedefi > **Signing & Capabilities**: Team olarak kendi hesabını seç,
   "Automatically manage signing" açık kalsın. Listede **Sign In with Apple** görünmeli; **+ Capability** ile
   **In-App Purchase**'ı da ekle.
2. **General** sekmesinde Version `1.4.5`, Build `1`. Her yeni yüklemede Build'i bir artır.
3. Üstte cihaz olarak **Any iOS Device (arm64)** seç, menüden **Product > Archive**.
4. Açılan Organizer'da **Distribute App > App Store Connect > Upload**.
5. 10-30 dakika sonra App Store Connect > TestFlight'ta görünür. Önce kendi iPhone'unda TestFlight ile dene:
   satın alma (Sandbox hesabıyla), Apple ile giriş, reklam ve izleme sorusu, konum.
   Sandbox test hesabını App Store Connect > Users and Access > Sandbox'tan oluşturursun.
6. Her şey yolundaysa sürüm sayfasında build'i seç, Plus ürünlerini ekle, **Submit for Review**.

İnceleme notu (App Review Information) için: hesap açmadan da her şeyin kullanılabildiğini, Plus'ın 7 gün
ücretsiz denendiğini ve "Satın alımları geri yükle" düğmesinin Plus ekranında olduğunu yaz.

## Bilinen sınırlar

- iPhone'da 7 günlük deneme cihazın "bu geliştiriciye özel kimliğine" bağlı. Kullanıcı Kaydırak'ı silip
  yeniden kurarsa (başka uygulaman olmadığı için) yeni kimlik alır ve deneme tekrar başlayabilir.
  Gerekirse ileride kimlik Keychain'de saklanarak çözülebilir.
- Google ile giriş şu an kodda kapalı (`GOOGLE_WEB_CLIENT_ID` boş). Açılırsa iPhone için ayrıca
  bir iOS OAuth istemci kimliği ve `Info.plist`'e URL şeması gerekir.
