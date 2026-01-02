// app.js - This code is syntactically correct and includes the logic to connect to the Flask API.

// Data for a dummy rainfall time series (15 months of data for demonstration)
const DUMMY_RAINFALL_DATA = [
    {'date': '2024-01', 'rainfall': 45.0},
    {'date': '2024-02', 'rainfall': 30.0},
    {'date': '2024-03', 'rainfall': 15.0},
    {'date': '2024-04', 'rainfall': 5.0},
    {'date': '2024-05', 'rainfall': 10.0},
    {'date': '2024-06', 'rainfall': 150.0}, // Wet period starts
    {'date': '2024-07', 'rainfall': 210.0},
    {'date': '2024-08', 'rainfall': 180.0},
    {'date': '2024-09', 'rainfall': 65.0},
    {'date': '2024-10', 'rainfall': 40.0},
    {'date': '2024-11', 'rainfall': 20.0},
    {'date': '2024-12', 'rainfall': 12.0},
    {'date': '2025-01', 'rainfall': 35.0},
    {'date': '2025-02', 'rainfall': 5.0}, // Drought period starts
    {'date': '2025-03', 'rainfall': 8.0} 
]; 

const API_URL = 'http://127.0.0.1:5000/calculate_spi';

document.getElementById('analysis-form').addEventListener('submit', handleFormSubmission);

/**
 * Handles the form submission event, preventing default behavior and calling the API.
 * @param {Event} event 
 */
async function handleFormSubmission(event) {
    event.preventDefault();

    const form = event.target;
    const region = form.elements['region'].value;
    const timescale = parseInt(form.elements['timescale'].value, 10);
    const indexType = form.elements['index_type'].value;

    if (indexType !== 'spi') {
        alert("Only SPI calculation is currently supported.");
        return;
    }

    // Prepare the data payload for the Python API
    const requestBody = {
        data: DUMMY_RAINFALL_DATA, // Using dummy data for demonstration
        timescale: timescale,
    };

    // Update UI elements while waiting
    document.getElementById('current-severity-text').textContent = 'Calculating...';
    document.getElementById('status-card').className = 'data-card current-status-card text-gray-400';

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const results = await response.json();

        if (response.ok) {
            // Success: Update the dashboard with the results
            updateDashboard(results, region, timescale);
        } else {
            // API returned an error (e.g., 400 Insufficient data)
            alert('Calculation Error: ' + results.error);
            resetDashboardOnError(region);
        }

    } catch (error) {
        // Network error (e.g., Python server is not running)
        console.error('Fetch Error:', error);
        alert('Could not connect to the SPI server. Please ensure your Python API (api.py) is running.');
        resetDashboardOnError(region);
    }
}

/**
 * Updates the various elements of the dashboard with the calculated SPI results.
 * @param {Object} results - The JSON response from the Flask API.
 * @param {string} region - The selected region name.
 * @param {number} timescale - The selected timescale.
 */
function updateDashboard(results, region, timescale) {
    const latestResult = results.results[results.results.length - 1];

    // 1. Update Status Card
    const statusCard = document.getElementById('status-card');
    const severityTextElement = document.getElementById('current-severity-text');
    
    // Clear existing severity classes and apply the new one from Python
    statusCard.className = 'data-card current-status-card ' + latestResult.colorClass;

    document.getElementById('status-region').textContent = region;
    severityTextElement.textContent = latestResult.severity;
    document.getElementById('current-timescale').textContent = timescale;
    document.getElementById('current-spi-value').textContent = latestResult.spi;
    document.getElementById('current-date').textContent = latestResult.date;

    // 2. Update Data Table
    const tableBody = document.getElementById('data-summary-body');
    tableBody.innerHTML = ''; // Clear existing rows

    // Show only the last 10 results in the table for a cleaner view
    const recentResults = results.results.slice(-10); 
    
    recentResults.forEach(item => {
        const row = tableBody.insertRow();
        row.insertCell().textContent = item.date;
        row.insertCell().textContent = item.rainfall.toFixed(1);
        row.insertCell().textContent = item.accumulated !== null ? item.accumulated.toFixed(1) : 'N/A';
        
        const spiCell = row.insertCell();
        spiCell.textContent = item.spi !== null ? item.spi.toFixed(2) : 'N/A';
        
        // Add severity class to the severity cell for color-coding
        const severityCell = row.insertCell();
        severityCell.textContent = item.severity;
        severityCell.classList.add(item.colorClass); // Use the color class for visual style
    });

    // 3. Update Chart/Map Placeholders (Future implementations would go here)
    document.getElementById('chart-container').textContent = `SPI-${timescale} Time Series Loaded. Mean: ${results.mean}, StdDev: ${results.std_dev}`;
    document.getElementById('map-container').textContent = `Map showing ${latestResult.severity} in ${region}`;
}

/** Resets the dashboard to a default state on error. */
function resetDashboardOnError(region) {
    document.getElementById('status-region').textContent = region;
    document.getElementById('current-severity-text').textContent = 'Failed to Load';
    document.getElementById('current-timescale').textContent = 'N/A';
    document.getElementById('current-spi-value').textContent = 'N/A';
    document.getElementById('current-date').textContent = 'N/A';
    // Use the N/A class for the error state
    document.getElementById('status-card').className = 'data-card current-status-card text-gray-400';
}

// Initial state load
document.addEventListener('DOMContentLoaded', () => {
    // Set default state based on the initial region selection
    resetDashboardOnError(document.getElementById('region-select').value);
});