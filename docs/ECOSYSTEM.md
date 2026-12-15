# XIVIZLEY — Ekosistem, Mimari ve Şeffaflık

Bu belge README'den taşınmıştır: açık kaynak / barındırılan katman ayrımı, mimari ve
veri güvenliği açıklamaları ile sponsor bilgileri.

## Açık Kaynak Mimarisi & Kapsam (Open Source Scope)

- **Açık Kaynak Çekirdek (Core - MIT Lisansı):**
  - Görsel sürükle-bırak tasarım tuvali (React Flow).
  - 150 adet Docker servis modülü ve 38 adet küratörlü hazır mimari şablonu.
  - Deterministik port çakışma tespit ve otomatik alternatif port öneri motoru.
  - DIN EN 61082-1 endüstriyel teknik şartname ve PDF pafta üretimi.
  - Temiz Docker Compose YAML ve yerel `deploy.sh` script üreticisi.
- **Kapalı / Barındırılan Altyapı (Private Infrastructure):**
  - Çok kullanıcılı bulut hesap oturumu ve uzaktan telemetri servisleri.
  - Kurumsal e-posta iletim (SMTP) ve Telegram bildirim altyapısı.

> **Bu depo nedir? (Core vs. SaaS ayrımı)** — Bu açık kaynak depo, TÜBİTAK 2204-A projesinin
> konusu olan teknik çekirdeği (**Kahn topolojik sıralamasına dayalı deterministik port
> çakışma çözüm motoru**, döngü tespiti, sabit port eşleme + sıralı kaydırma, **AS1 kayıpsız
> gidiş-dönüş modelleme**, 150 Docker modülü ve 38 hazır şablon) eksiksiz ve tek başına
> çalışır biçimde içeren bağımsız **XIVIZLEY Core** dağıtımıdır. `git clone && docker compose up -d`
> ile sıfır harici bağımlılıkla (veritabanı, hesap veya SMTP olmadan) yerel/çevrimdışı çalışır.
> **Projenin bilimsel ve algoritmik özü tamamen bu MIT lisanslı depoda açıktır.** Buna karşılık
> çok kullanıcılı bulut hesapları, forum, bülten, basın kiti ve uzaktan SSH agent rölesi gibi
> **barındırılan (SaaS) katmana ait** servisler `xivizley.com.tr` altyapısında kapalı tutulur.
> Bu ayrım, açık kaynak dünyasında yaygın olan (open-core) standart bir modeldir; yarışma
> konusu olan deterministik port çakışması çözümü bu ayrımdan etkilenmez.

> **What is this repo? (Core vs. SaaS)** — This open-source repository is the standalone
> **XIVIZLEY Core**: it contains, in a fully working form, the technical core of the
> TÜBİTAK 2204-A project (a **deterministic port-conflict resolution engine based on Kahn's
> topological sort**, cycle detection, fixed port remapping + sequential fallback,
> **AS1 lossless round-trip modeling**, 150 Docker modules and 38 curated stacks). It runs
> locally/offline with `git clone && docker compose up -d`, with zero external dependencies
> (no database, account, or SMTP). **The scientific and algorithmic essence of the project is
> fully open in this MIT-licensed repo.** Multi-user cloud accounts, forum, newsletter, press
> kit, and the remote SSH agent relay are part of the **hosted (SaaS) layer** and remain
> private under `xivizley.com.tr`. This is the common open-core model and does not affect the
> competition's deterministic conflict-resolution contribution.

## Mimari, Veri Güvenliği ve Şeffaflık (Architecture & Privacy Disclosure)

- **İstemci Taraflı Tuval (Client-Side Canvas):** Tasarladığınız mimari tuvali, düğüm
  bağlantıları ve YAML önizlemesi doğrudan tarayıcınızın yerel belleğinde
  (`localStorage` / React state) çalışır.
- **Tek Tıkla Dağıtım Betiği (`GET /api/run/raw`):** Tek satırlık SSH kurulum komutu
  (`curl -sSL .../api/run/raw?data=... | bash`), tuvaldeki konfigürasyon parametrelerini
  base64 formatta uç noktaya göndererek güvenli bir `deploy.sh` üretir. Bu uç nokta
  **durumsuz (stateless)** çalışır; uygulama kodu kullanıcı verisini veya mimari
  yapılandırmalarını veritabanına yazmaz. (Altyapı düzeyinde barındırma sağlayıcısının ve
  CDN'in standart web sunucusu erişim logları hariçtir.)
- **Katalog Doğrulaması & Güvenlik:** Üretilen `docker-compose.yml` çıktıları, yalnızca onaylı
  modül kataloğundaki (`MODULE_CATALOG`) sabit imaj ve parametreleri kabul eder. Katalog dışı
  rastgele imajlar, `privileged: true`, yetkisiz `docker.sock` bağlamaları veya tehlikeli
  capability bayrakları sunucu tarafında reddedilir ve otomatik güvenlik testleriyle doğrulanır.
- **Ağ Radarı & Telemetri:** Dağıtım öncesi sunucu gecikme ve port kontrolleri
  (`/api/pulse/telemetry`), yalnızca istemcinin talep ettiği bağlantı testini gerçekleştirir;
  uygulama kodu kişisel kullanıcı profili oluşturmaz veya veritabanında saklamaz.

## Resmi Sponsorlarımız & İş Ortaklarımız

- ⚡ **[OWEB (TR Cloud)](https://www.oweb.net.tr/tr-cloud-sunucu.php):** 10 Gbit/s port hızı ve
  TR Cloud Datacenter serisi NVMe VDS altyapı sponsoru (Affiliate Ref: `aff=975`).
- 🚀 **[Hosting.com.tr](https://www.hosting.com.tr):** Kurumsal bulut ve VDS Ultra serisi
  altyapı partneri (Affiliate Ref: `aff=1702`).
