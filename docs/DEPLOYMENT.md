# Production & Free-Tier Deployment Guide

This guide details how to deploy ClassQuiz securely on free-tier infrastructure while maintaining production reliability for 50+ concurrent classroom students.

---

## 1. Hosting Architecture Overview

```
                      Internet / Classroom Devices
                                  │
                  ┌───────────────┴───────────────┐
                  ▼                               ▼
       ┌─────────────────────┐         ┌─────────────────────┐
       │   Cloudflare Pages  │         │ Persistent VM/Host  │
       │  (Static React SPA) │         │ (Node.js/Socket.IO) │
       └──────────┬──────────┘         └──────────┬──────────┘
                  │                               │
                  │ HTTPS (API & WebSocket WSS)   │
                  └───────────────────────────────┘
                                  │
                                  ▼
                       ┌─────────────────────┐
                       │  MongoDB Atlas M0   │
                       │    (Free Tier)      │
                       └─────────────────────┘
```

### Critical Architecture Note on WebSockets
- **Do NOT deploy the API/Socket.IO backend on serverless/short-lived functions** (such as standard Vercel serverless or AWS Lambda functions without WebSocket adapters). The server-authoritative timer, active session state machine, and real-time room communication require a persistent Node.js process.
- **Recommended Free/Low-Cost Persistent Hosts:**
  1. **Oracle Cloud Infrastructure (OCI) Always Free VM**: 4 OCPUs, 24GB RAM (ARM Ampere) or 2 AMD compute instances, 100% free forever with static IP. Highest performance for 50–200 concurrent WebSockets.
  2. **Render.com / Fly.io / Railway / Koyeb**: Persistent containers suitable for 50 concurrent students.
  3. **Cloudflare Pages**: 100% free tier for static Vite React frontend with global CDN and unlimited bandwidth.

---

## 2. Database Setup (MongoDB Atlas M0 Free Tier)

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write permissions for database `classquiz`.
3. In **Network Access**, add `0.0.0.0/0` (or the specific IP of your persistent host).
4. Copy the connection string:
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/classquiz?retryWrites=true&w=majority`
5. Free tier capacity:
   - 512 MB storage (~15,000 live quiz sessions).
   - Up to 500 simultaneous database connections (well above the ~10 connection pool needed by ClassQuiz API).

---

## 3. Environment Configuration

### Backend (`apps/api`)
```env
NODE_ENV=production
PORT=5000
HOST=0.0.0.0
CLIENT_URL=https://classquiz.pages.dev,https://classquiz.in
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/classquiz?retryWrites=true&w=majority
JWT_SECRET=generate-secure-random-string-at-least-64-characters
JWT_EXPIRES_IN=1d
REFRESH_TOKEN_SECRET=generate-another-secure-random-string-64-chars
REFRESH_TOKEN_EXPIRES_IN=7d
PROJECTOR_SECRET=generate-projector-secret-string-64-chars
DEFAULT_ROOM_CAPACITY=60
MAX_ROOM_CAPACITY=100
```

### Frontend (`apps/web`)
```env
VITE_API_URL=https://api.yourdomain.com
VITE_SOCKET_URL=https://api.yourdomain.com
```

---

## 4. Frontend Deployment (Cloudflare Pages)

1. Push your repository to GitHub or GitLab.
2. In the [Cloudflare Dashboard](https://dash.cloudflare.com/), go to **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
3. Select the `QUIZ-APP` repository.
4. Configure Build Settings:
   - **Framework preset:** `Vite`
   - **Root directory:** `/`
   - **Build command:** `npm run build --workspace=@classquiz/shared && npm run build --workspace=@classquiz/web`
   - **Build output directory:** `apps/web/dist`
5. Add Environment Variables:
   - `VITE_API_URL`: `https://api.yourdomain.com` (or your Render/Fly URL)
   - `VITE_SOCKET_URL`: `https://api.yourdomain.com`
6. Click **Save and Deploy**.
7. Cloudflare Pages automatically copies `apps/web/public/_redirects` (`/* /index.html 200`), guaranteeing that refreshing direct routes (e.g. `/projector/:id`, `/student/play/:id`) loads cleanly.

