# 🧾 Oturum Kaydı — 24 Kasım 2026 · Güvenlik & Teknik SEO (Bölüm 3)

> Bu kayıt, XIVIZLEY denetiminin **Bölüm 3**'ünü, aynı gün yapılan **gizli bilgi taramasını** ve
> **Bölüm 2 + Bölüm 3 merge'ini** özetler.
> **Güvenlik notu:** Bu dosyada hiçbir parola, anahtar, token veya bağlantı dizesi yazılı değildir.
> Sadece dosya yolu, satır numarası, bulgu türü ve uzunluk bilgisi verilmiştir.
>
> **25 Kasım 2026 güncellemesi:** Neon parolası rotate edildi ve bağımsız olarak doğrulandı — eski kimlik
> artık `28P01` alıyor, production yeni kimlikle gerçek veri döndürüyor (**4.5**). İmzalama anahtarı da
> doğrulandı: prod imzası gömülü public key ile `Verified OK`, sızmış eski anahtardan farklı (**4.6**).

---

## 1. Kapsam

Bölüm 3 iki eksene ayrıldı:

| Eksen | Konu |
|---|---|
| **A — Sırlar** | Koda gömülü veritabanı kimlik bilgisi, TLS doğrulaması, `.env.example` dokümantasyonu |
| **B — Teknik SEO** | Canonical miras hatası, hreflang, sitemap, robots.txt, literal sayaç sürüklenmesi |

---

## 2. Kod değişiklikleri

### 2.1 🔴 Güvenlik: gömülü veritabanı parolası kaldırıldı

**Bulgu:** `lib/db.ts`, `DATABASE_URL` tanımsız olduğunda **gerçek Neon bağlantı dizesine** düşüyordu.
Sonuç: env değişkeni olmayan her ortam (yerel `next build`, preview, DB'siz route'lar) sessizce canlı
prod veritabanına bağlanıyordu.

**Düzeltme:**

- Fallback bağlantı dizesi **tamamen silindi**.
- Import anında oluşturulan singleton yerine **lazy `Proxy` istemci**: Prisma/pg yalnızca ilk sorguda kurulur.
  Bu sayede `next build` ve DB'ye hiç dokunmayan rotalar (`/feed` gibi) çalışmaya devam eder.
- `DATABASE_URL` yoksa **açıklayıcı hata**: hangi env değişkeninin eksik olduğu ve hangi özelliklerin
  devre dışı kaldığı yazılıyor.
