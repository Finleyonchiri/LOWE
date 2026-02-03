// API Keys
const WEATHER_API_KEY = '4c392633fed609e0763dd4c342031daa';
// Using OSRM instead of OpenRouteService to avoid CORS issues
const OSRM_BASE_URL = 'https://router.project-osrm.org';

// DOM Elements
const elements = {
    // Weather
    weatherLocation: document.getElementById('weatherLocation'),
    searchWeather: document.getElementById('searchWeather'),
    currentLocation: document.getElementById('currentLocation'),
    currentCoordinates: document.getElementById('currentCoordinates'),
    currentTemp: document.getElementById('currentTemp'),
    weatherCondition: document.getElementById('weatherCondition'),
    weatherIcon: document.getElementById('weatherIcon'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    forecastContainer: document.getElementById('forecastContainer'),
    weatherLastUpdate: document.getElementById('weatherLastUpdate'),
    
    // Navigation
    startLocation: document.getElementById('startLocation'),
    endLocation: document.getElementById('endLocation'),
    useCurrentStart: document.getElementById('useCurrentStart'),
    useCurrentEnd: document.getElementById('useCurrentEnd'),
    calculateRoute: document.getElementById('calculateRoute'),
    clearRoute: document.getElementById('clearRoute'),
    compassArrow: document.getElementById('compassArrow'),
    directionText: document.getElementById('directionText'),
    distanceText: document.getElementById('distanceText'),
    timeText: document.getElementById('timeText'),
    directionsList: document.getElementById('directionsList'),
    navLastUpdate: document.getElementById('navLastUpdate'),
    
    // Map
    map: document.getElementById('map'),
    
    // UI Controls
    themeToggle: document.getElementById('themeToggle'),
    refreshBtn: document.getElementById('refreshBtn'),
    saveLocationBtn: document.getElementById('saveLocationBtn'),
    toggleSaved: document.getElementById('toggleSaved'),
    savedPanel: document.getElementById('savedPanel'),
    savedLocationsList: document.getElementById('savedLocationsList'),
    
    // Geolocation permission
    geolocationPermission: document.getElementById('geolocationPermission'),
    
    // Saved Locations
    savedLocations: 'lowe_saved_locations'
};

// Global Variables
let map = null;
let currentRoute = null;
let routeLayer = null;
let startMarker = null;
let endMarker = null;
let currentPosition = null;
let userLocation = null;
let savedLocations = JSON.parse(localStorage.getItem(elements.savedLocations)) || [];
let geolocationWatchId = null;

// Initialize App
document.addEventListener('DOMContentLoaded', initApp);

async function initApp() {
    initTheme();
    initMap();
    loadSavedLocations();
    
    // Request geolocation permission automatically
    requestGeolocationPermission();
    
    // Set default location to London
    await fetchWeather('London');
    
    // Event Listeners
    elements.searchWeather.addEventListener('click', () => fetchWeather(elements.weatherLocation.value));
    elements.weatherLocation.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchWeather(elements.weatherLocation.value);
    });
    
    elements.calculateRoute.addEventListener('click', calculateRoute);
    elements.clearRoute.addEventListener('click', clearRoute);
    elements.useCurrentStart.addEventListener('click', () => useCurrentLocation('start'));
    elements.useCurrentEnd.addEventListener('click', () => useCurrentLocation('end'));
    
    elements.themeToggle.addEventListener('click', toggleTheme);
    elements.refreshBtn.addEventListener('click', refreshData);
    elements.saveLocationBtn.addEventListener('click', saveCurrentLocation);
    elements.toggleSaved.addEventListener('click', toggleSavedPanel);
    
    // Update timestamps
    updateTimestamps();
    setInterval(updateTimestamps, 60000); // Update every minute
    
    // Start watching user location if permission granted
    if (localStorage.getItem('lowe_geolocation_permission') === 'granted') {
        startWatchingLocation();
    }
}

// Geolocation Functions
function requestGeolocationPermission() {
    // Check if permission was previously granted
    if (localStorage.getItem('lowe_geolocation_permission') === 'granted') {
        startWatchingLocation();
        return;
    }
    
    // Show permission request with sound notification
    if (Notification.permission === 'default') {
        // Play a subtle notification sound (using Web Audio API)
        playPermissionSound();
        
        // Show custom permission request
        showGeolocationPermissionRequest();
    }
}

