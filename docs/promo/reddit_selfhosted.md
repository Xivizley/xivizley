# I built a visual Docker Compose architect tool for homelab — drag, connect, export (free, no signup)

Hey r/selfhosted!

I got tired of manually writing, aligning, and debugging YAML and port collisions across complex self-hosted setups. So I built **XIVIZLEY** — a completely free, client-side visual architecture canvas for homelabbers and sysadmins.

You just drag and drop services onto the canvas, connect them up, and it instantly generates clean `docker-compose.yml` files, environment configs, and 1-line production deployment scripts.

**Key features:**
- 🎨 **Visual Drag-and-Drop Canvas:** Connect your entire infrastructure with visual nodes and cables.
- ✨ **Smart Auto-Layout:** 1-click automatic hierarchical alignment into clean category columns (OS ➔ DB ➔ Apps ➔ Proxies).
- 🧩 **35+ Pre-configured Modules:** Immich, Paperless-ngx, Nextcloud, Plex, Jellyfin, Vaultwarden, Home Assistant, Gitea, Ghost, MinIO, Grafana, RustDesk, AdGuard Home, Pi-hole, WireGuard, and more.
- ⚡ **Real-Time Port Conflict Engine:** Detects and flags overlapping host ports across your entire architecture before you deploy.
- 🧠 **Live Hardware & RAM Estimator:** Real-time calculation of RAM, CPU cores, and storage needed for your selected stack.
- 🚀 **1-Line VDS / VPS Deploy Script:** Pre-flight checks, automatic Docker provisioning, and zero-downtime deployment.
- 🔒 **100% Client-Side & Private:** No accounts required, no tracking of your configurations, runs directly in your browser.

Try it live: [https://xivizley.com.tr](https://xivizley.com.tr)

Would love to get your thoughts, bug reports, and module requests! What should we add next?

Happy self-hosting! 🚀

