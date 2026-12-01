# Weather Wardrobe

Weather Wardrobe turns current weather and your style preferences into outfit ideas.

## Quickstart

You’ll need Node.js 24 or later and an internet connection. The default setup requires no package install, `.env` file, or API key.

1. From the project folder, run `./start`.
2. Open [localhost:3000](http://localhost:3000), enter a city, choose a style, and click **Find outfits**.

Press `Ctrl+C` to stop the app.

## Where the photos come from

Open-Meteo provides city and weather data. The gallery searches Wikimedia Commons and fills empty slots with handpicked garment photos suited to the weather. It shows up to four images with creator and license credits. The handpicked photos also load from Wikimedia over the internet.

If you already have a Pexels key, you can set `PEXELS_API_KEY` in `.env` and restart the app to search Pexels first. Copy `.env.example` if you need an environment file.

## Run with `start`

In zsh, run this once per terminal session from the project folder.

```zsh
alias start="$PWD/start"
```

Then type `start`. To keep the shortcut across sessions, add `alias start='/absolute/path/to/weather-wardrobe/start'` to `~/.zshrc` using the launcher's actual path.

## Development

Run `npm run dev` to restart automatically when server modules change. Run `npm test` for offline checks with provider fixtures. Set `PORT` in `.env` to change the default port. Keep `.env` private.

## Documentation

- [Architecture and data flow](docs/architecture.md)
- [API integration](docs/api-integration.md)
- [Recommendation logic](docs/recommendation-logic.md)
- [Reflection and decisions](docs/reflection-and-decisions.md)
# Weather-Wardrobe
# Weather-Wardrobe
