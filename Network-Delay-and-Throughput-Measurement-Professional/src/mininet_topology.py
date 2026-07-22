import argparse
import json
import math
import os
import re
import selectors
import subprocess
import time
from mininet.net import Mininet
from mininet.node import Controller
from mininet.log import setLogLevel, info
from mininet.link import TCLink
from test_config import (
    HOSTS,
    LINK_TEMPLATES,
    build_live_result_metadata,
    build_result_metadata,
    get_mininet_link_settings,
    normalize_test_config
)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
THROUGHPUT_RESULTS_FILE = os.path.join(SCRIPT_DIR, 'throughput_results.txt')
PING_RESULTS_FILE = os.path.join(SCRIPT_DIR, 'ping_results.txt')
PCAP_RESULTS_FILE = os.path.join(SCRIPT_DIR, 'network_capture.pcap')
LIVE_METADATA_RESULTS_FILE = os.path.join(SCRIPT_DIR, 'live_metadata.json')
RUNTIME_PROGRESS_FILE = os.path.join(SCRIPT_DIR, 'runtime_progress.json')

PING_INTERVAL_SECONDS = 0.1
PROGRESS_UPDATE_INTERVAL_SECONDS = 0.2
IPERF_INTERVAL_LINE_PATTERN = re.compile(
    r'\[\s*\d+\]\s+([\d.]+)-\s*([\d.]+)\s+sec\s+([\d.]+)\s+[KMG]?Bytes\s+([\d.]+)\s+Mbits/sec'
)
PING_REPLY_PATTERN = re.compile(r'icmp_seq=(\d+).*time=([\d.]+)\s*ms')
PING_LOSS_PATTERN = re.compile(r'(\d+)%\s*packet loss')
PING_COUNTS_PATTERN = re.compile(r'(\d+)\s+packets transmitted,\s+(\d+)\s+(?:packets )?received')
PING_RTT_PATTERN = re.compile(r'= ([\d.]+)/([\d.]+)/([\d.]+)/([\d.]+)\s*ms')


