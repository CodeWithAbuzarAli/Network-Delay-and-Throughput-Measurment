import copy
import heapq

HOSTS = [
    {'id': 'c1', 'label': 'Client 1', 'ip': '10.0.0.1', 'role': 'client'},
    {'id': 'c2', 'label': 'Client 2', 'ip': '10.0.0.2', 'role': 'client'},
    {'id': 'c3', 'label': 'Client 3', 'ip': '10.0.0.3', 'role': 'client'},
    {'id': 'srv1', 'label': 'Server 1', 'ip': '10.0.0.10', 'role': 'server'},
    {'id': 'srv2', 'label': 'Server 2', 'ip': '10.0.0.11', 'role': 'server'}
]

SWITCHES = [
    {'id': 's1', 'label': 'Core Switch', 'role': 'switch'},
    {'id': 's2', 'label': 'Client Edge Switch', 'role': 'switch'},
    {'id': 's3', 'label': 'Server Edge Switch', 'role': 'switch'}
]

HOST_DETAILS = dict((host['id'], host) for host in HOSTS)
SWITCH_DETAILS = dict((switch['id'], switch) for switch in SWITCHES)
NODE_DETAILS = dict(HOST_DETAILS, **SWITCH_DETAILS)

LINK_TEMPLATES = [
    {
        'id': 'c1_s2',
        'label': 'Client 1 <-> Client Edge',
        'group': 'Access',
        'endpoints': ('c1', 's2')
    },
    {
        'id': 'c2_s2',
        'label': 'Client 2 <-> Client Edge',
        'group': 'Access',
        'endpoints': ('c2', 's2')
    },
    {
        'id': 'c3_s2',
        'label': 'Client 3 <-> Client Edge',
        'group': 'Access',
        'endpoints': ('c3', 's2')
    },
    {
        'id': 's2_s1',
        'label': 'Client Edge <-> Core',
        'group': 'Backbone',
        'endpoints': ('s2', 's1')
    },
    {
        'id': 's1_s3',
        'label': 'Core <-> Server Edge',
        'group': 'Backbone',
        'endpoints': ('s1', 's3')
    },
    {
        'id': 'srv1_s3',
        'label': 'Server 1 <-> Server Edge',
        'group': 'Server',
        'endpoints': ('srv1', 's3')
    },
    {
        'id': 'srv2_s3',
        'label': 'Server 2 <-> Server Edge',
        'group': 'Server',
        'endpoints': ('srv2', 's3')
    }
]

LINK_TEMPLATE_BY_ID = dict((link['id'], link) for link in LINK_TEMPLATES)

DEFAULT_TEST_CONFIG = {
    'throughput_src': 'c1',
    'throughput_dst': 'srv1',
    'delay_src': 'c2',
    'delay_dst': 'srv2',
    'packet_size_bytes': 1500,
    'propagation_speed_km_per_s': 200000.0,
    'links': {
        'c1_s2': {
            'bandwidth_mbps': 100.0,
            'distance_km': 800.0,
            'processing_ms': 0.5,
            'queueing_ms': 0.5,
            'loss_pct': 5.0
        },
        'c2_s2': {
            'bandwidth_mbps': 100.0,
            'distance_km': 800.0,
            'processing_ms': 0.5,
            'queueing_ms': 0.5,
            'loss_pct': 5.0
        },
        'c3_s2': {
            'bandwidth_mbps': 100.0,
            'distance_km': 800.0,
            'processing_ms': 0.5,
            'queueing_ms': 0.5,
            'loss_pct': 5.0
        },
        's2_s1': {
            'bandwidth_mbps': 1000.0,
            'distance_km': 100.0,
            'processing_ms': 0.25,
            'queueing_ms': 0.25,
            'loss_pct': 0.0
        },
        's1_s3': {
            'bandwidth_mbps': 1000.0,
            'distance_km': 100.0,
            'processing_ms': 0.25,
            'queueing_ms': 0.25,
            'loss_pct': 0.0
        },
        'srv1_s3': {
            'bandwidth_mbps': 1000.0,
            'distance_km': 300.0,
            'processing_ms': 0.25,
            'queueing_ms': 0.25,
            'loss_pct': 0.0
        },
        'srv2_s3': {
            'bandwidth_mbps': 1000.0,
            'distance_km': 300.0,
            'processing_ms': 0.25,
            'queueing_ms': 0.25,
            'loss_pct': 0.0
        }
    }
}

PATH_CONFIG_KEYS = (
    'throughput_src',
    'throughput_dst',
    'delay_src',
    'delay_dst'
)

