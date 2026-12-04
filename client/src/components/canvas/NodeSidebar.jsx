import React from 'react';
import { Cpu, Sliders, Bell, Webhook, Sparkles } from 'lucide-react';

const NODE_TEMPLATES = [
  {
    type: 'sensorNode',
    label: 'IoT Sensor Source',
    desc: 'Stream temperature, vibration, or pressure',
    icon: Cpu,
    accent: 'border-teal-500/60 hover:border-teal-400 text-teal-300',
    defaultData: { sensorId: 'turbine-01', metric: 'temperature' },
  },
  {
    type: 'mathNode',
    label: 'Moving Average',
    desc: 'Smooth noisy telemetry over N packets',
    icon: Sliders,
    accent: 'border-sky-500/60 hover:border-sky-400 text-sky-300',
    defaultData: { operation: 'movingAverage', windowSize: 5 },
  },
  {
    type: 'mathNode',
    label: 'Threshold Filter',
    desc: 'Trigger when value crosses limit',
    icon: Sliders,
    accent: 'border-amber-500/60 hover:border-amber-400 text-amber-300',
    defaultData: { operation: 'threshold', operator: '>', threshold: 80 },
  },
  {
    type: 'actionNode',
    label: 'SMS Alert Action',
    desc: 'Dispatch SMS alert when condition fires',
    icon: Bell,
    accent: 'border-rose-500/60 hover:border-rose-400 text-rose-300',
    defaultData: { actionType: 'sms', target: '+919999999999' },
  },
  {
    type: 'actionNode',
    label: 'Webhook Action',
    desc: 'POST JSON alert payload to endpoint',
    icon: Webhook,
    accent: 'border-purple-500/60 hover:border-purple-400 text-purple-300',
    defaultData: { actionType: 'webhook', target: 'https://example.com/webhook' },
  },
];

export default function NodeSidebar({ onLoadDemoPreset }) {
  const onDragStart = (event, template) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(template));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="w-64 bg-slate-900 text-white p-4 border-r border-slate-800 flex flex-col justify-between overflow-y-auto">
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Rule Graph Nodes
        </h2>
        <p className="text-xs text-slate-400">
          Drag a node onto the canvas and connect handles left-to-right.
        </p>

        <div className="space-y-2.5 pt-1">
          {NODE_TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <div
                key={tpl.label}
                draggable
                onDragStart={(e) => onDragStart(e, tpl)}
                className={`cursor-grab active:cursor-grabbing bg-slate-800/90 border ${tpl.accent} rounded-lg p-3 transition`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Icon size={16} />
                  <span>{tpl.label}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{tpl.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {onLoadDemoPreset && (
        <div className="pt-4 mt-4 border-t border-slate-800">
          <button
            onClick={onLoadDemoPreset}
            className="w-full flex items-center justify-center gap-1.5 bg-teal-950 hover:bg-teal-900 border border-teal-700 text-teal-200 text-xs font-semibold py-2 px-3 rounded transition"
          >
            <Sparkles size={14} />
            Load Turbine Overheat Demo
          </button>
        </div>
      )}
    </aside>
  );
}