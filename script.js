let selectedLocation = {
  name: "Ipil",
  admin1: "Zamboanga Sibugay",
  country: "Philippines",
  latitude: 7.7822,
  longitude: 122.5867
};
const TIME_ZONE = "Asia/Manila";

const $ = (id) => document.getElementById(id);
const forecastDays = $("forecastDays");
const refreshBtn = $("refreshBtn");
const loading = $("loading");
const errorBox = $("error");
const locationSearch = $("locationSearch");
const searchLocationBtn = $("searchLocationBtn");
const locationResults = $("locationResults");

let charts = [];

function getMarineAPI(days) {
  const params = new URLSearchParams({
    latitude: selectedLocation.latitude,
    longitude: selectedLocation.longitude,
    hourly: "wave_height,wave_period",
    timezone: TIME_ZONE,
    forecast_days: days,
    cell_selection: "sea"
  });

  return `https://marine-api.open-meteo.com/v1/marine?${params}`;
}

function getWeatherAPI(days) {
  const params = new URLSearchParams({
    latitude: selectedLocation.latitude,
    longitude: selectedLocation.longitude,
    hourly: "wind_speed_10m,precipitation",
    wind_speed_unit: "kmh",
    timezone: TIME_ZONE,
    forecast_days: days
  });

  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

function showLoading(message) {
  loading.hidden = false;
  loading.innerHTML = `<span class="spinner"></span>${message}`;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function hideError() {
  errorBox.hidden = true;
}

async function fetchJSON(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`API request failed (HTTP ${response.status}). Please refresh and try again.`);
  }

  const data = await response.json();

  if (data.error) {
    throw new Error(data.reason || "The API returned an error.");
  }

  return data;
}


function formatLocationName(location) {
  const provinceOrArea = location.admin2 || location.admin1 || location.admin3 || "";
  return [location.name, provinceOrArea, location.country]
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(", ");
}

function showLocationResults(results) {
  locationResults.replaceChildren();

  if (!results.length) {
    const empty = document.createElement("p");
    empty.className = "location-empty";
    empty.textContent = "No matching locations found. Try another city or province.";
    locationResults.appendChild(empty);
    locationResults.hidden = false;
    return;
  }

  results.slice(0, 6).forEach((result) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "location-result";
    option.setAttribute("role", "option");
    option.textContent = formatLocationName(result);
    option.addEventListener("click", () => {
      selectedLocation = {
        name: result.name,
        admin1: result.admin1 || "",
        admin2: result.admin2 || "",
        admin3: result.admin3 || "",
        country: result.country || "",
        latitude: result.latitude,
        longitude: result.longitude
      };

      const displayName = formatLocationName(selectedLocation);
      $("locationName").textContent = displayName;
      $("locationSubtitle").textContent = `Marine and weather forecast for ${displayName}`;
      locationSearch.value = "";
      locationResults.hidden = true;
      locationResults.replaceChildren();
      loadDashboard();
    });
    locationResults.appendChild(option);
  });

  locationResults.hidden = false;
}

