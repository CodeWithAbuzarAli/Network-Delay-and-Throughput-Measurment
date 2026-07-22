import os
import subprocess
import json
import platform
import shutil

from throughput_analyzer import analyze_throughput
from delay_loss_analyzer import analyze_delay_loss
from report_generator import generate_graphs
from test_config import build_result_metadata, normalize_test_config

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
LIVE_METADATA_FILE = os.path.join(SCRIPT_DIR, 'live_metadata.json')
RUNTIME_PROGRESS_FILE = os.path.join(SCRIPT_DIR, 'runtime_progress.json')

def run_all_tests(test_config=None, progress_file=None, simulation_seconds=10):
    config = normalize_test_config(test_config)
    metadata = build_result_metadata(config)
    progress_target = progress_file or RUNTIME_PROGRESS_FILE

    runtime_error = _validate_runtime_environment()
    if runtime_error:
        _write_progress_update(
            progress_target,
            status='error',
            stage='failed',
            message=runtime_error
        )
        return {"error": runtime_error}

    _write_progress_update(
        progress_target,
        status='starting',
        stage='preparing',
        message='Preparing the Mininet topology for a live 10-second simulation.',
        simulation_seconds=simulation_seconds,
        elapsed_seconds=0,
        progress_ratio=0.0
    )

    print("="*50)
    print("Network Delay and Throughput Measurement Tool")
    print("="*50)
    print("Throughput path: {}".format(metadata['throughput_path']['label']))
    print("Delay path: {}".format(metadata['delay_path']['label']))
    
    print("\n[+] Cleaning up old Mininet instances (this prevents crashes)...")
    with open(os.devnull, 'w') as devnull:
        subprocess.call(['sudo', 'mn', '-c'], stdout=devnull, stderr=devnull)
    
    print("\n[+] Running Mininet Topology and Traffic Tests...")
    print("    This may take about 20 seconds. Please wait.")
    command = [
        'sudo',
        'python3',
        'mininet_topology.py',
        '--config-json',
        json.dumps(config),
        '--progress-file',
        progress_target,
        '--simulation-seconds',
        str(simulation_seconds)
    ]

    # Run mininet script with sudo privileges
    completed = subprocess.run(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        universal_newlines=True
    )
    exit_code = completed.returncode
    
    if exit_code != 0:
        print("[-] Error running Mininet. Did you run with sudo privileges?")
        print("    Try running: sudo python3 main.py")
        stderr_output = (completed.stderr or '').strip()
        stdout_output = (completed.stdout or '').strip()
        detailed_error = _build_mininet_failure_message(stderr_output, stdout_output)
        if stderr_output:
            print("[-] stderr: {}".format(stderr_output))
        if stdout_output:
            print("[-] stdout: {}".format(stdout_output))
        _write_progress_update(
            progress_target,
            status='error',
            stage='failed',
            message=detailed_error
        )
        return {"error": detailed_error}

    print("\n[+] Analyzing Results...")
    _write_progress_update(
        progress_target,
        status='analyzing',
        stage='analyzing',
        message='Traffic capture finished. Computing live statistics and comparison metrics.',
        progress_ratio=1.0
    )
    metadata = _load_live_metadata_or_default(metadata)
    tp_data = analyze_throughput()
    dl_data = analyze_delay_loss()

    if tp_data is None:
        return {
            "error": "Throughput test failed. Check iperf3 output in throughput_results.txt."
        }

    if dl_data is None:
        return {
            "error": "Delay test failed. Check ping output in ping_results.txt."
        }



    if tp_data:
        tp_data['path'] = metadata['throughput_path']
    if dl_data:
        dl_data['path'] = metadata['delay_path']
    
    print("\n[+] Generating Graphs for Report...")
    generate_graphs(tp_data, dl_data, metadata)
    
    print("\n[+] Tests Complete! ")

    acknowledgement = (
        'Simulation complete. The 10-second live run finished successfully and the '
        'comparison statistics are ready.'
    )
    _write_progress_update(
        progress_target,
        status='completed',
        stage='completed',
        message=acknowledgement,
        acknowledgement=acknowledgement,
        metadata=metadata,
        throughput=tp_data,
        delay=dl_data
    )
    
    return {
        "throughput": tp_data,
        "delay": dl_data,
        "acknowledgement": acknowledgement,
        "test_config": config,
        "metadata": metadata
    }


def _load_live_metadata_or_default(default_metadata):
    if not os.path.exists(LIVE_METADATA_FILE):
        return default_metadata

    try:
        with open(LIVE_METADATA_FILE, 'r') as metadata_file:
            live_metadata = json.load(metadata_file)

        if isinstance(live_metadata, dict):
            return live_metadata
    except Exception as error:
        print("[-] Warning: failed to load live metadata: {}".format(error))

    return default_metadata


def _write_progress_update(progress_file, **updates):
    progress_state = {}
    if os.path.exists(progress_file):
        try:
            with open(progress_file, 'r') as file_handle:
                progress_state = json.load(file_handle)
        except Exception:
            progress_state = {}

    progress_state.update(updates)
    with open(progress_file, 'w') as file_handle:
        json.dump(progress_state, file_handle, indent=2)


def _validate_runtime_environment():
    if platform.system().lower() != 'linux':
        return (
            'Mininet can only run from a Linux environment. The current Flask server is running on {}. '
            'Start this project from WSL or a Linux terminal where Mininet, sudo, and python3 are installed.'
        ).format(platform.system())

    missing_tools = []
    for tool_name in ('sudo', 'python3', 'mn'):
        if shutil.which(tool_name) is None:
            missing_tools.append(tool_name)

    if missing_tools:
        return (
            'The Linux runtime is missing required tools for Mininet: {}. '
            'Install them and rerun the Flask app from that Linux environment.'
        ).format(', '.join(missing_tools))

    return ''


def _build_mininet_failure_message(stderr_output, stdout_output):
    combined = '\n'.join(part for part in (stderr_output, stdout_output) if part).lower()

    if 'sudo:' in combined and 'not found' in combined:
        return 'The server could not find sudo. Run the Flask app from a Linux shell that has sudo installed.'

    if 'python3:' in combined and 'not found' in combined:
        return 'The server could not find python3. Install python3 in the Linux environment that runs Mininet.'

    if 'mn:' in combined and 'not found' in combined:
        return 'The Mininet command `mn` is not installed in the Linux environment. Install Mininet first.'

    if 'no such file or directory' in combined and 'mininet_topology.py' in combined:
        return 'The Mininet runner could not find mininet_topology.py from the current working directory.'

    if 'sudo' in combined and 'a terminal is required' in combined:
        return 'sudo needs an interactive password prompt. Start the Flask app with sudo from your Linux terminal instead of launching it as an unprivileged process.'

    if stderr_output:
        return 'Mininet failed: {}'.format(stderr_output.strip().splitlines()[-1])

    if stdout_output:
        return 'Mininet failed: {}'.format(stdout_output.strip().splitlines()[-1])

    return 'Mininet failed because the simulation process exited before completing.'

if __name__ == '__main__':
    run_all_tests()