def run_network_test(test_config=None, progress_file=None, simulation_seconds=10):
    config = normalize_test_config(test_config)
    progress_target = progress_file or RUNTIME_PROGRESS_FILE
    link_settings = get_mininet_link_settings(config)
    configured_metadata = build_result_metadata(config)

    os.system('killall -9 iperf3 2>/dev/null')
    os.system('killall -9 tshark 2>/dev/null')
    _remove_if_exists(THROUGHPUT_RESULTS_FILE)
    _remove_if_exists(PING_RESULTS_FILE)
    _remove_if_exists(PCAP_RESULTS_FILE)
    _remove_if_exists(LIVE_METADATA_RESULTS_FILE)
    os.system('rm -f tshark.pid /tmp/network_capture.pcap 2>/dev/null')

    _write_progress_update(
        progress_target,
        status='starting',
        stage='topology',
        message='Booting the virtual topology and preparing the selected routes.',
        metadata=configured_metadata,
        simulation_seconds=simulation_seconds,
        elapsed_seconds=0.0,
        progress_ratio=0.0,
        throughput=_empty_throughput_state(),
        delay=_empty_delay_state()
    )

    net = Mininet(controller=Controller, link=TCLink)

    info('*** Adding controller\n')
    net.addController('c0')

    info('*** Adding switches\n')
    s1 = net.addSwitch('s1')
    s2 = net.addSwitch('s2')
    s3 = net.addSwitch('s3')

    info('*** Adding clients and servers\n')
    hosts = {}
    for host in HOSTS:
        hosts[host['id']] = net.addHost(host['id'], ip=host['ip'])

    info('*** Creating links\n')
    created_links = {}
    created_links['s2_s1'] = _add_link(net, s2, s1, link_settings['s2_s1'])
    created_links['s1_s3'] = _add_link(net, s1, s3, link_settings['s1_s3'])
    created_links['c1_s2'] = _add_link(net, hosts['c1'], s2, link_settings['c1_s2'])
    created_links['c2_s2'] = _add_link(net, hosts['c2'], s2, link_settings['c2_s2'])
    created_links['c3_s2'] = _add_link(net, hosts['c3'], s2, link_settings['c3_s2'])
    created_links['srv1_s3'] = _add_link(net, hosts['srv1'], s3, link_settings['srv1_s3'])
    created_links['srv2_s3'] = _add_link(net, hosts['srv2'], s3, link_settings['srv2_s3'])

    info('*** Starting network\n')
    net.start()
    live_metadata = _write_live_metadata(config, created_links)
    _write_progress_update(
        progress_target,
        status='starting',
        stage='routing',
        message='Live route metadata is ready. Starting the throughput and delay flows.',
        metadata=live_metadata
    )

    info('*** Starting tshark packet capture on all interfaces\n')
    os.system('tshark -i any -w /tmp/network_capture.pcap -q >/dev/null 2>&1 & echo $! > tshark.pid')
    time.sleep(2)

    info('*** Starting iperf3 server on {}\n'.format(config['throughput_dst']))
    throughput_dst = hosts[config['throughput_dst']]
    throughput_dst.cmd('killall -9 iperf3 2>/dev/null')
    throughput_dst.cmd('iperf3 -s -D')
    time.sleep(2)

    throughput_src = hosts[config['throughput_src']]
    delay_src = hosts[config['delay_src']]
    delay_dst = hosts[config['delay_dst']]

    info('*** Running live traffic for {} seconds\n'.format(simulation_seconds))
    throughput_output, ping_output = _run_live_traffic(
        throughput_src,
        throughput_dst.IP(),
        delay_src,
        delay_dst.IP(),
        progress_target,
        live_metadata,
        simulation_seconds
    )
    _write_text(THROUGHPUT_RESULTS_FILE, throughput_output)
    _write_text(PING_RESULTS_FILE, ping_output)

    info('*** Stopping tshark packet capture\n')
    os.system('kill $(cat tshark.pid) && rm tshark.pid && cp /tmp/network_capture.pcap "{}" 2>/dev/null || true'.format(PCAP_RESULTS_FILE))

    _write_progress_update(
        progress_target,
        status='running',
        stage='captured',
        message='Live traffic capture finished. Finalizing the simulation output.',
        progress_ratio=1.0,
        elapsed_seconds=float(simulation_seconds)
    )

    info('*** Stopping network\n')
    net.stop()


def parse_args():
    parser = argparse.ArgumentParser(description='Run configurable Mininet throughput and delay tests.')
    parser.add_argument('--config-json')
    parser.add_argument('--progress-file')
    parser.add_argument('--simulation-seconds', type=int, default=10)
    parser.add_argument('--throughput-src', default='c1')
    parser.add_argument('--throughput-dst', default='srv1')
    parser.add_argument('--delay-src', default='c2')
    parser.add_argument('--delay-dst', default='srv2')
    return parser.parse_args()


def _remove_if_exists(path):
    if os.path.exists(path):
        os.remove(path)


def _write_text(path, contents):
    with open(path, 'w') as output_file:
        output_file.write(contents)


def _write_json(path, data):
    with open(path, 'w') as output_file:
        json.dump(data, output_file, indent=2)


def _add_link(net, node_a, node_b, link_config):
    return net.addLink(
        node_a,
        node_b,
        bw=link_config['bw'],
        delay=link_config['delay'],
        loss=link_config['loss'],
        use_htb=True
    )


def _write_live_metadata(config, created_links):
    runtime_links = {}
    for link in LINK_TEMPLATES:
        runtime_links[link['id']] = _collect_live_link_metrics(created_links[link['id']])

    live_metadata = build_live_result_metadata(config, runtime_links)
    _write_json(LIVE_METADATA_RESULTS_FILE, live_metadata)
    return live_metadata


