// Replace with your OpenWeatherMap API key.
const API_KEY = "5ce2456459bd41bad83ad4900abfa796";

const WEATHER_BODY_CLASSES = [
  "weather-default",
  "weather-clear",
  "weather-clouds",
  "weather-rain",
  "weather-drizzle",
  "weather-thunderstorm",
  "weather-snow",
  "weather-mist",
  "weather-smoke",
  "weather-haze",
  "weather-fog",
  "weather-dust",
  "weather-sand",
  "weather-ash",
  "weather-squall",
  "weather-tornado"
];

// DOM elements
const form = document.getElementById("weather-form");
const cityInput = document.getElementById("city-input");
const statusText = document.getElementById("status");
const weatherPanel = document.getElementById("weather-panel");
const cityHeading = document.getElementById("city-heading");
const dateHeading = document.getElementById("date-heading");
const clockEl = document.getElementById("clock");

const weatherIcon = document.getElementById("weather-icon");
const todayDesc = document.getElementById("today-desc");
const todayTemp = document.getElementById("today-temp");
const todayHigh = document.getElementById("today-high");
const todayLow = document.getElementById("today-low");
const todayFeels = document.getElementById("today-feels");
const todayHumidity = document.getElementById("today-humidity");
const todayWind = document.getElementById("today-wind");
const forecastList = document.getElementById("forecast-list");
const aboutBtn = document.getElementById("about-btn");
const aboutPanel = document.getElementById("about-panel");
const aboutCloseBtn = document.getElementById("about-close");

let clockIntervalId = null;

/**
 * Apply weather class on body.
 */
function setWeatherBackground(mainWeather) {
  document.body.classList.remove(...WEATHER_BODY_CLASSES);
  const normalized = (mainWeather || "").toLowerCase();
  const className = WEATHER_BODY_CLASSES.includes(`weather-${normalized}`)
    ? `weather-${normalized}`
    : "weather-default";
  document.body.classList.add(className);
}

/**
 * Format date with city timezone offset.
 */
function formatCityDate(timestampSec, timezoneOffsetSec) {
  const localMs = (timestampSec + timezoneOffsetSec) * 1000;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(localMs));
}

/**
 * Start live clock for searched city timezone.
 */
function startCityClock(timezoneOffsetSec) {
  if (clockIntervalId) clearInterval(clockIntervalId);

  const updateClock = () => {
    const utcNowMs = Date.now() + new Date().getTimezoneOffset() * 60000;
    const cityNow = new Date(utcNowMs + timezoneOffsetSec * 1000);
    clockEl.textContent = cityNow.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  };

  updateClock();
  clockIntervalId = setInterval(updateClock, 1000);
}

/**
 * Build 5-day list from 3-hour forecast API.
 * Picks one representative item around midday for each next day.
 */
function renderForecastItems(list, timezoneOffsetSec) {
  const dayMap = new Map();

  for (const item of list) {
    const localMs = (item.dt + timezoneOffsetSec) * 1000;
    const dateKey = new Date(localMs).toISOString().split("T")[0];
    const hour = Number(new Date(localMs).toISOString().slice(11, 13));

    if (!dayMap.has(dateKey)) {
      dayMap.set(dateKey, item);
      continue;
    }

    const existing = dayMap.get(dateKey);
    const existingHour = Number(
      new Date((existing.dt + timezoneOffsetSec) * 1000).toISOString().slice(11, 13)
    );

    // keep entry closer to 12:00 for better daytime summary
    if (Math.abs(hour - 12) < Math.abs(existingHour - 12)) {
      dayMap.set(dateKey, item);
    }
  }

  // Skip today, keep next 5 days
  const sortedDays = [...dayMap.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const nextFive = sortedDays.slice(1, 6);

  forecastList.innerHTML = "";
  nextFive.forEach(([, item]) => {
    const localMs = (item.dt + timezoneOffsetSec) * 1000;
    const dayLabel = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC"
    }).format(new Date(localMs));

    const li = document.createElement("li");
    li.className = "forecast-item";
    li.innerHTML = `
      <p>${dayLabel}</p>
      <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}.png" alt="${item.weather[0].description}" />
      <p>Low: ${Math.round(item.main.temp_min)}°C</p>
      <p>High: ${Math.round(item.main.temp_max)}°C</p>
    `;
    forecastList.appendChild(li);
  });
}

async function fetchWeather(city) {
  statusText.textContent = "Fetching weather...";
  weatherPanel.classList.add("hidden");

  try {
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
      city
    )}&appid=${API_KEY}&units=metric`;

    const currentRes = await fetch(currentUrl);
    if (!currentRes.ok) throw new Error("City not found. Please enter a valid city name.");
    const currentData = await currentRes.json();

    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
      city
    )}&appid=${API_KEY}&units=metric`;
    const forecastRes = await fetch(forecastUrl);
    if (!forecastRes.ok) throw new Error("Unable to fetch 5-day forecast right now.");
    const forecastData = await forecastRes.json();

    // Header details
    cityHeading.textContent = `${currentData.name}, ${currentData.sys.country}`;
    dateHeading.textContent = formatCityDate(currentData.dt, currentData.timezone);
    startCityClock(currentData.timezone);

    // Today's card details
    const weather = currentData.weather[0];
    weatherIcon.src = `https://openweathermap.org/img/wn/${weather.icon}@2x.png`;
    weatherIcon.alt = weather.description;
    todayDesc.textContent = weather.description;
    todayTemp.textContent = `${Math.round(currentData.main.temp)}°C`;
    todayHigh.textContent = `${Math.round(currentData.main.temp_max)}°C`;
    todayLow.textContent = `${Math.round(currentData.main.temp_min)}°C`;
    todayFeels.textContent = `${Math.round(currentData.main.feels_like)}°C`;
    todayHumidity.textContent = `${currentData.main.humidity}%`;
    todayWind.textContent = `${currentData.wind.speed} m/s`;

    // Forecast list
    renderForecastItems(forecastData.list, currentData.timezone);

    // Dynamic weather background
    setWeatherBackground(weather.main);

    statusText.textContent = "";
    weatherPanel.classList.remove("hidden");
  } catch (error) {
    statusText.textContent = error.message;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const city = cityInput.value.trim();
  if (!city) {
    statusText.textContent = "Please enter a city name.";
    weatherPanel.classList.add("hidden");
    return;
  }

  if (API_KEY === "YOUR_OPENWEATHERMAP_API_KEY") {
    statusText.textContent = "Please add your OpenWeatherMap API key in script.js first.";
    weatherPanel.classList.add("hidden");
    return;
  }

  fetchWeather(city);
});


// About section toggle handlers
aboutBtn.addEventListener("click", () => {
  aboutPanel.classList.toggle("hidden");
});

aboutCloseBtn.addEventListener("click", () => {
  aboutPanel.classList.add("hidden");
});

// Initial state
setWeatherBackground("default");
clockEl.textContent = new Date().toLocaleTimeString("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true
});