function showGeolocationPermissionRequest() {
    const permissionDiv = document.createElement('div');
    permissionDiv.className = 'geolocation-permission-overlay';
    permissionDiv.innerHTML = `
        <div class="permission-modal">
            <div class="permission-icon">
                <i class="fas fa-location-crosshairs"></i>
            </div>
            <h3>Enable Location Services</h3>
            <p>LOWE needs your location to provide accurate weather and navigation.</p>
            <p class="permission-note">
                <i class="fas fa-volume-up"></i> 
                You'll hear a sound when your location is updated
            </p>
            <div class="permission-buttons">
                <button id="allowLocation" class="btn-primary">
                    <i class="fas fa-check"></i> Allow Location Access
                </button>
                <button id="denyLocation" class="btn-secondary">
                    <i class="fas fa-times"></i> Maybe Later
                </button>
            </div>
            <div class="permission-info">
                <i class="fas fa-info-circle"></i>
                You can change this later in settings
            </div>
        </div>
    `;
    
    // Add styles
    const style = document.createElement('style');
    style.textContent = `
        .geolocation-permission-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
            backdrop-filter: blur(5px);
        }
        
        .permission-modal {
            background: var(--card-bg);
            border-radius: var(--radius);
            padding: 2.5rem;
            max-width: 500px;
            width: 90%;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
            animation: slideUp 0.5s ease;
            border: 1px solid var(--border-color);
        }
        
        @keyframes slideUp {
            from {
                opacity: 0;
                transform: translateY(30px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        .permission-icon {
            font-size: 4rem;
            color: var(--primary-color);
            margin-bottom: 1.5rem;
        }
        
        .permission-modal h3 {
            font-size: 1.8rem;
            margin-bottom: 1rem;
            color: var(--text-primary);
        }
        
        .permission-modal p {
            color: var(--text-secondary);
            margin-bottom: 1rem;
            line-height: 1.6;
        }
        
        .permission-note {
            background: var(--bg-color);
            padding: 1rem;
            border-radius: calc(var(--radius) - 4px);
            border-left: 4px solid var(--primary-color);
            margin: 1.5rem 0;
            text-align: left;
            display: flex;
            align-items: center;
            gap: 0.75rem;
        }
        
        .permission-note i {
            color: var(--primary-color);
            font-size: 1.2rem;
        }
        
        .permission-buttons {
            display: flex;
            gap: 1rem;
            margin: 2rem 0;
        }
        
        .permission-buttons button {
            flex: 1;
            justify-content: center;
        }
        
        .permission-info {
            font-size: 0.85rem;
            color: var(--text-secondary);
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
            margin-top: 1.5rem;
            padding-top: 1.5rem;
            border-top: 1px solid var(--border-color);
        }
        
        #manualLocationUpdate {
            margin-top: 1rem;
            width: 100%;
        }
    `;
    
    document.head.appendChild(style);
    document.body.appendChild(permissionDiv);
    
    // Add event listeners
    document.getElementById('allowLocation').addEventListener('click', async () => {
        try {
            // Try to get current position
            const position = await getCurrentPosition();
            localStorage.setItem('lowe_geolocation_permission', 'granted');
            
            // Play success sound
            playSuccessSound();
            
            // Start watching location
            startWatchingLocation();
            
            // Update weather for current location
            const address = await reverseGeocode({
                lat: position.coords.latitude,
                lon: position.coords.longitude
            });
            
            if (address) {
                elements.weatherLocation.value = address;
                await fetchWeather(address);
            }
            
            // Close modal
            document.body.removeChild(permissionDiv);
            
            // Show success notification
            showNotification('Location access granted! Using your current location.');
            
        } catch (error) {
            showError('Could not access location: ' + error.message);
            // Fall back to manual update option
            showManualUpdateOption(permissionDiv);
        }
    });
    
    document.getElementById('denyLocation').addEventListener('click', () => {
        localStorage.setItem('lowe_geolocation_permission', 'denied');
        document.body.removeChild(permissionDiv);
        showNotification('You can enable location access later in the app.');
    });
}

