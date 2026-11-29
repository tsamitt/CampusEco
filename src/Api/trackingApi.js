// AJAX calls from the End-User (tracking) pages to the C# API (backend/CampusEco.Api).
// These replace the PackageStore and PrefsStore that kept this data in localStorage (public/Models.js).
//
// The API address can be changed with a .env file in the project root:
// VITE_API_URL=http://localhost:5080
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5080") + "/api";

// ---------------------------------------------------------------------
// Sign-in session (kept in this browser). The token is sent with every API call,
// and the API only returns packages addressed to the person it belongs to.
// ---------------------------------------------------------------------
const SESSION_KEY = "campuseco.endUserSession";

export function getEndUserSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    return session && session.token && session.user ? session : null;
  } catch {
    return null;
  }
}

export function setEndUserSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Private browsing: the person has to sign in again next time.
  }
}

export function clearEndUserSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // nothing to clear
  }
}

function currentUserId() {
  const session = getEndUserSession();
  return session ? session.user.id : 0;
}

// Signature receipts have no API endpoint yet, so they are kept in this browser, keyed by barcode.
const RECEIPTS_KEY = "campuseco.receipts";
// Written by C.Notifications.markAllRead() in public/Models.js.
const LAST_READ_KEY = "campuseco.notificationsLastRead";

// Turns an error response from the API into one readable sentence.
function errorMessage(body, status) {
  if (body && body.error) return body.error;
  // ASP.NET validation errors look like { errors: { Phone: ["..."] } }
  if (body && body.errors) {
    const first = Object.values(body.errors).flat()[0];
    if (first) return first;
  }
  return "Something went wrong (error " + status + ").";
}

// options.auth = true marks the sign-in and register calls, where a 401 just means "wrong password".
async function request(path, { auth = false, ...options } = {}) {
  let response;
  const session = getEndUserSession();
  try {
    response = await fetch(API_URL + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.token } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      "Can't reach the CampusEco API. Start it with \"dotnet run\" in backend/CampusEco.Api.",
    );
  }

  const body = await response.json().catch(() => null);
  if (response.status === 401 && session && !auth) {
    // The sign-in expired or is no longer valid: forget it and show the sign-in screen again.
    clearEndUserSession();
    window.location.reload();
  }
  if (!response.ok) {
    const error = new Error(errorMessage(body, response.status));
    error.status = response.status;
    throw error;
  }
  return body;
}

// ---------------------------------------------------------------------
// Receipts (browser only for now)
// ---------------------------------------------------------------------
function readReceipts() {
  try {
    return JSON.parse(localStorage.getItem(RECEIPTS_KEY)) || {};
  } catch {
    return {};
  }
}

function writeReceipts(receipts) {
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts));
  } catch {
    // Storage can be blocked (private window); the receipt then lasts until the page reloads.
  }
}

// ---------------------------------------------------------------------
// API package -> the Package class from public/Models.js
// Keeping the class means the route, progress, and milestone getters the pages use still work.
// ---------------------------------------------------------------------
export function toPackage(dto) {
  const C = window.CampusEco;
  const receipt = readReceipts()[dto.barcode] || null;
  const history = (dto.history || []).map((h) => ({ status: h.status, at: h.at }));
  if (receipt) history.push({ status: "Receipt Signed", at: receipt.signedAt });

  const pkg = new C.Package({
    barcode: dto.barcode,
    building: dto.buildingCode,
    locker: dto.lockerId,
    lengthIn: dto.lengthIn,
    widthIn: dto.widthIn,
    heightIn: dto.heightIn,
    weightLb: dto.weightLb,
    priority: dto.priority,
    status: dto.status,
    history,
    routeIndex: dto.routeIndex,
    cart: { id: dto.cartName || "Cart", batteryPct: dto.cartBatteryPercentage },
    specialInstructions: dto.specialInstructions,
    receipt,
  });
  pkg.hasCart = dto.cartId != null;
  return pkg;
}