LINK_NUMERIC_FIELDS = (
    'bandwidth_mbps',
    'distance_km',
    'processing_ms',
    'queueing_ms',
    'loss_pct'
)


def get_default_test_config():
    return copy.deepcopy(DEFAULT_TEST_CONFIG)


def get_host_options():
    options = []
    for host in HOSTS:
        options.append({
            'id': host['id'],
            'label': host['label'],
            'ip': host['ip'],
            'role': host['role']
        })
    return options


def get_link_catalog():
    catalog = []
    for link in LINK_TEMPLATES:
        catalog.append({
            'id': link['id'],
            'label': link['label'],
            'group': link['group'],
            'endpoints': list(link['endpoints'])
        })
    return catalog


def get_link_profiles(config=None):
    normalized = normalize_test_config(config)
    profiles = []
    for link in LINK_TEMPLATES:
        profiles.append(_build_link_profile(link['id'], normalized))
    return profiles


def describe_host(host_id):
    host = HOST_DETAILS[host_id]
    return '{} ({})'.format(host['label'], host['id'])


def describe_node(node_id):
    node = NODE_DETAILS[node_id]
    return '{} ({})'.format(node['label'], node['id'])


def describe_path(source_id, destination_id):
    return '{} -> {}'.format(describe_host(source_id), describe_host(destination_id))


def normalize_test_config(test_config=None):
    config = get_default_test_config()

    if test_config:
        if not hasattr(test_config, 'get'):
            raise ValueError('Test configuration must be sent as a JSON object.')

        for key in PATH_CONFIG_KEYS:
            value = test_config.get(key)
            if value:
                config[key] = str(value)

        packet_size = test_config.get('packet_size_bytes')
        if packet_size not in (None, ''):
            config['packet_size_bytes'] = _coerce_int(packet_size, 'Packet size')

        propagation_speed = test_config.get('propagation_speed_km_per_s')
        if propagation_speed not in (None, ''):
            config['propagation_speed_km_per_s'] = _coerce_float(
                propagation_speed,
                'Propagation speed'
            )

        links = test_config.get('links')
        if links not in (None, ''):
            if not hasattr(links, 'items'):
                raise ValueError('Link settings must be sent as a JSON object.')

            for link_id, overrides in links.items():
                if link_id not in LINK_TEMPLATE_BY_ID:
                    raise ValueError('Unknown link "{}".'.format(link_id))

                if overrides in (None, ''):
                    continue

                if not hasattr(overrides, 'get'):
                    raise ValueError(
                        'Settings for link "{}" must be sent as a JSON object.'.format(link_id)
                    )

                for field in LINK_NUMERIC_FIELDS:
                    value = overrides.get(field)
                    if value in (None, ''):
                        continue
                    config['links'][link_id][field] = _coerce_float(
                        value,
                        '{} for {}'.format(field.replace('_', ' '), link_id)
                    )

    _validate_test_config(config)
    return config


def build_result_metadata(config):
    normalized = normalize_test_config(config)
    return _build_metadata_from_link_profiles(
        normalized,
        dict((link['id'], _build_link_profile(link['id'], normalized)) for link in LINK_TEMPLATES),
        calculation_mode='configured'
    )


def build_live_result_metadata(config, runtime_links):
    normalized = normalize_test_config(config)
    if not hasattr(runtime_links, 'items'):
        raise ValueError('Runtime link metrics must be sent as a JSON object.')

    link_profiles = {}
    for link in LINK_TEMPLATES:
        runtime_link = runtime_links.get(link['id'])
        if not runtime_link:
            raise ValueError('Missing runtime metrics for link "{}".'.format(link['id']))
        link_profiles[link['id']] = _build_runtime_link_profile(link['id'], normalized, runtime_link)

    return _build_metadata_from_link_profiles(
        normalized,
        link_profiles,
        calculation_mode='live'
    )


def _build_metadata_from_link_profiles(config, link_profiles_by_id, calculation_mode):
    return {
        'network_settings': {
            'packet_size_bytes': config['packet_size_bytes'],
            'propagation_speed_km_per_s': config['propagation_speed_km_per_s'],
            'calculation_mode': calculation_mode
        },
        'link_profiles': [
            copy.deepcopy(link_profiles_by_id[link['id']])
            for link in LINK_TEMPLATES
        ],
        'throughput_path': _build_path_metadata(
            config['throughput_src'],
            config['throughput_dst'],
            config,
            link_profiles_by_id
        ),
        'delay_path': _build_path_metadata(
            config['delay_src'],
            config['delay_dst'],
            config,
            link_profiles_by_id
        )
    }


