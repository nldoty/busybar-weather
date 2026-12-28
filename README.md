# Weather Scenes

Application for displaying temperature and weather status on a [busy.bar](https://busy.app): the current temperature beside an animated landscape that matches the weather, season and time of day where you are.

![City, partly cloudy](screenshots/front-1.png)
![Beach, clear](screenshots/front-2.png)
![Suburb, snow at night](screenshots/front-3.png)
![Mountains in autumn](screenshots/front-4.png)
![Lake, thunderstorm](screenshots/front-5.png)
![Plains, clear night](screenshots/front-6.png)

## Features

- **Six backgrounds:** city, suburb, plains, mountains, lake, beach
- **Twelve kinds of weather:** clear, partly cloudy, cloudy, windy, fog, drizzle, rain, downpour, thunderstorm, sleet, snow, blizzard
- **Day and night,** switched at local sunrise and sunset
- **Four seasons,** by date and hemisphere. In the tropics it is always summer, and the beach has only a high and a low season

## Settings

Open <http://10.0.4.20>, go to **Apps → Weather Scenes**, and set:

| Setting | |
| --- | --- |
| Location | ZIP code or city: `80302`, `Boulder, CO`. Outside the US, add a country code: `10115, DE`, `Paris, FR` |
| Units | °F or °C |
| Background | One of the six landscapes |

Restart the app to apply changes. Units and background can also be changed on the bar itself, under **Setup**; the bar has no way to type a location.

**OK** or **Start** refreshes the weather now, and **Back** quits. Otherwise it refreshes every 15 minutes.

## Build and install

You need Node.js 24 or 25 and a BUSY Bar connected over USB.

```sh
npm install
npm run build        # packs dist/io.github.nldoty.weather_scenes.tgz
npm run app:install  # takes about three minutes
npm run app:run
```

`npm run typecheck` and `npm test` check the code. [AGENTS.md](AGENTS.md) describes the bar's JavaScript runtime and its limits.

## Change the scenery

The scenery is drawn by code:

- `tools/scenes.mjs`: the six landscapes and their seasons
- `tools/weather.mjs`: sky, light, clouds, rain, snow and lightning
- `tools/anim.mjs`: the encoder for the bar's `.anim` format

`npm run scenes` renders it into `src/animations/`, which is committed because the Apps Catalog does not run it. `npm run scenes -- --preview` also writes `preview/index.html`, which plays every animation in a browser.

To add a landscape, add it to `SCENES`, to the options in `src/appmeta/settings.json`, and to `BACKGROUNDS` in `src/settings.ts`.

## Data and privacy

[Weather data by Open-Meteo.com](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); temperatures are rounded and conditions grouped. Open-Meteo is free for non-commercial use, so a version with ads, subscriptions or a price would need one of its paid plans. Postal codes it does not know are looked up at [Zippopotam.us](https://zippopotam.us).

See [PRIVACY.md](PRIVACY.md) for what is sent where.

## License

[MIT](LICENSE)
