import React from 'react';
import { History, Trash } from 'lucide-react';

export default function CanvasActivityLog({ logs = [], onClearLogs }) {
  return (
    <div className="bg-slate-900 border-t border-slate-800 px-4 py-2.5 text-white">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <History size={13} className="text-teal-400" />
          <span>Canvas Event Log ({logs.length})</span>
        </div>

        {logs.length > 0 && (
          <button
            onClick={onClearLogs}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
          >
            <Trash size={11} />
            Clear
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <p className="text-xs text-slate-500">
          No canvas events recorded yet. Interact with nodes, wires, or presets to see activity here.
        </p>
      ) : (
        <div className="max-h-20 overflow-y-auto space-y-1 pr-1">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="text-xs flex items-center justify-between bg-slate-950/70 border border-slate-800/80 rounded px-2.5 py-1"
            >
              <span className="text-slate-200 truncate">{entry.message}</span>
              <span className="text-[11px] text-slate-500 shrink-0 ml-3">{entry.time}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}