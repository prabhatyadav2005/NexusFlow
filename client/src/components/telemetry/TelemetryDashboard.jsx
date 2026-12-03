import React, { useState, useEffect } from 'react';
import { Activity, AlertTriangle, BellRing, Radio, Trash2 } from 'lucide-react';

const INITIAL_READINGS = [
  { id: 'r-1', sensorId: 'turbine-01', metric: 'temperature', value: 74.2, unit: '°C', status: 'normal', time: 'Just now' },
  { id: 'r-2', sensorId: 'turbine-01', metric: 'vibration', value: 18.4, unit: 'Hz', status: 'normal', time: 'Just now' },
  { id: 'r-3', sensorId: 'boiler-02', metric: 'pressure', value: 112.0, unit: 'PSI', status: 'normal', time: 'Just now' },
];

export default function TelemetryDashboard() {
  const [liveFeed, setLiveFeed] = useState(true);
  const [readings, setReadings] = useState(INITIAL_READINGS);
  const [alerts, setAlerts] = useState([
    {
      id: 'a-init',
      sensorId: 'turbine-01',
      message: 'Baseline telemetry nominal across active nodes.',
      severity: 'info',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    },
  ]);

  const pushAlert = (sensorId, message, severity = 'warning') => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setAlerts((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, sensorId, message, severity, time },
      ...prev.slice(0, 19),
    ]);
  };

  const handleTriggerBreach = () => {
    const spikedTemp = (84 + Math.random() * 11).toFixed(1);
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    setReadings((prev) => [
      {
        id: `${Date.now()}_spike`,
        sensorId: 'turbine-01',
        metric: 'temperature',
        value: Number(spikedTemp),
        unit: '°C',
        status: 'alert',
        time,
      },
      ...prev.slice(0, 14),
    ]);

    pushAlert(
      'turbine-01',
      `Threshold breached: temperature at ${spikedTemp}°C (> 80°C). Alert action dispatched.`,
      'critical'
    );
  };

  const handleClearAlerts = () => {
    setAlerts([]);
  };

  useEffect(() => {
    if (!liveFeed) return;

    const timer = setInterval(() => {
      const nextTemp = Number((71 + Math.random() * 14).toFixed(1));
      const nextVib = Number((15 + Math.random() * 9).toFixed(1));
      const time = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setReadings((prev) => [
        {
          id: `${Date.now()}_t`,
          sensorId: 'turbine-01',
          metric: 'temperature',
          value: nextTemp,
          unit: '°C',
          status: nextTemp > 80 ? 'alert' : 'normal',
          time,
        },
        {
          id: `${Date.now()}_v`,
          sensorId: 'turbine-01',
          metric: 'vibration',
          value: nextVib,
          unit: 'Hz',
          status: nextVib > 22 ? 'alert' : 'normal',
          time,
        },
        ...prev.slice(0, 13),
      ]);

      if (nextTemp > 80) {
        pushAlert(
          'turbine-01',
          `Auto-detected temperature ${nextTemp}°C exceeding 80°C threshold.`,
          'warning'
        );
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [liveFeed]);

  const latestTemp = readings.find((r) => r.metric === 'temperature')?.value ?? 74.2;
  const latestVib = readings.find((r) => r.metric === 'vibration')?.value ?? 18.4;

  return (
    <div className="h-full overflow-y-auto bg-slate-950 text-white p-5 space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Activity size={18} className="text-teal-400" />
            Live Telemetry &amp; Rule Alerts
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Simulated sensor stream &amp; threshold alert feed (ready for Socket.io &amp; Recharts integration).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setLiveFeed((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded border transition ${
              liveFeed
                ? 'bg-teal-950 border-teal-600 text-teal-300'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Radio size={14} className={liveFeed ? 'animate-pulse' : ''} />
            {liveFeed ? 'Stream Active' : 'Stream Paused'}
          </button>

          <button
            onClick={handleTriggerBreach}
            className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-bold px-3 py-1.5 rounded transition"
          >
            <BellRing size={14} />
            Simulate Overheat Alert
          </button>

          {alerts.length > 0 && (
            <button
              onClick={handleClearAlerts}
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold px-3 py-1.5 rounded transition"
            >
              <Trash2 size={14} />
              Clear Alerts
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <span className="text-xs text-slate-400">Turbine-01 Temperature</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className={`text-2xl font-bold ${latestTemp > 80 ? 'text-red-400' : 'text-teal-300'}`}>
              {latestTemp} °C
            </span>
            <span className="text-[11px] text-slate-500">Threshold: &gt; 80°C</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <span className="text-xs text-slate-400">Turbine-01 Vibration</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className={`text-2xl font-bold ${latestVib > 22 ? 'text-amber-400' : 'text-sky-300'}`}>
              {latestVib} Hz
            </span>
            <span className="text-[11px] text-slate-500">Nominal: &lt; 22 Hz</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
          <span className="text-xs text-slate-400">Recent Alerts Logged</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-300">{alerts.length}</span>
            <span className="text-[11px] text-slate-500">Rolling buffer (max 20)</span>
          </div>
        </div>
      </div>

      {/* Alerts + Recent Readings Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <AlertTriangle size={14} />
            Triggered Alerts
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No active alerts in queue.</p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded px-3 py-2 border text-xs flex items-start justify-between gap-3 ${
                    alert.severity === 'critical'
                      ? 'bg-red-950/50 border-red-800/70 text-red-200'
                      : alert.severity === 'warning'
                      ? 'bg-amber-950/40 border-amber-800/60 text-amber-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300'
                  }`}
                >
                  <div>
                    <span className="font-semibold mr-1.5">[{alert.sensorId}]</span>
                    <span>{alert.message}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{alert.time}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-teal-400">
            Incoming Telemetry Packets
          </h3>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5 pr-2">Sensor</th>
                  <th className="py-1.5 pr-2">Metric</th>
                  <th className="py-1.5 pr-2">Value</th>
                  <th className="py-1.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {readings.map((row) => (
                  <tr key={row.id}>
                    <td className="py-1.5 pr-2 font-medium text-slate-200">{row.sensorId}</td>
                    <td className="py-1.5 pr-2 text-slate-400">{row.metric}</td>
                    <td
                      className={`py-1.5 pr-2 font-mono ${
                        row.status === 'alert' ? 'text-red-400 font-semibold' : 'text-teal-300'
                      }`}
                    >
                      {row.value} {row.unit}
                    </td>
                    <td className="py-1.5 text-right text-slate-500">{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}