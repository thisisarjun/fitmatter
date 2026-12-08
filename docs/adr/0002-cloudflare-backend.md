# Cloudflare Worker and D1 for estimates and the cloud copy

Photo estimates need a Claude API key, and a key inside the app can be pulled out of it. So a small Cloudflare Worker holds the key and the phone calls the Worker. The same Worker fronts a D1 database that keeps a copy of the food log, so the log is real, searchable data and survives losing the phone. Both fit the free plans, and the phone stays the main copy, so logging still works offline.

We rejected a cloud-only log (nothing works without signal) and one backup file per day (not searchable). The accepted cost is one shared secret baked into a private build: fine for one user, and anyone else using the app would need real accounts.