async function searchForLocation() {
  const query = locationSearch.value.trim();
  const searchParts = query.split(",").map(part => part.trim()).filter(Boolean);
  const searchTerm = searchParts[0] || "";

  if (searchTerm.length < 2) {
    showError("Please enter at least 2 characters to search for a location.");
    return;
  }

  searchLocationBtn.disabled = true;
  hideError();
  locationResults.hidden = true;
  showLoading("Searching for locations…");

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchTerm)}&count=10&language=en&format=json&countryCode=PH`;
    const data = await fetchJSON(url);
    const results = (data.results || []).filter(result => result.country_code === "PH");

    const normalize = value => String(value || "").toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const requestedProvince = searchParts.slice(1).map(normalize);
    results.sort((a, b) => {
      const exactA = normalize(a.name) === normalize(searchTerm) ? 1 : 0;
      const exactB = normalize(b.name) === normalize(searchTerm) ? 1 : 0;
      if (exactA !== exactB) return exactB - exactA;
      const provinceA = requestedProvince.some(part => part && [a.admin2, a.admin1, a.admin3, a.country].some(field => normalize(field).includes(part))) ? 1 : 0;
      const provinceB = requestedProvince.some(part => part && [b.admin2, b.admin1, b.admin3, b.country].some(field => normalize(field).includes(part))) ? 1 : 0;
      return provinceB - provinceA;
    });

    showLocationResults(results);
    loading.textContent = results.length
      ? "Choose the matching Philippine province or municipality from the results."
      : "No matching Philippine locations found.";
  } catch (error) {
    console.error("Location search:", error);
    showError(error.message || "Unable to search for that location. Please try again.");
    loading.textContent = "Location search failed.";
  } finally {
    searchLocationBtn.disabled = false;
  }
}

async function loadDashboard() {
  refreshBtn.disabled = true;
  hideError();
  showLoading("Loading marine and weather forecasts…");

  try {
    const days = Number(forecastDays.value);

    const [marineData, weatherData] = await Promise.all([
      fetchJSON(getMarineAPI(days)),
      fetchJSON(getWeatherAPI(days))
    ]);

    const marine = marineData.hourly;
    const weather = weatherData.hourly;

    if (
      !marine?.time || !marine?.wave_height || !marine?.wave_period ||
      !weather?.time || !weather?.wind_speed_10m ||
      !weather?.precipitation
    ) {
      throw new Error("The APIs did not return all required hourly forecast arrays.");
    }

    const weatherByTime = new Map(
      weather.time.map((time, i) => [
        time,
        {
          wind: weather.wind_speed_10m[i],
          rain: weather.precipitation[i]
        }
      ])
    );
    const now = new Date();
    const nowLocal = new Intl.DateTimeFormat("en-CA", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(now).replace(", ", "T").slice(0, 13);

    const records = marine.time
      .map((time, i) => {
        const weatherValues = weatherByTime.get(time);

        return {
          time,
          wave: marine.wave_height[i],
          period: marine.wave_period[i],
          wind: weatherValues?.wind ?? null,
          rain: weatherValues?.rain ?? null
        };
      })
      .filter(row => weatherByTime.has(row.time) && row.time >= nowLocal)
      .slice(0, days * 24);

    if (!records.length) {
      throw new Error("No matching future hourly records were returned. Try refreshing later.");
    }

    updateSummary(records);
    destroyCharts();

    createWaveChart(records);
    createPeriodChart(records);
    createWindChart(records);
    createRainChart(records);

    const stamp = new Intl.DateTimeFormat("en-PH", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: TIME_ZONE
    }).format(new Date());

    $("updatedAt").textContent = `Updated ${stamp}`;
    loading.textContent = `Successfully loaded ${records.length} matching hourly records from two APIs.`;
  } catch (error) {
    console.error("OceanWatch:", error);
    showError(error.message || "Unable to load forecast data. Please try again.");
    loading.textContent = "Data could not be loaded.";
  } finally {
    refreshBtn.disabled = false;
  }
}

function firstAvailable(records, key) {
  const row = records.find(record =>
    record[key] !== null &&
    record[key] !== undefined &&
    Number.isFinite(Number(record[key]))
  );

  return row ? Number(row[key]) : null;
}

function displayValue(id, value, digits, suffix = "") {
  $(id).textContent = value === null
    ? "—"
    : `${value.toFixed(digits)}${suffix}`;
}

function updateSummary(records) {
  displayValue("waveValue", firstAvailable(records, "wave"), 2, " m");
  displayValue("periodValue", firstAvailable(records, "period"), 1, " s");
  displayValue("windValue", firstAvailable(records, "wind"), 1, " km/h");
  displayValue("rainValue", firstAvailable(records, "rain"), 2, " mm");
}

function destroyCharts() {
  charts.forEach(chart => chart.destroy());
  charts = [];
}

function formatTime(value) {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));

  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    hour12: true,
    timeZone: "UTC"
  });
}

function createChart(canvasId, label, records, key, color, unit, type = "line") {
  const chart = new Chart($(canvasId), {
    type,
    data: {
      labels: records.map(record => formatTime(record.time)),
      datasets: [{
        label,
        data: records.map(record => record[key]),
        borderColor: color,
        backgroundColor: type === "bar" ? color : `${color}28`,
        borderWidth: 2,
        fill: type === "line",
        tension: 0.32,
        pointRadius: records.length > 48 ? 0 : 2,
        pointHoverRadius: 5,
        borderRadius: type === "bar" ? 4 : 0,
        spanGaps: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        intersect: false,
        mode: "index"
      },
      plugins: {
        legend: {
          display: true,
          labels: {
            color: "#a8c2ca",
            boxWidth: 9,
            usePointStyle: true,
            font: { size: 10 }
          }
        },
        tooltip: {
          callbacks: {
            label: context => {
              const value = context.parsed.y;
              return `${label}: ${value == null ? "No data" : `${Number(value).toFixed(2)} ${unit}`}`;
            }
          }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: "Date and time (Philippine Time)",
            color: "#8faab5",
            font: { size: 10 }
          },
          ticks: {
            color: "#829eaa",
            maxTicksLimit: 8,
            maxRotation: 0
          },
          grid: { color: "rgba(180,220,230,.06)" }
        },
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: unit,
            color: "#8faab5",
            font: { size: 10 }
          },
          ticks: { color: "#829eaa" },
          grid: { color: "rgba(180,220,230,.08)" }
        }
      }
    }
  });

  charts.push(chart);
}

function createWaveChart(records) {
  createChart("waveChart", "Wave height", records, "wave", "#35c3c4", "meters");
}

function createPeriodChart(records) {
  createChart("periodChart", "Wave period", records, "period", "#a58bfa", "seconds");
}

function createWindChart(records) {
  createChart("windChart", "Wind speed", records, "wind", "#f3b45e", "km/h");
}

function createRainChart(records) {
  createChart("rainChart", "Rainfall amount", records, "rain", "#68aaf4", "mm", "bar");
}

forecastDays.addEventListener("change", loadDashboard);
refreshBtn.addEventListener("click", loadDashboard);
searchLocationBtn.addEventListener("click", searchForLocation);
locationSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter") searchForLocation();
});

loadDashboard();
