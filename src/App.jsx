
import { useState, useEffect } from "react";
import OperatorPackageInput from "./pages/OperatorPackageInput";
import OperatorMain from "./pages/OperatorMain";
import TrackingMain from "./pages/TrackingMain";
import TrackingDetail from "./pages/TrackingDetail";
import TrackingPreferences from "./pages/TrackingPreferences";
import CourierMain from "./pages/CourierMain";
import CourierRegister from "./pages/CourierRegister";
import CourierUpdate from "./pages/CourierUpdate";
import { withEndUserGate } from "./components/EndUserGate";

// End-User authentication
const TrackingMainGated = withEndUserGate(TrackingMain);
const TrackingDetailGated = withEndUserGate(TrackingDetail);
const TrackingPreferencesGated = withEndUserGate(TrackingPreferences);

// Page routing
const ROUTES = {
  "operatorPackageInput.html": OperatorPackageInput,
  "tracking.html": TrackingMainGated,
  "trackingdetail.html": TrackingDetailGated,
  "trackingpreferences.html": TrackingPreferencesGated,
  "courier.html": CourierMain,
  "courierRegister.html": CourierRegister,
  "courierUpdate.html": CourierUpdate,
};

function App() {
  const file = window.location.pathname.split("/").pop();
  const Page = ROUTES[file] || OperatorMain;

  // Dark mode and light mode
  const [theme, setTheme] = useState(
    () => localStorage.getItem("campuseco-theme") === "dark"
      ? "dark"
      : "light"
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("campuseco-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) =>
      current === "light" ? "dark" : "light"
    );
  }

  return (
    <>
      <header>
        <nav>
          <h1>Campus Eco</h1>
          <ul>
            <li><a href="operatorMain.html">Operators</a></li>
            <li><a href="courier.html">Couriers</a></li>
            <li><a href="tracking.html">Package Tracking</a></li>
          </ul>

          <button
            type="button"
            className="campuseco-theme-toggle"
            onClick={toggleTheme}
          >
            {theme === "light" ? "Dark Mode" : "Light Mode"}
          </button>
        </nav>
      </header>

      <Page />

      <footer>
        <p>&copy; 2026 Minnesota State University, Mankato</p>
        <p>Campus Eco</p>
      </footer>
    </>
  );
}

export default App;
