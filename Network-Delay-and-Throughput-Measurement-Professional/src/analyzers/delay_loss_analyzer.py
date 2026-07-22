import re
import os

def analyze_delay_loss(ping_file="ping_results.txt"):
    if not os.path.exists(ping_file):
        print("Error: {} not found.".format(ping_file))
        return None

    try:
        with open(ping_file, 'r') as f:
            lines = f.readlines()

        packet_loss = None
        rtt_min, rtt_avg, rtt_max, rtt_mdev = None, None, None, None
        transmitted_packets = None
        received_packets = None
        lost_packets = None
        
        times = []
        delays = []
        
        time_counter = 1

        for line in lines:
            # Match individual ping replies to get delay over time
            # 64 bytes from 10.0.0.2: icmp_seq=1 ttl=64 time=20.5 ms
            reply_match = re.search(r'time=([\d.]+)\s*ms', line)
            if reply_match:
                delays.append(float(reply_match.group(1)))
                times.append(time_counter)
                time_counter += 1

            # Match packet loss line
            # 20 packets transmitted, 20 received, 0% packet loss, time 19031ms
            if "packet loss" in line:
                loss_match = re.search(r'(\d+)%\s*packet loss', line)
                if loss_match:
                    packet_loss = float(loss_match.group(1))
                counts_match = re.search(
                    r'(\d+)\s+packets transmitted,\s+(\d+)\s+(?:packets )?received',
                    line
                )
                if counts_match:
                    transmitted_packets = int(counts_match.group(1))
                    received_packets = int(counts_match.group(2))
                    lost_packets = transmitted_packets - received_packets

            # Match RTT line
            # rtt min/avg/max/mdev = 20.123/20.501/21.002/0.250 ms
            if line.startswith("rtt min/avg/max/mdev") or line.startswith("round-trip min/avg/max/stddev"):
                rtt_match = re.search(r'= ([\d.]+)/([\d.]+)/([\d.]+)/([\d.]+)\s*ms', line)
                if rtt_match:
                    rtt_min = float(rtt_match.group(1))
                    rtt_avg = float(rtt_match.group(2))
                    rtt_max = float(rtt_match.group(3))
                    rtt_mdev = float(rtt_match.group(4))

        print("=== Delay & Packet Loss Analysis ===")
        print("Packet Loss: {}%".format(packet_loss))
        if rtt_avg is not None:
            print("Min Delay: {} ms".format(rtt_min))
            print("Avg Delay: {} ms".format(rtt_avg))
            print("Max Delay: {} ms".format(rtt_max))
        
        return {
            'packet_loss': packet_loss,
            'rtt_min': rtt_min,
            'rtt_avg': rtt_avg,
            'rtt_max': rtt_max,
            'rtt_mdev': rtt_mdev,
            'transmitted_packets': transmitted_packets,
            'received_packets': received_packets,
            'lost_packets': lost_packets,
            'times': times,
            'delays': delays
        }
    except Exception as e:
        print("Error analyzing delay/loss: {}".format(e))
        return None

if __name__ == "__main__":
    analyze_delay_loss()
