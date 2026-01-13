# Physio Groups - Quick Reference

## Live App
https://77ab1d0e.physio-groups.pages.dev

## Key URLs

- **App**: https://77ab1d0e.physio-groups.pages.dev
- **Worker**: https://physio-groups-worker.dl-c29.workers.dev
- **API Sync**: /api/sync (same origin)
- **API Data**: /api/data (same origin)

## What's New

✅ **Automatic Cloud Persistence**
- Data auto-syncs every 30 seconds
- Survives browser close, page refresh, crashes
- No manual save/load needed

✅ **Multi-User Concurrency**
- Multiple users can edit simultaneously
- Last-Write-Wins (LWW) conflict resolution
- No data loss with timestamp-based merging

✅ **Same-Origin Deployment**
- No CORS issues
- App and Worker deployed together on Cloudflare

## How to Use

1. **Visit**: https://77ab1d0e.physio-groups.pages.dev
2. **Add data**: Create therapists, patients, groups (as before)
3. **Auto sync**: Every 30 seconds, data saves to cloud
4. **Refresh**: Close browser, refresh page - data persists!
5. **Share**: Multiple users can work simultaneously

## Testing

### Single User Test
1. Open app, add data
2. Wait 30 seconds
3. Check console: should see "Sync successful"
4. Refresh page - data persists
5. ✅ Success: Cloud persistence works

### Multi-User Test
1. Open app in two browser windows (or different browsers)
2. In Window A: Add "Therapist A"
3. In Window B: Add "Therapist B"
4. Wait 30 seconds for syncs to complete
5. Refresh both windows
6. Both should see both therapists
7. ✅ Success: Concurrency and sync work

### Offline Test
1. Open app, add data
2. Go offline (DevTools → Offline, or unplug network)
3. Add more data (works fine in localStorage)
4. Go back online
5. Wait 30 seconds
6. Check console for sync confirmation
7. ✅ Success: Offline support works

## Development

### Local Dev (with cloud sync)
```bash
cd clinic-app
echo "VITE_WORKER_URL=http://localhost:8787" > .env.local
npm run dev
```

In another terminal:
```bash
cd worker
npm run dev  # Runs on :8787
```

### Local Dev (without cloud sync)
```bash
cd clinic-app
npm run dev  # Leave VITE_WORKER_URL blank
```

### Build & Deploy
```bash
# Build app
cd clinic-app
npm run build

# Deploy worker
cd ../worker
wrangler deploy

# Deploy app to Pages
cd ../clinic-app
wrangler pages deploy dist/ --project-name physio-groups
```

## Monitoring

### View worker logs
```bash
cd worker
npm run wrangler tail
```

### Check cloud data
```bash
curl https://physio-groups-worker.dl-c29.workers.dev/api/data
```

### Browser console
All logs start with `[CloudSync]` or `[App]`

## Key Files

**New:**
- `worker/src/index.ts` - Durable Object & Worker
- `src/lib/cloudSync.ts` - Sync logic
- `CLOUDFLARE_INTEGRATION.md` - Full architecture docs
- `DEPLOYMENT_SUMMARY.md` - Deployment details

**Modified:**
- `src/App.svelte` - CloudSync initialization
- `src/lib/db.ts` - Auto-sync on save
- `clinic-app/.env.example` - VITE_WORKER_URL config

## FAQ

**Q: Do I still need to manually save?**
A: No! Data auto-syncs every 30 seconds. Manual save/load still available as fallback.

**Q: What happens if I edit offline?**
A: App continues working with localStorage. When online, auto-sync resumes within 30 seconds.

**Q: What if two users edit the same patient?**
A: Last-Write-Wins (LWW) - whoever synced last wins. Both get the newest data on refresh.

**Q: Is my data secure?**
A: Data stored in Cloudflare Durable Objects (encrypted at rest). HTTPS only for network traffic. No authentication currently (add if needed).

**Q: Can I customize the sync interval?**
A: Yes, in `src/App.svelte`, change `cloudSync.startAutoSync(30000)` to different milliseconds.

**Q: How much data can I store?**
A: Currently ~500KB per clinic. Durable Objects support much larger (multi-GB) if needed.

## Support

For issues:
1. Check browser console logs
2. Read `CLOUDFLARE_INTEGRATION.md` for architecture
3. Check `worker/README.md` for worker details
4. Check Cloudflare dashboard for deployment status

---

**Status**: ✅ Live and syncing
**Last Updated**: January 13, 2026
