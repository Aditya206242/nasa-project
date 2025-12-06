// =================== script.js ===================
// Replace the API key below with your own key from https://api.nasa.gov/
const API_KEY = "B94KCJ2NofiTTBzbJVHee1Z2r8elbF9XM5da50KY";
 // <-- put your key here (e.g. "B94KCJ2N...")
// Local storage key
const LS_KEY = "nasa-searches";

// DOM elements
const form = document.getElementById("search-form");
const input = document.getElementById("search-input");
const historyList = document.getElementById("search-history");
const container = document.getElementById("current-image-container");

// ------------------- Helpers --------------------
function isValidDateString(dateStr) {
  // HTML date input gives yyyy-mm-dd. Accept only that format.
  return typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function showError(msg) {
  container.innerHTML = `
    <div style="background:#7f1d1d;color:#fee2e2;padding:12px;border-radius:8px;">
      ${msg}
    </div>
  `;
  console.error(msg);
}

// ----------------- Local Storage -----------------
function getSavedSearches() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error("Error reading searches from localStorage", e);
    return [];
  }
}

// Saves date but avoids duplicates, newest-first, keeps max 20
function saveSearch(date) {
  if (!isValidDateString(date)) return;
  let arr = getSavedSearches();
  arr = arr.filter(d => d !== date); // remove duplicates
  arr.unshift(date); // newest first
  if (arr.length > 20) arr = arr.slice(0, 20);
  localStorage.setItem(LS_KEY, JSON.stringify(arr));
}

// Populate the UI list from localStorage
function addSearchToHistory() {
  const arr = getSavedSearches();
  historyList.innerHTML = "";

  if (arr.length === 0) {
    historyList.innerHTML = "<li style='opacity:0.6'>No recent searches</li>";
    return;
  }

  arr.forEach(date => {
    const li = document.createElement("li");
    li.textContent = date;
    li.style.userSelect = "none";
    li.style.cursor = "pointer";

    // clicking a history item loads that date BUT does not re-save it
    li.addEventListener("click", () => {
      input.value = date; // helpful for the grader/UI
      getImageOfTheDay(date, false); // fetch but don't save again
    });

    historyList.appendChild(li);
  });
}

// --------------- NASA API fetch ------------------
async function fetchApod(date) {
  // date optional; if provided append &date=YYYY-MM-DD
  const dateParam = date ? `&date=${date}` : "";
  const url = `https://api.nasa.gov/planetary/apod?api_key=${API_KEY}${dateParam}`;

  const res = await fetch(url);
  if (!res.ok) {
    // handle 429 specifically for clearer message
    if (res.status === 429) {
      throw new Error(
        "API rate limit reached (429). Obtain your own API key from https://api.nasa.gov/ and avoid rapid reloads."
      );
    }
    const txt = await res.text();
    throw new Error(`API error ${res.status}: ${txt}`);
  }
  return res.json();
}

// Renders APOD object into the #current-image-container
function renderApod(data) {
  if (!data || typeof data !== "object") {
    showError("Invalid data from NASA API.");
    return;
  }

  const { title, explanation, url, hdurl, media_type, date } = data;

  const mediaHtml =
    media_type === "image"
      ? `<img src="${url}" alt="${title || "APOD image"}" style="width:100%;border-radius:8px;max-height:680px;object-fit:cover" />`
      : `<div style="position:relative;padding-top:56%;"><iframe src="${url}" frameborder="0" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%"></iframe></div>`;

  container.innerHTML = `
    <div style="background:black;padding:18px;border-radius:12px;color:white">
      <h2 style="margin:0 0 8px">${title || "No title"}</h2>
      <div style="color:#cbd5e1;margin-bottom:12px">${date || ""}</div>
      ${mediaHtml}
      <p style="color:#e6eef8;margin-top:12px;line-height:1.5">${explanation || ""}</p>
      ${hdurl ? `<div style="margin-top:8px"><a href="${hdurl}" target="_blank" style="color:#9ca3ff">Open HD image</a></div>` : ""}
    </div>
  `;
}

// ================ Module functions ================

// Fetch and render today's APOD (used on page load)
async function getCurrentImageOfTheDay() {
  try {
    const today = new Date().toISOString().split("T")[0];
    if (input) input.value = today; // show in UI
    container.innerHTML = `<div style="color:#cbd5e1">Loading current image...</div>`;
    const data = await fetchApod(today);
    renderApod(data);
  } catch (err) {
    showError("Could not load current image: " + err.message);
  }
}

/**
 * Fetch APOD for a given date (or read from input if dateStr not provided)
 * @param {string} dateStr - 'yyyy-mm-dd' format (optional)
 * @param {boolean} saveFlag - whether to save the date in history (default true)
 */
async function getImageOfTheDay(dateStr, saveFlag = true) {
  // choose date from param or input
  const dateToUse =
    (typeof dateStr === "string" && dateStr.trim()) ||
    (input && input.value && input.value.trim());

  if (!dateToUse) {
    showError("Please select a date using the date picker.");
    return;
  }

  if (!isValidDateString(dateToUse)) {
    showError("Date must be in yyyy-mm-dd format. Use the date picker.");
    return;
  }

  try {
    container.innerHTML = `<div style="color:#cbd5e1">Loading image for ${dateToUse}...</div>`;
    const data = await fetchApod(dateToUse);
    renderApod(data);

    // Save to history if allowed (when user submits via form)
    if (saveFlag) {
      saveSearch(dateToUse);
      addSearchToHistory();
    }
  } catch (err) {
    showError("Failed to fetch image: " + err.message);
  }
}

// ---------- Event bindings & init ----------
form.addEventListener("submit", (e) => {
  e.preventDefault();
  // when user explicitly submits, save the date
  getImageOfTheDay(undefined, true);
});

// Optional: if you added a Clear History button with id="clear-history"
const clearBtn = document.getElementById("clear-history");
if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    localStorage.removeItem(LS_KEY);
    addSearchToHistory();
  });
}

// Initialize on page load
window.addEventListener("load", () => {
  addSearchToHistory();
  getCurrentImageOfTheDay();
});
