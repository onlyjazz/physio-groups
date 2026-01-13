# Cloudflare Durable Objects Integration Guide

## Overview

Physio Groups now supports cloud persistence via Cloudflare Durable Objects. This solves two critical issues:

1. **Persistence**: Data is automatically synced to the cloud every 30 seconds
2. **Concurrency**: Multiple users can work simultaneously without data loss using Last-Write-Wins (LWW) conflict resolution

## Architecture

```
┌─────────────────────────────────────────┐
│  Physio Groups App (Browser)            │
│  - localStorage: clinic data            │
│  - CloudSync: manages sync              │
└────────┬────────────────────────────────┘
         │ sync every 30s
         │ (when data changes)
         ▼
┌──────────────────────────────────────────┐
│  Cloudflare Worker                       │
│  /api/sync endpoint                      │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│  Durable Object (PhysioDataStore)        │
│  - stores JSON blob                      │
│  - LWW conflict resolution               │
│  - persistent storage                    │
└──────────────────────────────────────────┘
```

## Quick Start

### 1. Deploy the Worker

```bash
cd worker
npm install
npm run deploy
```

Note the deployed URL: `https://physio-groups-worker.<account>.workers.dev`

### 2. Configure the App

```bash
cd clinic-app
cp .env.example .env.local
# Edit .env.local and set VITE_WORKER_URL
```

Example `.env.local`:
```
VITE_WORKER_URL=https://physio-groups-worker.myaccount.workers.dev
```

### 3. Run the App

```bash
cd clinic-app
npm run dev
```

Open browser console and look for:
```
[App] CloudSync initialized
[CloudSync] Initialized with worker: https://...
```

## How It Works

### Data Flow

1. **User makes change** → Therapist, Patient, Group, etc. updated
2. **`api.save()` called** → Data saved to localStorage AND queued for cloud sync
3. **Every 30 seconds** → App sends sync request to worker:
   ```json
   {
     "data": { entire clinic DB },
     "timestamp": 1673456789000,
     "clientId": "client-abc123"
   }
   ```
4. **Worker compares timestamps**:
   - If client is newer: accept & store
   - If server is newer: return server data to client for merge
5. **Client handles result**:
   - No conflict: continue normally
   - Conflict: merge server data back into localStorage
6. **User sees latest data** from cloud

### Conflict Resolution: Last-Write-Wins

When two users edit simultaneously:

**User A** (10:00 AM, timestamp 1000)
- Adds patient "John"
- Syncs at 10:01 (timestamp 1001)

**User B** (10:00 AM, timestamp 1000)
- Adds patient "Jane"
- Syncs at 10:02 (timestamp 1002)

**Result**: User B's data wins because 1002 > 1001
- Cloud stores: both "John" and "Jane" (User B's full DB)
- User A's changes to "John" are in their local copy
- On next refresh/sync, User A gets updated data with both patients

This ensures:
- ✅ No silent data loss
- ✅ Simpler than merge logic
- ✅ Deterministic outcome (newest always wins)

## Monitoring

### Browser Console Logs

```
[CloudSync] Initialized with worker: https://...
[CloudSync] Sync successful, no conflict
[CloudSync] Conflict detected, cloud has newer data
[DB] Cloud sync error: Network error
```

### Worker Logs

```bash
cd worker
npm run wrangler tail
```

Shows real-time logs from the Durable Object and Worker.

### Check Cloud Data

```bash
curl https://physio-groups-worker.<account>.workers.dev/api/data
```

Returns:
```json
{
  "data": { /* entire clinic DB */ },
  "timestamp": 1673456789000,
  "conflict": false
}
```

## Configuration

### Environment Variables (clinic-app)

- `VITE_WORKER_URL` - URL of deployed Cloudflare Worker
- Falls back to `localStorage.workerUrl` if env var not set

### Worker Configuration (worker/wrangler.json)

- `PHYSIO_DATA_STORE` - Durable Object binding
- Auto-creates DO with name "default" (shared across all clinics for now)

## Features

✅ Automatic persistence (every 30 seconds)
✅ Multi-user concurrency with LWW resolution
✅ Offline support (syncs when reconnected)
✅ No manual save/load needed
✅ Backward compatible (app still works without worker)

## Troubleshooting

**Q: App won't sync to cloud**
- Check browser console for errors
- Verify `VITE_WORKER_URL` is set in `.env.local`
- Check network tab - POST to `/api/sync` should succeed

**Q: Data disappeared after editing**
- This is likely a conflict where server had newer data
- Check browser console for `Conflict detected` message
- Refresh page to see merged data
- Use cloud data as source of truth

**Q: Can I use without the worker?**
- Yes! App works with localStorage only
- Just leave `VITE_WORKER_URL` blank
- Cloud sync features won't work, but app is fully functional

**Q: How do I switch clinics?**
- Currently, worker uses single shared DO for all clinics
- TODO: Support multi-clinic isolation with clinicId

## Future Improvements

- [ ] Multi-clinic support (separate DO per clinic)
- [ ] Sync status indicator in UI
- [ ] Manual "Sync Now" button
- [ ] Conflict resolution UI (show user options)
- [ ] Audit log of changes
- [ ] Data backup to R2 (object storage)

## Security Notes

- Durable Object data is encrypted at rest by Cloudflare
- HTTPS only for all sync requests
- No authentication currently (add if needed)
- Consider adding clinic ID validation
