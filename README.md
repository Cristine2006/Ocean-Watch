# OceanWatch — Marine & Weather Dashboard

A responsive, browser-based educational dashboard for Ipil, Zamboanga Sibugay, Philippines. It combines two keyless public APIs and displays four hourly forecast charts.

## Project question

How do weather conditions and ocean waves change over time in Ipil, Zamboanga Sibugay, and how can this information help coastal communities understand marine conditions?

## Target users

Fisherfolk, coastal communities, marine researchers, and students.

## APIs used

1. **Open-Meteo Marine API** — wave height and wave period.
   Example request:
   `https://marine-api.open-meteo.com/v1/marine?latitude=7.7822&longitude=122.5867&hourly=wave_height,wave_period&timezone=Asia%2FManila&forecast_days=3&cell_selection=sea`

2. **Open-Meteo Weather Forecast API** — wind speed and hourly precipitation amount.
   Example request:
   `https://api.open-meteo.com/v1/forecast?latitude=7.7822&longitude=122.5867&hourly=wind_speed_10m,precipitation&wind_speed_unit=kmh&timezone=Asia%2FManila&forecast_days=3`

Both forecast APIs are keyless. No API key is stored in the front-end.

3. **Open-Meteo Geocoding API** — optional location search that converts a typed place name into latitude and longitude. This is used only when the user searches for a new location.
   Example request:
   `https://geocoding-api.open-meteo.com/v1/search?name=Davao%20City&count=6&language=en&format=json&countryCode=PH`

All three APIs are public and keyless. The dashboard starts at Ipil, Zamboanga Sibugay. Users can search across the Philippines (the geocoding request uses `countryCode=PH`) and select a result; the marine and weather forecast requests then use that location's coordinates. Coastal locations are recommended because wave data may not be available for inland places.

## Charts and why they were selected

- **Wave height — line chart:** a continuous measurement changing over time; a line makes trends easy to follow.
- **Wave period — line chart:** a continuous time measurement; a line shows changes across forecast hours.
- **Wind speed — line chart:** a continuous, time-ordered measurement; a line highlights increases and decreases.
- **Rainfall amount — bar chart:** bars make hourly rainfall amounts in millimeters easy to compare; smaller rainfall amounts appear as shorter bars.

All charts include titles, axis labels, units, legends, and tooltips.

## Data transformation

The app fetches both APIs concurrently with `Promise.all()`. It builds a `Map` from the weather API's `hourly.time` values, then joins the marine records to weather values using matching timestamps. The joined records are filtered to future times and limited to the selected forecast period. This produces a consistent set of hourly records for all four charts.

## Interactivity

- Location search: search for a city, province, island, or coastal area anywhere in the Philippines and select a result to update the dashboard coordinates.
- Forecast selector: next 24, 48, or 72 hours.
- Refresh button: requests fresh API data.
- Tooltips: show values and units.
- Charts are destroyed before replacement to prevent duplicate Chart.js instances.
- API and data validation errors are shown on the page.

## Run locally

1. Keep `index.html`, `style.css`, and `script.js` in the same folder.
2. Open the folder in Visual Studio Code.
3. Run `index.html` using Live Server.
4. Internet access is required for the APIs, Google Fonts, and Chart.js CDN.

## Deployment

This is a static website and can be deployed to Vercel by importing its GitHub repository. Use the **Other** framework preset and leave the build command empty.

Live app: https://oceanwatch-beta.vercel.app

GitHub repository: https://github.com/Cristine2006/Ocean-Watch

## Important limitation

The dashboard is an educational forecast viewer, not a marine safety or navigation system. Forecast availability and accuracy depend on the upstream Open-Meteo model. Follow official Philippine Coast Guard, PAGASA, and local authority advisories.


### Philippine location display
Search results display the selected municipality/city, then its province or available administrative area, then the country. The location formatter prefers Open-Meteo's `admin2` field for province names, so Tampilisan can display as `Tampilisan, Zamboanga del Norte, Philippines` instead of showing only the wider Zamboanga Peninsula region. If `admin2` is unavailable, the app falls back to the available administrative area.


### Province-focused search and rainfall values
The location search is restricted to the Philippines (`countryCode=PH`). Users can enter a municipality together with its province, for example `Tampilisan, Zamboanga del Norte, Philippines`. Exact municipality-name matches are prioritized, and province/admin fields are used to rank matching results.

The rain chart uses Open-Meteo's `precipitation` hourly variable, measured in millimeters (mm), rather than `precipitation_probability` (%). This is intentional: probability describes the chance of rain, not how light or heavy the rain is. Rainfall amount is a better match when comparing how much rain is expected; lower amounts produce shorter bars.
