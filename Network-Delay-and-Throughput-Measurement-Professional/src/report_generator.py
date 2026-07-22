import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

def generate_graphs(tp_data, dl_data, metadata=None):
    throughput_title = 'Network Throughput over Time'
    delay_title = 'Network Delay over Time'

    if metadata:
        throughput_title = 'Network Throughput: {}'.format(metadata['throughput_path']['label'])
        delay_title = 'Network Delay: {}'.format(metadata['delay_path']['label'])

    if tp_data and tp_data.get('times') and tp_data.get('throughputs'):
        plt.figure(figsize=(10, 5))
        plt.plot(tp_data['times'], tp_data['throughputs'], marker='o', linestyle='-', color='b')
        plt.title(throughput_title)
        plt.xlabel('Time (seconds)')
        plt.ylabel('Throughput (Mbps)')
        plt.grid(True)
        plt.savefig('throughput_graph.png')
        plt.close()
        print("Generated throughput_graph.png")
        
    if dl_data and dl_data.get('times') and dl_data.get('delays'):
        plt.figure(figsize=(10, 5))
        plt.plot(dl_data['times'], dl_data['delays'], marker='x', linestyle='--', color='r')
        plt.title(delay_title)
        plt.xlabel('Ping Sequence')
        plt.ylabel('Delay (ms)')
        plt.grid(True)
        plt.savefig('delay_graph.png')
        plt.close()
        print("Generated delay_graph.png")

    if tp_data and dl_data and metadata:
        _generate_comparison_graph(tp_data, dl_data, metadata)


def _generate_comparison_graph(tp_data, dl_data, metadata):
    """Simple 2-panel comparison: calculated vs actual for throughput and delay."""
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    throughput_reference = metadata['throughput_path']['metrics']['bottleneck_bandwidth_mbps']
    delay_reference = metadata['delay_path']['metrics']['estimated_rtt_ms']

    # Left panel: Throughput — measured line vs calculated bottleneck
    if tp_data.get('times') and tp_data.get('throughputs'):
        axes[0].plot(tp_data['times'], tp_data['throughputs'], marker='o', color='#0ea5e9', label='Measured (iperf3)')
    axes[0].axhline(throughput_reference, color='#f97316', linestyle='--', linewidth=2, label='Calculated Bottleneck')
    axes[0].set_title('Throughput: Calculated vs Measured')
    axes[0].set_xlabel('Time (seconds)')
    axes[0].set_ylabel('Throughput (Mbps)')
    axes[0].grid(True, alpha=0.3)
    axes[0].legend()

    # Right panel: Delay — measured line vs calculated RTT
    if dl_data.get('times') and dl_data.get('delays'):
        axes[1].plot(dl_data['times'], dl_data['delays'], marker='x', color='#34d399', label='Measured RTT (ping)')
    axes[1].axhline(delay_reference, color='#f97316', linestyle='--', linewidth=2, label='Calculated RTT')
    axes[1].set_title('Delay: Calculated vs Measured')
    axes[1].set_xlabel('Ping Sequence')
    axes[1].set_ylabel('Delay (ms)')
    axes[1].grid(True, alpha=0.3)
    axes[1].legend()

    fig.tight_layout()
    fig.savefig('comparison_graph.png')
    plt.close(fig)
    print("Generated comparison_graph.png")

if __name__ == "__main__":
    # Test generation with dummy data
    generate_graphs(
        {'times': [1,2,3,4,5], 'throughputs': [90, 91, 89, 92, 90]},
        {'times': [1,2,3,4,5], 'delays': [20.1, 20.2, 20.5, 20.1, 20.3]}
    )
