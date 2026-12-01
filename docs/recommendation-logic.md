# Recommendation logic

`outfitQueryBuilder(weather, style, nuance)` takes validated current conditions and produces a primary query, a fallback query, and a short explanation. It uses apparent temperature for garment selection and shows measured temperature separately in the UI.

| Feels like | Search tier | Default garment |
| --- | --- | --- |
| Below 0 °C | Freezing | Insulated coat |
| 0 to below 10 °C | Cold | Wool coat |
| 10 to below 18 °C | Cool | Light jacket |
| 18 to below 26 °C | Mild | Lightweight layers |
| 26 °C and above | Hot | Breathable linen |

## Condition precedence

1. WMO snowfall, snow grains, or snow showers trigger an insulated waterproof coat. Snow takes precedence over concurrent liquid readings.
2. Drizzle, rain, freezing precipitation, rain showers, thunderstorms, or positive rain or total precipitation trigger waterproof clothing. Below 0 °C the pick is insulated. From 0 to below 18 °C the pick is a waterproof trench coat. At 18 °C and above it is a lightweight rain jacket.
3. Dry wind at 30 km/h or more adds a wind cue. From 10 °C upward it changes the garment to a windbreaker. Colder temperatures retain the warm garment and add wind-resistance guidance.
4. Dry, calmer weather adds a clear-sky cue for codes 0 and 1. Other conditions rely on the temperature tier. Unknown codes use the numeric precipitation and wind signals and display “Unknown conditions.”

The primary query joins the condition, temperature tier, style keyword, garment, normalized optional notes, and “outfit.” Style keywords are casual, business, streetwear, athleisure, and minimalist. A dry 30 °C reading under a clear sky could produce `clear hot minimalist breathable linen outfit`.

With a Pexels key, the photo search uses the style keyword, a concrete garment name, and optional notes. If the response has fewer than four unique photos, a second Pexels search uses the garment alone, such as `linen shirt` or `trench coat`. Wikimedia Commons uses that garment term when the key is absent or the Pexels searches leave space. If results are sparse or the provider fails, the app adds handpicked Commons garment photos for the recommendation. The gallery identifies these references and offers a direct photo search link.