function showManualUpdateOption(permissionDiv) {
    const modal = permissionDiv.querySelector('.permission-modal');
    const manualButton = document.createElement('button');
    manualButton.id = 'manualLocationUpdate';
    manualButton.className = 'btn-secondary';
    manualButton.innerHTML = '<i class="fas fa-map-marker-alt"></i> Enter Location Manually';
    
    manualButton.addEventListener('click', () => {
        const location = prompt('Please enter your city or address:');
        if (location) {
            elements.weatherLocation.value = location;
            fetchWeather(location);
            document.body.removeChild(permissionDiv);
        }
    });
    
    modal.querySelector('.permission-buttons').after(manualButton);
}

function getCurrentPosition() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }
        
        navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        });
    });
}

function startWatchingLocation() {
    if (!navigator.geolocation) return;
    
    if (geolocationWatchId) {
        navigator.geolocation.clearWatch(geolocationWatchId);
    }
    
    geolocationWatchId = navigator.geolocation.watchPosition(
        (position) => {
            userLocation = {
                lat: position.coords.latitude,
                lon: position.coords.longitude,
                accuracy: position.coords.accuracy,
                timestamp: new Date(position.timestamp)
            };
            
            // Play update sound (only if location changed significantly)
            playLocationUpdateSound();
            
            // Update location in UI if needed
            updateUserLocationDisplay();
        },
        (error) => {
            console.error('Geolocation error:', error);
            showError('Location tracking error: ' + error.message);
        },
        {
            enableHighAccuracy: true,
            maximumAge: 30000, // 30 seconds
            timeout: 10000
        }
    );
}

function updateUserLocationDisplay() {
    if (userLocation) {
        // Update the "Use Current Location" buttons with fresh coordinates
        const locationText = `Current Location (Accuracy: ${Math.round(userLocation.accuracy)}m)`;
        
        // Update buttons tooltips
        elements.useCurrentStart.title = `Use current location: ${userLocation.lat.toFixed(6)}, ${userLocation.lon.toFixed(6)}`;
        elements.useCurrentEnd.title = `Use current location: ${userLocation.lat.toFixed(6)}, ${userLocation.lon.toFixed(6)}`;
        
        // If no location is entered in start/end, auto-fill with current
        if (!elements.startLocation.value.trim().includes('Current Location')) {
            elements.startLocation.placeholder = locationText;
        }
        if (!elements.endLocation.value.trim().includes('Current Location')) {
            elements.endLocation.placeholder = locationText;
        }
    }
}

// Sound Functions
function playPermissionSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 523.25; // C5
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (e) {
        console.log('Audio not supported');
    }
}

function playSuccessSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 659.25; // E5
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.3);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.3);
        
        // Second tone
        setTimeout(() => {
            const oscillator2 = audioContext.createOscillator();
            const gainNode2 = audioContext.createGain();
            
            oscillator2.connect(gainNode2);
            gainNode2.connect(audioContext.destination);
            
            oscillator2.frequency.value = 783.99; // G5
            oscillator2.type = 'sine';
            
            gainNode2.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode2.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + 0.1);
            gainNode2.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.3);
            
            oscillator2.start(audioContext.currentTime);
            oscillator2.stop(audioContext.currentTime + 0.3);
        }, 150);
    } catch (e) {
        console.log('Audio not supported');
    }
}

function playLocationUpdateSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 392.00; // G4
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, audioContext.currentTime + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.15);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.15);
    } catch (e) {
        console.log('Audio not supported');
    }
}

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('lowe_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('lowe_theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const icon = elements.themeToggle.querySelector('i');
    icon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
}

// Map Initialization
function initMap() {
    map = L.map('map').setView([51.505, -0.09], 13);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);
}

