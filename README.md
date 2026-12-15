# 🖥️ XIVIZLEY — Visual Homelab & Docker Compose Architect

<div align="center">

![XIVIZLEY Banner](public/og.png)

### **Self-host'un en basit hâli.**
**Self-hosting, made simple.**

[![Next.js](https://img.shields.io/badge/Next.js-16.3.1-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](LICENSE)
[![TÜBİTAK 2204-A](https://img.shields.io/badge/TÜBİTAK_2204--A-Lise_Araştırma_Projesi-8B5CF6?style=for-the-badge)](https://tubitak.gov.tr)
[![Zero External Tracking](https://img.shields.io/badge/Zero_External_Tracking-100%25_Client_Side-22C55E?style=for-the-badge)](https://xivizley.com.tr/privacy)

[🌐 Canlı Kullan](https://xivizley.com.tr) • [📚 Kullanım Rehberi](https://xivizley.com.tr/guide) • [✨ Hazır Şablonlar](https://xivizley.com.tr/templates)

</div>

---

## 💡 XIVIZLEY Nedir?

Linux VDS/VPS ve ev sunucularınız (Homelab) için **150 Docker servisini ve 38 hazır şablonu**
görsel olarak tasarlamanızı, port çakışmalarını canlı tespit etmenizi ve tek bir SSH komutuyla
sunucunuza dağıtmanızı sağlayan görsel mimari tasarım aracıdır. **Core is open source (MIT).**

Karmaşık `docker-compose.yml` dosyaları, çakışan portlar (örn. AdGuard vs Pi-hole port 53,
Nginx vs Caddy port 80) ve terminal parametreleriyle vakit kaybetmek yerine; servisleri tuval
üzerinde bağlayın, port çakışma giderici ile optimize edin ve üretime hazır Compose mimarinizi
oluşturun.

---

## 🐳 Kendi Sunucunuzda Çalıştırın (1 Komut)

```bash
git clone https://github.com/Xivizley/xivizley.git
cd xivizley
docker compose up -d
```

Tarayıcınızda `http://localhost:3000` adresini açın. Tüm tuval, 150 modül ve 38 şablon
tamamen yerel ve çevrimdışı çalışır.

### Yerel Geliştirme

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

---

## 🛡️ Güvenli Deneme (Safe Trial)

Sunucunuza dokunmadan önce her adımı tek tek doğrulayın:

| Adım | Komut | Ne yapar | Sisteme dokunur mu |
| :--- | :--- | :--- | :--- |
| 1. Planı gör | `bash deploy.sh --plan` | Servisleri, hedef dizini ve portları listeler | Hayır |
| 2. Ön kontrol | `bash deploy.sh --check` | İşletim sistemi, Docker ve port çakışmalarını doğrular | Hayır |
| 3. Yedek | otomatik | Önceki `docker-compose.yml` → `.xivizley-backups/` | Sadece yedek yazar |
| 4. Kur | `bash deploy.sh` | Onay sonrası konteynerleri başlatır | Evet |
| 5. Geri al | `bash xivizley-rollback.sh` | Son yedeği geri yükler, yığını yeniden başlatır | Evet |

Üretilen betiği çalıştırmadan önce tarayıcıda satır satır inceleyebilirsiniz
(`🔍 Betiği İncele`). Paylaşılan tasarım URL'lerinden `privileged: true`,
`network_mode: host`, keyfi `command`/`entrypoint` veya tehlikeli mount'lar
(`/var/run/docker.sock`, `/:/host`) üretilemez.

---

## 📚 Belgeler

- [Servis Kataloğu (150 modül & 38 şablon)](docs/CATALOG.md)
- [Ekosistem, Mimari ve Şeffaflık](docs/ECOSYSTEM.md)

---

## 📄 Lisans

Bu proje **MIT Lisansı** ile lisanslanmıştır. Ayrıntılar için [LICENSE](LICENSE) dosyasına
göz atabilirsiniz.

<div align="center">
  <sub>Made with ❤️ by <a href="https://github.com/Xivizley">Alperen</a> and the XIVIZLEY Community.</sub>
</div>
