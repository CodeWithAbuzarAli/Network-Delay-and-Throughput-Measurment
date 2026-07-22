from flask import Flask, render_template, jsonify, send_file, request
import json
import os
import threading
import time
import uuid
from main import RUNTIME_PROGRESS_FILE, run_all_tests
from test_config import (
    build_result_metadata,
    get_default_test_config,
    get_host_options,
    normalize_test_config
)

SIMULATION_SECONDS = 10

app = Flask(__name__)
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0
simulation_jobs = {}
jobs_lock = threading.Lock()
active_job_id = None


@app.after_request
def add_no_cache_headers(response):
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    return response


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/run_tests', methods=['GET', 'POST'])
def api_run_tests():
    try:
        payload = request.get_json(silent=True) or {}
        requested_config = payload.get('test_config') or {}
        test_config = normalize_test_config(requested_config)
        results = run_all_tests(test_config, progress_file=RUNTIME_PROGRESS_FILE, simulation_seconds=SIMULATION_SECONDS)
        if "error" in results:
            return jsonify({"status": "error", "message": results["error"]}), 500
        return jsonify({"status": "success", "data": results})
    except ValueError as error:
        return jsonify({"status": "error", "message": str(error)}), 400
    except Exception as error:
        return jsonify({"status": "error", "message": str(error)}), 500


@app.route('/api/run_tests/start', methods=['POST'])
def api_start_run_tests():
    global active_job_id

    try:
        payload = request.get_json(silent=True) or {}
        requested_config = payload.get('test_config') or {}
        test_config = normalize_test_config(requested_config)
        preview_metadata = build_result_metadata(test_config)

        with jobs_lock:
            if active_job_id and simulation_jobs.get(active_job_id, {}).get('status') in ('queued', 'running', 'analyzing'):
                return jsonify({
                    'status': 'error',
                    'message': 'A simulation is already running. Please wait for it to finish.'
                }), 409

            job_id = uuid.uuid4().hex
            simulation_jobs[job_id] = {
                'status': 'queued',
                'test_config': test_config,
                'preview_metadata': preview_metadata,
                'result': None,
                'error': None,
                'created_at': time.time()
            }
            active_job_id = job_id

        worker = threading.Thread(
            target=_run_simulation_job,
            args=(job_id, test_config),
            daemon=True
        )
        worker.start()

        return jsonify({
            'status': 'success',
            'data': {
                'job_id': job_id,
                'simulation_seconds': SIMULATION_SECONDS,
                'metadata': preview_metadata
            }
        })
    except ValueError as error:
        return jsonify({'status': 'error', 'message': str(error)}), 400
    except Exception as error:
        return jsonify({'status': 'error', 'message': str(error)}), 500


@app.route('/api/run_tests/status/<job_id>')
def api_run_tests_status(job_id):
    with jobs_lock:
        job = simulation_jobs.get(job_id)

    if not job:
        return jsonify({'status': 'error', 'message': 'Unknown simulation job.'}), 404

    progress = _read_progress_file()
    if progress and progress.get('metadata') is None:
        progress['metadata'] = job.get('preview_metadata')

    return jsonify({
        'status': 'success',
        'data': {
            'job_id': job_id,
            'job_status': job['status'],
            'progress': progress,
            'result': job.get('result'),
            'error': job.get('error'),
            'simulation_seconds': SIMULATION_SECONDS
        }
    })


@app.route('/api/test_options')
def api_test_options():
    default_config = get_default_test_config()
    return jsonify({
        'status': 'success',
        'data': {
            'hosts': get_host_options(),
            'default_config': default_config,
            'preview': build_result_metadata(default_config)
        }
    })


@app.route('/api/path_preview', methods=['POST'])
def api_path_preview():
    try:
        payload = request.get_json(silent=True) or {}
        requested_config = payload.get('test_config') or {}
        test_config = normalize_test_config(requested_config)
        return jsonify({
            'status': 'success',
            'data': {
                'test_config': test_config,
                'metadata': build_result_metadata(test_config)
            }
        })
    except ValueError as error:
        return jsonify({'status': 'error', 'message': str(error)}), 400
    except Exception as error:
        return jsonify({'status': 'error', 'message': str(error)}), 500


@app.route('/graphs/throughput')
def get_throughput_graph():
    if os.path.exists('throughput_graph.png'):
        return send_file('throughput_graph.png', mimetype='image/png')
    return "Not found", 404


@app.route('/graphs/delay')
def get_delay_graph():
    if os.path.exists('delay_graph.png'):
        return send_file('delay_graph.png', mimetype='image/png')
    return "Not found", 404


@app.route('/graphs/comparison')
def get_comparison_graph():
    if os.path.exists('comparison_graph.png'):
        return send_file('comparison_graph.png', mimetype='image/png')
    return "Not found", 404


def _run_simulation_job(job_id, test_config):
    global active_job_id

    with jobs_lock:
        if job_id in simulation_jobs:
            simulation_jobs[job_id]['status'] = 'running'
            simulation_jobs[job_id]['error'] = None
            simulation_jobs[job_id]['result'] = None

    try:
        results = run_all_tests(
            test_config,
            progress_file=RUNTIME_PROGRESS_FILE,
            simulation_seconds=SIMULATION_SECONDS
        )

        with jobs_lock:
            if 'error' in results:
                simulation_jobs[job_id]['status'] = 'error'
                simulation_jobs[job_id]['error'] = results['error']
            else:
                simulation_jobs[job_id]['status'] = 'completed'
                simulation_jobs[job_id]['result'] = results
    except Exception as error:
        with jobs_lock:
            simulation_jobs[job_id]['status'] = 'error'
            simulation_jobs[job_id]['error'] = str(error)
    finally:
        with jobs_lock:
            if active_job_id == job_id:
                active_job_id = None


def _read_progress_file():
    if not os.path.exists(RUNTIME_PROGRESS_FILE):
        return None

    try:
        with open(RUNTIME_PROGRESS_FILE, 'r') as file_handle:
            data = json.load(file_handle)
            return data if isinstance(data, dict) else None
    except Exception:
        return None


if __name__ == '__main__':
    print("\n" + "=" * 50)
    print("Starting NPS Project Web Dashboard")
    print("Go to http://localhost:5000 in your browser")
    print("=" * 50 + "\n")
    app.run(host='0.0.0.0', port=5000, debug=False)