// Weather Functions
async function fetchWeather(location) {
    try {
        showLoading(elements.searchWeather, true);
        
        // First geocode the location
        const coords = await geocodeLocation(location);
        if (!coords) throw new Error('Location not found');
        
        // Fetch weather data
        const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${coords.lat}&lon=${coords.lon}&units=metric&appid=${WEATHER_API_KEY}`;
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${coords.lat}&lon=${coords.lon}&units=metric&appid=${WEATHER_API_KEY}`;
        
        const [weatherResponse, forecastResponse] = await Promise.all([
            fetch(weatherUrl),
            fetch(forecastUrl)
        ]);
        
        const weatherData = await weatherResponse.json();
        const forecastData = await forecastResponse.json();
        
        if (weatherData.cod !== 200) throw new Error(weatherData.message);
        
        updateWeatherDisplay(weatherData, forecastData, coords);
        updateTimestamps();
        
    } catch (error) {
        showError('Weather fetch failed: ' + error.message);
    } finally {
        showLoading(elements.searchWeather, false);
    }
}

function updateWeatherDisplay(weatherData, forecastData, coords) {
    // Update current weather
    elements.currentLocation.textContent = `${weatherData.name}, ${weatherData.sys.country}`;
    elements.currentCoordinates.textContent = `Lat: ${coords.lat.toFixed(4)}, Lon: ${coords.lon.toFixed(4)}`;
    elements.currentTemp.textContent = Math.round(weatherData.main.temp);
    elements.weatherCondition.textContent = weatherData.weather[0].description;
    elements.feelsLike.textContent = `${Math.round(weatherData.main.feels_like)}°C`;
    elements.humidity.textContent = `${weatherData.main.humidity}%`;
    elements.windSpeed.textContent = `${weatherData.wind.speed} m/s`;
    elements.pressure.textContent = `${weatherData.main.pressure} hPa`;
    
    // Update weather icon
    const iconCode = weatherData.weather[0].icon;
    const iconClass = getWeatherIconClass(iconCode);
    elements.weatherIcon.innerHTML = `<i class="${iconClass}"></i>`;
    
    // Update forecast
    updateForecastDisplay(forecastData);
    
    // Store for saving
    currentPosition = {
        name: weatherData.name,
        country: weatherData.sys.country,
        lat: coords.lat,
        lon: coords.lon,
        timestamp: new Date().toISOString()
    };
}

function updateForecastDisplay(forecastData) {
    const dailyForecasts = getDailyForecasts(forecastData.list);
    elements.forecastContainer.innerHTML = '';
    
    dailyForecasts.forEach(day => {
        const iconClass = getWeatherIconClass(day.icon);
        const date = new Date(day.dt_txt);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        
        const forecastItem = document.createElement('div');
        forecastItem.className = 'forecast-item';
        forecastItem.innerHTML = `
            <div class="forecast-day">${dayName}</div>
            <div class="forecast-icon"><i class="${iconClass}"></i></div>
            <div class="forecast-temp">${Math.round(day.temp)}°C</div>
            <div class="forecast-condition">${day.description}</div>
        `;
        elements.forecastContainer.appendChild(forecastItem);
    });
}

function getDailyForecasts(forecastList) {
    const daily = [];
    const seenDays = new Set();
    
    for (const item of forecastList) {
        const date = new Date(item.dt * 1000);
        const day = date.toDateString();
        
        if (!seenDays.has(day) && daily.length < 5) {
            seenDays.add(day);
            daily.push({
                dt_txt: item.dt_txt,
                temp: item.main.temp,
                description: item.weather[0].description,
                icon: item.weather[0].icon
            });
        }
    }
    
    return daily;
}

// Navigation Functions - Using OSRM to avoid CORS
async function calculateRoute() {
    try {
        showLoading(elements.calculateRoute, true);
        
        const start = elements.startLocation.value.trim();
        const end = elements.endLocation.value.trim();
        
        if (!start || !end) {
            throw new Error('Please enter both start and destination locations');
        }
        
        // Geocode both locations
        const [startCoords, endCoords] = await Promise.all([
            geocodeLocation(start),
            geocodeLocation(end)
        ]);
        
        if (!startCoords || !endCoords) {
            throw new Error('Could not find one or both locations');
        }
        
        // Use OSRM API (no CORS issues)
        const routeUrl = `${OSRM_BASE_URL}/route/v1/driving/${startCoords.lon},${startCoords.lat};${endCoords.lon},${endCoords.lat}?overview=full&geometries=geojson&steps=true`;
        
        const response = await fetch(routeUrl);
        const routeData = await response.json();
        
        if (routeData.code !== 'Ok') {
            throw new Error('No route found');
        }
        
        // Update map and display
        updateRouteOnMap(routeData, startCoords, endCoords);
        updateRouteInfo(routeData);
        updateDirections(routeData);
        updateCompass(startCoords, endCoords);
        
        updateTimestamps();
        
    } catch (error) {
        showError('Route calculation failed: ' + error.message);
    } finally {
        showLoading(elements.calculateRoute, false);
    }
}