---

## 5. Backend Deployment (Persistent Node.js)

### Option A: Render.com (Web Service - Persistent)
1. In [Render Dashboard](https://dashboard.render.com/), click **New** → **Web Service**.
2. Connect your Git repository.
3. Configure Service:
   - **Environment:** `Node`
   - **Build Command:** `npm ci && npm run build --workspace=@classquiz/shared && npm run build --workspace=@classquiz/api`
   - **Start Command:** `npm run start --workspace=@classquiz/api`
4. Add the backend environment variables listed in Section 3.
5. In **Health Check Path**, enter: `/api/health`.
6. Click **Create Web Service**.

### Option B: Docker Container on Virtual Machine (OCI Always Free / Ubuntu)
1. Provision an Ubuntu 22.04 LTS instance on Oracle Cloud Always Free or DigitalOcean.
2. Clone repository:
   ```bash
   git clone https://github.com/your-username/QUIZ-APP.git
   cd QUIZ-APP
   ```
3. Create `.env` file with production variables.
4. Launch using Docker Compose:
   ```bash
   docker-compose up -d --build
   ```
5. Configure Nginx reverse proxy with SSL via Certbot:
   ```nginx
   server {
       server_name api.yourdomain.in;

       location / {
           proxy_pass http://127.0.0.1:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   ```bash
   sudo certbot --nginx -d api.yourdomain.in
   ```

---

## 6. Custom `.in` Domain Configuration

Connecting a custom `.in` domain (e.g. `classquiz.in`) gives students and teachers a clean, trusted URL.

### Cost Breakdown
- **Initial Registration (1st Year):** ₹399 – ₹599 (~$5 – $7 USD) via registrars like Dynadot, Namecheap, Porkbun, or GoDaddy.
- **Renewal (Year 2 onwards):** ₹600 – ₹850 / year (~$7 – $10 USD).
- **SSL Certificate:** Free forever via Cloudflare Universal SSL or Let's Encrypt Certbot.

### DNS Records Configuration
In your domain registrar's DNS management console (or Cloudflare DNS):

| Type | Name / Host | Value / Target | TTL | Purpose |
|---|---|---|---|---|
| **CNAME** | `@` (or `classquiz.in`) | `<project-name>.pages.dev` | Auto / 1h | Points root domain to Cloudflare Pages frontend |
| **CNAME** | `www` | `<project-name>.pages.dev` | Auto / 1h | Redirects www to root domain |
| **CNAME** | `api` | `classquiz-api.onrender.com` (or VM IP / DNS) | Auto / 1h | Points API subdomain to persistent backend |

### Post-DNS Configuration Steps
1. In Cloudflare Pages, navigate to **Custom Domains** → **Set up a domain** → enter `classquiz.in`.
2. Update backend `CLIENT_URL`:
   `CLIENT_URL=https://classquiz.in,https://www.classquiz.in`
3. Update frontend build environment:
   `VITE_API_URL=https://api.classquiz.in`
   `VITE_SOCKET_URL=https://api.classquiz.in`
4. Trigger a frontend redeploy on Cloudflare Pages.

---

## 7. Free-Tier Limitations & Operational Best Practices

1. **Render Free Tier Spin-Down:**
   - Free instances spin down after 15 minutes of inactivity.
   - *Classroom Best Practice:* Have the teacher load the dashboard 2 minutes before class starts, or set up a free 5-minute ping on UptimeRobot to keep the service warm during school hours.
2. **MongoDB Atlas M0 Free Tier:**
   - 512 MB storage limit.
   - 500 connection limit.
   - *Maintenance:* Run `node scripts/backup-db.mjs` monthly to archive old sessions and keep database size under 50 MB.
3. **Classroom Wi-Fi Capacity:**
   - Real classrooms require an access point capable of 50+ concurrent Wi-Fi associations.
   - If school Wi-Fi is unstable, teacher 4G/5G mobile hotspot is the tested, recommended fallback.
