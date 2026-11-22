# ClassQuiz — Production Operations & Maintenance Guide

- **Version:** 1.0.0
- **Scope:** Server management, database backups, monitoring, disaster recovery, and classroom troubleshooting.

---

## 1. System Health Monitoring

### A. Live Health Endpoint
The backend exposes a real-time health and diagnostics endpoint at:
`GET /api/health`

**Sample Production Response (HTTP 200):**
```json
{
  "status": "healthy",
  "timestamp": "2026-11-22T06:15:00.000Z",
  "uptimeSeconds": 86420,
  "database": {
    "status": "connected",
    "connected": true
  },
  "memory": {
    "rssMB": 78,
    "heapUsedMB": 42,
    "heapTotalMB": 56
  }
}
```

- If MongoDB is disconnected, status returns `"degraded"` with `database.connected: false`.
- Connect an uptime monitoring service (such as [UptimeRobot](https://uptimerobot.com) or [Better Uptime](https://betteruptime.com) — both have free tiers) to ping `https://your-api-domain/api/health` every 5 minutes.

---

## 2. Server Management & Process Restarts

### A. Docker / Docker Compose
```bash
# View live application logs
docker-compose logs -f --tail=100 api

# Restart the API service
docker-compose restart api

# Rebuild and restart after pulling code updates
git pull origin master
docker-compose up -d --build
```

### B. PM2 (Process Manager for Ubuntu / Debian / OCI VM)
If running directly on a Linux VM without Docker:
```bash
# Install PM2 globally
npm install -g pm2

# Start API under PM2 with automatic restart on crash
pm2 start apps/api/dist/index.js --name classquiz-api --time

# Save PM2 process list to start automatically on system reboot
pm2 save
pm2 startup

# Monitor live metrics & logs
pm2 monit
pm2 logs classquiz-api
```

---

## 3. Database Backup & Disaster Recovery

### A. Automated Backup Script (`scripts/backup-db.mjs`)
A cross-platform backup script is provided in the repository. It exports all ClassQuiz collections (`users`, `quizzes`, `livesessions`, `submissions`, `coinledgers`) into a timestamped JSON directory:

```bash
# Run backup using current .env configuration:
node scripts/backup-db.mjs

# Or pass a custom MongoDB connection string:
node scripts/backup-db.mjs "mongodb+srv://user:pass@cluster.mongodb.net/classquiz"
```

Output is saved to `backups/backup-<TIMESTAMP>/` along with a `manifest.json`.

**Recommended Backup Schedule:**
- Schedule via cron (Linux/macOS) or Windows Task Scheduler to run daily at 02:00 AM:
  ```bash
  0 2 * * * cd /opt/classquiz && node scripts/backup-db.mjs >> /var/log/classquiz-backup.log 2>&1
  ```

### B. Database Restore Procedure (`scripts/restore-db.mjs`)
To restore collections from a backup snapshot:

```bash
# Restore from a specific backup directory:
node scripts/restore-db.mjs ./backups/backup-2026-11-22T06-15-00-000Z

# Or restore to a different database/cluster:
node scripts/restore-db.mjs ./backups/backup-2026-11-22T06-15-00-000Z "mongodb+srv://..."
```

---

## 4. Rollback Procedure

If a production update introduces an issue:

### Step 1: Frontend Rollback (Cloudflare Pages)
1. Go to the Cloudflare Pages Dashboard.
2. Under **Deployments**, locate the last known good deployment.
3. Click the three dots (`...`) and select **Rollback to this deployment**.
4. Cloudflare Pages instantly restores the previous static assets within 5 seconds.

### Step 2: Backend Rollback (Git & Docker / PM2)
```bash
# Roll back to previous git commit tag
git log --oneline -n 5
git checkout <previous_commit_hash>

# Rebuild and restart API
npm run build --workspace=@classquiz/shared
npm run build --workspace=@classquiz/api
pm2 restart classquiz-api
# Or for Docker:
docker-compose up -d --build
```

---

## 5. Classroom Troubleshooting Guide

### Issue 1: Student Enters Room Code But Cannot Join ("Session not found or ended")
- **Cause 1:** Code was mistyped (e.g. `O` vs `0`). All room codes are 6 uppercase alphanumeric characters.
- **Cause 2:** The teacher has not yet clicked "Start Quiz" or previously clicked "End Session".
- **Solution:** Have the student scan the displayed QR code on the projector screen, which automatically inputs the exact room code.

### Issue 2: Student Mobile Screen Disconnects Mid-Quiz
- **Cause:** Mobile device locked screen or Wi-Fi dropped momentarily.
- **Solution:** 
  1. Have the student refresh their mobile browser (`F5` or swipe-down refresh).
  2. The application's reconnection manager automatically re-authenticates the student socket, reconnects to the active room, and restores the active question timer and button state.

### Issue 3: Projector Display Shows Disconnected or Stale Question
- **Cause:** HDMI cable reconnection or laptop sleep interrupted WebSocket connection.
- **Solution:**
  1. Click the "Reconnect" button on the top-right of the projector screen or refresh the page (`Ctrl + R` / `Cmd + R`).
  2. The projector will pull the active question state from the backend immediately.

### Issue 4: CSV Export Does Not Download
- **Cause:** Web browser popup or automatic download blocker.
- **Solution:**
  1. Look for a download blocked icon in the teacher browser's address bar.
  2. Click "Always allow downloads from this site".
  3. Re-click the CSV export button.

### Issue 5: School Wi-Fi Blocks WebSocket Connections
- **Cause:** Restrictive school firewall or deep-packet inspection blocking ports or non-HTTP traffic.
- **Solution:**
  1. Ensure the production API runs on standard HTTPS port `443` (e.g. `https://api.yourdomain.com`). Socket.IO runs over WSS (WebSocket Secure) on port 443, which traverses standard corporate firewalls.
  2. If the school Wi-Fi enforces extreme captive portal isolation, turn on mobile hotspot on the teacher's phone and connect student devices.

---

## 6. Dependency & Security Maintenance

Run regular security audits and dependency updates:

```bash
# Check for known vulnerabilities in third-party packages:
npm audit

# Check for outdated packages:
npm outdated

# Update non-breaking minor/patch dependencies:
npm update

# Run regression test suite:
npm run typecheck
npm test
```
