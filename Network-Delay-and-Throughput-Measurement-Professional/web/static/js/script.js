document.addEventListener('DOMContentLoaded', () => {
    let defaultConfig = {
        throughput_src: 'c1',
        throughput_dst: 'srv1',
        delay_src: 'c2',
        delay_dst: 'srv2',
        packet_size_bytes: 1500,
        propagation_speed_km_per_s: 200000,
        links: {
            c1_s2: { bandwidth_mbps: 100, distance_km: 800, processing_ms: 0.5, queueing_ms: 0.5, loss_pct: 5 },
            c2_s2: { bandwidth_mbps: 100, distance_km: 800, processing_ms: 0.5, queueing_ms: 0.5, loss_pct: 5 },
            c3_s2: { bandwidth_mbps: 100, distance_km: 800, processing_ms: 0.5, queueing_ms: 0.5, loss_pct: 5 },
            s2_s1: { bandwidth_mbps: 1000, distance_km: 100, processing_ms: 0.25, queueing_ms: 0.25, loss_pct: 0 },
            s1_s3: { bandwidth_mbps: 1000, distance_km: 100, processing_ms: 0.25, queueing_ms: 0.25, loss_pct: 0 },
            srv1_s3: { bandwidth_mbps: 1000, distance_km: 300, processing_ms: 0.25, queueing_ms: 0.25, loss_pct: 0 },
            srv2_s3: { bandwidth_mbps: 1000, distance_km: 300, processing_ms: 0.25, queueing_ms: 0.25, loss_pct: 0 }
        }
    };

    const fallbackNodes = {
        c1: { id: 'c1', label: 'Client 1', ip: '10.0.0.1', role: 'client' },
        c2: { id: 'c2', label: 'Client 2', ip: '10.0.0.2', role: 'client' },
        c3: { id: 'c3', label: 'Client 3', ip: '10.0.0.3', role: 'client' },
        srv1: { id: 'srv1', label: 'Server 1', ip: '10.0.0.10', role: 'server' },
        srv2: { id: 'srv2', label: 'Server 2', ip: '10.0.0.11', role: 'server' },
        s1: { id: 's1', label: 'Core Switch', role: 'switch' },
        s2: { id: 's2', label: 'Client Edge Switch', role: 'switch' },
        s3: { id: 's3', label: 'Server Edge Switch', role: 'switch' }
    };

    const storageKey = 'nps-test-config';

    const runBtn = document.getElementById('run-btn');
    const spinner = document.querySelector('.spinner');
    const simulationBanner = document.getElementById('simulation-banner');
    const statusText = document.getElementById('status-text');
    const simulationStageLabel = document.getElementById('simulation-stage-label');
    const simulationTimer = document.getElementById('simulation-timer');
    const simulationProgressBar = document.getElementById('simulation-progress-bar');
    const simulationAck = document.getElementById('simulation-ack');
    const pageTitle = document.getElementById('page-title');

    const sentTp = document.getElementById('sent-tp');
    const recvTp = document.getElementById('recv-tp');
    const avgDelay = document.getElementById('avg-delay');
    const pktLoss = document.getElementById('pkt-loss');
    const sentTpMeter = document.getElementById('sent-tp-meter');
    const recvTpMeter = document.getElementById('recv-tp-meter');
    const avgDelayMeter = document.getElementById('avg-delay-meter');
    const pktLossMeter = document.getElementById('pkt-loss-meter');
    const sentTpFootnote = document.getElementById('sent-tp-footnote');
    const recvTpFootnote = document.getElementById('recv-tp-footnote');
    const avgDelayFootnote = document.getElementById('avg-delay-footnote');
    const pktLossFootnote = document.getElementById('pkt-loss-footnote');

    const calcThroughput = document.getElementById('calc-throughput');
    const calcBottleneck = document.getElementById('calc-bottleneck');
    const calcRtt = document.getElementById('calc-rtt');
    const calcLoss = document.getElementById('calc-loss');
    const calcModeBadge = document.getElementById('calc-mode-badge');
    const calcModeDescription = document.getElementById('calc-mode-description');

    const tpGraph = document.getElementById('throughput-graph');
    const delayGraph = document.getElementById('delay-graph');
    const comparisonGraph = document.getElementById('comparison-graph');
    const throughputGraphSubtitle = document.getElementById('throughput-graph-subtitle');
    const delayGraphSubtitle = document.getElementById('delay-graph-subtitle');
    const comparisonGraphSubtitle = document.getElementById('comparison-graph-subtitle');
    const throughputBreakdown = document.getElementById('throughput-breakdown');
    const delayBreakdown = document.getElementById('delay-breakdown');

    const throughputPathDisplay = document.getElementById('throughput-path-display');
    const delayPathDisplay = document.getElementById('delay-path-display');
    const throughputRouteDisplay = document.getElementById('throughput-route-display');
    const delayRouteDisplay = document.getElementById('delay-route-display');
    const calcThroughputPathDisplay = document.getElementById('calc-throughput-path-display');
    const calcDelayPathDisplay = document.getElementById('calc-delay-path-display');
    const calcThroughputRouteDisplay = document.getElementById('calc-throughput-route-display');
    const calcDelayRouteDisplay = document.getElementById('calc-delay-route-display');
    const throughputPreview = document.getElementById('throughput-preview');
    const delayPreview = document.getElementById('delay-preview');
    const previewThroughput = document.getElementById('preview-throughput');
    const previewRtt = document.getElementById('preview-rtt');
    const previewLoss = document.getElementById('preview-loss');
    const previewBottleneck = document.getElementById('preview-bottleneck');
    const throughputFlow = document.getElementById('throughput-flow');
    const delayFlow = document.getElementById('delay-flow');
    const throughputFlowLabel = document.getElementById('throughput-flow-label');
    const delayFlowLabel = document.getElementById('delay-flow-label');
    const throughputFlowMetrics = document.getElementById('throughput-flow-metrics');
    const delayFlowMetrics = document.getElementById('delay-flow-metrics');
    const throughputMeasurementDetail = document.getElementById('throughput-measurement-detail');
    const delayMeasurementDetail = document.getElementById('delay-measurement-detail');
    const simulationComparisonDetail = document.getElementById('simulation-comparison-detail');
    const settingsFeedback = document.getElementById('settings-feedback');
    const topologyLinkTableBody = document.getElementById('topology-link-table-body');
    const topologyInspectorTitle = document.getElementById('topology-inspector-title');
    const topologyInspectorBody = document.getElementById('topology-inspector-body');
    const linkEditorGrid = document.getElementById('link-editor-grid');
    const topologyThroughputMarker = document.getElementById('topology-throughput-marker');
    const topologyDelayMarker = document.getElementById('topology-delay-marker');

    const throughputSrcSelect = document.getElementById('throughput-src');
    const throughputDstSelect = document.getElementById('throughput-dst');
    const delaySrcSelect = document.getElementById('delay-src');
    const delayDstSelect = document.getElementById('delay-dst');
    const packetSizeInput = document.getElementById('packet-size');
    const propagationSpeedInput = document.getElementById('propagation-speed');
    const settingsSelects = [
        throughputSrcSelect,
        throughputDstSelect,
        delaySrcSelect,
        delayDstSelect
    ];

    const navLinks = document.querySelectorAll('.nav-links a');
    const views = document.querySelectorAll('.view-section');
    const routeModeButtons = document.querySelectorAll('.route-mode-btn');
    const topologyLinkEls = document.querySelectorAll('[data-link-id]');
    const topologyNodeEls = document.querySelectorAll('[data-node-id]');

    let hostLookup = buildHostLookup(Object.values(fallbackNodes).filter(node => node.role !== 'switch'));
    let previewTimer = null;
    let latestPreviewRequest = 0;
    let linkLabels = {};
    let currentMetadata = null;
    let currentSimulationData = null;

    let currentLinkProfiles = {};
    let topologyRouteMode = 'both';
    let selectedInspector = null;
    let currentSimulationJobId = null;
    let currentSimulationSeconds = 10;
    let activePollingToken = 0;
    const blankPixel = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

    function buildHostLookup(hosts) {
        const lookup = {};
        hosts.forEach(host => {
            lookup[host.id] = host;
        });
        return lookup;
    }

    function cloneConfig(config) {
        return JSON.parse(JSON.stringify(config));
    }

    function mergeConfig(baseConfig, overrideConfig) {
        const merged = cloneConfig(baseConfig);
        if (!overrideConfig || typeof overrideConfig !== 'object') {
            return merged;
        }

        Object.keys(overrideConfig).forEach(key => {
            if (key === 'links' && overrideConfig.links && typeof overrideConfig.links === 'object') {
                Object.keys(overrideConfig.links).forEach(linkId => {
                    merged.links[linkId] = Object.assign(
                        {},
                        merged.links[linkId] || {},
                        overrideConfig.links[linkId]
                    );
                });
                return;
            }

            merged[key] = overrideConfig[key];
        });

        return merged;
    }

    function formatNumber(value, digits = 2) {
        const number = Number(value);
        if (!Number.isFinite(number)) {
            return '--';
        }

        return number.toFixed(digits).replace(/\.?0+$/, '');
    }

    function formatLargeNumber(value) {
        const number = Number(value);
        if (!Number.isFinite(number)) {
            return '--';
        }

        return Math.round(number).toLocaleString();
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getNodeDetails(nodeId) {
        if (hostLookup[nodeId]) {
            return hostLookup[nodeId];
        }
        return fallbackNodes[nodeId] || { id: nodeId, label: nodeId, role: 'node' };
    }

    function getNodeLabel(nodeId) {
        const node = getNodeDetails(nodeId);
        return `${node.label} (${nodeId})`;
    }

    function formatPath(sourceId, destinationId) {
        return `${getNodeLabel(sourceId)} -> ${getNodeLabel(destinationId)}`;
    }

    function capitalizeWord(value) {
        if (!value) {
            return 'Ready';
        }
        return value.charAt(0).toUpperCase() + value.slice(1);
    }

    function formatBannerTimer(elapsedSeconds, simulationSeconds) {
        const elapsed = Number.isFinite(Number(elapsedSeconds)) ? Number(elapsedSeconds) : 0;
        const total = Number.isFinite(Number(simulationSeconds)) ? Number(simulationSeconds) : currentSimulationSeconds;
        return `${formatNumber(elapsed, 1)} / ${formatNumber(total, 1)} s`;
    }

    function escapeSvg(value) {
        return escapeHtml(value);
    }

    function setSimulationBanner({
        state = 'idle',
        stage = 'Ready',
        message = 'Start a run to watch the live route, measured values, and statistical comparison update in real time.',
        elapsedSeconds = 0,
        simulationSeconds = currentSimulationSeconds,
        progressRatio = 0,
        acknowledgement = '',
        isError = false
    } = {}) {
        simulationBanner.dataset.state = isError ? 'error' : state;
        simulationStageLabel.textContent = isError ? 'Error' : capitalizeWord(stage);
        simulationTimer.textContent = formatBannerTimer(elapsedSeconds, simulationSeconds);
        statusText.textContent = message;
        simulationProgressBar.style.width = `${Math.max(0, Math.min(100, (Number(progressRatio) || 0) * 100))}%`;

        if (acknowledgement) {
            simulationAck.textContent = acknowledgement;
            simulationAck.classList.remove('hidden');
        } else {
            simulationAck.textContent = '';
            simulationAck.classList.add('hidden');
        }
    }

    function buildLineChartSvg({
        title,
        subtitle,
        xValues,
        yValues,
        xLabel,
        yLabel,
        accent,
        referenceValue,
        referenceLabel
    }) {
        const width = 720;
        const height = 360;
        const margin = { top: 56, right: 34, bottom: 48, left: 58 };
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const xs = Array.isArray(xValues) ? xValues.filter(value => Number.isFinite(Number(value))).map(Number) : [];
        const ys = Array.isArray(yValues) ? yValues.filter(value => Number.isFinite(Number(value))).map(Number) : [];

        const values = ys.slice();
        if (Number.isFinite(Number(referenceValue))) {
            values.push(Number(referenceValue));
        }

        if (!xs.length || !ys.length || xs.length !== ys.length) {
            return `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeSvg(title)}">
                    <rect width="${width}" height="${height}" rx="18" fill="#07111f" />
                    <text x="36" y="42" fill="#f8fafc" font-size="22" font-family="Inter, sans-serif" font-weight="700">${escapeSvg(title)}</text>
                    <text x="36" y="74" fill="#94a3b8" font-size="14" font-family="Inter, sans-serif">${escapeSvg(subtitle)}</text>
                    <rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" rx="18" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
                    <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="Inter, sans-serif">
                        Waiting for live samples
                    </text>
                </svg>
            `;
        }

        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const rawMinY = Math.min(...values);
        const rawMaxY = Math.max(...values);
        const yPadding = Math.max((rawMaxY - rawMinY) * 0.14, 0.5);
        const minY = Math.max(0, rawMinY - yPadding);
        const maxY = rawMaxY + yPadding;

        const scaleX = value => {
            if (maxX === minX) {
                return margin.left + plotWidth / 2;
            }
            return margin.left + (((value - minX) / (maxX - minX)) * plotWidth);
        };
        const scaleY = value => {
            if (maxY === minY) {
                return margin.top + plotHeight / 2;
            }
            return margin.top + plotHeight - (((value - minY) / (maxY - minY)) * plotHeight);
        };

        const points = xs.map((xValue, index) => `${scaleX(xValue)},${scaleY(ys[index])}`).join(' ');
        const pointDots = xs.map((xValue, index) => `
            <circle cx="${scaleX(xValue)}" cy="${scaleY(ys[index])}" r="4.2" fill="${accent}" stroke="#07111f" stroke-width="2" />
        `).join('');

        const ticks = [0, 0.25, 0.5, 0.75, 1].map(step => {
            const tickYValue = maxY - ((maxY - minY) * step);
            const tickY = scaleY(tickYValue);
            return `
                <line x1="${margin.left}" y1="${tickY}" x2="${width - margin.right}" y2="${tickY}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 8" />
                <text x="${margin.left - 10}" y="${tickY + 5}" text-anchor="end" fill="#94a3b8" font-size="12" font-family="Inter, sans-serif">${formatNumber(tickYValue, 2)}</text>
            `;
        }).join('');

        const lastX = xs[xs.length - 1];
        const lastY = ys[ys.length - 1];
        const referenceLine = Number.isFinite(Number(referenceValue))
            ? `
                <line x1="${margin.left}" y1="${scaleY(Number(referenceValue))}" x2="${width - margin.right}" y2="${scaleY(Number(referenceValue))}" stroke="#f97316" stroke-width="2" stroke-dasharray="10 8" />
                <text x="${width - margin.right}" y="${scaleY(Number(referenceValue)) - 8}" text-anchor="end" fill="#fdba74" font-size="12" font-family="Inter, sans-serif">${escapeSvg(referenceLabel || 'Reference')}: ${formatNumber(referenceValue, 2)}</text>
            `
            : '';

        return `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeSvg(title)}">
                <rect width="${width}" height="${height}" rx="18" fill="#07111f" />
                <text x="36" y="42" fill="#f8fafc" font-size="22" font-family="Inter, sans-serif" font-weight="700">${escapeSvg(title)}</text>
                <text x="36" y="74" fill="#94a3b8" font-size="14" font-family="Inter, sans-serif">${escapeSvg(subtitle)}</text>
                <rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" rx="18" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
                ${ticks}
                ${referenceLine}
                <polyline fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
                ${pointDots}
                <circle cx="${scaleX(lastX)}" cy="${scaleY(lastY)}" r="7.5" fill="rgba(255,255,255,0.08)" stroke="${accent}" stroke-width="2" />
                <text x="${scaleX(lastX)}" y="${scaleY(lastY) - 14}" text-anchor="middle" fill="#f8fafc" font-size="12" font-family="Inter, sans-serif">${formatNumber(lastY, 2)}</text>
                <text x="${width / 2}" y="${height - 12}" text-anchor="middle" fill="#94a3b8" font-size="13" font-family="Inter, sans-serif">${escapeSvg(xLabel)}</text>
                <text x="18" y="${height / 2}" text-anchor="middle" fill="#94a3b8" font-size="13" font-family="Inter, sans-serif" transform="rotate(-90 18 ${height / 2})">${escapeSvg(yLabel)}</text>
            </svg>
        `;
    }

    function setGraphFromSvg(imageEl, svgMarkup) {
        imageEl.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
        imageEl.style.opacity = '1';
    }

    function setGraphPlaceholder(imageEl, title, subtitle, accent = '#38bdf8') {
        setGraphFromSvg(imageEl, buildLineChartSvg({
            title,
            subtitle,
            xValues: [],
            yValues: [],
            xLabel: 'Time',
            yLabel: 'Value',
            accent
        }));
    }

    async function readApiPayload(response, fallbackMessage) {
        const rawText = await response.text();
        const trimmed = rawText.trim();
        const contentType = response.headers.get('content-type') || '';
        const looksLikeJson = contentType.includes('application/json')
            || trimmed.startsWith('{')
            || trimmed.startsWith('[');

        if (!looksLikeJson) {
            const htmlMessage = trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html');
            return {
                isJson: false,
                rawText,
                payload: null,
                errorMessage: htmlMessage
                    ? 'The browser received an HTML page instead of the simulation API response. Restart the Flask server so it loads the new routes, then run the simulation again.'
                    : (fallbackMessage || 'The server returned a non-JSON response.')
            };
        }

        try {
            return {
                isJson: true,
                rawText,
                payload: JSON.parse(rawText),
                errorMessage: ''
            };
        } catch (error) {
            return {
                isJson: false,
                rawText,
                payload: null,
                errorMessage: fallbackMessage || 'The server returned malformed JSON.'
            };
        }
    }

    function getSelectedConfig() {
        const config = {
            throughput_src: throughputSrcSelect.value,
            throughput_dst: throughputDstSelect.value,
            delay_src: delaySrcSelect.value,
            delay_dst: delayDstSelect.value,
            packet_size_bytes: packetSizeInput.value,
            propagation_speed_km_per_s: propagationSpeedInput.value,
            links: {}
        };

        linkEditorGrid.querySelectorAll('[data-link-id]').forEach(field => {
            const linkId = field.dataset.linkId;
            const metric = field.dataset.field;
            if (!config.links[linkId]) {
                config.links[linkId] = {};
            }
            config.links[linkId][metric] = field.value;
        });

        return config;
    }

    function validateConfig(config) {
        if (config.throughput_src === config.throughput_dst) {
            return 'Throughput source and destination must be different hosts.';
        }

        if (config.delay_src === config.delay_dst) {
            return 'Delay source and destination must be different hosts.';
        }

        if (Number(config.packet_size_bytes) <= 0) {
            return 'Packet size must be greater than 0 bytes.';
        }

        if (Number(config.propagation_speed_km_per_s) <= 0) {
            return 'Propagation speed must be greater than 0 km/s.';
        }

        const linkEntries = Object.entries(config.links || {});
        for (const [linkId, linkConfig] of linkEntries) {
            if (Number(linkConfig.bandwidth_mbps) <= 0) {
                return `Bandwidth for ${linkLabels[linkId] || linkId} must be greater than 0 Mbps.`;
            }

            if (Number(linkConfig.distance_km) < 0) {
                return `Distance for ${linkLabels[linkId] || linkId} cannot be negative.`;
            }

            if (Number(linkConfig.processing_ms) < 0 || Number(linkConfig.queueing_ms) < 0) {
                return `Processing and queueing delay for ${linkLabels[linkId] || linkId} cannot be negative.`;
            }

            const loss = Number(linkConfig.loss_pct);
            if (loss < 0 || loss >= 100) {
                return `Packet loss for ${linkLabels[linkId] || linkId} must be between 0 and 100.`;
            }
        }

        return '';
    }

    function saveConfig(config) {
        try {
            localStorage.setItem(storageKey, JSON.stringify(config));
        } catch (error) {
            console.warn('Unable to save settings locally.', error);
        }
    }

    function loadStoredConfig() {
        try {
            const raw = localStorage.getItem(storageKey);
            if (!raw) {
                return null;
            }

            return JSON.parse(raw);
        } catch (error) {
            console.warn('Unable to load saved settings.', error);
            return null;
        }
    }

    function showSettingsFeedback(message, isError) {
        settingsFeedback.textContent = message;
        settingsFeedback.classList.toggle('error', Boolean(isError));
    }

    function populateHostSelects(hosts) {
        hostLookup = buildHostLookup(hosts);
        settingsSelects.forEach(select => {
            const currentValue = select.value || defaultConfig[select.name];
            select.innerHTML = '';

            hosts.forEach(host => {
                const option = document.createElement('option');
                option.value = host.id;
                option.textContent = `${host.label} (${host.id})`;
                select.appendChild(option);
            });

            if (hostLookup[currentValue]) {
                select.value = currentValue;
            } else if (hostLookup[defaultConfig[select.name]]) {
                select.value = defaultConfig[select.name];
            }
        });
    }

    function renderLinkEditors(config, linkProfiles) {
        const profiles = linkProfiles && linkProfiles.length
            ? linkProfiles
            : Object.keys(config.links).map(linkId => ({
                id: linkId,
                label: linkLabels[linkId] || linkId,
                group: 'Link'
            }));

        linkEditorGrid.innerHTML = profiles.map(profile => {
            const linkConfig = config.links[profile.id] || {};
            linkLabels[profile.id] = profile.label;

            return `
                <article class="link-editor-card">
                    <div class="link-editor-header">
                        <span class="card-eyebrow">${escapeHtml(profile.group)}</span>
                        <h3>${escapeHtml(profile.label)}</h3>
                    </div>
                    <div class="link-editor-fields">
                        <label class="settings-field">
                            <span>Bandwidth (Mbps)</span>
                            <input type="number" min="0.001" step="0.1" data-link-id="${escapeHtml(profile.id)}" data-field="bandwidth_mbps" value="${escapeHtml(linkConfig.bandwidth_mbps ?? '')}">
                        </label>
                        <label class="settings-field">
                            <span>Distance (km)</span>
                            <input type="number" min="0" step="1" data-link-id="${escapeHtml(profile.id)}" data-field="distance_km" value="${escapeHtml(linkConfig.distance_km ?? '')}">
                        </label>
                        <label class="settings-field">
                            <span>Processing (ms)</span>
                            <input type="number" min="0" step="0.01" data-link-id="${escapeHtml(profile.id)}" data-field="processing_ms" value="${escapeHtml(linkConfig.processing_ms ?? '')}">
                        </label>
                        <label class="settings-field">
                            <span>Queueing (ms)</span>
                            <input type="number" min="0" step="0.01" data-link-id="${escapeHtml(profile.id)}" data-field="queueing_ms" value="${escapeHtml(linkConfig.queueing_ms ?? '')}">
                        </label>
                        <label class="settings-field">
                            <span>Packet Loss (%)</span>
                            <input type="number" min="0" max="99.999" step="0.1" data-link-id="${escapeHtml(profile.id)}" data-field="loss_pct" value="${escapeHtml(linkConfig.loss_pct ?? '')}">
                        </label>
                    </div>
                </article>
            `;
        }).join('');
    }

    function applyConfig(config) {
        const merged = mergeConfig(defaultConfig, config);

        settingsSelects.forEach(select => {
            const nextValue = merged[select.name];
            if (nextValue && hostLookup[nextValue]) {
                select.value = nextValue;
            }
        });

        packetSizeInput.value = merged.packet_size_bytes;
        propagationSpeedInput.value = merged.propagation_speed_km_per_s;
        renderLinkEditors(merged);
        updatePathDisplay(getSelectedConfig());
    }

    function updatePathDisplay(config) {
        const throughputLabel = formatPath(config.throughput_src, config.throughput_dst);
        const delayLabel = formatPath(config.delay_src, config.delay_dst);

        throughputPreview.textContent = throughputLabel;
        delayPreview.textContent = delayLabel;
        throughputPathDisplay.textContent = throughputLabel;
        delayPathDisplay.textContent = delayLabel;
        calcThroughputPathDisplay.textContent = throughputLabel;
        calcDelayPathDisplay.textContent = delayLabel;
        throughputGraphSubtitle.textContent = `Path: ${throughputLabel}`;
        delayGraphSubtitle.textContent = `Path: ${delayLabel}`;
        throughputFlowLabel.textContent = throughputLabel;
        delayFlowLabel.textContent = delayLabel;

        const validationError = validateConfig(config);
        if (validationError) {
            showSettingsFeedback(validationError, true);
        } else {
            showSettingsFeedback('Selections are saved locally in this browser and the output updates in this same calculator workspace.', false);
        }
    }

    function renderBreakdown(container, pathData, metricType) {
        if (!pathData || !pathData.links || !pathData.links.length) {
            container.innerHTML = '<p class="empty-state">No path data available yet.</p>';
            return;
        }

        const metricLabel = metricType === 'throughput' ? 'Bottleneck bandwidth' : 'One-way delay';
        const metricValue = metricType === 'throughput'
            ? `${formatNumber(pathData.metrics.bottleneck_bandwidth_mbps, 3)} Mbps`
            : `${formatNumber(pathData.metrics.one_way_delay_ms, 3)} ms`;

        const items = pathData.links.map(link => `
            <article class="breakdown-item">
                <div class="breakdown-topline">
                    <h4>${escapeHtml(link.label)}</h4>
                    <span>${formatNumber(link.bandwidth_mbps, 3)} Mbps</span>
                </div>
                <p>
                    Delay = tx ${formatNumber(link.transmission_delay_ms, 3)} ms + prop ${formatNumber(link.propagation_delay_ms, 3)} ms +
                    proc ${formatNumber(link.processing_ms, 3)} ms + queue ${formatNumber(link.queueing_ms, 3)} ms
                    = <strong>${formatNumber(link.calculated_delay_ms, 3)} ms</strong>
                </p>
                <p>Loss: ${formatNumber(link.loss_pct, 3)}% | Distance: ${formatNumber(link.distance_km, 3)} km${link.live_measured ? ' | Live topology values' : ''}</p>
            </article>
        `).join('');

        container.innerHTML = `
            <div class="breakdown-route">${escapeHtml(pathData.route)}</div>
            <div class="breakdown-summary">
                <span>${pathData.metrics.hop_count} links</span>
                <span>${metricLabel}: ${metricValue}</span>
                <span>RTT ${formatNumber(pathData.metrics.estimated_rtt_ms, 3)} ms</span>
                <span>Loss ${formatNumber(pathData.metrics.end_to_end_loss_pct, 3)}%</span>
            </div>
            ${items}
        `;
    }

    function renderTopologyTable(linkProfiles) {
        if (!linkProfiles || !linkProfiles.length) {
            topologyLinkTableBody.innerHTML = '<tr><td colspan="7">No link data available.</td></tr>';
            return;
        }

        topologyLinkTableBody.innerHTML = linkProfiles.map(link => `
            <tr data-link-row-id="${escapeHtml(link.id)}">
                <td>${escapeHtml(link.label)}</td>
                <td>${formatNumber(link.bandwidth_mbps, 3)} Mbps</td>
                <td>${formatNumber(link.distance_km, 3)} km</td>
                <td>${formatNumber(link.processing_ms, 3)} ms</td>
                <td>${formatNumber(link.queueing_ms, 3)} ms</td>
                <td>${formatNumber(link.loss_pct, 3)}%</td>
                <td>${formatNumber(link.calculated_delay_ms, 3)} ms</td>
            </tr>
        `).join('');
    }

    function renderRouteFlow(container, pathData, laneType) {
        if (!pathData || !pathData.nodes || !pathData.nodes.length) {
            container.innerHTML = '<p class="empty-state">No route data available.</p>';
            return;
        }

        const railItems = [];
        pathData.nodes.forEach((node, index) => {
            railItems.push(`
                <button type="button" class="route-stop-node" data-route-entity="node" data-node-id="${escapeHtml(node.id)}" title="Open ${escapeHtml(node.label)} in the topology inspector">
                    <span class="route-stop-label">${escapeHtml(node.label)}</span>
                </button>
            `);

            if (index < pathData.links.length) {
                const link = pathData.links[index];
                const segmentWeight = Math.max(Number(link.calculated_delay_ms) || 0.5, 0.5);
                const segmentMeta = laneType === 'throughput'
                    ? `${formatNumber(link.bandwidth_mbps, 2)} Mbps | ${formatNumber(link.calculated_delay_ms, 2)} ms`
                    : `${formatNumber(link.calculated_delay_ms, 2)} ms | Loss ${formatNumber(link.loss_pct, 2)}%`;

                railItems.push(`
                    <button
                        type="button"
                        class="route-segment-button"
                        style="--segment-weight:${segmentWeight}"
                        data-route-entity="link"
                        data-link-id="${escapeHtml(link.id)}"
                        title="Inspect ${escapeHtml(link.label)} in the topology tab"
                    >
                        <span class="route-segment-label">${escapeHtml(link.label)}</span>
                        <span class="route-segment-meta">${escapeHtml(segmentMeta)}</span>
                    </button>
                `);
            }
        });

        container.innerHTML = `
            <div class="route-flow-track ${laneType}" data-lane="${laneType}" style="--travel-progress:0">
                <div class="route-flow-rail">
                    ${railItems.join('')}
                </div>
                <div class="route-flow-packet ${laneType}">
                    <span class="packet-label">Waiting</span>
                </div>
            </div>
        `;
    }

    function getRouteTravelState(pathData, progressRatio) {
        if (!pathData || !pathData.links || !pathData.links.length) {
            return null;
        }

        const boundedProgress = Math.max(0, Math.min(1, Number(progressRatio) || 0));
        const weights = pathData.links.map(link => Math.max(Number(link.calculated_delay_ms) || 0.5, 0.5));
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        const effectiveProgress = boundedProgress >= 1 ? 0.999999 : boundedProgress;
        const target = totalWeight * effectiveProgress;

        let traversed = 0;
        for (let index = 0; index < pathData.links.length; index += 1) {
            const weight = weights[index];
            const segmentEnd = traversed + weight;
            if (target <= segmentEnd || index === pathData.links.length - 1) {
                return {
                    activeIndex: index,
                    activeLink: pathData.links[index],
                    localProgress: weight > 0 ? (target - traversed) / weight : 0,
                    overallProgress: boundedProgress
                };
            }
            traversed = segmentEnd;
        }

        return {
            activeIndex: pathData.links.length - 1,
            activeLink: pathData.links[pathData.links.length - 1],
            localProgress: 1,
            overallProgress: boundedProgress
        };
    }

    function updateRouteFlowRuntime(container, pathData, laneType, progressRatio, packetLabel) {
        const track = container.querySelector('.route-flow-track');
        if (!track) {
            return;
        }

        const boundedProgress = Math.max(0, Math.min(1, Number(progressRatio) || 0));
        const travelState = getRouteTravelState(pathData, boundedProgress);
        track.style.setProperty('--travel-progress', boundedProgress.toFixed(4));
        track.classList.toggle('active', boundedProgress > 0 && boundedProgress < 1);

        const packetLabelEl = track.querySelector('.packet-label');
        if (packetLabelEl) {
            packetLabelEl.textContent = packetLabel || 'Waiting';
        }

        track.querySelectorAll('.route-segment-button').forEach((segmentEl, index) => {
            const isVisited = travelState ? index < travelState.activeIndex : false;
            const isActive = travelState ? index === travelState.activeIndex && boundedProgress > 0 : false;
            segmentEl.classList.toggle('visited', isVisited);
            segmentEl.classList.toggle('active', isActive);
        });
    }

    function setModeDescription(metadata) {
        const calculationMode = metadata && metadata.network_settings && metadata.network_settings.calculation_mode;
        if (calculationMode === 'live') {
            calcModeBadge.textContent = 'Live Simulation';
            calcModeDescription.textContent = 'Calculated from the running Mininet topology using live link shaping values. The cards below reflect the actual route state seen by the simulation.';
        } else {
            calcModeBadge.textContent = 'Configured Preview';
            calcModeDescription.textContent = 'Derived from the selected route before a run starts: throughput uses the minimum link bandwidth, delay sums link components, and loss compounds across the path.';
        }
    }

    function applyResultMetadata(metadata) {
        if (!metadata) {
            return;
        }

        currentMetadata = metadata;
        currentLinkProfiles = {};
        setModeDescription(metadata);

        if (metadata.link_profiles) {
            metadata.link_profiles.forEach(link => {
                linkLabels[link.id] = link.label;
                currentLinkProfiles[link.id] = link;
            });
            renderTopologyTable(metadata.link_profiles);
        }

        if (metadata.throughput_path) {
            throughputPathDisplay.textContent = metadata.throughput_path.label;
            throughputRouteDisplay.textContent = metadata.throughput_path.route;
            calcThroughputPathDisplay.textContent = metadata.throughput_path.label;
            calcThroughputRouteDisplay.textContent = metadata.throughput_path.route;
            throughputGraphSubtitle.textContent = `Path: ${metadata.throughput_path.label}`;
            throughputFlowLabel.textContent = metadata.throughput_path.route;
            calcThroughput.innerHTML = `${formatNumber(metadata.throughput_path.metrics.bottleneck_bandwidth_mbps, 3)} <span class="unit">Mbps</span>`;
            calcBottleneck.textContent = metadata.throughput_path.bottleneck_links.join(', ');
            previewThroughput.textContent = `${formatNumber(metadata.throughput_path.metrics.bottleneck_bandwidth_mbps, 3)} Mbps`;
            previewBottleneck.textContent = metadata.throughput_path.bottleneck_links.join(', ');
            renderBreakdown(throughputBreakdown, metadata.throughput_path, 'throughput');
            renderRouteFlow(throughputFlow, metadata.throughput_path, 'throughput');
        }

        if (metadata.delay_path) {
            delayPathDisplay.textContent = metadata.delay_path.label;
            delayRouteDisplay.textContent = metadata.delay_path.route;
            calcDelayPathDisplay.textContent = metadata.delay_path.label;
            calcDelayRouteDisplay.textContent = metadata.delay_path.route;
            delayGraphSubtitle.textContent = `Path: ${metadata.delay_path.label}`;
            delayFlowLabel.textContent = metadata.delay_path.route;
            calcRtt.innerHTML = `${formatNumber(metadata.delay_path.metrics.estimated_rtt_ms, 3)} <span class="unit">ms</span>`;
            calcLoss.innerHTML = `${formatNumber(metadata.delay_path.metrics.end_to_end_loss_pct, 3)} <span class="unit">%</span>`;
            previewRtt.textContent = `${formatNumber(metadata.delay_path.metrics.estimated_rtt_ms, 3)} ms`;
            previewLoss.textContent = `${formatNumber(metadata.delay_path.metrics.end_to_end_loss_pct, 3)} %`;
            renderBreakdown(delayBreakdown, metadata.delay_path, 'delay');
            renderRouteFlow(delayFlow, metadata.delay_path, 'delay');
        }

        updateTopologyOverlay();
        if (selectedInspector) {
            inspectTopologyEntity(selectedInspector.type, selectedInspector.id);
        } else {
            renderDefaultTopologyInspector();
        }
        syncRuntimeRouteVisuals(0);
        renderSimulationComparison();
    }

    function animateMetricValue(element, value, unit, digits = 2) {
        if (!Number.isFinite(Number(value))) {
            element.innerHTML = `-- <span class="unit">${unit}</span>`;
            delete element.dataset.currentValue;
            return;
        }

        const targetValue = Number(value);
        const startValue = Number(element.dataset.currentValue || 0);
        const startTime = performance.now();
        const duration = 700;

        function step(now) {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const displayValue = startValue + ((targetValue - startValue) * eased);
            element.innerHTML = `${formatNumber(displayValue, digits)} <span class="unit">${unit}</span>`;

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                element.dataset.currentValue = targetValue;
            }
        }

        requestAnimationFrame(step);
    }

    function setMeterValue(element, percent) {
        const bounded = Math.max(0, Math.min(100, Number(percent) || 0));
        element.style.width = `${bounded}%`;
    }

    function renderMeasuredResults(data, runtimeState = {}) {
        currentSimulationData = {
            throughput: data && data.throughput ? data.throughput : null,
            delay: data && data.delay ? data.delay : null
        };


        const throughputData = currentSimulationData.throughput;
        const delayData = currentSimulationData.delay;

        animateMetricValue(sentTp, throughputData ? throughputData.sender_mbps : NaN, 'Mbps', 2);
        animateMetricValue(recvTp, throughputData ? throughputData.receiver_mbps : NaN, 'Mbps', 2);
        animateMetricValue(avgDelay, delayData ? delayData.rtt_avg : NaN, 'ms', 3);
        animateMetricValue(pktLoss, delayData ? delayData.packet_loss : NaN, '%', 3);

        const calcThroughputValue = currentMetadata && currentMetadata.throughput_path
            ? currentMetadata.throughput_path.metrics.bottleneck_bandwidth_mbps
            : 0;
        const calcRttValue = currentMetadata && currentMetadata.delay_path
            ? currentMetadata.delay_path.metrics.estimated_rtt_ms
            : 0;
        const throughputRef = Math.max(
            calcThroughputValue || 0,
            throughputData ? throughputData.sender_mbps : 0,
            throughputData ? throughputData.receiver_mbps : 0,
            1
        );
        const delayRef = Math.max(
            calcRttValue || 0,
            delayData ? delayData.rtt_max || delayData.rtt_avg || 0 : 0,
            1
        );

        setMeterValue(sentTpMeter, throughputData ? (throughputData.sender_mbps / throughputRef) * 100 : 0);
        setMeterValue(recvTpMeter, throughputData ? (throughputData.receiver_mbps / throughputRef) * 100 : 0);
        setMeterValue(avgDelayMeter, delayData ? (delayData.rtt_avg / delayRef) * 100 : 0);
        setMeterValue(pktLossMeter, delayData ? delayData.packet_loss : 0);

        sentTpFootnote.innerHTML = throughputData
            ? `${formatLargeNumber(throughputData.sender_bps)} bps divided by 1,000,000.`
            : 'Waiting for the next <code>iperf3</code> sender summary.';
        recvTpFootnote.innerHTML = throughputData
            ? `${formatLargeNumber(throughputData.receiver_bps)} bps divided by 1,000,000.`
            : 'Waiting for the next <code>iperf3</code> receiver summary.';
        avgDelayFootnote.innerHTML = delayData
            ? `Average RTT from ${delayData.received_packets || delayData.delays.length || 0} successful ping replies.`
            : 'Waiting for the next <code>ping</code> RTT average.';
        pktLossFootnote.innerHTML = delayData
            ? `${delayData.lost_packets ?? '--'} lost out of ${delayData.transmitted_packets ?? '--'} transmitted packets.`
            : 'Waiting for the next packet delivery summary.';

        renderMeasurementDetails(throughputData, delayData);
        syncRuntimeRouteVisuals(runtimeState.progressRatio || 0);
        renderSimulationComparison();

    }

    function renderMeasurementDetails(throughputData, delayData) {
        if (throughputData) {
            throughputMeasurementDetail.innerHTML = `
                <div class="formula-card">
                    <h4>Sent Throughput</h4>
                    <code>sum_sent.bits_per_second / 1,000,000</code>
                    <p>${formatLargeNumber(throughputData.sender_bps)} bps / 1,000,000 = <strong>${formatNumber(throughputData.sender_mbps, 2)} Mbps</strong></p>
                </div>
                <div class="formula-card">
                    <h4>Recv Throughput</h4>
                    <code>sum_received.bits_per_second / 1,000,000</code>
                    <p>${formatLargeNumber(throughputData.receiver_bps)} bps / 1,000,000 = <strong>${formatNumber(throughputData.receiver_mbps, 2)} Mbps</strong></p>
                </div>
                <div class="formula-card">
                    <h4>iperf3 Summary Inputs</h4>
                    <p>Duration: <strong>${formatNumber(throughputData.duration_seconds, 2)} s</strong> | Sender bytes: <strong>${formatLargeNumber(throughputData.sender_bytes)}</strong> | Receiver bytes: <strong>${formatLargeNumber(throughputData.receiver_bytes)}</strong></p>
                    <p>Intervals plotted: <strong>${throughputData.interval_count}</strong></p>
                </div>
            `;
        } else {
            throughputMeasurementDetail.innerHTML = '<p class="empty-state">Run a simulation to see the sender and receiver throughput calculations.</p>';
        }

        if (delayData) {
            throughputMeasurementDetail.querySelectorAll('code').forEach(block => {
                block.classList.add('formula-code');
            });
            delayMeasurementDetail.innerHTML = `
                <div class="formula-card">
                    <h4>Average Delay</h4>
                    <code>ping summary RTT average</code>
                    <p><strong>${formatNumber(delayData.rtt_avg, 3)} ms</strong> from the RTT summary line reported by <code>ping</code>.</p>
                </div>
                <div class="formula-card">
                    <h4>Packet Loss</h4>
                    <code>((transmitted - received) / transmitted) * 100</code>
                    <p>((${delayData.transmitted_packets} - ${delayData.received_packets}) / ${delayData.transmitted_packets}) * 100 = <strong>${formatNumber(delayData.packet_loss, 3)}%</strong></p>
                </div>
                <div class="formula-card">
                    <h4>ping Summary Inputs</h4>
                    <p>Transmitted: <strong>${delayData.transmitted_packets}</strong> | Received: <strong>${delayData.received_packets}</strong> | Lost: <strong>${delayData.lost_packets}</strong></p>
                    <p>RTT min/avg/max/mdev = <strong>${formatNumber(delayData.rtt_min, 3)}</strong> / <strong>${formatNumber(delayData.rtt_avg, 3)}</strong> / <strong>${formatNumber(delayData.rtt_max, 3)}</strong> / <strong>${formatNumber(delayData.rtt_mdev, 3)}</strong> ms</p>
                </div>
            `;
        } else {
            delayMeasurementDetail.innerHTML = '<p class="empty-state">Run a simulation to see how <code>ping</code> produced RTT and packet loss.</p>';
        }

        delayMeasurementDetail.querySelectorAll('code').forEach(block => {
            block.classList.add('formula-code');
        });
    }

    function renderSimulationComparison() {
        if (!currentMetadata || !currentSimulationData || !currentSimulationData.throughput || !currentSimulationData.delay) {
            simulationComparisonDetail.innerHTML = '<p class="empty-state">When measured data is available, this panel compares it with the calculated path metrics.</p>';
            return;
        }

        const throughputMeasured = currentSimulationData.throughput.receiver_mbps;
        const throughputCalculated = currentMetadata.throughput_path.metrics.bottleneck_bandwidth_mbps;
        const throughputGap = throughputCalculated - throughputMeasured;
        const utilization = throughputCalculated > 0
            ? (throughputMeasured / throughputCalculated) * 100
            : 0;

        const measuredRtt = currentSimulationData.delay.rtt_avg;
        const calculatedRtt = currentMetadata.delay_path.metrics.estimated_rtt_ms;
        const delayGap = measuredRtt - calculatedRtt;
        const deliveryRate = 100 - currentSimulationData.delay.packet_loss;


        const comparisonCopy = currentMetadata.network_settings && currentMetadata.network_settings.calculation_mode === 'live'
            ? 'The live topology and measured values are from the same simulation run.'
            : 'These measured values are from the last simulation run, while the calculator may currently be showing a preview of your latest inputs.';

        simulationComparisonDetail.innerHTML = `
            <div class="formula-card">
                <h4>Throughput Utilization</h4>
                <p>${formatNumber(throughputMeasured, 2)} Mbps measured / ${formatNumber(throughputCalculated, 2)} Mbps calculated = <strong>${formatNumber(utilization, 2)}%</strong></p>

            </div>
            <div class="formula-card">
                <h4>Throughput Gap</h4>
                <p>${formatNumber(throughputCalculated, 2)} Mbps theoretical - ${formatNumber(throughputMeasured, 2)} Mbps measured = <strong>${formatNumber(throughputGap, 2)} Mbps</strong></p>

            </div>
            <div class="formula-card">
                <h4>Delay Difference</h4>
                <p>${formatNumber(measuredRtt, 3)} ms measured RTT - ${formatNumber(calculatedRtt, 3)} ms calculated RTT = <strong>${formatNumber(delayGap, 3)} ms</strong></p>

            </div>
            <div class="formula-card">
                <h4>Packet Delivery</h4>
                <p>${formatNumber(deliveryRate, 3)}% of transmitted packets arrived successfully.</p>
                <p>${escapeHtml(comparisonCopy)}</p>
            </div>
        `;
    }



    function syncRuntimeRouteVisuals(progressRatio) {
        const boundedProgress = Math.max(0, Math.min(1, Number(progressRatio) || 0));
        const throughputPath = currentMetadata && currentMetadata.throughput_path ? currentMetadata.throughput_path : null;
        const delayPath = currentMetadata && currentMetadata.delay_path ? currentMetadata.delay_path : null;
        const throughputState = getRouteTravelState(throughputPath, boundedProgress);
        const delayState = getRouteTravelState(delayPath, boundedProgress);

        const throughputPacketLabel = currentSimulationData && currentSimulationData.throughput && Number.isFinite(Number(currentSimulationData.throughput.receiver_mbps))
            ? `${formatNumber(currentSimulationData.throughput.receiver_mbps, 2)} Mbps`
            : `${formatNumber(boundedProgress * currentSimulationSeconds, 1)} s`;
        const delayPacketLabel = currentSimulationData && currentSimulationData.delay && Number.isFinite(Number(currentSimulationData.delay.rtt_avg))
            ? `${formatNumber(currentSimulationData.delay.rtt_avg, 2)} ms`
            : `${formatNumber(boundedProgress * currentSimulationSeconds, 1)} s`;

        updateRouteFlowRuntime(throughputFlow, throughputPath, 'throughput', boundedProgress, throughputPacketLabel);
        updateRouteFlowRuntime(delayFlow, delayPath, 'delay', boundedProgress, delayPacketLabel);

        if (throughputPath) {
            const bottleneckLabel = throughputPath.bottleneck_links && throughputPath.bottleneck_links.length
                ? throughputPath.bottleneck_links.join(', ')
                : 'Not available yet';
            throughputFlowMetrics.textContent = throughputState && throughputState.activeLink
                ? `Active link: ${throughputState.activeLink.label}. Current receiver rate ${formatNumber(currentSimulationData && currentSimulationData.throughput ? currentSimulationData.throughput.receiver_mbps : NaN, 2)} Mbps against a calculated bottleneck of ${formatNumber(throughputPath.metrics.bottleneck_bandwidth_mbps, 2)} Mbps (${bottleneckLabel}).`
                : `Calculated bottleneck: ${formatNumber(throughputPath.metrics.bottleneck_bandwidth_mbps, 2)} Mbps via ${bottleneckLabel}.`;
        }

        if (delayPath) {
            delayFlowMetrics.textContent = delayState && delayState.activeLink
                ? `Active link: ${delayState.activeLink.label}. Latest RTT sample ${formatNumber(currentSimulationData && currentSimulationData.delay ? currentSimulationData.delay.rtt_avg : NaN, 3)} ms with ${formatNumber(currentSimulationData && currentSimulationData.delay ? currentSimulationData.delay.packet_loss : NaN, 2)}% loss.`
                : `Calculated RTT: ${formatNumber(delayPath.metrics.estimated_rtt_ms, 3)} ms with expected path loss ${formatNumber(delayPath.metrics.end_to_end_loss_pct, 3)}%.`;
        }

        syncTopologyRuntimeMarkers(throughputState, delayState);
    }

    function syncTopologyRuntimeMarkers(throughputState, delayState) {
        positionTopologyMarker(topologyThroughputMarker, throughputState);
        positionTopologyMarker(topologyDelayMarker, delayState);

        topologyLinkEls.forEach(line => {
            const linkId = line.dataset.linkId;
            const isActive = (throughputState && throughputState.activeLink && throughputState.activeLink.id === linkId)
                || (delayState && delayState.activeLink && delayState.activeLink.id === linkId);
            line.classList.toggle('live-route-active', isActive);
        });
    }

    function positionTopologyMarker(markerEl, travelState) {
        if (!markerEl || !travelState || !travelState.activeLink) {
            if (markerEl) {
                markerEl.classList.add('hidden-marker');
            }
            return;
        }

        const linkLine = document.querySelector(`[data-link-id="${travelState.activeLink.id}"]`);
        if (!linkLine) {
            markerEl.classList.add('hidden-marker');
            return;
        }

        const x1 = Number(linkLine.getAttribute('x1'));
        const y1 = Number(linkLine.getAttribute('y1'));
        const x2 = Number(linkLine.getAttribute('x2'));
        const y2 = Number(linkLine.getAttribute('y2'));
        const localProgress = Math.max(0, Math.min(1, Number(travelState.localProgress) || 0));
        const cx = x1 + ((x2 - x1) * localProgress);
        const cy = y1 + ((y2 - y1) * localProgress);

        markerEl.setAttribute('cx', cx.toFixed(2));
        markerEl.setAttribute('cy', cy.toFixed(2));
        markerEl.classList.remove('hidden-marker');
    }

    function updateLiveCharts(progressPayload) {
        const throughputData = progressPayload && progressPayload.throughput ? progressPayload.throughput : null;
        const delayData = progressPayload && progressPayload.delay ? progressPayload.delay : null;
        const throughputReference = currentMetadata && currentMetadata.throughput_path
            ? currentMetadata.throughput_path.metrics.bottleneck_bandwidth_mbps
            : undefined;
        const delayReference = currentMetadata && currentMetadata.delay_path
            ? currentMetadata.delay_path.metrics.estimated_rtt_ms
            : undefined;

        if (throughputData && throughputData.times && throughputData.times.length) {
            setGraphFromSvg(tpGraph, buildLineChartSvg({
                title: 'Live Throughput During The Current Run',
                subtitle: 'Interval-by-interval iperf3 measurements collected while traffic is active.',
                xValues: throughputData.times,
                yValues: throughputData.throughputs,
                xLabel: 'Time (seconds)',
                yLabel: 'Throughput (Mbps)',
                accent: '#38bdf8',
                referenceValue: throughputReference,
                referenceLabel: 'Calculated bottleneck'
            }));
        } else {
            setGraphPlaceholder(tpGraph, 'Live Throughput During The Current Run', 'The chart will start drawing after the first iperf3 interval completes.', '#38bdf8');
        }

        if (delayData && delayData.times && delayData.times.length) {
            setGraphFromSvg(delayGraph, buildLineChartSvg({
                title: 'Live Delay During The Current Run',
                subtitle: 'Round-trip time samples from ping are added as replies arrive.',
                xValues: delayData.times,
                yValues: delayData.delays,
                xLabel: 'Ping sequence',
                yLabel: 'RTT (ms)',
                accent: '#34d399',
                referenceValue: delayReference,
                referenceLabel: 'Calculated RTT'
            }));
        } else {
            setGraphPlaceholder(delayGraph, 'Live Delay During The Current Run', 'The chart will start drawing after the first ping reply arrives.', '#34d399');
        }

        setGraphPlaceholder(comparisonGraph, 'Calculated vs Live Comparison', 'The comparison graphs are generated after the full 10-second capture completes.', '#f97316');
    }

    function refreshServerGraphs(options = {}) {
        const includeComparison = options.includeComparison !== false;
        const timestamp = Date.now();
        tpGraph.src = `/graphs/throughput?t=${timestamp}`;
        delayGraph.src = `/graphs/delay?t=${timestamp}`;
        tpGraph.style.opacity = '1';
        delayGraph.style.opacity = '1';
        if (includeComparison) {
            comparisonGraph.src = `/graphs/comparison?t=${timestamp}`;
            comparisonGraph.style.opacity = '1';
            comparisonGraphSubtitle.textContent = 'Calculated vs measured comparison from the completed 10-second run.';
        } else {
            setGraphPlaceholder(comparisonGraph, 'Calculated vs Live Comparison', 'Restart the Flask server to enable the live job API and the generated comparison graph for this view.', '#f97316');
            comparisonGraphSubtitle.textContent = 'The current Flask process is serving the older one-shot API, so the comparison graph is not available for this run.';
        }
    }

    function requestPreview(config, silent = true) {
        const requestId = ++latestPreviewRequest;
        const validationError = validateConfig(config);
        if (validationError) {
            if (!silent) {
                showSettingsFeedback(validationError, true);
            }
            return Promise.resolve();
        }

        return fetch('/api/path_preview', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ test_config: config })
        })
            .then(async response => {
                const api = await readApiPayload(response, 'Failed to calculate the current path.');
                return { response, result: api.payload, api };
            })
            .then(({ response, result, api }) => {
                if (requestId !== latestPreviewRequest) {
                    return;
                }

                if (!api.isJson) {
                    throw new Error(api.errorMessage);
                }

                if (!response.ok || result.status !== 'success') {
                    throw new Error(result.message || 'Failed to calculate the current path.');
                }

                applyResultMetadata(result.data.metadata);
                showSettingsFeedback('Calculated outputs refreshed in the same workspace using the current inputs.', false);
            })
            .catch(error => {
                if (!silent) {
                    showSettingsFeedback(error.message || 'Failed to update the path preview.', true);
                }
            });
    }

    function schedulePreview() {
        const config = getSelectedConfig();
        updatePathDisplay(config);
        saveConfig(config);

        if (previewTimer) {
            clearTimeout(previewTimer);
        }

        previewTimer = setTimeout(() => {
            requestPreview(config, false);
        }, 250);
    }

    function activateView(targetId) {
        document.querySelectorAll('.nav-links li').forEach(li => li.classList.remove('active'));
        navLinks.forEach(link => {
            if (link.dataset.target === targetId) {
                link.parentElement.classList.add('active');
            }
        });

        views.forEach(view => view.classList.remove('active'));
        const targetView = document.getElementById(targetId);
        if (targetView) {
            targetView.classList.add('active');
        }

        if (targetId === 'simulation-view') pageTitle.innerText = 'Simulation Studio';
        if (targetId === 'calculator-view') pageTitle.innerText = 'Live Path Calculator';
        if (targetId === 'topology-view') pageTitle.innerText = 'Interactive Topology';
    }

    function setRouteMode(mode) {
        topologyRouteMode = mode;
        routeModeButtons.forEach(button => {
            button.classList.toggle('active', button.dataset.routeMode === mode);
        });
        updateTopologyOverlay();
    }

    function updateTopologyOverlay() {
        const throughputLinks = new Set(currentMetadata && currentMetadata.throughput_path
            ? currentMetadata.throughput_path.links.map(link => link.id)
            : []);
        const delayLinks = new Set(currentMetadata && currentMetadata.delay_path
            ? currentMetadata.delay_path.links.map(link => link.id)
            : []);
        const throughputNodes = new Set(currentMetadata && currentMetadata.throughput_path
            ? currentMetadata.throughput_path.nodes.map(node => node.id)
            : []);
        const delayNodes = new Set(currentMetadata && currentMetadata.delay_path
            ? currentMetadata.delay_path.nodes.map(node => node.id)
            : []);

        topologyLinkEls.forEach(line => {
            const linkId = line.dataset.linkId;
            const showThroughput = topologyRouteMode !== 'none' && topologyRouteMode !== 'delay' && throughputLinks.has(linkId);
            const showDelay = topologyRouteMode !== 'none' && topologyRouteMode !== 'throughput' && delayLinks.has(linkId);
            line.classList.toggle('route-throughput', showThroughput);
            line.classList.toggle('route-delay', showDelay);
            line.classList.toggle('route-shared', showThroughput && showDelay);
            line.classList.toggle('selected-entity', selectedInspector && selectedInspector.type === 'link' && selectedInspector.id === linkId);
        });

        topologyNodeEls.forEach(nodeEl => {
            const nodeId = nodeEl.dataset.nodeId;
            const showThroughput = topologyRouteMode !== 'none' && topologyRouteMode !== 'delay' && throughputNodes.has(nodeId);
            const showDelay = topologyRouteMode !== 'none' && topologyRouteMode !== 'throughput' && delayNodes.has(nodeId);
            nodeEl.classList.toggle('route-throughput', showThroughput);
            nodeEl.classList.toggle('route-delay', showDelay);
            nodeEl.classList.toggle('route-shared', showThroughput && showDelay);
            nodeEl.classList.toggle('selected-entity', selectedInspector && selectedInspector.type === 'node' && selectedInspector.id === nodeId);
        });

        topologyLinkTableBody.querySelectorAll('[data-link-row-id]').forEach(row => {
            row.classList.toggle(
                'selected',
                Boolean(selectedInspector && selectedInspector.type === 'link' && selectedInspector.id === row.dataset.linkRowId)
            );
        });
    }

    function renderDefaultTopologyInspector() {
        topologyInspectorTitle.textContent = 'Select a node or link';
        topologyInspectorBody.innerHTML = '<p class="empty-state">Click a host, switch, or link on the diagram to inspect its current values and how it contributes to the selected paths.</p>';
    }

    function inspectTopologyEntity(type, id) {
        selectedInspector = { type, id };
        updateTopologyOverlay();

        if (type === 'link') {
            const link = currentLinkProfiles[id];
            if (!link) {
                renderDefaultTopologyInspector();
                return;
            }

            const inThroughput = currentMetadata && currentMetadata.throughput_path
                ? currentMetadata.throughput_path.links.some(item => item.id === id)
                : false;
            const inDelay = currentMetadata && currentMetadata.delay_path
                ? currentMetadata.delay_path.links.some(item => item.id === id)
                : false;

            topologyInspectorTitle.textContent = link.label;
            topologyInspectorBody.innerHTML = `
                <div class="inspector-group">
                    <h4>Endpoints</h4>
                    <p>${escapeHtml(link.endpoints.map(endpoint => endpoint.label).join(' -> '))}</p>
                </div>
                <div class="inspector-group">
                    <h4>Metrics</h4>
                    <p>Bandwidth: <strong>${formatNumber(link.bandwidth_mbps, 3)} Mbps</strong></p>
                    <p>Distance: <strong>${formatNumber(link.distance_km, 3)} km</strong></p>
                    <p>Processing: <strong>${formatNumber(link.processing_ms, 3)} ms</strong> | Queueing: <strong>${formatNumber(link.queueing_ms, 3)} ms</strong></p>
                    <p>Propagation: <strong>${formatNumber(link.propagation_delay_ms, 3)} ms</strong> | Transmission: <strong>${formatNumber(link.transmission_delay_ms, 3)} ms</strong></p>
                    <p>Total link delay: <strong>${formatNumber(link.calculated_delay_ms, 3)} ms</strong> | Loss: <strong>${formatNumber(link.loss_pct, 3)}%</strong></p>
                </div>
                <div class="inspector-group">
                    <h4>Route Participation</h4>
                    <p>${inThroughput ? 'Included in the throughput path.' : 'Not used by the throughput path.'}</p>
                    <p>${inDelay ? 'Included in the delay path.' : 'Not used by the delay path.'}</p>
                </div>
            `;
            return;
        }

        const node = getNodeDetails(id);
        const attachedLinks = Object.values(currentLinkProfiles).filter(link =>
            link.endpoints.some(endpoint => endpoint.id === id)
        );
        const inThroughput = currentMetadata && currentMetadata.throughput_path
            ? currentMetadata.throughput_path.nodes.some(item => item.id === id)
            : false;
        const inDelay = currentMetadata && currentMetadata.delay_path
            ? currentMetadata.delay_path.nodes.some(item => item.id === id)
            : false;

        topologyInspectorTitle.textContent = `${node.label} (${id})`;
        topologyInspectorBody.innerHTML = `
            <div class="inspector-group">
                <h4>Node Info</h4>
                <p>Role: <strong>${escapeHtml(node.role || 'node')}</strong></p>
                ${node.ip ? `<p>IP address: <strong>${escapeHtml(node.ip)}</strong></p>` : ''}
            </div>
            <div class="inspector-group">
                <h4>Route Participation</h4>
                <p>${inThroughput ? 'This node is on the current throughput path.' : 'This node is not on the current throughput path.'}</p>
                <p>${inDelay ? 'This node is on the current delay path.' : 'This node is not on the current delay path.'}</p>
            </div>
            <div class="inspector-group">
                <h4>Connected Links</h4>
                <p>${attachedLinks.length ? escapeHtml(attachedLinks.map(link => link.label).join(', ')) : 'No link details available yet.'}</p>
            </div>
        `;
    }

    function loadTestOptions() {
        return fetch('/api/test_options')
            .then(async response => {
                const api = await readApiPayload(response, 'Failed to load host options.');
                return { response, result: api.payload, api };
            })
            .then(({ response, result, api }) => {
                if (!api.isJson) {
                    throw new Error(api.errorMessage);
                }

                if (!response.ok || result.status !== 'success' || !result.data) {
                    throw new Error('Failed to load host options.');
                }

                if (result.data.default_config) {
                    defaultConfig = mergeConfig(defaultConfig, result.data.default_config);
                }

                const startingConfig = mergeConfig(defaultConfig, loadStoredConfig() || {});
                populateHostSelects(result.data.hosts || Object.values(fallbackNodes).filter(node => node.role !== 'switch'));
                renderLinkEditors(startingConfig, result.data.preview && result.data.preview.link_profiles);
                applyConfig(startingConfig);

                if (result.data.preview) {
                    applyResultMetadata(result.data.preview);
                }

                return requestPreview(getSelectedConfig(), true);
            })
            .catch(error => {
                console.warn('Falling back to built-in host options.', error);
                const fallbackConfig = mergeConfig(defaultConfig, loadStoredConfig() || {});
                populateHostSelects(Object.values(fallbackNodes).filter(node => node.role !== 'switch'));
                renderLinkEditors(fallbackConfig);
                applyConfig(fallbackConfig);
                return requestPreview(getSelectedConfig(), true);
            });
    }

    function resetMeasuredResults() {
        currentSimulationData = null;

        animateMetricValue(sentTp, NaN, 'Mbps');
        animateMetricValue(recvTp, NaN, 'Mbps');
        animateMetricValue(avgDelay, NaN, 'ms');
        animateMetricValue(pktLoss, NaN, '%');
        setMeterValue(sentTpMeter, 0);
        setMeterValue(recvTpMeter, 0);
        setMeterValue(avgDelayMeter, 0);
        setMeterValue(pktLossMeter, 0);
        sentTpFootnote.innerHTML = 'Waiting for the next <code>iperf3</code> sender summary.';
        recvTpFootnote.innerHTML = 'Waiting for the next <code>iperf3</code> receiver summary.';
        avgDelayFootnote.innerHTML = 'Waiting for the next <code>ping</code> RTT average.';
        pktLossFootnote.innerHTML = 'Waiting for the next packet delivery summary.';
        throughputMeasurementDetail.innerHTML = '<p class="empty-state">Run a simulation to see the sender and receiver throughput calculations.</p>';
        delayMeasurementDetail.innerHTML = '<p class="empty-state">Run a simulation to see how <code>ping</code> produced RTT and packet loss.</p>';
        simulationComparisonDetail.innerHTML = '<p class="empty-state">When measured data is available, this panel compares it with the calculated path metrics.</p>';

        throughputFlowMetrics.textContent = 'The bottleneck, live sender rate, and active link will appear here while the simulation runs.';
        delayFlowMetrics.textContent = 'The RTT samples, loss, and current hop will appear here while the simulation runs.';
        syncRuntimeRouteVisuals(0);
        setGraphPlaceholder(tpGraph, 'Live Throughput During The Current Run', 'The chart will start drawing after the first iperf3 interval completes.', '#38bdf8');
        setGraphPlaceholder(delayGraph, 'Live Delay During The Current Run', 'The chart will start drawing after the first ping reply arrives.', '#34d399');
        setGraphPlaceholder(comparisonGraph, 'Calculated vs Live Comparison', 'The comparison graphs are generated after the full 10-second capture completes.', '#f97316');
        comparisonGraphSubtitle.textContent = 'Complete the 10-second live run to generate the calculated vs measured comparison.';
        setSimulationBanner();
    }

    async function pollSimulationStatus(jobId, pollingToken) {
        while (currentSimulationJobId === jobId && activePollingToken === pollingToken) {
            const response = await fetch(`/api/run_tests/status/${jobId}`);
            const api = await readApiPayload(response, 'Failed to read the live simulation status.');
            if (!api.isJson) {
                throw new Error(api.errorMessage);
            }
            const result = api.payload;

            if (!response.ok || result.status !== 'success' || !result.data) {
                throw new Error(result.message || 'Failed to read the live simulation status.');
            }

            const payload = result.data;
            const progress = payload.progress || {};
            currentSimulationSeconds = payload.simulation_seconds || currentSimulationSeconds;

            if (
                progress.metadata &&
                (
                    !currentMetadata ||
                    currentMetadata.network_settings.calculation_mode !== progress.metadata.network_settings.calculation_mode
                )
            ) {
                applyResultMetadata(progress.metadata);
            }

            setSimulationBanner({
                state: payload.job_status === 'completed' ? 'completed' : payload.job_status,
                stage: progress.stage || payload.job_status,
                message: progress.message || 'The live simulation is running.',
                elapsedSeconds: progress.elapsed_seconds || 0,
                simulationSeconds: payload.simulation_seconds || currentSimulationSeconds,
                progressRatio: progress.progress_ratio || 0,
                acknowledgement: payload.job_status === 'completed'
                    ? ((payload.result && payload.result.acknowledgement) || progress.acknowledgement || '')
                    : ''
            });

            if (progress.throughput || progress.delay) {
                renderMeasuredResults({
                    throughput: progress.throughput,
                    delay: progress.delay
                }, {
                    progressRatio: progress.progress_ratio || 0
                });
                updateLiveCharts({
                    throughput: progress.throughput,
                    delay: progress.delay
                });
            }

            if (payload.job_status === 'completed') {
                if (payload.result && payload.result.metadata) {
                    applyResultMetadata(payload.result.metadata);
                }
                renderMeasuredResults(payload.result || {}, {
                    progressRatio: 1
                });
                refreshServerGraphs();
                currentSimulationJobId = null;
                runBtn.disabled = false;
                spinner.classList.add('hidden');
                return;
            }

            if (payload.job_status === 'error') {
                throw new Error(payload.error || 'The simulation failed before it could finish.');
            }

            await new Promise(resolve => setTimeout(resolve, 450));
        }
    }

    async function runLegacySimulation(testConfig) {
        const response = await fetch('/api/run_tests', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ test_config: testConfig })
        });
        const api = await readApiPayload(response, 'Failed to run the legacy simulation endpoint.');
        if (!api.isJson) {
            throw new Error(api.errorMessage);
        }

        const result = api.payload;
        if (!response.ok || result.status !== 'success' || !result.data) {
            throw new Error(result.message || 'Failed to run the legacy simulation endpoint.');
        }

        applyResultMetadata(result.data.metadata);
        renderMeasuredResults(result.data, { progressRatio: 1 });
        refreshServerGraphs({ includeComparison: false });
        setSimulationBanner({
            state: 'completed',
            stage: 'completed',
            message: 'This run completed through the older one-shot API because the connected Flask server does not expose the live job routes yet.',
            elapsedSeconds: currentSimulationSeconds,
            simulationSeconds: currentSimulationSeconds,
            progressRatio: 1,
            acknowledgement: 'Simulation finished. Restart the Flask server to enable the live 10-second streaming view and the comparison graph.'
        });
        currentSimulationJobId = null;
    }

    async function startSimulationRun(testConfig) {
        const response = await fetch('/api/run_tests/start', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ test_config: testConfig })
        });
        const api = await readApiPayload(response, 'Failed to start the simulation.');
        if (!api.isJson) {
            await runLegacySimulation(testConfig);
            return;
        }
        const result = api.payload;

        if (!response.ok || result.status !== 'success' || !result.data) {
            throw new Error(result.message || 'Failed to start the simulation.');
        }

        currentSimulationJobId = result.data.job_id;
        currentSimulationSeconds = result.data.simulation_seconds || currentSimulationSeconds;
        if (result.data.metadata) {
            applyResultMetadata(result.data.metadata);
        }

        const pollingToken = Date.now();
        activePollingToken = pollingToken;
        await pollSimulationStatus(currentSimulationJobId, pollingToken);
    }

    navLinks.forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            activateView(event.currentTarget.dataset.target);
        });
    });

    routeModeButtons.forEach(button => {
        button.addEventListener('click', () => {
            setRouteMode(button.dataset.routeMode);
        });
    });

    topologyLinkEls.forEach(line => {
        line.addEventListener('click', () => {
            inspectTopologyEntity('link', line.dataset.linkId);
        });
    });

    topologyNodeEls.forEach(nodeEl => {
        nodeEl.addEventListener('click', () => {
            inspectTopologyEntity('node', nodeEl.dataset.nodeId);
        });
        nodeEl.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inspectTopologyEntity('node', nodeEl.dataset.nodeId);
            }
        });
    });

    topologyLinkTableBody.addEventListener('click', event => {
        const row = event.target.closest('[data-link-row-id]');
        if (!row) {
            return;
        }
        inspectTopologyEntity('link', row.dataset.linkRowId);
    });

    document.addEventListener('click', event => {
        const routeTarget = event.target.closest('[data-route-entity]');
        if (!routeTarget) {
            return;
        }

        const entityType = routeTarget.dataset.routeEntity;
        const entityId = entityType === 'link' ? routeTarget.dataset.linkId : routeTarget.dataset.nodeId;
        if (!entityId) {
            return;
        }

        activateView('topology-view');
        inspectTopologyEntity(entityType, entityId);
    });

    document.addEventListener('change', event => {
        if (
            event.target === throughputSrcSelect ||
            event.target === throughputDstSelect ||
            event.target === delaySrcSelect ||
            event.target === delayDstSelect ||
            event.target === packetSizeInput ||
            event.target === propagationSpeedInput ||
            event.target.matches('[data-link-id]')
        ) {
            schedulePreview();
        }
    });

    document.addEventListener('input', event => {
        if (
            event.target === packetSizeInput ||
            event.target === propagationSpeedInput ||
            event.target.matches('[data-link-id]')
        ) {
            schedulePreview();
        }
    });

    populateHostSelects(Object.values(fallbackNodes).filter(node => node.role !== 'switch'));
    const initialConfig = mergeConfig(defaultConfig, loadStoredConfig() || {});
    renderLinkEditors(initialConfig);
    applyConfig(initialConfig);
    resetMeasuredResults();
    renderDefaultTopologyInspector();
    loadTestOptions();

    runBtn.addEventListener('click', async () => {
        const testConfig = getSelectedConfig();
        const validationError = validateConfig(testConfig);

        if (validationError) {
            showSettingsFeedback(validationError, true);
            alert(validationError);
            return;
        }

        saveConfig(testConfig);
        activateView('simulation-view');

        runBtn.disabled = true;
        spinner.classList.remove('hidden');
        resetMeasuredResults();
        setSimulationBanner({
            state: 'running',
            stage: 'queued',
            message: `Running throughput on ${formatPath(testConfig.throughput_src, testConfig.throughput_dst)} and delay on ${formatPath(testConfig.delay_src, testConfig.delay_dst)}.`,
            elapsedSeconds: 0,
            simulationSeconds: currentSimulationSeconds,
            progressRatio: 0
        });

        try {
            await startSimulationRun(testConfig);
        } catch (error) {
            console.error('Error:', error);
            currentSimulationJobId = null;
            setSimulationBanner({
                state: 'error',
                stage: 'failed',
                message: error.message || 'Failed to connect to the server. Is the Mininet backend running?',
                elapsedSeconds: 0,
                simulationSeconds: currentSimulationSeconds,
                progressRatio: 0,
                isError: true
            });
            alert(error.message || 'Failed to connect to the server. Is the Mininet backend running?');
        } finally {
            runBtn.disabled = false;
            spinner.classList.add('hidden');
        }
    });
});