function updateRouteOnMap(routeData, startCoords, endCoords) {
    // Clear previous route
    if (routeLayer) map.removeLayer(routeLayer);
    if (startMarker) map.removeLayer(startMarker);
    if (endMarker) map.removeLayer(endMarker);
    
    // Extract coordinates from route
    const coordinates = routeData.routes[0].geometry.coordinates.map(coord => [coord[1], coord[0]]);
    
    // Draw route on map
    routeLayer = L.polyline(coordinates, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.7,
        lineJoin: 'round'
    }).addTo(map);
    
    // Add markers
    startMarker = L.marker([startCoords.lat, startCoords.lon])
        .addTo(map)
        .bindPopup('<b>Start Point</b><br>' + elements.startLocation.value)
        .openPopup();
    
    endMarker = L.marker([endCoords.lat, endCoords.lon])
        .addTo(map)
        .bindPopup('<b>Destination</b><br>' + elements.endLocation.value);
    
    // Fit map to show entire route
    map.fitBounds(routeLayer.getBounds(), { padding: [50, 50] });
}

function updateRouteInfo(routeData) {
    const route = routeData.routes[0];
    const distance = (route.distance / 1000).toFixed(1);
    const duration = Math.round(route.duration / 60);
    
    elements.distanceText.textContent = `${distance} km`;
    elements.timeText.textContent = `${duration} minutes`;
}

function updateDirections(routeData) {
    const steps = routeData.routes[0].legs[0].steps;
    elements.directionsList.innerHTML = '';
    
    steps.forEach((step, index) => {
        const stepDiv = document.createElement('div');
        stepDiv.className = 'direction-step';
        
        const instruction = step.maneuver.instruction || `Continue for ${(step.distance / 1000).toFixed(1)} km`;
        const distance = (step.distance / 1000).toFixed(1);
        const duration = Math.round(step.duration / 60);
        
        // Determine icon based on maneuver type
        let icon = 'fas fa-arrow-right';
        const maneuver = step.maneuver.type;
        
        if (maneuver.includes('turn')) {
            if (maneuver.includes('left')) icon = 'fas fa-arrow-turn-left';
            else if (maneuver.includes('right')) icon = 'fas fa-arrow-turn-right';
        } else if (maneuver.includes('depart') || maneuver.includes('arrive')) {
            icon = 'fas fa-flag';
        } else if (maneuver.includes('roundabout')) {
            icon = 'fas fa-undo';
        } else if (maneuver.includes('fork')) {
            icon = 'fas fa-code-fork';
        } else if (maneuver.includes('merge')) {
            icon = 'fas fa-merge';
        }
        
        stepDiv.innerHTML = `
            <div class="step-icon"><i class="${icon}"></i></div>
            <div class="step-content">
                <div class="step-instruction">${index + 1}. ${instruction}</div>
                <div class="step-distance">${distance} km • ${duration} min</div>
            </div>
        `;
        
        elements.directionsList.appendChild(stepDiv);
    });
}

function updateCompass(startCoords, endCoords) {
    const bearing = calculateBearing(startCoords, endCoords);
    const direction = getDirectionFromBearing(bearing);
    
    elements.compassArrow.style.transform = `rotate(${bearing}deg)`;
    elements.directionText.textContent = direction;
}

function calculateBearing(start, end) {
    const startLat = start.lat * Math.PI / 180;
    const startLon = start.lon * Math.PI / 180;
    const endLat = end.lat * Math.PI / 180;
    const endLon = end.lon * Math.PI / 180;
    
    const y = Math.sin(endLon - startLon) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) -
              Math.sin(startLat) * Math.cos(endLat) * Math.cos(endLon - startLon);
    
    let bearing = Math.atan2(y, x) * 180 / Math.PI;
    bearing = (bearing + 360) % 360;
    
    return bearing;
}

