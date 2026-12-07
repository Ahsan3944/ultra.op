# UltraOP hosting security

The public creator site is static and intentionally has no account system or server-side payment processor. UPI links are generated locally; payment completion is not verified by the site. The noindex routes are public, not confidential. Do not publish private data to this repository or dist. Do not treat noindex as access control.

GitHub Pages enforces the HTML Content-Security-Policy and referrer meta policies. GitHub Pages does not support arbitrary response headers; the Cloudflare Pages deployment additionally reads public/_headers, including frame-ancestors, X-Frame-Options, nosniff, Permissions-Policy and HSTS. No domain/DNS changes are required. Cloudflare analytics uses only the explicitly allowed beacon origin. Inline CSS remains permitted for the existing layouts and animations; inline executable scripts and eval are not allowed.

Owner-only tasks: enable two-factor authentication on GitHub and Cloudflare, review installed apps and repository access, retain recovery codes privately, and use least-privilege permissions. Never store API tokens or private user data in static assets. Review dependency alerts and lockfile updates through CI. No payment or sensitive data should be submitted in smoke tests.
