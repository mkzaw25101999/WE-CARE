import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  Popup,
  TileLayer,
  useMapEvents,
  Marker,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png", // High-res icon (retina screens)
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png", // Normal icon
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png", // Icon shadow
});

// Map Events
function MapEvents({ setCurrentLatLng }) {
  useMapEvents({
    click(e) {
      setCurrentLatLng(e.latlng); // update the current lat/lang state when clicked
    },
  });
  return null; // This component doesn't render anything
}

// Main App
function App() {
  // State variables
  const [showMap, setShowMap] = useState(false); // State to control map visibility
  const [showForm, setShowForm] = useState(false); // State to show message box form visibility
  const [currentLatLng, setCurrentLatLng] = useState({
    lat: 20,
    lng: 0,
  }); // state to store current lat/lng

  // Quote related states
  const [quotes, setQuotes] = useState([]); // State to store fetched quotes

  // map related states
  const mapRef = useRef(null); // Ref to access map instance
  const [searchQuery, setSearchQuery] = useState(""); // State for search input
  const [searchResults, setSearchResults] = useState([]); // State to store search results

  // Form field states
  const [formCountry, setFormCountry] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formNickname, setFormNickname] = useState("");
  const [formMessage, setFormMessage] = useState("");

  //Map Resize function
  useEffect(() => {
    if (mapRef.current && !showForm) {
      setTimeout(() => {
        mapRef.current.invalidateSize(); // Invalidate map size after form is hidden
      }, 100);
    }
  }, [showForm, showMap]);

  // Reverse Geocode
  const reverseGeocode = async (lat, lng) => {
    try {
      // Call the Nominatim API to get location details based on lat/lng
      const res = await fetch(
        `/nominatim/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
      );
      const data = await res.json(); // Parse the response to get country and city
      return {
        country: data.address?.country || "", // Country from response or empty
        city:
          data.address?.city ||
          data.address?.town ||
          data.address?.village ||
          "", // City from response or empty
      };
    } catch (error) {
      return { country: "", city: "" }; // Return empty values on error
    }
  };

  // Auto-fill the form on open
  // when user clicks "add message", it takes the current map coordinates and fill the form
  // user can still type over the auto-filled values
  useEffect(() => {
    if (showForm) {
      reverseGeocode(currentLatLng.lat, currentLatLng.lng).then(
        ({ country, city }) => {
          setFormCountry(country);
          setFormCity(city);
        },
      );
    }
  }, [showForm]);

  // Handle Search
  const handleSearch = async () => {
    if (!searchQuery.trim()) return; // Don't search if query is empty
    try {
      const res = await fetch(
        `/nominatim/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&addressdetails=1`,
      );
      setSearchResults(await res.json()); // Update search results state with API response
    } catch (error) {
      console.error("Search error:", error); // Log any errors during search
    }
  };

  // Select Search Result
  const selectLocation = (result) => {
    const lat = parseFloat(result.lat); // Get latitude from selected result
    const lng = parseFloat(result.lon); // Get longitude from selected result
    // convert string to number

    setCurrentLatLng({ lat, lng }); // Update current lat/lng state
    mapRef.current?.flyTo([lat, lng], 12); // Fly to the selected location on the map zoom level 12
    setSearchQuery(result.display_name.split(",")[0]); // SHow only city name in the search box
    setSearchResults([]); // Clear Search results after selection
  };

  // typed value to city / country name
  const geoCodeLocation = async (city, country) => {
    try {
      const query = `${city}, ${country}`; // combine into search string
      const res = await fetch(
        `/nominatim/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
      );
      const data = await res.json(); // Parse Json response
      if (data.length > 0) {
        return {
          lat: parseFloat(data[0].lat), // Get latitude from response
          lng: parseFloat(data[0].lon), // Get longitude from response
        };
      }
      return null;
    } catch (error) {
      console.error("Geocoding error:", error); // Log any errors during geocoding
      return null;
    }
  };

  // Form Submission handler
  const handleSubmit = async () => {
    if (!formMessage.trim()) {
      // Validate that message is not empty
      alert("Please write a message!");
      return;
    }
    const geoCoded = await geoCodeLocation(formCity, formCountry); // get lat/lng from city/country input
    const pinCoordi = geoCoded || currentLatLng; // geocoded fail, use current map pin

    // build new quote object
    const newQuote = {
      lat: pinCoordi.lat,
      lng: pinCoordi.lng,
      country: formCountry || "Unknown", // Default to "Unknown" if country is empty
      city: formCity || "Unknown", // Default to "Unknown" if city is empty
      nickname: formNickname || "Anonymous", // Default to "Anonymous" if nickname is empty
      message: formMessage,
    };

    setQuotes([newQuote, ...quotes]); // add new quote to top list
    console.log("New Quote Added:", newQuote); // Log the new quote for debugging

    setTimeout(() => {
      mapRef.current?.flyTo([pinCoordi.lat, pinCoordi.lng], 10, {
        duration: 2,
        easeLinearity: 0.5,
      });
    }, 500);

    // Reset form fields after submission
    setFormCountry("");
    setFormCity("");
    setFormNickname("");
    setFormMessage("");
    setShowForm(false); // Close the form after submission
  };

  // render the app
  return (
    <div className="app">
      {!showMap ? (
        <div
          className="landing-hero"
          onClick={() => {
            setShowMap(true);
          }}
        >
          <h1>WeCare</h1>
          <div className="world-image">🌍</div>
          <p>You are not alone, Buddy. Message from people worldWide</p>
          <button
            className="start-btn"
            onClick={(e) => {
              e.stopPropagation(); // Prevent event from bubbling up to parent elements
              setShowMap(true);
            }}
          >
            Explore World
          </button>
        </div>
      ) : (
        <>
          <div className="map-ui">
            <div className="search-container">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tampere, New York, Yangon..."
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <button onClick={handleSearch}>🔍</button>
              {searchResults.length > 0 && (
                <div className="search-dropdown">
                  {searchResults.map((result, index) => (
                    <div
                      className="search-item"
                      key={index}
                      onClick={() => selectLocation(result)}
                    >
                      📍{result.display_name}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button className="add-btn" onClick={() => setShowForm(true)}>
              ✏️ Add Message
            </button>
          </div>
          <MapContainer
            ref={mapRef}
            center={currentLatLng}
            zoom={2}
            style={{ height: "100vh", width: "100%" }}
          >
            <TileLayer url="https://a.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <MapEvents setCurrentLatLng={setCurrentLatLng} />
            {quotes.map((quote, index) => (
              <Marker key={index} position={[quote.lat, quote.lng]}>
                <Popup>
                  <b>{quote.nickname}</b> <br />
                  📍 {quote.city}, {quote.country} <br />
                  💬 {quote.message}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </>
      )}
      {showForm && (
        <div className="form-overlay">
          <div className="form-container">
            <h2>Share Message</h2>
            <label htmlFor="" className="field-label">
              📍Your Location
            </label>
            <div className="location-group">
              <input
                type="text"
                placeholder="Country (eg. Myanmar)"
                value={formCountry}
                onChange={(e) => setFormCountry(e.target.value)}
                className="location-input"
              />
              <input
                type="text"
                placeholder="City (eg. Yangon)"
                value={formCity}
                onChange={(e) => setFormCity(e.target.value)}
                className="location-input"
              />
            </div>
            <div className="location-preview">
              Map pin: {currentLatLng.lat.toFixed(4)},{""}
              {currentLatLng.lng.toFixed(4)}
              <br />
              <small>Country/City above will be shown on pin popup</small>
            </div>
            <label htmlFor="" className="field-label">
              👤 Nickname
            </label>
            <input
              type="text"
              placeholder="write your nickname..."
              value={formNickname}
              onChange={(e) => setFormNickname(e.target.value)}
            />
            <label htmlFor="" className="field-label">
              Your Message..
            </label>
            <textarea
              name=""
              id=""
              placeholder="Your message to World..."
              value={formMessage}
              onChange={(e) => setFormMessage(e.target.value)}
            ></textarea>
            <div className="form-actions">
              <button onClick={handleSubmit}>🌍 Share Worldwide</button>
              <button onClick={() => setShowForm(false)}>❌ Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
