# Network-Delay-and-Throughput-Measurment
A Python-based network performance analysis tool built using Mininet, iPerf3, and Flask to simulate network topologies and measure real-time throughput, delay, and packet loss.
---

## 🚀 Project Overview

This project was developed as part of the Network Protocols and Standards course to analyze network behavior under different traffic conditions. The system creates virtual network topologies using Mininet and performs traffic simulations to evaluate network performance metrics.

The tool helps users understand how throughput and latency behave under varying bandwidth and congestion scenarios.

---

## ✨ Features

- Simulates custom network topologies using Mininet
- Measures throughput using iPerf3
- Calculates delay, RTT, and packet loss statistics
- Generates graphical performance reports
- Flask-based web interface
- Real-time network simulation tracking
- Automatic cleanup of Mininet processes
- Supports configurable network parameters

---

## 🛠️ Technologies Used

- Python
- Flask
- Mininet
- iPerf3
- HTML/CSS/JavaScript
- Matplotlib
- Linux Networking Tools

---

## 📂 Project Structure

```bash
NPS Project/
│── app.py                     # Flask web application
│── main.py                    # Main execution controller
│── mininet_topology.py        # Network topology and simulation
│── throughput_analyzer.py     # Throughput analysis module
│── delay_loss_analyzer.py     # Delay and packet loss analysis
│── report_generator.py        # Graph generation and reporting
│── test_config.py             # Configuration handling
│── templates/                 # HTML frontend files
│── static/                    # CSS and JavaScript assets