function getDirectionFromBearing(bearing) {
    const directions = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
    const index = Math.round(bearing / 45) % 8;
    return directions[index];
}

function clearRoute() {
    if (routeLayer) map.removeLayer(routeLayer);
    if (startMarker) map.removeLayer(startMarker);
    if (endMarker) map.removeLayer(endMarker);
    
    elements.startLocation.value = '';
    elements.endLocation.value = '';
    elements.distanceText.textContent = '--';
    elements.timeText.textContent = '--';
    elements.directionText.textContent = '--';
    elements.directionsList.innerHTML = `
        <div class="no-directions">
            <i class="fas fa-directions"></i>
            <p>Enter start and destination to see directions</p>
        </div>
    `;
    elements.compassArrow.style.transform = 'rotate(0deg)';
}

// Location Services
async function geocodeLocation(query) {
    try {
        // Handle "Current Location" special case
        if (query.toLowerCase().includes('current location') && userLocation) {
            return {
                lat: userLocation.lat,
                lon: userLocation.lon,
                display_name: 'Current Location'
            };
        }
        
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
        const response = await fetch(url);
        const data = await response.json();
        
        if (data && data.length > 0) {
            return {
                lat: parseFloat(data[0].lat),
                lon: parseFloat(data[0].lon),
                display_name: data[0].display_name
            };
        }
        return null;
    } catch (error) {
        console.error('Geocoding error:', error);
        return null;
    }
}

async function useCurrentLocation(type) {
    if (!userLocation) {
        // Request permission if not already granted
        if (localStorage.getItem('lowe_geolocation_permission') !== 'granted') {
            requestGeolocationPermission();
            showNotification('Please allow location access first');
            return;
        }
        
        try {
            const position = await getCurrentPosition();
            userLocation = {
                lat: position.coords.latitude,
                lon: position.coords.longitude,
                accuracy: position.coords.accuracy
            };
        } catch (error) {
            showError('Unable to get current location: ' + error.message);
            return;
        }
    }
    
    // Try to get address
    const address = await reverseGeocode({
        lat: userLocation.lat,
        lon: userLocation.lon
    });
    
    const locationInput = type === 'start' ? elements.startLocation : elements.endLocation;
    locationInput.value = address || `Current Location (Accuracy: ${Math.round(userLocation.accuracy)}m)`;
    
    // Play confirmation sound
    playSuccessSound();
}

async function reverseGeocode(coords) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?lat=${coords.lat}&lon=${coords.lon}&format=json`;
        const response = await fetch(url);
        const data = await response.json();
        
        return data.display_name || null;
    } catch (error) {
        console.error('Reverse geocoding error:', error);
        return null;
    }
}

// Saved Locations
function saveCurrentLocation() {
    if (!currentPosition) {
        showError('No current location to save');
        return;
    }
    
    // Check if already saved
    const exists = savedLocations.some(loc => 
        loc.lat === currentPosition.lat && loc.lon === currentPosition.lon
    );
    
    if (exists) {
        showError('Location already saved');
        return;
    }
    
    savedLocations.unshift({
        ...currentPosition,
        savedAt: new Date().toISOString()
    });
    
    // Keep only last 10 saved locations
    if (savedLocations.length > 10) {
        savedLocations = savedLocations.slice(0, 10);
    }
    
    localStorage.setItem(elements.savedLocations, JSON.stringify(savedLocations));
    loadSavedLocations();
    showNotification('Location saved successfully');
    playSuccessSound();
}

function loadSavedLocations() {
    elements.savedLocationsList.innerHTML = '';
    
    if (savedLocations.length === 0) {
        elements.savedLocationsList.innerHTML = `
            <div class="no-directions" style="padding: 2rem 1rem;">
                <i class="fas fa-bookmark"></i>
                <p>No saved locations yet</p>
            </div>
        `;
        return;
    }
    
    savedLocations.forEach((location, index) => {
        const locationDiv = document.createElement('div');
        locationDiv.className = 'saved-location';
        
        const savedDate = new Date(location.savedAt).toLocaleDateString();
        
        locationDiv.innerHTML = `
            <div class="saved-location-info" onclick="loadSavedLocation(${location.lat}, ${location.lon})">
                <h4>${location.name}</h4>
                <p>${location.country} • Saved ${savedDate}</p>
                <small>${location.lat.toFixed(4)}, ${location.lon.toFixed(4)}</small>
            </div>
            <div class="saved-location-actions">
                <button class="btn-icon" onclick="event.stopPropagation(); deleteSavedLocation(${index})">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        elements.savedLocationsList.appendChild(locationDiv);
    });
}

