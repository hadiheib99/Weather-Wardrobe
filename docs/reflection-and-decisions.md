# Reflection and decisions

- **Same-origin server.** Node's built-in HTTP server and fetch provide a small client-server setup. The server handles timeouts, validation, and stable API errors. The browser receives the photo URLs and credits it needs to render the gallery.
- **City selection.** Five geocoder results allow explicit choices for common ambiguous names. Limiting the list keeps it readable and means some smaller locations may require a more specific search spelling.
- **Deterministic recommendations.** Feels-like tiers and condition overrides make each search reproducible and explainable. The broader search uses the garment alone, which improves recall while preserving the weather signal.
- **Partial success.** Weather and clothing guidance stay visible when image search fails. At most two Pexels requests and one Commons request are made, each with a seven-second timeout. Useful primary results remain visible if the fallback fails.
- **Verification.** The provider field shapes were checked against their official documentation. Workspace DNS blocked direct calls during development. Offline tests use typed server code and provider response fixtures.

If traffic grows, consider quota monitoring, a short-lived cache for identical searches, and per-client throttling. Other useful extensions include a country filter for location search and an observation timestamp in the weather card.

Wikimedia Commons offers anonymous read access and per-image licensing. Its catalog includes clothing references and documentary photos, so results can vary in styling and composition.
