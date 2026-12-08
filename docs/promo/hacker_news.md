# Show HN: XIVIZLEY – Visual homelab architect that generates Docker Compose files

Hi HN,

I built XIVIZLEY (https://xivizley.com.tr), a client-side web application for visually designing and configuring Docker Compose stacks. 

Working with complex Docker Compose files often involves manual YAML editing, tracking port assignments, and managing network bridges. I wanted a way to visualize the architecture and generate the configuration automatically.

It's built with Next.js, ReactFlow, and TypeScript. 

**Features:**
*   **Visual Editor:** Drag-and-drop interface (ReactFlow) to build service architectures.
*   **Real-time Validation:** Detects port conflicts and configuration errors on the fly.
*   **Instant Export:** Generates complete `docker-compose.yml` files and deployment bash scripts.
*   **Resource Estimator:** Provides a rough calculation of required RAM/CPU/Disk based on selected services.
*   **Local Processing:** 100% client-side execution; no server-side data storage or signups.

Would love to get your feedback on the UX and any technical suggestions on the implementation. 

Link: https://xivizley.com.tr