def _collect_live_link_metrics(link):
    interface = link.intf1
    qdisc_output = interface.node.cmd('tc qdisc show dev {}'.format(interface.name))
    class_output = interface.node.cmd('tc class show dev {}'.format(interface.name))

    bandwidth_mbps = _parse_rate_mbps(class_output)
    emulation_delay_ms = _parse_delay_ms(qdisc_output)
    loss_pct = _parse_loss_pct(qdisc_output)

    if bandwidth_mbps is None:
        bandwidth_mbps = float(interface.params.get('bw', 0.0) or 0.0)

    if emulation_delay_ms is None:
        emulation_delay_ms = _parse_duration_ms(interface.params.get('delay')) or 0.0

    if loss_pct is None:
        loss_pct = float(interface.params.get('loss', 0.0) or 0.0)

    return {
        'bandwidth_mbps': round(bandwidth_mbps, 3),
        'emulation_delay_ms': round(emulation_delay_ms, 3),
        'loss_pct': round(loss_pct, 3)
    }


def _run_live_traffic(
    throughput_src,
    throughput_dst_ip,
    delay_src,
    delay_dst_ip,
    progress_file,
    metadata,
    simulation_seconds
):
    throughput_state = _empty_throughput_state()
    delay_state = _empty_delay_state()
    throughput_lines = []
    ping_lines = []

    ping_count = max(1, int(round(float(simulation_seconds) / PING_INTERVAL_SECONDS)))
    throughput_process = throughput_src.popen(
        ['iperf3', '-c', throughput_dst_ip, '-t', str(simulation_seconds), '-i', '1', '-f', 'm'],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        universal_newlines=True,
        bufsize=1
    )
    ping_process = delay_src.popen(
        ['ping', '-c', str(ping_count), '-i', str(PING_INTERVAL_SECONDS), delay_dst_ip],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        universal_newlines=True,
        bufsize=1
    )

    selector = selectors.DefaultSelector()
    selector.register(throughput_process.stdout, selectors.EVENT_READ, 'throughput')
    selector.register(ping_process.stdout, selectors.EVENT_READ, 'delay')

    start_time = time.time()
    last_progress_time = 0.0

    while selector.get_map():
        events = selector.select(timeout=PROGRESS_UPDATE_INTERVAL_SECONDS)
        for key, _ in events:
            line = key.fileobj.readline()
            if not line:
                selector.unregister(key.fileobj)
                continue

            if key.data == 'throughput':
                throughput_lines.append(line)
                _parse_live_iperf_line(line, throughput_state)
            else:
                ping_lines.append(line)
                _parse_live_ping_line(line, delay_state)

        elapsed_seconds = min(time.time() - start_time, float(simulation_seconds))
        _refresh_delay_loss(delay_state, ping_count, elapsed_seconds)

        if time.time() - last_progress_time >= PROGRESS_UPDATE_INTERVAL_SECONDS:
            _write_progress_update(
                progress_file,
                status='running',
                stage='measuring',
                message='Packets are moving across the selected links and the live values are updating in real time.',
                metadata=metadata,
                simulation_seconds=simulation_seconds,
                elapsed_seconds=round(elapsed_seconds, 3),
                progress_ratio=round(min(elapsed_seconds / float(simulation_seconds), 1.0), 3),
                throughput=_build_progress_throughput_state(throughput_state),
                delay=_build_progress_delay_state(delay_state)
            )
            last_progress_time = time.time()

    throughput_process.wait()
    ping_process.wait()

    _refresh_delay_loss(delay_state, ping_count, float(simulation_seconds))

    return ''.join(throughput_lines), ''.join(ping_lines)


