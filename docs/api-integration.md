# API integration

## Open-Meteo geocoding

`GET https://geocoding-api.open-meteo.com/v1/search` accepts `name`, `count=5`, `language=en`, and `format=json`. The app uses a small result set to detect ambiguous names. Provider matching for two-character names is exact. Longer names support fuzzy matching.

The response contains optional `results`. Each used entry has `id: number`, `name: string`, `latitude: number`, `longitude: number`, and optional `country: string` and `admin1: string`. Missing or empty results indicate no match.

A unique case-insensitive exact name wins over fuzzy matches. Several exact matches produce a choice among exact matches. If no names match exactly, a single fuzzy match is accepted and multiple fuzzy matches are offered for selection. The server checks the selected ID against fresh results for that city name before trusting its coordinates.

[Open-Meteo geocoding documentation](https://open-meteo.com/en/docs/geocoding-api)

## Open-Meteo forecast

`GET https://api.open-meteo.com/v1/forecast` receives `latitude`, `longitude`, `temperature_unit=celsius`, `wind_speed_unit=kmh`, `precipitation_unit=mm`, and `current=temperature_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m`.

The response contains a `current` object. Each requested field must be a finite number. The service uses temperatures in °C, total precipitation and rain in mm, a WMO weather code, and wind speed in km/h. The provider also returns `current_units` and time metadata. The application uses the explicitly requested units and does not render observation time.

The public endpoints are keyless. Check Open-Meteo's usage limits and terms before sustained or commercial use. The interface credits Open-Meteo alongside the summary.

[Open-Meteo forecast documentation](https://open-meteo.com/en/docs) · [Open-Meteo usage terms](https://open-meteo.com/en/terms)

## Pexels photos

With `PEXELS_API_KEY` set, the server sends `GET https://api.pexels.com/v1/search` with `query`, `per_page=4`, and `orientation=portrait`. The request uses the raw key in the `Authorization` header. The client receives only gallery data.

The response has a `photos` array. Each entry uses `id`, `url`, `photographer`, `src.medium`, and optional `alt`. The gallery credits the creator, links to the photo and license, and displays a Pexels provider link. HTTP 429 produces a rate-limit message. HTTP 401 and 403 prompt a key check. Pexels documents a default limit of 200 requests per hour and 20,000 per month.

[Pexels API documentation](https://www.pexels.com/api/documentation/)

## Wikimedia Commons photos

`GET https://commons.wikimedia.org/w/api.php` uses anonymous read access. The request identifies Weather Wardrobe in its User-Agent header and sends these parameters.

| Parameter | Value |
| --- | --- |
| `action` | `query` |
| `format`, `formatversion` | `json`, `2` |
| `generator`, `gsrnamespace`, `gsrlimit` | `search`, `6` (File), `12` |
| `gsrsearch` | Primary or fallback terms plus `filetype:bitmap` |
| `prop`, `iiprop` | `imageinfo`, `url\|mime\|extmetadata` |
| `iiurlwidth` | `480` |
| `iiextmetadatafilter` | `Artist\|LicenseShortName\|LicenseUrl` |
| `maxlag` | `5` |

The service reads optional `query.pages[]`, ranks entries by search `index`, and uses their `pageid`, `title`, and first `imageinfo` entry. It keeps JPEG and PNG files with a Wikimedia image URL, a Commons file page, a creator, and supported Creative Commons license metadata. The gallery links to the source and license and shows the creator as plain text.

HTTP 429 and Commons `ratelimited` or `maxlag` errors surface as a temporary provider issue. Requests time out after seven seconds. The app displays at most four images across both providers. If searches leave space, it adds credited garment references from a checked-in list of Commons file and image URLs.

[MediaWiki Search](https://www.mediawiki.org/wiki/API:Search) · [MediaWiki Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo)

## Application endpoint

`GET /api/wardrobe?city=Berlin&style=casual&nuance=neutral%20colors` requires `city`. Style defaults to `casual`. Optional `place` carries a candidate ID from an earlier city choice.

- HTTP 200 with `kind: "choose_city"` returns a `places` array.
- HTTP 200 with `kind: "result"` returns `place`, `weather`, `condition`, `recommendation`, `photos`, `pexelsEnabled`, `usedFallback`, and `referenceCount`. An optional `imageError` holds a stable `code` and user-facing `message`.
- Failures before the outfit recommendation return a non-2xx status with `code` and `message`. Typical statuses are 400 for invalid input, 404 for no city, 502 for provider failures, and 503 for rate limits.
