# Physio Groups Cloudflare Worker

This is the Cloudflare Worker that provides cloud persistence for Physio Groups using Durable Objects.

## What it does

- Stores clinic data in Cloudflare Durable Objects
- Provides `/api/sync` endpoint for client syncing
- Implements Last-Write-Wins (LWW) conflict resolution
- Persists data with timestamps for version tracking

## Development

### Prerequisites
- Node.js 16+
- Wrangler CLI (`npm install -g wrangler`)
- Cloudflare account

### Local Development

```bash
npm install
npm run dev
```

This starts a local development server at `http://localhost:8787`.

### Test the endpoints

**Health check:**
```bash
curl http://localhost:8787/health
```

**Sync data:**
```bash
curl -X POST http://localhost:8787/api/sync \
  -H "Content-Type: application/json" \
  -d '{"data": {"test": "data"}, "timestamp": 1234567890, "clientId": "client-1"}'
```

**Get current data:**
```bash
curl http://localhost:8787/api/data
```

## Deployment

### Deploy to Cloudflare

```bash
npm run deploy
```

This deploys the worker to your Cloudflare account. You'll get a URL like:
```
https://physio-groups-worker.<your-account>.workers.dev
```

### Configure the Physio Groups app

1. Copy the deployed worker URL
2. Create `.env.local` in `clinic-app/` directory
3. Set the environment variable:
   ```
   VITE_WORKER_URL=https://physio-groups-worker.<your-account>.workers.dev
   ```
4. Restart the dev server or rebuild the app

## How it works

1. **Client sends sync request** with `{data, timestamp, clientId}`
2. **Durable Object compares timestamps**:
   - If client timestamp is newer: accept update and return `{data, timestamp, conflict: false}`
   - If server timestamp is newer: return server data and return `{data, timestamp, conflict: true}`
3. **Client handles conflict**: If conflict detected, merges server data back into localStorage

This approach ensures:
- **No data loss**: Newer data always wins
- **Concurrency**: Multiple users can sync simultaneously
- **Simplicity**: Single JSON blob storage, no complex logic

## Monitoring

View live logs:
```bash
npm run wrangler tail
```

Or in the Cloudflare dashboard:
1. Go to Workers
2. Select `physio-groups-worker`
3. Click "Logs" tab

## Troubleshooting

**Worker not syncing?**
- Check browser console for errors
- Verify `VITE_WORKER_URL` is set correctly
- Check worker logs with `npm run wrangler tail`

**CORS issues?**
- Durable Objects are accessed from the same Worker, no CORS needed
- If accessing from different origin, check request headers

**Data not persisting?**
- Ensure Durable Objects are enabled in your Cloudflare plan
- Check that the DO binding is configured in `wrangler.json`
