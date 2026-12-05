# Nhịp Club: Vercel + Render

- Canonical UI: https://nhip-club-phuoc.vercel.app; Render API and PostgreSQL stay on the existing demo service.
- On Render set WEB_SECONDARY_ORIGIN to the canonical URL only. The original Render origin stays allowed. No wildcard, cookie policy changes, database migration, or public access changes are needed.
- Build web with VITE_SOCKET_ORIGIN=https://nhip-club-gd5-wxxq.onrender.com; bundle apps/web/dist with deploy/vercel/vercel.json at its root. Browser HTTP API requests stay same-origin with no caching; Socket.IO connects directly to the allowlisted Render host.
- Keep Vercel preview aliases out of the auth allowlist. Test deployed canonical origin before sharing. Roll back via the previous Render deploy and clear WEB_SECONDARY_ORIGIN if removing the Vercel origin.