- TLS sertifika doğrulaması **varsayılan olarak açık** (`sslmode` URL'den gelir).
  Self-signed/özel CA kurulumları için bilinçli opt-out: `DATABASE_SSL="no-verify"`.
- `.env.example` güncellendi: `DATABASE_SSL` belgelendi, env yokken davranış açıklandı.

### 2.2 🔴 Canonical mirası hatası (curl ile kanıtlandı)

**Bulgu:** Kök `lib/metadata.ts` içindeki `alternates.canonical` ana sayfayı gösteriyordu. Next.js layout
metadata'sını alt rotalara **miras** bıraktığı için `/about`, `/suite`, `/destek`, `/privacy`, `/embed`,
`/feed` ve tüm forum konuları kendilerini **ana sayfanın kanonik kopyası** ilan ediyordu; hreflang kümesi de
yanlış miras kalıyordu.

| Sayfa | Önce | Sonra |
|---|---|---|
| `/about` | `/` | `/about` |
| `/suite` | `/` | `/suite` |
| `/destek` | `/` | `/destek` |
| `/privacy` | `/` | `/privacy` |
| `/feed` | `/` | `/feed` |
| `/forum/topic/<id>` | `/forum` | `/forum/topic/<id>` |

**Düzeltme:**

- `lib/constants/site.ts` (yeni): `SITE_URL`, `SITE_NAME`, `SITE_HREFLANG` (tr-TR / en-US / x-default),
  `TRANSLATED_PAIRS` (yalnızca home, benchmark, press), `absoluteUrl()`.
- `lib/metadata.ts`: kök `alternates` **kaldırıldı** (neden kaldırıldığı yorumla belgelendi),
  `buildAlternates(path, pair?)` eklendi. Hreflang **yalnızca** gerçekten çevrilmiş çiftlerde üretiliyor.
- Canonical eklenen/oluşturulan rotalar: `app/page.tsx`, `app/suite/layout.tsx` (yeni),
  `app/forum/topic/[id]/layout.tsx` (yeni, `generateMetadata` + bilinmeyen id için `noindex`),
  `app/about`, `app/destek`, `app/privacy`, `app/(community)/feed`, `app/(builder)/architect`.
- `https://xivizley.com.tr` literal'leri `absoluteUrl()` / `SITE_NAME` üzerinden tek kaynağa bağlandı.
- `/login` ve `/embed` bilinçli olarak `noindex, nofollow` + canonical'sız bırakıldı.

### 2.3 🟠 Sitemap / robots tutarsızlıkları

- **38 adet `#fragment` URL'i** (`/templates#id`) kaldırıldı: arama motorları fragment'i yok saydığı için
  hepsi aynı sayfanın kopyası olarak görünüyordu ve indekslenemiyordu.
- **`/contact` sitemap'ten çıkarıldı:** `next.config.ts` onu 301 ile `/destek`'e yönlendiriyor;
  sitemap yalnızca nihai (200 dönen) URL içermeli.
- **`/suite` eklendi** — amiral gemisi sayfa sitemap'te ve robots AI bot listesinde yoktu.
- `lastModified` artık **gerçek içerik tarihlerinden** geliyor (`updatedAt` / `publishedAt` / `createdAt`,
  yoksa sabit yedek tarih). Önceki `new Date()` her build'de "tüm site değişti" sinyali veriyordu.
- Çevrilmiş sayfalara sitemap `xhtml:link` hreflang alternates eklendi (18 blok).
- `robots.txt`: AI botları için elle tutulan sayfa listesi (sürekli kayıyordu, `/suite`'i atlıyordu) yerine
  `Allow: /`; ayrıca `/api/`, `/login`, `/durum`, `/os`, `/suite/install` disallow edildi; `host` alanı eklendi.

### 2.4 🟡 Literal sayaç sürüklenmesi

`150` / `38` gibi elle yazılmış sayılar `PLATFORM_STATS` üzerinden tek kaynağa bağlandı:
`app/compare/page.tsx` (6 yer), `app/(builder)/architect/layout.tsx`, `app/en/layout.tsx`,
`app/en/press/page.tsx`, `app/en/benchmark/page.tsx`.

---

## 3. Bölüm 3 doğrulaması

| Kontrol | Sonuç |
|---|---|
| `npx tsc --noEmit` | ✅ EXIT 0 |
| `npm run build` | ✅ EXIT 0 (prebuild sayaç senkronizasyonu dahil) |
| `npm run check:counts` | ✅ 150 modül / 38 şablon |
| Canonical taraması (12 rota) | ✅ Hepsi kendine referans |
| hreflang | ✅ Yalnızca `/`, `/en`, `/press`, `/benchmark`, `/en/benchmark`, `/en/press` |
| Sitemap | ✅ 39 URL, hepsi 200, fragment 0, `/contact` 0, `/suite` 1 |
| `DATABASE_URL` yokken | ✅ `/feed` 200, `/api/architectures` 200 `{"data":[]}` + açıklayıcı log |
| ESLint (değişen dosyalar) | ✅ Temiz |

**Commit:** `415892a` — `fix(seo+guvenlik): canonical mirasini, sitemap/robots tutarsizliklarini ve gomulu db kimlik bilgisini duzelt`
(20 dosya, +366 / −153) — dal: `fix/bolum3-guvenlik-seo`.

---

## 4. Gizli bilgi taraması (tüm geçmiş + çalışma ağacı)

### 4.1 Yöntem

| Araç | Kapsam |
|---|---|
| `gitleaks 8.30.1` | `--all` ile **290 commit / ~13.65 MB** geçmiş + çalışma ağacı |
| Özel tarayıcı betiği | Tüm blob'lar + çalışma ağacı: `npg_`, `postgres://user:pass@`, JWT, GitHub/AWS/Stripe/OpenAI/Google/SendPulse anahtarları, Slack/Discord webhook, Telegram bot token, PEM blokları, `secret|password|token = "..."`, `Bearer "..."`, `process.env.X || 'literal'`, Basic auth, `sshpass` |
| Ek kontroller | `git fsck --unreachable` (dangling/stash), `.env` eklenme geçmişi, `public/main` soy ağacı |

> Not: `gitleaks` tek başına yalnızca **1** bulgu verdi (Neon parolasını varsayılan kurallar tanımıyor).
> Kritik bulguların çoğu özel taramadan çıktı — tek araçla yetinilmemeli.

### 4.2 `.env` / `.gitignore` doğrulaması — ✅ TEMİZ

- `.gitignore`: **34** `.env*`, **35** `!.env.example`, **38** `.vercel`, **17** `/.next/`, **25** `*.pem`.
- `git check-ignore -v` → `.env.local`, `.env.vercel`, `.vercel/.env.production.local` kapsam içinde.
- `git ls-files` → yalnızca `.env.example` izleniyor; geçmişte başka `.env`, `.pem`, `id_rsa`, `.key`
  dosyası **hiç eklenmemiş**.
- `.env.example` → 18 değişkenin tamamı boş veya `example.com` yer tutucusu; **gerçek değer yok**.

### 4.3 Bulgular (risk sırasına göre)

| # | Risk | Yer | Tür | Durum / not |
|---|---|---|---|---|
| 1 | 🔴 **P0** | `lib/db.ts:20` (o zamanki hali) — commit `c16f37e` → **`7483360` "initial public release" (2026-10-09)** | PostgreSQL kullanıcı parolası (`neondb_owner`, 16 karakter) | HEAD'de yok (Bölüm 3'te kaldırıldı) ama **`public/main` tarihinde var** → public repoda ~6 haftadır açıktı. **25 Kas 2026: rotate edildi, eski kimlik artık `28P01` alıyor (bkz. 4.5)** |
| 2 | 🟠 **P1** | `app/durum/route.ts:9-13` — commit `e3bb861` (2026-09-21), `fb1078d` ile aynı gün kaldırıldı | EC (P-256) imzalama özel anahtarı | `public/main`'de **yok** ✅; yalnızca `origin/main` (özel) tarihinde |
| 3 | 🟠 **P1** | `.env.local:3`, `:18`, `:21`; `.env.local:6`, `.env.vercel:2`, `.vercel/.env.production.local:40` | `GOOGLE_CLIENT_SECRET`, `XIVIZLEY_SIGNING_PRIVATE_KEY`, `SENDPULSE_API_KEY`, `VERCEL_OIDC_TOKEN` | Git'te izlenmiyor (doğrulandı) → commit sızıntısı yok; diskte plaintext |
| 4 | 🟡 **P2** | `lib/data/modules.ts:1990`, `:3343`; `lib/data/templates.ts:818`, `:983`, `:991` | Compose şablonlarında sabit DB parolaları | Yer tutucu niteliğinde (`<servis>_db_pass` biçimi, container-içi host) — gerçek kimlik değil, ama üretilen stack'ler zayıf parolayla çıkıyor |
| 5 | 🟡 **P2** | `scripts/test_flagship_suite.ts:246`, `:247`, `:263` | Test DB parolası + test `AUTH_TOKEN` (23 karakter) | Yalnızca K8s Secret export testi; canlı sistemle ilgisi yok, tarayıcı gürültüsü |
| 6 | 🟢 **P3** | `git fsck --unreachable` → `acb5cfa`, `561901d` (2026-10-21) | Stash kalıntısı nesneler; eski `lib/db.ts` blob'unu içeriyor | Refs'ten erişilemez → push edilmez; `git gc --prune=now` ile temizlenebilir |
| 7 | ⚪ Bilgi | `.agents/skills/ui-ux-pro-max/data/stacks/winui.csv:29`, `wpf.csv:40` | `sk-` ile başlayan **tasarım token adı** | Yanlış pozitif (şekil `a-a-a-a`, 33 karakter) |
| 8 | ⚪ Bilgi | `.next/**` (prerender-manifest, webpack pack, `.rsc` segmentleri) | Derleme çıktısı | Gitignore'da, commit edilmiyor |
| 9 | ⚪ Hijyen | `.agents/` altında **173 dosya** izleniyor; `.gitignore:53` ise `.agent/` (tekil) yok sayıyor | — | Sır yok; "STRICTLY LOCAL ONLY" notuyla çelişki |

**Aranıp bulunamayan sınıflar (temiz):** hardcoded admin parolası, JWT secret literal, Slack/Discord/Telegram
webhook URL'i, `sshpass`, Basic auth literal, `NEXT_PUBLIC_*SECRET`, `process.env.X || 'gizli'` fallback'i.

### 4.4 Düzeltme önerileri (geçmiş **yeniden yazılmadı**)

1. ✅ **Neon parolasını rotate et** (public repoda açıktı) — **25 Kas 2026'da yapıldı** (4.5). Kalan:
   2026-10-09 sonrası Neon audit/metrics incelemesi + GitHub secret-scanning uyarılarının kontrolü.
2. ✅ Üretimdeki `XIVIZLEY_SIGNING_PRIVATE_KEY`'in `e3bb861`'deki eski anahtardan **farklı olduğu teyit
   edildi**; prod imzası gömülü public key ile `Verified OK` (4.6).
3. `.env.local` sırlarını sır deposuna (Doppler/1Password) taşı; makine paylaşıldıysa Google/SendPulse
   anahtarlarını yenile.
4. Compose template'lerinde parolayı `crypto.randomBytes` ile üret veya `${VAR:?set-me}` ile zorunlu kıl.
5. `.gitleaks.toml` allowlist (test fixture'ları için path bazlı) + pre-commit hook + CI taraması.
6. `git gc --prune=now`; `.agents/` hijyen kararı.

### 4.5 ✅ Rotasyon doğrulaması (25 Kasım 2026)

Parola Neon panelinden değiştirildi, yeni bağlantı dizesi Vercel ortam değişkenlerine girildi ve redeploy
edildi. Bağımsız doğrulama:

| # | Kontrol | Yöntem | Sonuç |
|---|---|---|---|
| 1 | **Eski kimlik öldü mü?** | Geçmişteki `lib/db.ts` blob'undaki URL ile `pg` üzerinden bağlantı denemesi (değer ekrana basılmadan) | ✅ **`28P01 — password authentication failed for user 'neondb_owner'`** → rotasyon gerçekten etkili |
| 2 | **Production yeni kimlikle çalışıyor mu?** | `GET /api/architectures?cb=<ts>` → `x-vercel-cache: MISS`, `age: 0` | ✅ Gerçek kayıt döndü (`cmsxmw9zy…`, "Güvenli Ağ ve Reverse Proxy") — DB hatası olsaydı `{"data":[]}` olurdu |
| 3 | **Sayfa seviyesinde okuma** | `GET /feed` | ✅ Kayıt HTML'de render ediliyor (`x-vercel-cache: STALE`, `age: 116`) |
| 4 | **Eski parola diskte kaldı mı?** | Çalışma ağacında (`node_modules/.git/.next/.vercel` hariç) byte araması | ✅ **YOK (temiz)** |
| 5 | **Eski parola git'te kaldı mı?** | `git grep -F` @ HEAD | ✅ **YOK (temiz)** — yalnızca tarihsel commit'lerde, artık geçersiz |
| 6 | **Yeni parola repoda mı?** | `.env*` / `.vercel` gitignore kapsamı + `git ls-files` | ✅ İzlenen tek env dosyası `.env.example`; `vercel env pull` çıktısı değeri değil `[SENSITIVE]` yer tutucusunu yazıyor (yeni değer elimizde olmadığı için `-S` taraması yapılamadı) |
| 7 | Canlı yüzey | `/`, `/feed`, `/forum`, `/api/architectures`, `/durum` | ✅ Hepsi 200 |

**Ortam notu (yerel geliştirme):** `.env.local` içinde `DATABASE_URL` **hiç yok**; `.vercel/.env.production.local`
ise Vercel'in hassas değişkenler için yazdığı `DATABASE_URL="[SENSITIVE]"` yer tutucusunu içeriyor.
Sonuç: yerelde DB'ye bağlı özellikler (`/feed` listesi, `/api/architectures` POST, `/api/run/[id]`)
sessizce boş çalışır, build ise sorunsuz tamamlanır (Bölüm 3'teki lazy client sayesinde). Yerelde DB
testi gerekiyorsa bağlantı dizesi `.env.local`'e elle eklenmeli — `vercel env pull` hassas değişkeni
getirmez.

**Kalan risk:** `public/main` tarihinde parola metni **hâlâ duruyor** ama artık **geçersiz**. Geçmiş
yeniden yazılmadı; gerekçe: public hattın 447 commit'lik senkronizasyonunu kırar ve fork/cache
kopyalarını temizlemez — rotasyon bu riski zaten nötrledi. İleride `git gc --prune=now` + gerekirse
`filter-repo` ayrı bir karar olarak duruyor.

### 4.6 ✅ İmzalama anahtarı doğrulaması (25 Kasım 2026)

Gizli değer yazdırılmadan yalnızca **türetilen public key parmak izleri** (SPKI, sha256 ilk 16 hex)
karşılaştırıldı:

| Kaynak | Public key fp | Sonuç |
|---|---|---|
| `.env.local` → `XIVIZLEY_SIGNING_PRIVATE_KEY` (EC P-256) | `449f335f46d81faf` | — |
| `app/durum/route.ts` içindeki gömülü trust anchor | `449f335f46d81faf` | ✅ **eşleşiyor** |
| `e3bb861`'de sızmış eski private key | `fa3be0651e25c028` | ✅ **farklı → rotate edilmiş** |

Uçtan uca canlı doğrulama (önceki oturumda "anahtar yok" diye bloke kalan madde):

```bash
curl -s  https://xivizley.com.tr/durum         -o /tmp/durum.sh    # 200, 17.257 bayt
curl -s 'https://xivizley.com.tr/durum?sig=1'  -o /tmp/durum.sig   # 200, 72 bayt DER ECDSA (octet-stream)
openssl dgst -sha256 -verify /tmp/durum_pub.pem -signature /tmp/durum.sig /tmp/durum.sh
# → Verified OK (exit 0)
```

- Production imzası gömülü trust anchor ile doğrulanıyor → script başlığındaki
  "Cryptographically Signed" iddiası **karşılanıyor**.
- `?sig=1` fail-closed yolu artık test edilmiş: anahtar yoksa `500`, varsa geçerli imza.
- Kalan küçük tutarsızlık: script başlığı **koşulsuz** "Cryptographically Signed" yazıyor; imzalama
  anahtarı kaldırılırsa metin yanlış hale gelir. → **28 Kasım 2026'da giderildi (4.7, madde 9).**

### 4.7 ✅ Bölüm 4 uygulaması (28 Kasım 2026)

Açık aksiyonların kod tarafı tamamlandı; her madde çalıştırılarak doğrulandı.

| # | Madde | Uygulama | Doğrulama |
|---|---|---|---|
| 1 | **Sır taraması politikası** | `.gitleaks.toml` 🆕 — varsayılan kural seti + projeye özel: Neon (`npg_`), parola gömülü Postgres URL, Turnstile, SendPulse/SMTP, `/durum` imzalama anahtarı; allowlist: `TEST_FIXTURE_*`, `CHANGE_ME*`, `YOUR_*`, `${VAR:?…}` referansları, test fixture dosyası | `gitleaks git . --config .gitleaks.toml` → 296 commit, **31 bulgu, tamamı tarihsel** (Neon `lib/db.ts`, SendPulse `lib/email.ts`/`sendpulse.ts`, eski EC key `app/durum/route.ts` @ `e3bb861`); HEAD'de bulgu yok |
| 2 | **Pre-commit hook** | `.githooks/pre-commit` 🆕 — yalnızca *staged* değişiklikleri tarar, gitleaks yoksa uyarıp geçer, sır bulursa commit'i durdurup rotasyon/allowlist/`--no-verify` yolunu açıklar. Kurulum: `npm run hooks:install` (+ `prepare` otomatik) | `git config core.hooksPath` → `.githooks`; hook commit sırasında çalıştı |
| 3 | **CI taraması** | `.github/workflows/ci.yml` → yeni `secret-scan` job'ı; gitleaks **8.30.1** (yerelle aynı sürüm), `fetch-depth: 0`, **yalnız push/PR aralığı** (`base..HEAD`) taranır | Tüm geçmiş taranmadığı için rotasyona uğramış tarihsel bulgular CI'yı kırmaz; yeni sızıntı PR'ı düşürür |
| 4 | **Compose'da literal parola** | `lib/generators/secrets.ts` 🆕: `crypto.randomBytes(24).toString('base64url')`. `composeGenerator` artık sır değişkeni için `KEY: "${SERVIS_KEY:?…}"` yazar (fail-closed), `envGenerator` her export'ta **taze rastgele** değer üretir | Test 11 + üretilen çıktıda `wp_password123`, `Secret123`, `Admin123!` gibi literaller **yok**; YAML `js-yaml` ile parse ✅ |
| 5 | **`.env` anahtar çakışması** | Aynı anahtarı kullanan servisler servis bazlı adlandırılır: `UMAMI_APP_SECRET`, `DOCMOST_DATABASE_URL`, çoklu postgres'te `POSTGRES_2_POSTGRES_PASSWORD`. Container içindeki env adı değişmez; `POSTGRES_PASSWORD` gibi zaten önekli anahtarlar iki kez öneklenmez | Test 11: `.env` içinde yinelenen anahtar yok, `UMAMI_APP_SECRET` ≠ `DOCMOST_APP_SECRET` |
| 6 | **Dış kimlik bilgileri korunur** | `LICENSE_KEY`, `TS_AUTHKEY`, `CLIENT_ID/SECRET`, `API_KEY`, `ACCESS_KEY`, `SMTP`, `OAUTH`, `STEAM` desenleri rastgele **üretilmez** | Test 11: `TS_AUTHKEY=YOUR_TAILSCALE_AUTH_KEY` aynen korunuyor |
| 7 | **Katalog snippet'leri** | `lib/data/templates.ts` 30 literal parola → `${VAR:?set-in-.env}`; `lib/data/modules.ts` umami/docmost `DATABASE_URL` varsayılanı `CHANGE_ME_DB_PASSWORD` + `secret: true` (URL içindeki parola export'ta rastgeleleştirilir) | `grep 'set-in-.env'` → 25 satır; zayıf literal taraması temiz |
| 8 | **Test fixture adlandırması** | `scripts/test_flagship_suite.ts`: `SuperSecretDbPassword123!` → `TEST_FIXTURE_db_password`, `bearer-token-secret-999` → `TEST_FIXTURE_auth_token` (dosya ayrıca allowlist'te) | Suite **11/11** ✅ (yeni Test 11) |
| 9 | **`/durum` imza iddiası** | Başlık artık çalışma zamanından: anahtar varsa "Cryptographically Signed via NIST P-256 … (detached signature: /durum?sig=1)", yoksa `UNSIGNED BUILD — … /durum?sig=1 returns HTTP 500` | Yerel (anahtarlı): `/durum` **200 / 17.292 B**, `/durum?sig=1` **200 / 71 B**, `openssl dgst -sha256 -verify` → **Verified OK**. Yerel (anahtarsız, `XIVIZLEY_SIGNING_PRIVATE_KEY=""`): başlık `UNSIGNED BUILD`, `?sig=1` → **500**. **Prod (deploy `38c7c09`)**: aynı başlık canlıda, `/durum` **200 / 17.292 B**, `/durum?sig=1` **200 / 72 B**, `openssl` → **Verified OK** |
| 10 | **`.agents/` hijyeni** | Karar: **yalnız yerel** (`.gitignore:52` notuyla uyumlu). 173 dosya `git rm -r --cached` ile index'ten çıkarıldı (diskte kalıyor), `.gitignore` artık `.agent/` **ve** `.agents/` | `git ls-files .agents` → 0 |
| 11 | **`git gc --prune=now`** | Çalıştırıldı (push sonrası bir kez daha) | `EXIT=0`, `count-objects`: **loose 0**, `packs 1` (tüm nesneler tek pack'te); `git fsck --unreachable` boş |

**Doğrulama özeti:** `npx tsc --noEmit` **0** · `npx eslint` (dokunulan dosyalar) **0** · `npm run check:counts` **150 modül / 38 şablon** · `npm run build` **EXIT 0** · `scripts/test_flagship_suite.ts` **11/11**.

**Bilinçli tasarım kararları:**

- Compose dosyasına sır **yazılmaz**; `docker-compose.yml` + `.env` çifti birlikte export edilir (`zipGenerator`).
  Kullanıcı compose'u tek başına kopyalarsa `docker compose up` "… .env dosyasinda tanimlanmali" hatasıyla
  **durur** — sessizce zayıf parolayla ayağa kalkmaktansa görünür hata tercih edildi.
- Zayıf katalog varsayılanları (`Secret123`, `wp_password123`, `Admin123!`) **katalogdan silinmedi**: UI'da
  "örnek" olarak görünüyorlar ve `lib/security/linter.ts` zaten uyarı üretiyor; risk, export anında
  üretim tarafında nötrlendi.
- Çoklu veritabanı senaryosunda bağlantı dizesi ile DB servisinin parolası farklı üretilir; `.env` çıktısına
  "parola otomatik üretildi, DB servisiyle eşleştirin" uyarısı eklendi (otomatik eşleştirme Bölüm 5 adayı).
- Servis adı `.env` değişken adına dönüştüğü için (`My DB` → `MY_DB_…`) servis adı değişirse `.env` anahtarı
  da değişir; ikisi aynı export'ta üretildiği için tutarlıdır.

**Kalan manuel işler (panel erişimi gerektirir):**

1. **SendPulse anahtarı** — ✅ **anahtar döndürüldü (bkz. 4.8)**; kalan tek iş eski anahtarın panelden silinmesi.
2. **Neon audit/metrics** (2026-10-09 sonrası anormal bağlantı) + **GitHub secret-scanning** uyarıları.
3. **`.env.local` → `DATABASE_URL`** — yeni Neon dizesi panelden elle eklenmeli; `vercel env pull` hassas
   değişkeni `[SENSITIVE]` olarak yazıyor.

### 4.8 ✅ SendPulse sır rotasyonu (28 Kasım 2026)

**Bulgu 1 — canlıda çalışmayan entegrasyon:** `SENDPULSE_API_KEY` **Vercel'de hiçbir ortamda tanımlı değildi**
(`vercel env ls` ile 28 değişkenin tamamı kontrol edildi). `lib/sendpulse.ts:6` boş anahtarla çalışıyor,
`app/api/newsletter/route.ts:93-96`, `app/api/export/email/route.ts:204-208` ve
`app/api/support/ticket/route.ts:141` çağrıları **fire-and-forget + `catch(console.error)`** olduğu için
kullanıcıya yine de `success: true` dönülüyordu → **canlıda bülten/CRM kayıtları sessizce kayboluyordu**.

**Bulgu 2 — hangi anahtar sızmış:** SendPulse panelinde iki anahtar vardı:

| Panel kaydı | Değer | Git geçmişi |
|---|---|---|
| `Xivizley` | `sp_apikey_…b24ed` (74 kr) | **2 commit'te literal** (`lib/sendpulse.ts`), `.env.local`'deki değerle **birebir aynı** (hash karşılaştırması) → sızmış olan |
| `Xivizley v2` | `sp_apikey_…ddc29` | **0 commit** → hiç sızmamış (panelde kopyalama imkânı olmadığı için kullanılamadı) |

**Uygulanan rotasyon:**

1. Panelden yeni anahtar oluşturuldu → `GET /addressbooks` **HTTP 200** (address book `788650` = kodda `ADDRESS_BOOK_ID`).
2. `.env.local` → `SENDPULSE_API_KEY` güncellendi.
3. Vercel → `SENDPULSE_API_KEY` **Production + Preview**, tip **Sensitive** olarak eklendi (mevcut değildi).
4. `vercel --prod` ile yeniden deploy → yeni deployment `xivizley.com.tr` + `www.xivizley.com.tr` alias'larını aldı
   (`vercel inspect` ile doğrulandı).
5. Baseline: address book `788650` → **2 kayıt**, ikisi de `status: 0` (inactive).

**Yan bulgu — `xivizley.xyz`:** Vercel projesinde domain olarak tanımlı ve deployment'a alias, ancak DNS
`87.121.103.52` (Batihost) adresine gidiyor → ziyaretçi Vercel'i değil, o sunucudaki başka bir siteyi görüyor.
Gerçek canlı trafik `xivizley.com.tr` üzerinde (DNS → Vercel, `vercel-dns`). Karar: domain ya Vercel DNS'ine
taşınmalı ya da projeden kaldırılmalı.

**Kalan işler:**

- 🔴 Panelde **`Xivizley` (`…b24ed`) anahtarını sil** (rotasyon yalnızca eski anahtar iptal edilince tamamlanır).
- 🟡 `Xivizley v2` (`…ddc29`) — sızmamış ama kopyalanamadığı için kullanılamaz; bilinçli bir kullanımı yoksa silinebilir.
- 🟡 SMTP parolası (`SMTP_PASS`, `smtp-pulse.com`) rotasyonu bekliyor.
- ⚪ Bölüm 5 adayı: newsletter/ticket/export route'larındaki **sessiz başarı** davranışı — SendPulse çağrısı
  başarısız olduğunda kullanıcıya hâlâ `success: true` dönülüyor; en azından izleme (log/metric) ile görünür kılınmalı.
  → **Newsletter kısmı 4.9'da kapatıldı** (502 + `welcomeEmail` durumu + tipli log); ticket/export hâlâ açık.

**Doğrulama — uçtan uca (29 Kasım 2026, canlı):**

| Adım | Kanıt |
|---|---|
| Eski anahtar iptal edildi | `GET /addressbooks` → **401** `Client authentication failed` ✅ |
| Yeni anahtar production'da çalışıyor | `GET /addressbooks` → **200** (address book `788650`) ✅ |
| Canlı form gönderimi | `POST https://xivizley.com.tr/api/newsletter` → **200**, Vercel log: `xivizley.com.tr POST /api/newsletter 200` (deploy `xivizley-2kjo35mev`, Git push'u ile otomatik oluşan prod deploy) ✅ |
| SendPulse yazma izni | `POST /addressbooks/788650/emails` → **200** `{"result":true}` ✅ |
| CRM deal endpoint + şema | `POST /crm/v1/deals` (boş gövde) → **422** `pipelineId` + `stepId` zorunlu → kodun camelCase payload'ı şemayla birebir uyumlu ✅ |
| Kayıt sayısı | 2 → **2** (artmadı, **beklenen**): formda kullanılan `xivizley@gmail.com` listede zaten vardı; SendPulse aynı e-postayı ikinci kez eklemiyor, `result: true` dönüyor |

> Not: iki mevcut kayıt da `status: 0` / `New` — yani hiç hoş geldin e-postası almamışlar. Bu, SMTP tarafının
> (rotasyon bekleyen `SMTP_PASS`) çalışmadığına işaret ediyor. SendPulse'ta **deal listeleme** endpoint'leri
> (`GET /crm/v1/deals`, `/deals/list`, `/pipelines/{id}/deals`) 404 döndüğü için oluşan deal satırı API'den
> doğrulanamadı; panelden kontrol edilmeli.

---

### 4.9 ✅ SendPulse REST API ile e-posta gönderimi + sessiz başarısızlığın kapatılması (28 Kasım 2026)

**Sorun:** 4.8'de ortaya çıkan iki kusur birbirini besliyordu:
(1) hoş geldin e-postası **yalnızca SMTP** ile gidiyordu ve `SMTP_PASS` rotasyonu beklediği için hiç gitmiyordu;
(2) `app/api/newsletter/route.ts` SendPulse çağrılarını **fire-and-forget** atıp kullanıcıya her koşulda
`success: true` dönüyordu → kayıt/e-posta kaybı canlıda görünmüyordu.

**Çözüm (yeni modül + 3 entegrasyon noktası):**

| Dosya | Değişiklik |
|---|---|
| `lib/sendpulse-api/{errors,config,client,index}.ts` | Yeni, bağımlılıksız SendPulse istemcisi: `Authorization: Bearer <SENDPULSE_API_KEY>` (OAuth yok), `POST /smtp/emails`, `GET /user/info`, genel `request()` çekirdeği. 15 sn zaman aşımı, yapılandırma **fail-closed** (anahtar/gönderici yoksa istek atılmadan `ConfigError`), tipli hatalar (`status`, `isAuthError`, `isSenderRejected`, `isRateLimited`, `retryAfterSeconds`), `HTTP 200 + {result:false}` da hata sayılır |
| `lib/sendpulse.ts` | Address book / CRM / web push çağrıları aynı HTTP çekirdeğine taşındı; dönüş tipi `{ success, status?, data?, error? }` — hata artık **metin olarak taşınıyor** (önce yalnızca `console.error` vardı) |
| `lib/email.ts` | `sendMail()` artık **API-first**: anahtar varsa `POST /smtp/emails`, başarısızsa SMTP'ye geri düşer; sonuç `{ success, provider, messageId?, error? }` |
| `app/api/newsletter/route.ts` | Abonelik kaydı **await** edilir; başarısızsa `502` + okunabilir `error` döner. Kayıt başarılıysa hoş geldin e-postası ve CRM fırsatı paralel yürür, sonuç yanıtta `welcomeEmail: "sent" \| "failed"` olarak görünür ve hata loglanır |
| `scripts/sendpulse-check.mts` + `package.json` | `npm run verify:sendpulse` (kimlik doğrulama), `-- --send <adres>` (gerçek gönderim), `-- --dry-run <adres>` (payload'ı yazdır, istek atma) |
| `tests/sendpulse-api.test.ts` + `npm run test:sendpulse` | 20 test, ağ/anahtar gerekmez (`node --import tsx --test`, fetch mock) |
| `.env.example` | `SENDPULSE_API_FROM_EMAIL` / `SENDPULSE_API_FROM_NAME` / (opsiyonel) `SENDPULSE_API_BASE_URL` belgelendi. Gönderici boşsa `SMTP_FROM_EMAIL` yedeği kullanılır → **yeni Vercel değişkeni zorunlu değil** |

**Doğrulama (28-29 Kasım 2026):**

| Adım | Kanıt |
|---|---|
| Tip denetimi | `npx tsc --noEmit` → **0 hata** (strict + `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess`) ✅ |
| Birim testleri | `npm run test:sendpulse` → **21 pass / 0 fail** ✅ |
| Lint | `npx eslint` (değişen 7 dosya) → **0 bulgu** ✅ |
| Kimlik doğrulama (canlı) | `npm run verify:sendpulse` → `GET /user/info` **HTTP 200**, hesap `9503330 / Alperen`, anahtar `sp_apikey_…a0f7` (maskeli) ✅ |
| Gerçek gönderim (canlı) | `--send alperen@xivizley.com.tr` → **HTTP 200**, mesaj `tp8g5t-0vbhyv-hj`; gönderici `alperen@xivizley.com.tr` **SendPulse tarafından kabul edildi** (422 "Sender is not valid" alınmadı) ✅ |
| Rota uçtan uca (yerel `next dev`) | `POST /api/newsletter` → **200** `{"success":true,"welcomeEmail":"sent",…}`, log: `[EMAIL SUCCESS] SendPulse API → alperen@xivizley.com.tr (HTTP 200, id: tp8g6u-0tfrzm-oy)` ✅ |
| Hata yolu (bozuk anahtar) | `SENDPULSE_API_KEY=TEST_FIXTURE_invalid_key` ile rota → **502** `{"error":"Bülten kaydınız şu anda tamamlanamadı…"}`, log: `[SendPulse Add Subscriber Error]: … HTTP 401 … ipucu: … SENDPULSE_API_KEY …` ✅ (form bileşenleri `res.ok` kontrol edip `data.error`'ı gösteriyor) |
| Sır taraması | Yeni dosyalarda anahtar/parola literal'i yok; testlerde `TEST_FIXTURE_` öneki (gitleaks allowlist) ✅ |
| Production deployment | `5490ecc` push'u → deployment `xivizley-ncmhc3e9i` **Ready**, alias `xivizley.com.tr` + `www.xivizley.com.tr`, site **HTTP 200** ✅ |
| Canlı form (prod, gerçek kullanıcı) | Vercel log: `[EMAIL SUCCESS] SendPulse API → ninebasar@gmaiil.com (HTTP 200, id: tp8gkp-1deugn-ia)` → `GET /smtp/emails/{id}`: **250 Delivered**, `MX: route2.mx.cloudflare.net RESP: 2.0.0 Ok` ✅ (adres formdan **yazım hatasıyla** girilmiş: `gmaiil.com`) |
| Yazım hatasız tekrar gönderim | `ninebasar@gmail.com` → id `tp8gnj-1kk1ov-q9`, **250 Delivered**, `MX: gmail-smtp-in.l.google.com RESP: 2.0.0 OK … - gsmtp` ✅ |

**Üretim ortamı (Vercel) yapılandırması:**

- `vercel env ls production` → prod'da `SMTP_FROM_EMAIL` **yok**, gönderici `SMTP_FROM` adıyla tanımlıydı.
  Bu yüzden yedek zinciri `SENDPULSE_API_FROM_EMAIL` → `SMTP_FROM_EMAIL` → `SMTP_FROM` olarak genişletildi ve
  `"Marka" <adres@alan>` biçimi düz adrese indirgeniyor (`normalizeAddress`).
- `SENDPULSE_API_FROM_EMAIL=alperen@xivizley.com.tr` ve `SENDPULSE_API_FROM_NAME=XIVIZLEY` **Production + Preview**
  ortamlarına eklendi (Sensitive). Değişkenler yeni deployment'ta etkin olur → push sonrası otomatik prod deploy.

**Teslim edilebilirlik ölçümü (29 Kasım 2026):**

- Hoş geldin maili Gmail'de **Gelen Kutusu → Tanıtımlar** sekmesine düştü (spam değil): teslim başarılı, sınıflandırma pazarlama tarafında.
- `dig` → SPF: `v=spf1 +a include:_spf.promail.com.tr include:mxsspf.sendpulse.com -all` (SendPulse dahil),
  DMARC: `v=DMARC1; p=quarantine; adkim=r; aspf=r;`.
- `GET /v2/email-service/smtp/sender_domains` → `xivizley.com.tr` **aktif** (`status: 1`),
  `check_spf/check_dkim/check_dmarc/all_checks = true`, `spf_txt_needed` DNS ile birebir aynı.
- Yaygın DKIM selector'larında (`sendpulse`, `sp`, `s1`, `s2`, …) TXT/CNAME yok → imza SendPulse tarafında üretiliyor.
  Kesin kanıt: Gmail'de "Orijinali göster" → `Authentication-Results` (`spf=`, `dkim= header.d=`, `dmarc=`) ve `DKIM-Signature: s=`.
- **Düzeltilen tutarsızlık:** SMTP yedek yolu yalnızca `SMTP_FROM_EMAIL`'e baktığı için (prod'da tanımlı değil)
  `destek@xivizley.com.tr`'den gönderiyordu; API yolu ise `alperen@xivizley.com.tr`. İki adres itibarı böler.
  Artık `resolveSender()` tek kaynak: `SENDPULSE_API_FROM_EMAIL` → `SMTP_FROM_EMAIL` → `SMTP_FROM`,
  `replyTo` varsayılanı da aynı adres (`tests/email-sender.test.ts` — 3 test bunu korur).
- **Birincil sekme için uygulananlar (29 Kasım 2026):** hoş geldin e-postası artık `transactional`
  varyantta — tek sütun, sistem fontu, **buton/gradient/emoji yok**, konu `Bülten aboneliğiniz onaylandı — XIVIZLEY`,
  `text/plain` gövde dahil, yanıt daveti + `abonelikten çık` talimatı içeriyor. Eski görsel şablon
  `NEWSLETTER_WELCOME_VARIANT=branded` ile A/B için korunuyor (`resolveWelcomeVariant`, tanınmayan değer
  güvenli varsayılana düşer). `tests/welcome-email.test.ts` — 6 test; toplam **30/30**.
  Canlı doğrulama: `tp99gj-177r2m-px` → alperen@ (Promail `2.0.0 Ok`), `tp99hx-1k5l8g-pe` → Gmail (`250 Delivered`).
- **Gmail'de gönderici profil resmi (BIMI):** Gmail avatarı Gravatar'dan veya kişi fotoğrafından **gelmez**;
  yalnızca **BIMI + VMC (Verified Mark Certificate)** ile marka logosu gösterilir (Apple da VMC ister; Yahoo
  self-asserted kaydı kabul edebilir). Ön koşullar: DMARC `p=quarantine|reject` + `pct=100` (**✓ mevcut**),
  `default._bimi` TXT kaydı (**✖ yok**), SVG Tiny PS logo (**✓ `public/bimi/xivizley-logo.svg`**), VMC (ücretli).
  Ücretsiz hazırlık tamamlandı: `npm run verify:bimi` → DMARC/BIMI TXT/logo erişimi + Content-Type/SVG Tiny PS
  kurallarını (`baseProfile`, kare viewBox, `<title>`, harici kaynak yasağı) tek komutta denetler (`lib/bimi.ts`, 5 test).
  DNS'e eklenecek kayıt: `default._bimi` TXT `v=BIMI1; l=https://xivizley.com.tr/bimi/xivizley-logo.svg;`
  → VMC alındıktan sonra `a=https://…/vmc.pem` eklenir. Ücretsiz alternatif yok; tek "hemen logo" yolu gönderici
  kutusunun Google hesabı olması (Workspace'e taşımak) — mevcut Promail + SendPulse kurulumu için önerilmez.
  VMC'ye kadar yapılabilecek en etkili şey alıcılardan maile yanıt vermelerini / "Birincil'e taşı" demelerini istemek
  (Gmail gönderici itibarını böyle öğrenir).

**Tasarım notları:**

- Gönderim limitleri (plan kotası) **sabit kodlanmadı**; yalnızca `429` + `Retry-After` yüzeye çıkarılıyor.
- `to`/`subject`/`from.name` alanlarından CR/LF temizlenir (başlık enjeksiyonu koruması), `text`↔`html` çift yönlü türetilir.
- `replyTo` yalnızca SMTP yolunda uygulanır (SendPulse gövdesinde reply-to alanı doğrulanmadı); gönderici zaten `alperen@xivizley.com.tr`.

**Kalan işler:**

- ✅ Canlı form doğrulaması (yapıldı): prod logunda `[EMAIL SUCCESS] SendPulse API → …` görüldü; mailin "gelmemesi"nin
  nedeni **kod değil, adres yazım hatası** (`gmaiil.com`) — SendPulse her iki denemede de `250 Delivered` döndü.
  Bundan sonra teslim durumu tek komutla sorgulanabilir: `npm run verify:sendpulse -- --status <mesajId>`
  (`GET /smtp/emails/{id}` → `smtp_answer_code`, `smtp_answer_data`).
- 🔵 İyileştirme adayı: bülten formuna **yazım hatası uyarısı** (`gmaiil.com`, `gmial.com`, `gmail.co` gibi yaygın
  hatalar için "gmail.com mu demek istediniz?" — adres **asla sessizce değiştirilmemeli**).
- 📌 Address book (788650) notu: kayıtlar `status: 0` (çift onay bekliyor) durumda; hoş geldin maili bu onaydan
  bağımsız gidiyor, Automation 360 akışları için onay şart. Yazım hatalı kayıt (`ninebasar@gmaiil.com`) silindi.
- ✅ ~~`app/api/support/ticket/route.ts` ve `app/api/export/email/route.ts` hâlâ fire-and-forget~~ → **29 Kas 2026: kapatıldı** (4.10)
- 🟡 `SMTP_PASS` rotasyonu (4.8) hâlâ açık — artık e-posta trafiği SMTP'ye bağımlı değil, yalnızca yedek yol.

---

### 4.10 ✅ Fire-and-forget kapatıldı + tek tıkla abonelikten çıkma (List-Unsubscribe) (29 Kasım 2026)

**Tetikleyen bulgu (kod taraması):** beş gerçek kusur çıktı — ikisi e-posta kaybı, biri itibar kayması, biri
uyumluluk, biri sekme yerleşimi.

| # | Yer | Kusur | Düzeltme |
|---|---|---|---|
| 1 | `app/api/support/ticket/route.ts` | `import().then(...)` fire-and-forget → Vercel yanıt sonrası lambda donunca onay e-postası **ve** CRM fırsatı sessizce kayboluyordu | `await Promise.all([...])`, `confirmationEmail: sent/failed` yanıta eklendi, hatalar tipli loglanıyor |
| 2 | `app/api/export/email/route.ts` | Aynı desen (abonelik + CRM) | `await`; yanıtta `subscriber: saved/failed` |
| 3 | `lib/email.ts` `resolveSender()` | Env yoksa **sessizce** `destek@xivizley.com.tr`'ye düşüyordu (preview deploy'ları) → itibar bölünmesi + DMARC hizalaması zayıflaması | Tek seferlik `[EMAIL CONFIG]` uyarısı; varsayılan korundu (test 3 bunu sabitliyor) |
| 4 | `app/api/export/email/route.ts` | 4.9'da hoş geldin için uygulanan "Birincil dostu" ders uygulanmamıştı: gradient başlık, `🚀` emoji konu, `text/plain` yok | Şablon white/tek sütun, konu `Docker Compose mimariniz hazır (N servis) — XIVIZLEY`, `text/plain` eşi eklendi |
| 5 | `lib/email.ts` + `lib/sendpulse-api` | `List-Unsubscribe` / `List-Unsubscribe-Post` **hiçbir yerde yok**; çıkış tek yol "bu e-postayı yanıtlayın" | Aşağıdaki 3 maddelik altyapı |

**Tek tıkla çıkış (yeni altyapı):**

- `lib/unsubscribe.ts` — **veritabanısız HMAC** token (`base64url(email).imza`, `NEWSLETTER_UNSUBSCRIBE_SECRET` →
  yoksa `NEXTAUTH_SECRET`). `createUnsubscribeToken`, `verifyUnsubscribeToken` (`timingSafeEqual`),
  `buildUnsubscribeUrl`, `buildUnsubscribeHeaders` (→ `<https://…/api/newsletter/unsubscribe?token=…>` +
  `<mailto:…?subject=unsubscribe>` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`).
  Sır yoksa/16 karakterden kısaysa özellik **sessizce kapanır**: başlık gönderilmez, uydurma bağlantı üretilmez.
- `app/api/newsletter/unsubscribe/route.ts` — `GET` yalnızca **onay sayfası** (bağlantı ön yüklemesi kimseyi
  kazara çıkarmasın), `POST` asıl çıkış; RFC 8058 istemcileri gövdeye `List-Unsubscribe=One-Click` yazıp aynı
  URL'e POST attığı için token sorgu dizesinden okunur, gövde okunmaz. `200` = çıkarıldı, `400` = geçersiz token,
  `502` = SendPulse silme başarısız (log + kullanıcıya yanıtla-çık bilgisi).
- `lib/sendpulse.ts` → `removeSubscriberFromSendPulse()` (`DELETE /addressbooks/788650/emails`).
- `lib/email.ts` → `SendMailOptions.headers`; başlıklar **iki yolda da** taşınıyor (SMTP `headers`, SendPulse gövdesi
  `email.headers`), CRLF temizlenir. Hoş geldin e-postası artık gövdesinde de `tek tıkla abonelikten çık` bağlantısı
  taşıyor (`buildWelcomeEmail(email, variant, unsubscribeUrl)`; 3. parametre opsiyonel → eski çağrılar aynı).
- **Fail-safe:** SendPulse `headers` alanını plan gereği reddederse e-posta kaybolmasın diye çağrı **başlıksız bir kez
  daha** denenir (`[EMAIL WARN] … başlıkları kabul etmedi`) ve yalnızca o da başarısızsa SMTP yedeğine düşülür.

**Yeni env (opsiyonel, `.env.example`'da belgelendi):**

```
NEWSLETTER_UNSUBSCRIBE_SECRET=""   # boşsa NEXTAUTH_SECRET; ikisi de yoksa başlık gönderilmez
NEXT_PUBLIC_SITE_URL="https://xivizley.com.tr"
```

**Doğrulama (tek tur, `taskpolicy -b` ile verimlilik çekirdeklerinde):**

| Kontrol | Komut | Sonuç |
|---|---|---|
| Testler | `npm run test:sendpulse` | **42/42** (yeni `tests/unsubscribe.test.ts` — 7 test) |
| Tip denetimi | `npx tsc --noEmit` | **0 hata** (~9-16 s, `taskpolicy -b`) |
| Lint | `npx eslint <9 değişen dosya>` | **0 uyarı** |

**Canlıda teyit edilecekler (kod tarafı bitmiş, DNS/gönderim tarafı kullanıcıda):**

- [ ] Gerçek bir hoş geldin gönderiminde `List-Unsubscribe` başlığının çıktığını doğrula: Gmail → "Orijinali göster" →
      `List-Unsubscribe:` satırı. Başlık yoksa prod'da `NEWSLETTER_UNSUBSCRIBE_SECRET` (veya `NEXTAUTH_SECRET`) tanımlı değil.
- [ ] Log'da `[EMAIL WARN] SendPulse API başlıkları kabul etmedi` görülürse SendPulse planı `email.headers` alanını
      desteklemiyor → başlık yalnızca SMTP yolunda gider (gövdedeki bağlantı yine çalışır). Bu durumda çıkış linki
      gövdede kaldığı için uyumluluk korunur, one-click ise kaybolur.
- [ ] `DELETE /addressbooks/788650/emails` çağrısının gerçekten sildiğini bir test adresiyle doğrula
      (`{ success: true }` dönerse panelde kayıt sayısı düşmeli).
- [ ] `default._bimi` TXT + DMARC `rua=mailto:dmarc@xivizley.com.tr` kayıtları (4.9) hâlâ DNS bekliyor.

---

## 5. Merge (24 Kasım 2026)

| Adım | Commit | Sonuç |
|---|---|---|
| Başlangıç (`main`) | `e0c89ce` | Bölüm 1 merge'ü |
| Bölüm 2 → `main` (`--no-ff`) | `ef0d0e2` | 24 dosya, +218 / −122, çakışma yok |
| Bölüm 3 → `main` (`--no-ff`) | `fd87290` | 20 dosya, +366 / −153, çakışma yok |

**Merge sonrası doğrulama (`main` üzerinde):**

| Kontrol | Sonuç |
|---|---|
| `npx tsc --noEmit` | ✅ EXIT 0 |
| `npm run build` | ✅ EXIT 0, logda 0 `error` / `failed` |
| `npm run check:counts` | ✅ 150 modül / 38 şablon |
| Canonical (20 rota) | ✅ Tümü kendine referans; `/login` + `/embed` canonical'sız & `noindex` |
| hreflang | ✅ Yalnızca 6 rota (3'er etiket) |
| Sitemap | ✅ 39 URL, hepsi 200, fragment 0, `/contact` 0, `/suite` 1, 18 `xhtml:link` |
| robots.txt | ✅ `Allow: /` + 5 disallow + 13 AI botu |
| DB'siz dayanıklılık | ✅ `/feed` 200, `/api/architectures` 200 `{"data":[]}` |
| Diğer | ✅ `/llms.txt` 200 (statik), `/favicon.ico` 200, `/durum` 200 |

- `fix/bolum2-urun-tutarlilik` ve `fix/bolum3-guvenlik-seo` dalları **silinmedi** (rollback için).
- **Push durumu (25 Kas 2026):** `ef0d0e2`, `fd87290`, `422ff1d` ve `f7cb524` **`origin/main`'e push edildi**;
  yalnızca doküman commit'i `1976cac` ve bu güncelleme yerelde. `public/main` ayrı tarih hattı
  (16 ileri / 447 geri) → public senkronizasyonu `public-sync` / `public-release` akışıyla yapılmalı.
- **Rollback:** `git reset --hard e0c89ce`

### 5.1 Oturum dışında eklenen güvenlik commit'i — `f7cb524`

`422ff1d`'nin üzerine eklenen ve push edilen commit (`fix(security): harden auth, Turnstile hostname, SVG XSS, relay SSRF/rate-limit, and SMTP TLS`):

| Alan | Dosyalar |
|---|---|
| Kimlik doğrulama / Turnstile | `lib/auth.ts`, `lib/turnstile.ts`, `app/login/page.tsx` |
| SVG / XSS | `app/api/badge/deploy/route.ts` |
| SSRF / relay | `app/api/agent/relay/route.ts`, `app/api/cloud-push/relay/route.ts`, `lib/security/relay.ts` 🆕 |
| Rate limit / HTTP | `lib/security/http.ts`, `app/api/support/ticket/route.ts`, `app/api/newsletter/route.ts`, `app/api/export/email/route.ts`, `app/api/ai/architect/route.ts`, `app/api/architectures/route.ts` |
| SMTP TLS | `lib/email.ts` |

15 dosya, +513 / −459. Doğrulama: `tsc --noEmit` ✅, `check:counts` ✅ (150/38), `npm run build` ✅.
Bölüm 3 kazanımları korunuyor: `lib/db.ts` hâlâ parolasız/lazy, canonical + sitemap + robots dosyaları yerinde,
`origin/main` = `f7cb524`.

---

## 6. Açık aksiyonlar

- [x] 🔴 ~~Neon `neondb_owner` parolasını rotate et~~ → **25 Kas 2026'da yapıldı**, eski kimlik `28P01` alıyor (bkz. 4.5)
- [x] 🟠 ~~`XIVIZLEY_SIGNING_PRIVATE_KEY` rotasyonunu teyit et~~ → **25 Kas 2026: doğrulandı**, prod imzası gömülü public key ile `Verified OK` (bkz. 4.6)
- [x] 🟠 ~~`origin/main`'e push~~ → kod + doküman commit'leri push edildi, `f7cb524` güvenlik commit'i dahil
- [ ] 🟡 `.env.local`'e `DATABASE_URL` ekle (yerelde DB'li geliştirme için; opsiyonel — yeni dize panelden elle girilmeli)
- [x] 🟡 ~~`.gitleaks.toml` + pre-commit hook + CI taraması~~ → **28 Kas 2026: yapıldı** (4.7, madde 1-3)
- [x] 🟡 ~~Compose template'lerinde rastgele parola üretimi~~ → **28 Kas 2026: yapıldı** (4.7, madde 4-7)
- [x] 🟡 ~~Test fixture adlandırması (`TEST_FIXTURE_*`)~~ → **28 Kas 2026: yapıldı** (4.7, madde 8)
- [x] 🟢 ~~`git gc --prune=now`~~ → **28 Kas 2026: yapıldı**, loose object 0 (4.7, madde 11)
- [x] ⚪ ~~`.agents/` hijyen kararı~~ → **28 Kas 2026: yerel-only**, index'ten çıkarıldı (4.7, madde 10)
- [x] ⚪ ~~`/durum` script başlığındaki "Cryptographically Signed" iddiası~~ → **28 Kas 2026: runtime duruma bağlandı** (4.7, madde 9)
- [x] 🔴 ~~**SendPulse API anahtarını döndür**~~ → **29 Kas 2026: tamamlandı**; eski anahtar `401`, yeni anahtar canlıda `200` (bkz. 4.8)
- [x] ⚪ ~~Newsletter route'undaki sessiz başarı (`success: true` + yutulan hata)~~ → **28 Kas 2026: kapatıldı** (4.9)
- [x] ✅ ~~`app/api/support/ticket` + `app/api/export/email` route'larındaki fire-and-forget SendPulse çağrıları~~ → **29 Kas 2026: kapatıldı** (`await` + `confirmationEmail`/`subscriber` durumu, bkz. 4.10)
- [x] ✅ ~~Tek tıkla abonelikten çıkma / `List-Unsubscribe`~~ → **29 Kas 2026: yapıldı** (HMAC token + `POST /api/newsletter/unsubscribe` + 7 test, 4.10)
- [ ] 🔴 **DNS:** `default._bimi` TXT (`v=BIMI1; l=…`) + DMARC `rua=mailto:dmarc@xivizley.com.tr` kayıtlarını ekle, sonra `npm run verify:bimi` (4.9)
- [ ] 🟡 Canlı gönderimde `List-Unsubscribe` başlığını teyit et (Gmail → "Orijinali göster"); prod'da `NEWSLETTER_UNSUBSCRIBE_SECRET` veya `NEXTAUTH_SECRET` tanımlı olmalı (4.10)
- [ ] ⚪ VMC kararı: DigiCert/Entrust MVA (marka tescili şartı) — Gmail/Apple avatarının ücretsiz yolu yok (4.9)
- [ ] 🟡 `SMTP_PASS` rotasyonu (4.8) — artık e-posta trafiği SendPulse REST API üzerinden gittiği için zorunlu değil, yedek yol
- [ ] ⚪ Neon audit/metrics (2026-10-09 sonrası) + GitHub secret-scanning uyarıları

---

## 7. Dosya envanteri (bugün değişen 43 dosya)

**Bölüm 3 — güvenlik + SEO (20):**
`.env.example` · `lib/db.ts` · `lib/metadata.ts` · `lib/constants/site.ts` 🆕 ·
`app/sitemap.ts` · `app/robots.ts` · `app/page.tsx` · `app/suite/layout.tsx` 🆕 ·
`app/forum/topic/[id]/layout.tsx` 🆕 · `app/about/layout.tsx` · `app/destek/layout.tsx` ·
`app/privacy/layout.tsx` · `app/(community)/feed/page.tsx` · `app/(builder)/architect/layout.tsx` ·
`app/compare/page.tsx` · `app/press/page.tsx` · `app/benchmark/page.tsx` · `app/en/layout.tsx` ·
`app/en/press/page.tsx` · `app/en/benchmark/page.tsx`

**Bölüm 2 — ürün iddiası/isim tutarlılığı (24):**
`agent/Dockerfile` · `agent/package.json` · `agent/server.js` · `agent/public/{app.js,index.html,style.css}` ·
`app/api/agent/setup/route.ts` · `app/api/cli/manifest/route.ts` · `app/api/cloud-push/relay/route.ts` ·
`app/compare/page.tsx` · `app/guide/page.tsx` · `app/llms.txt/route.ts` 🗑️ · `app/os/route.ts` ·
`app/suite/page.tsx` · `components/canvas/{MobileBottomBar,MobileModuleDrawer}.tsx` ·
`components/landing/LandingView.tsx` · `components/modals/DeployModal.tsx` · `lib/constants/catalog-counts.ts` ·
`lib/constants/stats.ts` · `lib/data/press.ts` · `package.json` · `public/llms.txt` · `scripts/sync-catalog-counts.mts`

**Bölüm 4 — uygulama (28 Kasım 2026, 15 dosya):**
`.gitleaks.toml` 🆕 · `.githooks/pre-commit` 🆕 · `.github/workflows/ci.yml` · `.gitignore` ·
`package.json` · `lib/generators/secrets.ts` 🆕 · `lib/generators/composeGenerator.ts` ·
`lib/generators/envGenerator.ts` · `lib/utils/multiFormatExporter.ts` · `lib/data/modules.ts` ·
`lib/data/templates.ts` · `app/durum/route.ts` · `scripts/test_flagship_suite.ts` ·
`.agents/` (173 dosya index'ten çıkarıldı) · bu döküman

**Bu oturum kaydı:** `docs/OTURUM-2026-11-24-guvenlik-seo.md` 🆕

> `app/compare/page.tsx` iki bölümde de değişti; bu yüzden benzersiz dosya sayısı **43** (24 + 20 − 1).

---

## 8. Tekrar üretilebilir doğrulama

```bash
# Derleme + tip + sayaç
npx tsc --noEmit && npm run check:counts && npm run build

# Üretim çıktısı üzerinde canonical / hreflang / sitemap kontrolü
PORT=3124 npm start &
curl -s http://localhost:3124/about | grep -o 'rel="canonical" href="[^"]*"'
curl -s http://localhost:3124/sitemap.xml | grep -c '<url>'      # 39 bekleniyor
curl -s http://localhost:3124/sitemap.xml | grep -c '#'          # 0 bekleniyor

# Sır taraması — proje politikası (özel kurallar + allowlist)
gitleaks git . --config .gitleaks.toml --redact   # tüm geçmiş
npm run scan:secrets                              # aynı komut, kısayol
git config core.hooksPath                         # → .githooks (pre-commit aktif)
npx tsx scripts/test_flagship_suite.ts            # 11 test (export sır üretimi dahil)

# /durum imza durumu (anahtarlı / anahtarsız)
curl -s http://localhost:3124/durum | sed -n 4p
curl -s -o /dev/null -w '%{http_code}\n' 'http://localhost:3124/durum?sig=1'   # 200 (anahtar varsa)
```

> `gitleaks` varsayılan kuralları Neon (`npg_…`) parolasını **tanımıyor**; bu yüzden projeye özel desen
> listesi (Neon, Postgres URL, SendPulse/SMTP, Turnstile, `/durum` imzalama anahtarı) artık `.gitleaks.toml`
> içinde sürümleniyor. Taramaları **her zaman** `--config .gitleaks.toml` ile çalıştırın; aksi halde bilinen
> sızıntı biçimleri gözden kaçar.
