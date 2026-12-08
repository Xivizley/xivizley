# Finally a visual tool for planning homelab stacks — generates docker-compose.yml automatically

Hey r/homelab!

If you're anything like me, planning out a new stack or migrating services means staring at a lot of YAML and trying to remember which ports are already in use. I wanted a better way to visualize my architecture, so I built **XIVIZLEY**.

It's a drag-and-drop tool that lets you visually plan out your homelab architecture and then automatically generates the `docker-compose.yml` for you. 

**What makes it useful:**
- **Architecture Visualization:** See exactly how your services connect to each other and your networks.
- **Hardware Resource Estimator:** As you build your stack, it calculates an estimated RAM, CPU, and disk usage for your planned services so you can size your VMs or hardware accordingly.
- **Real-time Validation:** Instantly catches port conflicts before you deploy.
- **Privacy First:** It runs entirely in your browser. No sign-up, no data tracking.

You can try it out here (free): [https://xivizley.com.tr](https://xivizley.com.tr)

Let me know what you think, especially if you have feedback on the resource estimator or other architecture planning features you'd find helpful!
