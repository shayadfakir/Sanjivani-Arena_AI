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
  2. **Render / Railway / Fly.io / Koyeb**: Persistent containers suitable for demo or small deployments.
  3. **Cloudflare Pages**: 100% free tier for static Vite React frontend with global CDN.

---

## 2. Database Setup (MongoDB Atlas M0 Free Tier)

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write permissions for `classquiz`.
3. In Network Access, add `0.0.0.0/0` (or the specific IP of your persistent host).
4. Copy the connection string:
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/classquiz?retryWrites=true&w=majority`

---

## 3. Environment Configuration

### Backend (`apps/api`)
```env
NODE_ENV=production
PORT=5000
HOST=0.0.0.0
CLIENT_URL=https://your-frontend-domain.pages.dev
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/classquiz?retryWrites=true&w=majority
JWT_SECRET=generate-secure-random-string-at-least-64-characters
REFRESH_TOKEN_SECRET=generate-another-secure-random-string-64-chars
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

## 4. Production Checklist
- [ ] HTTPS enforced on both frontend and backend.
- [ ] CORS restricted strictly to `CLIENT_URL`.
- [ ] Strong random strings for `JWT_SECRET` and `PROJECTOR_SECRET`.
- [ ] Database indexes created for room codes and unique submissions.
- [ ] Health check monitor configured for `/api/health`.
- [ ] PM2 or systemd configured for automatic process restart on the VM.