def _parse_live_iperf_line(line, throughput_state):
    match = IPERF_INTERVAL_LINE_PATTERN.search(line)
    if not match:
        return

    start_sec = float(match.group(1))
    end_sec = float(match.group(2))
    transfer_mbytes = float(match.group(3))
    throughput_mbps = float(match.group(4))

    if 'sender' in line:
        throughput_state['sender_mbps'] = throughput_mbps
        throughput_state['sender_bps'] = throughput_mbps * 1000000.0
        throughput_state['sender_bytes'] = int(transfer_mbytes * 1000000.0)
        throughput_state['duration_seconds'] = end_sec - start_sec
        return

    if 'receiver' in line:
        throughput_state['receiver_mbps'] = throughput_mbps
        throughput_state['receiver_bps'] = throughput_mbps * 1000000.0
        throughput_state['receiver_bytes'] = int(transfer_mbytes * 1000000.0)
        throughput_state['duration_seconds'] = throughput_state['duration_seconds'] or (end_sec - start_sec)
        return

    throughput_state['times'].append(end_sec)
    throughput_state['throughputs'].append(throughput_mbps)
    throughput_state['interval_count'] = len(throughput_state['throughputs'])
    throughput_state['sender_mbps'] = throughput_mbps
    throughput_state['receiver_mbps'] = throughput_mbps
    throughput_state['sender_bps'] = throughput_mbps * 1000000.0
    throughput_state['receiver_bps'] = throughput_mbps * 1000000.0


def _parse_live_ping_line(line, delay_state):
    reply_match = PING_REPLY_PATTERN.search(line)
    if reply_match:
        sequence_number = int(reply_match.group(1))
        delay_value = float(reply_match.group(2))
        delay_state['times'].append(sequence_number)
        delay_state['delays'].append(delay_value)
        delay_state['received_packets'] = len(delay_state['delays'])
        delay_state['rtt_min'] = min(delay_state['delays'])
        delay_state['rtt_max'] = max(delay_state['delays'])
        delay_state['rtt_avg'] = sum(delay_state['delays']) / len(delay_state['delays'])
        delay_state['rtt_mdev'] = _population_stddev(delay_state['delays'])
        return

    if 'packet loss' in line:
        loss_match = PING_LOSS_PATTERN.search(line)
        counts_match = PING_COUNTS_PATTERN.search(line)
        if loss_match:
            delay_state['packet_loss'] = float(loss_match.group(1))
        if counts_match:
            delay_state['transmitted_packets'] = int(counts_match.group(1))
            delay_state['received_packets'] = int(counts_match.group(2))
            delay_state['lost_packets'] = delay_state['transmitted_packets'] - delay_state['received_packets']
        return

    if line.startswith('rtt min/avg/max/mdev') or line.startswith('round-trip min/avg/max/stddev'):
        rtt_match = PING_RTT_PATTERN.search(line)
        if rtt_match:
            delay_state['rtt_min'] = float(rtt_match.group(1))
            delay_state['rtt_avg'] = float(rtt_match.group(2))
            delay_state['rtt_max'] = float(rtt_match.group(3))
            delay_state['rtt_mdev'] = float(rtt_match.group(4))


def _refresh_delay_loss(delay_state, ping_count, elapsed_seconds):
    if delay_state['transmitted_packets']:
        if delay_state['lost_packets'] is None:
            delay_state['lost_packets'] = delay_state['transmitted_packets'] - delay_state['received_packets']
        if delay_state['packet_loss'] is None and delay_state['transmitted_packets'] > 0:
            delay_state['packet_loss'] = (
                float(delay_state['lost_packets']) / float(delay_state['transmitted_packets'])
            ) * 100.0
        return

    transmitted_so_far = min(
        ping_count,
        max(delay_state['received_packets'], int(math.ceil(elapsed_seconds / PING_INTERVAL_SECONDS)))
    )
    delay_state['transmitted_packets'] = transmitted_so_far
    delay_state['lost_packets'] = max(transmitted_so_far - delay_state['received_packets'], 0)
    if transmitted_so_far > 0:
        delay_state['packet_loss'] = (float(delay_state['lost_packets']) / float(transmitted_so_far)) * 100.0


