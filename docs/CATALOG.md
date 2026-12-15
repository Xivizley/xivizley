# XIVIZLEY — Servis Kataloğu (150 Modül & 38 Şablon)

Bu belge README'den taşınmıştır. Katalog, tuvalde kullanılabilen Docker modüllerini ve
küratörlü hazır mimari şablonlarını listeler.

## Desteklenen Servis Kataloğu

| Kategori | Modüller / Servisler |
| :--- | :--- |
| **İşletim Sistemi & Platform** | Ubuntu 22.04 LTS, Debian, Docker Engine, Portainer, CasaOS |
| **Yapay Zeka & LLM** | Ollama AI, Open-WebUI, Flowise AI, LocalAI |
| **Web Analitik & NoCode** | Umami Analytics, NocoDB, Baserow, Ghost CMS, WordPress, Strapi |
| **Tasarım & Ofis** | Penpot UI/UX, Nextcloud 28, Collabora Office, Paperless-ngx, Vaultwarden, Mealie |
| **Medya & Kütüphane** | Kavita Manga Reader, Plex Media Server, Jellyfin 4K, Audiobookshelf, Immich, Calibre-Web |
| **Otomasyon & İndirme** | Radarr, Sonarr, Overseerr, qBittorrent, Transmission |
| **Ağ & Siber Güvenlik** | AdGuard Home, Pi-hole, WireGuard, Tailscale, Cloudflare Tunnel, Authentik SSO, CrowdSec |
| **Ters Vekil (Reverse Proxy)** | Nginx Proxy Manager, Traefik, Caddy |
| **İzleme & Takip** | Changedetection.io, Uptime Kuma, Glances, Heimdall, Netdata, Prometheus, Grafana |
| **Oyun Sunucuları & Eklentiler** | Minecraft PaperMC 1.21.4 (ViaVersion, AuthMe, EssentialsX, LuckPerms vb.), FiveM, Palworld, CS2, RomM Retro Arcade |

## 38 Hazır Mimari Şablonu (Curated Stacks)

Supabase, RustDesk, SearXNG, Pterodactyl, Nextcloud, Immich, Minecraft PaperMC ve medya
otomasyonu dahil 38 üretime hazır stack. `QuickStackPacksModal` içinde `Tümü`, `Medya`,
`Güvenlik`, `AI & Otomasyon`, `Web & Veri`, `Ofis & Araçlar`, `Oyun` filtreleri bulunur.

### Paket Vitrini

1. 🎬 **4K Medya & Sinema Paketi:** Jellyfin + qBittorrent + Radarr + Sonarr + FileBrowser
2. 📚 **Manga, Kitap & Medya Kütüphanesi:** Kavita + Audiobookshelf + FileBrowser + Caddy
3. 🛡️ **Siber Güvenlik & VPN Kalkanı:** WireGuard + Pi-hole + AdGuard Home + Nginx Proxy Manager
4. 🤖 **Yerel Yapay Zeka & LLM Stüdyosu:** Ollama + Open-WebUI + Flowise + Nginx
5. 📈 **Web Analitik & Veri Merkezi:** Umami Analytics + PostgreSQL + NocoDB + Caddy
6. 🎯 **Otonom Fiyat & Sistem Radarı:** Changedetection.io + Uptime Kuma + n8n + Nginx
7. 🎨 **Açık Kaynak UI/UX Tasarım Stüdyosu:** Penpot + PostgreSQL + Redis + Caddy
8. ☁️ **Özel Bulut & Ofis Depolama:** Nextcloud 28 + Collabora Office + PostgreSQL + Redis
9. 🏠 **CasaOS Başlangıç Homelab:** CasaOS + Docker Engine + FileBrowser + Jellyfin
10. 🏡 **Akıllı Ev & IoT Karargahı:** Home Assistant + Mosquitto MQTT + Node-RED
11. 🎮 **Minecraft PaperMC 1.21.4:** PaperMC + ViaVersion + AuthMe + EssentialsX
12. 📄 **Paperless Dijital Belge Arşivi:** Paperless-ngx + PostgreSQL + Redis + Tika OCR

## Katalog Doğrulaması (Whitelisting)

Paylaşılan tasarım URL'leri üzerinden üretilen betiklerde yalnızca `MODULE_CATALOG` içinde
tanımlı imajlar ve onaylı portlar kabul edilir. URL parametrelerinden `privileged: true`,
`network_mode: host`, keyfi `command`/`entrypoint` veya tehlikeli mount'lar
(`/var/run/docker.sock`, `/:/host`) üretilemez.