// ---------------------------------------------------------------------
// Preferences: API shape <-> the Preferences class from public/Models.js
// ---------------------------------------------------------------------
const WINDOW_TO_API = { "": "None", morning: "Morning", midday: "Midday", afternoon: "Afternoon" };

function toPreferences(dto) {
  const C = window.CampusEco;
  const win = String(dto.preferredWindow || "None").toLowerCase();
  return new C.Preferences({
    notifyEmail: dto.notifyEmail,
    notifyText: dto.notifyText,
    phone: dto.phone,
    window: win === "none" ? "" : win,
    building: dto.preferredBuildingCode || "",
    fallback: String(dto.fallbackPreference).toLowerCase() === "nearest" ? "nearest" : "hold",
    signatureOnFile: dto.signatureOnFile,
  });
}

function fromPreferences(prefs) {
  return {
    userId: currentUserId(),
    notifyEmail: !!prefs.notifyEmail,
    notifyText: !!prefs.notifyText,
    phone: prefs.phone || "",
    preferredWindow: WINDOW_TO_API[prefs.window] || "None",
    preferredBuildingCode: prefs.building || null,
    fallbackPreference: prefs.fallback === "nearest" ? "Nearest" : "Hold",
    signatureOnFile: !!prefs.signatureOnFile,
  };
}

// ---------------------------------------------------------------------
// Notifications are built from each package's history, newest first.
// ---------------------------------------------------------------------
export function buildNotifications(packages, limit) {
  const C = window.CampusEco;
  const items = [];
  packages.forEach((pkg) => {
    pkg.history.forEach((event) => {
      items.push({ at: event.at, text: C.Notifications.message(pkg, event), barcode: pkg.barcode });
    });
  });
  items.sort((a, b) => new Date(b.at) - new Date(a.at));
  return items.slice(0, limit);
}

// Account calls for the End-User portal.
export const endUserApi = {
  register: (data) => request("/endusers", { method: "POST", body: JSON.stringify(data), auth: true }),

  signIn: (email, password) =>
    request("/endusers/signin", { method: "POST", body: JSON.stringify({ email, password }), auth: true }),

  // Checks the saved token with the API and returns the signed-in person.
  me: () => request("/endusers/me", { auth: true }),
};

export const trackingApi = {
  // Only the packages addressed to the signed-in person.
  packages: async () => (await request("/my/packages")).map(toPackage),

  // One package by barcode, or null when the API says it does not exist.
  getPackage: async (barcode) => {
    try {
      return toPackage(await request("/my/packages/" + encodeURIComponent(barcode)));
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  },

  // Used by the demo controls on the detail page (only works on your own packages).
  // The courier portal does the same thing for real deliveries.
  updateStatus: async (barcode, status, description) =>
    toPackage(
      await request("/my/packages/" + encodeURIComponent(barcode) + "/status", {
        method: "PATCH",
        body: JSON.stringify({ status, location: "Demo controls", description }),
      }),
    ),

  // Saved preferences, or the defaults when this user has not saved any yet.
  getPreferences: async () => {
    try {
      return toPreferences(await request("/preferences/" + currentUserId()));
    } catch (error) {
      if (error.status === 404) return new window.CampusEco.Preferences();
      throw error;
    }
  },

  savePreferences: async (prefs) =>
    toPreferences(
      await request("/preferences/" + currentUserId(), { method: "PUT", body: JSON.stringify(fromPreferences(prefs)) }),
    ),

  saveReceipt: (barcode, receipt) => {
    const receipts = readReceipts();
    receipts[barcode] = receipt;
    writeReceipts(receipts);
  },

  // Forgets the receipts and the "mark all read" time saved in this browser.
  clearBrowserData: () => {
    try {
      localStorage.removeItem(RECEIPTS_KEY);
      localStorage.removeItem(LAST_READ_KEY);
    } catch {
      // nothing to clear
    }
  },
};