def _build_progress_throughput_state(throughput_state):
    return {
        'times': list(throughput_state['times']),
        'throughputs': list(throughput_state['throughputs']),
        'sender_bps': throughput_state['sender_bps'],
        'receiver_bps': throughput_state['receiver_bps'],
        'sender_mbps': throughput_state['sender_mbps'],
        'receiver_mbps': throughput_state['receiver_mbps'],
        'sender_bytes': throughput_state['sender_bytes'],
        'receiver_bytes': throughput_state['receiver_bytes'],
        'duration_seconds': throughput_state['duration_seconds'],
        'interval_count': throughput_state['interval_count']
    }


def _build_progress_delay_state(delay_state):
    return {
        'times': list(delay_state['times']),
        'delays': list(delay_state['delays']),
        'packet_loss': delay_state['packet_loss'],
        'rtt_min': delay_state['rtt_min'],
        'rtt_avg': delay_state['rtt_avg'],
        'rtt_max': delay_state['rtt_max'],
        'rtt_mdev': delay_state['rtt_mdev'],
        'transmitted_packets': delay_state['transmitted_packets'],
        'received_packets': delay_state['received_packets'],
        'lost_packets': delay_state['lost_packets']
    }


def _empty_throughput_state():
    return {
        'times': [],
        'throughputs': [],
        'sender_bps': None,
        'receiver_bps': None,
        'sender_mbps': None,
        'receiver_mbps': None,
        'sender_bytes': None,
        'receiver_bytes': None,
        'duration_seconds': None,
        'interval_count': 0
    }


def _empty_delay_state():
    return {
        'times': [],
        'delays': [],
        'packet_loss': None,
        'rtt_min': None,
        'rtt_avg': None,
        'rtt_max': None,
        'rtt_mdev': None,
        'transmitted_packets': 0,
        'received_packets': 0,
        'lost_packets': 0
    }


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


def _parse_rate_mbps(class_output):
    match = None
    for pattern in (
        r'rate\s+([\d.]+)([KMG]?)bit',
        r'ceil\s+([\d.]+)([KMG]?)bit'
    ):
        match = re.search(pattern, class_output)
        if match:
            break

    if not match:
        return None

    value = float(match.group(1))
    unit = match.group(2)
    factor = {
        '': 1.0 / 1000000.0,
        'K': 1.0 / 1000.0,
        'M': 1.0,
        'G': 1000.0
    }[unit]
    return value * factor


def _parse_delay_ms(qdisc_output):
    match = re.search(r'delay\s+([\d.]+)(us|ms|s)', qdisc_output)
    if not match:
        return None
    return _duration_to_ms(float(match.group(1)), match.group(2))


def _parse_loss_pct(qdisc_output):
    match = re.search(r'loss\s+([\d.]+)%', qdisc_output)
    if not match:
        return None
    return float(match.group(1))


def _parse_duration_ms(value):
    if not value:
        return None
    match = re.match(r'^\s*([\d.]+)(us|ms|s)\s*$', str(value))
    if not match:
        return None
    return _duration_to_ms(float(match.group(1)), match.group(2))


def _duration_to_ms(value, unit):
    if unit == 'us':
        return value / 1000.0
    if unit == 'ms':
        return value
    if unit == 's':
        return value * 1000.0
    return value


def _population_stddev(values):
    if len(values) < 2:
        return 0.0
    mean_value = sum(values) / float(len(values))
    variance = sum((value - mean_value) ** 2 for value in values) / float(len(values))
    return math.sqrt(variance)


if __name__ == '__main__':
    setLogLevel('info')
    args = parse_args()
    if args.config_json:
        run_network_test(
            json.loads(args.config_json),
            progress_file=args.progress_file,
            simulation_seconds=args.simulation_seconds
        )
    else:
        run_network_test(
            {
                'throughput_src': args.throughput_src,
                'throughput_dst': args.throughput_dst,
                'delay_src': args.delay_src,
                'delay_dst': args.delay_dst
            },
            progress_file=args.progress_file,
            simulation_seconds=args.simulation_seconds
        )