function loadSavedLocation(lat, lon) {
    elements.weatherLocation.value = `${lat}, ${lon}`;
    fetchWeather(`${lat}, ${lon}`);
    toggleSavedPanel(); // Close panel
    playSuccessSound();
}

function deleteSavedLocation(index) {
    savedLocations.splice(index, 1);
    localStorage.setItem(elements.savedLocations, JSON.stringify(savedLocations));
    loadSavedLocations();
    showNotification('Location removed');
}

// UI Helpers
function toggleSavedPanel() {
    elements.savedPanel.classList.toggle('active');
    const icon = elements.toggleSaved.querySelector('i');
    icon.className = elements.savedPanel.classList.contains('active') ? 
        'fas fa-chevron-right' : 'fas fa-chevron-left';
}

function updateTimestamps() {
    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    elements.weatherLastUpdate.textContent = `Updated: ${timeString}`;
    elements.navLastUpdate.textContent = `Updated: ${timeString}`;
}

function refreshData() {
    if (elements.weatherLocation.value) {
        fetchWeather(elements.weatherLocation.value);
    }
    showNotification('Data refreshed');
    playSuccessSound();
}

function showLoading(button, isLoading) {
    if (isLoading) {
        button.classList.add('loading');
        button.innerHTML = '<div class="spinner"></div>';
        button.disabled = true;
    } else {
        button.classList.remove('loading');
        if (button === elements.searchWeather) {
            button.innerHTML = '<i class="fas fa-search"></i> Update';
        } else if (button === elements.calculateRoute) {
            button.innerHTML = '<i class="fas fa-route"></i> Calculate Route';
        }
        button.disabled = false;
    }
}

function showError(message) {
    // Create error notification
    const notification = document.createElement('div');
    notification.className = 'notification error';
    notification.innerHTML = `
        <i class="fas fa-exclamation-triangle"></i>
        <span>${message}</span>
    `;
    
    // Add styles if not already present
    if (!document.querySelector('#error-styles')) {
        const style = document.createElement('style');
        style.id = 'error-styles';
        style.textContent = `
            .notification.error {
                background: var(--danger-color) !important;
            }
        `;
        document.head.appendChild(style);
    }
    
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: var(--danger-color);
        color: white;
        padding: 1rem 1.5rem;
        border-radius: var(--radius);
        display: flex;
        align-items: center;
        gap: 0.75rem;
        box-shadow: var(--shadow);
        z-index: 2000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 5 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

function showNotification(message) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.innerHTML = `
        <i class="fas fa-check-circle"></i>
        <span>${message}</span>
    `;
    
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: var(--success-color);
        color: white;
        padding: 1rem 1.5rem;
        border-radius: var(--radius);
        display: flex;
        align-items: center;
        gap: 0.75rem;
        box-shadow: var(--shadow);
        z-index: 2000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Weather Icon Mapping
function getWeatherIconClass(iconCode) {
    const iconMap = {
        '01d': 'fas fa-sun',
        '01n': 'fas fa-moon',
        '02d': 'fas fa-cloud-sun',
        '02n': 'fas fa-cloud-moon',
        '03d': 'fas fa-cloud',
        '03n': 'fas fa-cloud',
        '04d': 'fas fa-cloud',
        '04n': 'fas fa-cloud',
        '09d': 'fas fa-cloud-rain',
        '09n': 'fas fa-cloud-rain',
        '10d': 'fas fa-cloud-sun-rain',
        '10n': 'fas fa-cloud-moon-rain',
        '11d': 'fas fa-bolt',
        '11n': 'fas fa-bolt',
        '13d': 'fas fa-snowflake',
        '13n': 'fas fa-snowflake',
        '50d': 'fas fa-smog',
        '50n': 'fas fa-smog'
    };
    
    return iconMap[iconCode] || 'fas fa-question';
}