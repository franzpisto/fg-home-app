# F&G Home

A home dashboard for iPhone and Mac: rooms, plants, weather, trains, calendar, robot vacuum and server status on one screen. It installs as an app, sends push notifications and reads everything from Home Assistant.

<p>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/home-dark.webp"><img src="docs/home.webp" alt="Home" width="32%"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/weather-dark.webp"><img src="docs/weather.webp" alt="Weather" width="32%"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/trains-dark.webp"><img src="docs/trains.webp" alt="Trains" width="32%"></picture>
</p>

<sub>Sample data. The app is in Italian; the texts in these pictures are translated.</sub>

## What it does

- **Home**: a live landscape that follows the real sun and weather, with a marmot that tells you the one thing to look at
- **Rooms**: temperature, humidity, CO₂, lights and plugs
- **Weather**: garden station readings, MeteoSwiss forecast, charts and history
- **Trains**: next departures from the nearest station, stop by stop
- **Robot**: pick the rooms to clean on the floor plan
- **System**: what is connected, what needs attention, backups and updates
- **Notifications**: thirsty plants, high CO₂, upcoming events

The interface is in Italian.

## Built with

Svelte 5, Vite, Node.js (Fastify), Home Assistant, Docker. InfluxDB is optional.

```
iPhone / Mac ──https──> reverse proxy ──> fg-home ──> Home Assistant
```

The Home Assistant token stays on the server and never reaches the browser.

| Folder | What is in it |
|---|---|
| `web/` | The app |
| `server/` | API, Home Assistant connection, forecast, calendar, notifications |
| `shared/entities.json` | The Home Assistant entities, markets and train station to show |

## Try it with sample data

```sh
cd web
npm install
npm run dev
```

Then open http://localhost:5173/?mock=1

## Run it

```sh
cp .env.example .env    # fill in the values
docker compose up -d --build
```

Put your own entities in `shared/entities.json` and your rooms in `web/src/lib/casa.js`.

**The app has no login.** Keep it inside a private network, such as a VPN, and never expose it to the internet.

## About this repository

This is a public copy of a private project, for reading. The floor plan, devices, location and calendar are made up, and some parts of the original are left out.

Made by [Francesco Pistore](https://franzpisto.com).
