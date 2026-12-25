# Play Console – Veri güvenliği cevapları (Kaydırak 1.4.8)

> 1.4.8 değişikliği (25.12.2026): isimsiz kullanım ölçümü eklendi (`app_events`). Formda yeni bir veri türü gerekmiyor: "Uygulama etkileşimleri" zaten "Toplanıyor" işaretli. Yalnızca amaçlarda **Analiz** işaretli olduğundan emin ol. Ölçüm kodu rastgele bir kurulum kodudur; cihaz kimliği ya da reklam kimliği değildir.

Play Console > Uygulama içeriği > Veri güvenliği.

Durum (21.12.2026): Console'daki form zaten doldurulmuş ve 1.4.3 ile birlikte incelemede (Ad, E-posta, Kullanıcı kimlikleri, Yaklaşık konum, Uygulama işlemleri, Diğer işlemler, Kilitlenme günlükleri, Teşhisler, Cihaz kimlikleri). Mağazadaki "veri toplanmıyor" yazısı inceleme bitince düzelir. Satın alma geçmişi işaretli değil: satın almayı Google Play yürütüyor, Kaydırak sunucusu satın alma kaydı tutmuyor. Aşağıdaki tablo ileride kontrol için.
Gizlilik politikası adresi: https://mstfgkts5.github.io/SweepEat/gizlilik.html

## Genel sorular
| Soru | Cevap |
|---|---|
| Uygulama gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu? | **Evet** |
| Toplanan tüm veriler aktarım sırasında şifreleniyor mu? | **Evet** (HTTPS) |
| Kullanıcılar verilerinin silinmesini isteyebilir mi? | **Evet** – Hesap silme adresi: https://mstfgkts5.github.io/SweepEat/hesap-sil.html |
| Hesap oluşturma yolu | Kullanıcı adı/e-posta ve şifre (Google ile giriş eklenirse onu da işaretle) |

## Veri türleri
| Veri türü | Toplanıyor | Paylaşılıyor | İsteğe bağlı mı | Amaç |
|---|---|---|---|---|
| Kişisel bilgiler > **Ad** | Evet | Hayır | İsteğe bağlı (hesap açmak isteğe bağlı) | Uygulama işlevi, Hesap yönetimi |
| Kişisel bilgiler > **E-posta adresi** | Evet | Hayır | İsteğe bağlı | Uygulama işlevi, Hesap yönetimi, Sahtekarlık önleme |
| Kişisel bilgiler > **Kullanıcı kimlikleri** | Evet | Hayır | İsteğe bağlı | Hesap yönetimi, Sahtekarlık önleme (davet kodları) |
| Finansal bilgiler > **Satın alma geçmişi** | Evet | Hayır | İsteğe bağlı | Uygulama işlevi (Plus açık mı) |
| Uygulama etkinliği > **Uygulama içi diğer içerik** (Grup Masası'nda yazılan ad, beğeniler) | Evet | Hayır | İsteğe bağlı | Uygulama işlevi |
| Uygulama etkinliği > **Uygulama etkileşimleri** (son seçilen yemekler, mod; 1.4.8'den itibaren isimsiz kullanım olayları: açılış, ilk beğeni, karar, yol tarifi, masa açma/katılma, "Evde yap"; AdMob: açılış, dokunma, video izleme) | Evet | **Evet** (AdMob) | Zorunlu (AdMob otomatik toplar; ölçüm olayları kapatılamıyor) | Uygulama işlevi, Kişiselleştirme, Reklam, **Analiz** |
| Cihaz veya diğer kimlikler (reklam kimliği, uygulama grubu kimliği; Android kimliğinden üretilen kod) | Evet | **Evet** (AdMob) | Zorunlu | Reklam veya pazarlama, Analiz, Sahtekarlık önleme (ücretsiz deneme cihaz başına bir kez) |
| Uygulama bilgileri ve performans > **Kilitlenme günlükleri** ve **Diğer teşhis verileri** | Evet (AdMob) | Evet (AdMob) | Zorunlu | Analiz, Reklam, Sahtekarlık önleme |
| Konum > **Yaklaşık konum** | **Evet** – Kaydırak'ın kendisi konumu telefonda işler ve göndermez, ama AdMob IP adresinden yaklaşık konumu tahmin eder | **Evet** (AdMob) | Zorunlu | Reklam, Analiz, Sahtekarlık önleme |

Notlar:
- "Toplanıyor" = cihazdan bizim sunucumuza veya bir SDK'ya gidiyor. Ham cihaz kimliği değil, geri çevrilemeyen kodu sunucuya gidiyor; Google bunu da "Cihaz veya diğer kimlikler" sayar.
- "Paylaşılıyor" yalnızca AdMob için Evet: Google AdMob reklam kimliğini kendi amaçları için kullanır.
- AdMob'un kendi topladıkları (Google'ın sayfasına göre, 21.12.2026): IP adresi (yaklaşık konum için), uygulama etkileşimleri, teşhis bilgileri, cihaz kimlikleri; amaçlar reklam, analiz, sahtekarlık önleme.
- Google'ın AdMob için önerdiği cevaplar: https://developers.google.com/admob/android/privacy/play-data-disclosure
