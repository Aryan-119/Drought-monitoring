import numpy as np
from collections import deque
import math
from flask import Flask, request, jsonify
from flask_cors import CORS # Used to allow frontend to talk to the backend

# --- Core SPI Calculation Functions ---

def classify_spi(spi: float) -> dict:
    """
    Classifies the SPI value into a severity class for the final report.
    Returns: A dictionary containing the severity name and a corresponding color class string.
    """
    if spi is None:
        return {'name': 'N/A', 'color': 'text-gray-400'}

    if spi <= -2.0: return {'name': 'Extreme Drought', 'color': 'severity-extreme'}
    if spi <= -1.5: return {'name': 'Severe Drought', 'color': 'severity-severe'}
    if spi <= -1.0: return {'name': 'Moderate Drought', 'color': 'severity-moderate'}
    if spi >= 2.0: return {'name': 'Extreme Wet', 'color': 'severity-extreme-wet'}
    if spi >= 1.5: return {'name': 'Severe Wet', 'color': 'severity-severe-wet'}
    if spi >= 1.0: return {'name': 'Moderate Wet', 'color': 'severity-moderate-wet'}
    return {'name': 'Near Normal', 'color': 'severity-normal'}


def calculate_spi(data: list, timescale: int) -> dict:
    """Calculates the Standardized Precipitation Index (SPI) based on Z-score approximation."""
    if not isinstance(timescale, int) or timescale < 1:
        raise ValueError("Invalid 'timescale'. Must be a positive integer.")
        
    if len(data) < timescale:
        raise ValueError(f"Insufficient data. Need at least {timescale} periods for SPI calculation.")

    # 1. Calculate the accumulated rainfall (moving sum)
    accumulated_rainfall = []
    window = deque(maxlen=timescale)
    
    for item in data:
        window.append(item['rainfall'])
        if len(window) == timescale:
            accumulated_rainfall.append(sum(window))
        else:
            accumulated_rainfall.append(None)

    valid_accumulated = [a for a in accumulated_rainfall if a is not None]
    
    # 2. Calculate Mean and Standard Deviation (using numpy)
    mean = np.mean(valid_accumulated)
    std_dev = np.std(valid_accumulated)

    # 3. Calculate the SPI (Z-score)
    spi_results = []
    
    for i in range(len(data)):
        acc_value = accumulated_rainfall[i]
        
        if acc_value is None:
            spi = None
            severity_info = classify_spi(None)
        else:
            z_score = (acc_value - mean) / std_dev if std_dev != 0 else 0
            spi = round(z_score, 2)
            severity_info = classify_spi(spi)

        spi_results.append({
            'date': data[i]['date'],
            'rainfall': round(data[i]['rainfall'], 1),
            'accumulated': round(acc_value, 1) if acc_value is not None else None,
            'spi': spi,
            'severity': severity_info['name'],
            'colorClass': severity_info['color']
        })

    start_index = timescale - 1
    
    return {
        'results': spi_results[start_index:], 
        'latest_severity': spi_results[-1]['severity'],
        'latest_spi': spi_results[-1]['spi'],
        'latest_date': spi_results[-1]['date'],
        'mean': round(mean, 2),
        'std_dev': round(std_dev, 2)
    }

# --- Flask API Setup ---

app = Flask(__name__)
# Allow requests from your local HTML file
CORS(app) 

@app.route('/calculate_spi', methods=['POST'])
def spi_endpoint():
    try:
        request_data = request.get_json()
        
        if not request_data or 'data' not in request_data or 'timescale' not in request_data:
            return jsonify({'error': 'Missing data or timescale in request'}), 400

        data = request_data['data']
        timescale = request_data['timescale']

        # NOTE: You would normally load the data for the selected region here.
        # Since the frontend sends dummy data, we will just process the dummy data.
        
        results = calculate_spi(data, timescale)
        
        return jsonify(results), 200

    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
        return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    # Run the Flask app on port 5000 (accessible at http://127.0.0.1:5000)
    app.run(debug=True, port=5000)