def get_mininet_link_settings(config):
    normalized = normalize_test_config(config)
    settings = {}
    for link in LINK_TEMPLATES:
        profile = _build_link_profile(link['id'], normalized)
        settings[link['id']] = {
            'bw': normalized['links'][link['id']]['bandwidth_mbps'],
            'delay': '{:.3f}ms'.format(profile['emulation_delay_ms']),
            'loss': normalized['links'][link['id']]['loss_pct']
        }
    return settings


def _build_path_metadata(source_id, destination_id, config, link_profiles_by_id=None):
    node_path, link_path = _find_lowest_delay_path(source_id, destination_id, config, link_profiles_by_id)
    profiles = link_profiles_by_id or {}
    link_profiles = [
        copy.deepcopy(profiles.get(link_id) or _build_link_profile(link_id, config))
        for link_id in link_path
    ]

    total_one_way_delay_ms = sum(link['calculated_delay_ms'] for link in link_profiles)
    bottleneck_bandwidth_mbps = min(link['bandwidth_mbps'] for link in link_profiles)
    bottleneck_links = [
        link['label']
        for link in link_profiles
        if link['bandwidth_mbps'] == bottleneck_bandwidth_mbps
    ]

    success_probability = 1.0
    for link in link_profiles:
        success_probability *= (1.0 - (link['loss_pct'] / 100.0))

    node_labels = []
    for node_id in node_path:
        node_labels.append({
            'id': node_id,
            'label': describe_node(node_id)
        })

    return {
        'source': source_id,
        'destination': destination_id,
        'label': describe_path(source_id, destination_id),
        'route': ' -> '.join(describe_node(node_id) for node_id in node_path),
        'nodes': node_labels,
        'links': link_profiles,
        'metrics': {
            'hop_count': len(link_profiles),
            'bottleneck_bandwidth_mbps': round(bottleneck_bandwidth_mbps, 3),
            'one_way_delay_ms': round(total_one_way_delay_ms, 3),
            'estimated_rtt_ms': round(total_one_way_delay_ms * 2.0, 3),
            'end_to_end_loss_pct': round((1.0 - success_probability) * 100.0, 3)
        },
        'bottleneck_links': bottleneck_links
    }


def _build_link_profile(link_id, config):
    link = LINK_TEMPLATE_BY_ID[link_id]
    link_config = config['links'][link_id]

    transmission_delay_ms = (
        (config['packet_size_bytes'] * 8.0) /
        (link_config['bandwidth_mbps'] * 1000000.0)
    ) * 1000.0
    propagation_delay_ms = (
        link_config['distance_km'] / config['propagation_speed_km_per_s']
    ) * 1000.0
    emulation_delay_ms = (
        propagation_delay_ms +
        link_config['processing_ms'] +
        link_config['queueing_ms']
    )
    calculated_delay_ms = transmission_delay_ms + emulation_delay_ms

    return {
        'id': link_id,
        'label': link['label'],
        'group': link['group'],
        'endpoints': [
            {
                'id': endpoint_id,
                'label': describe_node(endpoint_id)
            }
            for endpoint_id in link['endpoints']
        ],
        'bandwidth_mbps': round(link_config['bandwidth_mbps'], 3),
        'distance_km': round(link_config['distance_km'], 3),
        'processing_ms': round(link_config['processing_ms'], 3),
        'queueing_ms': round(link_config['queueing_ms'], 3),
        'loss_pct': round(link_config['loss_pct'], 3),
        'transmission_delay_ms': round(transmission_delay_ms, 3),
        'propagation_delay_ms': round(propagation_delay_ms, 3),
        'emulation_delay_ms': round(emulation_delay_ms, 3),
        'calculated_delay_ms': round(calculated_delay_ms, 3)
    }


def _build_runtime_link_profile(link_id, config, runtime_link):
    link = LINK_TEMPLATE_BY_ID[link_id]
    bandwidth_mbps = _coerce_float(
        runtime_link.get('bandwidth_mbps'),
        'Live bandwidth for {}'.format(link_id)
    )
    emulation_delay_ms = _coerce_float(
        runtime_link.get('emulation_delay_ms'),
        'Live emulation delay for {}'.format(link_id)
    )
    loss_pct = _coerce_float(
        runtime_link.get('loss_pct'),
        'Live packet loss for {}'.format(link_id)
    )

    transmission_delay_ms = (
        (config['packet_size_bytes'] * 8.0) /
        (bandwidth_mbps * 1000000.0)
    ) * 1000.0
    calculated_delay_ms = transmission_delay_ms + emulation_delay_ms

    return {
        'id': link_id,
        'label': link['label'],
        'group': link['group'],
        'endpoints': [
            {
                'id': endpoint_id,
                'label': describe_node(endpoint_id)
            }
            for endpoint_id in link['endpoints']
        ],
        'bandwidth_mbps': round(bandwidth_mbps, 3),
        'distance_km': round(config['links'][link_id]['distance_km'], 3),
        'processing_ms': round(config['links'][link_id]['processing_ms'], 3),
        'queueing_ms': round(config['links'][link_id]['queueing_ms'], 3),
        'loss_pct': round(loss_pct, 3),
        'transmission_delay_ms': round(transmission_delay_ms, 3),
        'propagation_delay_ms': round(config['links'][link_id]['distance_km'] / config['propagation_speed_km_per_s'] * 1000.0, 3),
        'emulation_delay_ms': round(emulation_delay_ms, 3),
        'calculated_delay_ms': round(calculated_delay_ms, 3),
        'live_measured': True
    }


