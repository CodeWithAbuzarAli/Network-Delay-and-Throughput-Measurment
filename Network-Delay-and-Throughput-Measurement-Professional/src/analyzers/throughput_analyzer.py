import json
import os
import re

INTERVAL_LINE_PATTERN = re.compile(
    r'\[\s*\d+\]\s+([\d.]+)-\s*([\d.]+)\s+sec\s+([\d.]+)\s+[KMG]?Bytes\s+([\d.]+)\s+Mbits/sec'
)


def analyze_throughput(json_file="throughput_results.txt"):
    if not os.path.exists(json_file):
        print("Error: {} not found.".format(json_file))
        return None

    try:
        with open(json_file, 'r') as f:
            raw_data = f.read().strip()

        if not raw_data:
            print("Error analyzing throughput: iperf3 output is empty.")
            return None

        try:
            data = json.loads(raw_data)
        except Exception:
            return _analyze_plaintext_output(raw_data)

        if data.get('error'):
            print("Error analyzing throughput: {}".format(data['error']))
            return None

        return _analyze_json_output(data)
    except Exception as e:
        print("Error analyzing throughput: {}".format(e))
        return None


def _analyze_json_output(data):
    # iperf3 outputs bits per second. We convert it to Mbps.
    sender_bps, receiver_bps, sender_summary, receiver_summary = _extract_summary_rates(data)

    sender_mbps = sender_bps / 1000000.0
    receiver_mbps = receiver_bps / 1000000.0

    print("=== Throughput Analysis ===")
    print("Sent Throughput: {:.2f} Mbps".format(sender_mbps))
    print("Received Throughput: {:.2f} Mbps".format(receiver_mbps))

    intervals = data['intervals']
    times = []
    throughputs = []
    for interval in intervals:
        interval_summary = interval.get('sum') or {}
        time_sec = interval_summary.get('end')
        mbps = interval_summary.get('bits_per_second')

        if time_sec is None or mbps is None:
            continue

        times.append(time_sec)
        throughputs.append(mbps / 1000000.0)

    return {
        'sender_bps': sender_bps,
        'receiver_bps': receiver_bps,
        'sender_mbps': sender_mbps,
        'receiver_mbps': receiver_mbps,
        'sender_bytes': sender_summary.get('bytes'),
        'receiver_bytes': receiver_summary.get('bytes'),
        'duration_seconds': _extract_duration_seconds(sender_summary, receiver_summary, times),
        'interval_count': len(throughputs),
        'times': times,
        'throughputs': throughputs
    }


def _analyze_plaintext_output(raw_data):
    sender_mbps = None
    receiver_mbps = None
    sender_bps = None
    receiver_bps = None
    sender_bytes = None
    receiver_bytes = None
    duration_seconds = None
    times = []
    throughputs = []

    for line in raw_data.splitlines():
        match = INTERVAL_LINE_PATTERN.search(line)
        if not match:
            continue

        start_sec = float(match.group(1))
        end_sec = float(match.group(2))
        transfer_mbytes = float(match.group(3))
        throughput_mbps = float(match.group(4))

        if 'sender' in line:
            sender_mbps = throughput_mbps
            sender_bps = throughput_mbps * 1000000.0
            sender_bytes = int(transfer_mbytes * 1000000.0)
            duration_seconds = end_sec - start_sec
        elif 'receiver' in line:
            receiver_mbps = throughput_mbps
            receiver_bps = throughput_mbps * 1000000.0
            receiver_bytes = int(transfer_mbytes * 1000000.0)
            duration_seconds = duration_seconds or (end_sec - start_sec)
        else:
            times.append(end_sec)
            throughputs.append(throughput_mbps)

    if sender_mbps is None and throughputs:
        sender_mbps = throughputs[-1]
        sender_bps = sender_mbps * 1000000.0

    if receiver_mbps is None and throughputs:
        receiver_mbps = throughputs[-1]
        receiver_bps = receiver_mbps * 1000000.0

    if sender_mbps is None or receiver_mbps is None:
        raise KeyError('iperf3 plaintext output does not contain throughput summary fields')

    print("=== Throughput Analysis ===")
    print("Sent Throughput: {:.2f} Mbps".format(sender_mbps))
    print("Received Throughput: {:.2f} Mbps".format(receiver_mbps))

    return {
        'sender_bps': sender_bps,
        'receiver_bps': receiver_bps,
        'sender_mbps': sender_mbps,
        'receiver_mbps': receiver_mbps,
        'sender_bytes': sender_bytes,
        'receiver_bytes': receiver_bytes,
        'duration_seconds': duration_seconds or (times[-1] if times else None),
        'interval_count': len(throughputs),
        'times': times,
        'throughputs': throughputs
    }


def _extract_summary_rates(data):
    end_summary = data.get('end') or {}
    sender_summary = end_summary.get('sum_sent')
    receiver_summary = end_summary.get('sum_received')

    if sender_summary and receiver_summary:
        return (
            sender_summary['bits_per_second'],
            receiver_summary['bits_per_second'],
            sender_summary,
            receiver_summary
        )

    streams = end_summary.get('streams') or []
    if streams:
        sender_stream = streams[0].get('sender') or {}
        receiver_stream = streams[0].get('receiver') or {}
        if sender_stream.get('bits_per_second') is not None and receiver_stream.get('bits_per_second') is not None:
            return (
                sender_stream['bits_per_second'],
                receiver_stream['bits_per_second'],
                sender_stream,
                receiver_stream
            )

    sum_summary = end_summary.get('sum')
    if sum_summary and sum_summary.get('bits_per_second') is not None:
        bits_per_second = sum_summary['bits_per_second']
        return bits_per_second, bits_per_second, sum_summary, sum_summary

    raise KeyError('iperf3 JSON does not contain throughput summary fields')


def _extract_duration_seconds(sender_summary, receiver_summary, times):
    for summary in (sender_summary, receiver_summary):
        seconds = summary.get('seconds')
        if seconds is not None:
            return seconds

    if times:
        return times[-1]

    return None

if __name__ == "__main__":
    analyze_throughput()