def _find_lowest_delay_path(source_id, destination_id, config, link_profiles_by_id=None):
    adjacency = _build_graph(config, link_profiles_by_id)
    queue = [(0.0, source_id, [source_id], [])]
    best_cost = {source_id: 0.0}

    while queue:
        cost, node_id, node_path, link_path = heapq.heappop(queue)
        if node_id == destination_id:
            return node_path, link_path

        if cost > best_cost.get(node_id, float('inf')):
            continue

        for neighbor_id, link_id in adjacency[node_id]:
            if link_profiles_by_id and link_id in link_profiles_by_id:
                link_cost = link_profiles_by_id[link_id]['calculated_delay_ms']
            else:
                link_cost = _build_link_profile(link_id, config)['calculated_delay_ms']
            next_cost = cost + link_cost
            if next_cost >= best_cost.get(neighbor_id, float('inf')):
                continue

            best_cost[neighbor_id] = next_cost
            heapq.heappush(
                queue,
                (next_cost, neighbor_id, node_path + [neighbor_id], link_path + [link_id])
            )

    raise ValueError(
        'No path exists between {} and {}.'.format(source_id, destination_id)
    )


def _build_graph(config, link_profiles_by_id=None):
    graph = {}
    for link in LINK_TEMPLATES:
        profile = None
        if link_profiles_by_id:
            profile = link_profiles_by_id.get(link['id'])
        if not profile:
            profile = _build_link_profile(link['id'], config)
        endpoint_a, endpoint_b = link['endpoints']
        graph.setdefault(endpoint_a, []).append((endpoint_b, profile['id']))
        graph.setdefault(endpoint_b, []).append((endpoint_a, profile['id']))
    return graph


def _validate_test_config(config):
    _validate_host(config['throughput_src'], 'Throughput source')
    _validate_host(config['throughput_dst'], 'Throughput destination')
    _validate_host(config['delay_src'], 'Delay source')
    _validate_host(config['delay_dst'], 'Delay destination')

    if config['throughput_src'] == config['throughput_dst']:
        raise ValueError('Throughput source and destination must be different hosts.')

    if config['delay_src'] == config['delay_dst']:
        raise ValueError('Delay source and destination must be different hosts.')

    if config['packet_size_bytes'] <= 0:
        raise ValueError('Packet size must be greater than 0 bytes.')

    if config['propagation_speed_km_per_s'] <= 0:
        raise ValueError('Propagation speed must be greater than 0 km/s.')

    for link_id, link_config in config['links'].items():
        if link_id not in LINK_TEMPLATE_BY_ID:
            raise ValueError('Unknown link "{}".'.format(link_id))

        if link_config['bandwidth_mbps'] <= 0:
            raise ValueError('Bandwidth for {} must be greater than 0 Mbps.'.format(link_id))

        if link_config['distance_km'] < 0:
            raise ValueError('Distance for {} cannot be negative.'.format(link_id))

        if link_config['processing_ms'] < 0:
            raise ValueError('Processing delay for {} cannot be negative.'.format(link_id))

        if link_config['queueing_ms'] < 0:
            raise ValueError('Queueing delay for {} cannot be negative.'.format(link_id))

        if link_config['loss_pct'] < 0 or link_config['loss_pct'] >= 100:
            raise ValueError('Packet loss for {} must be between 0 and 100.'.format(link_id))


def _validate_host(host_id, field_name):
    if host_id not in HOST_DETAILS:
        raise ValueError(
            '{} must be one of: {}'.format(
                field_name,
                ', '.join(host['id'] for host in HOSTS)
            )
        )


def _coerce_int(value, label):
    try:
        return int(value)
    except (TypeError, ValueError):
        raise ValueError('{} must be a whole number.'.format(label))


def _coerce_float(value, label):
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError('{} must be a number.'.format(label))
