import React, { useRef } from 'react';
import { Play, Pause, Plus, UploadCloud, Zap, Download, FolderUp } from 'lucide-react';

export default function WorkflowToolbar({
  workflowName,
  setWorkflowName,
  savedWorkflows = [],
  activeWorkflowId = '',
  isActive = true,
  onSelectWorkflow,
  onNewWorkflow,
  onToggleActive,
  onDeploy,
  onSimulatePulse,
  onExportJson,
  onImportJson,
  statusMsg = '',
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      onImportJson?.(e.target?.result);
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between text-white">
      <div className="flex items-center gap-2.5">
        <span className="font-bold text-teal-400 tracking-wide">NEXUSFLOW</span>

        <select
          value={activeWorkflowId}
          onChange={(e) => onSelectWorkflow?.(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-200"
        >
          <option value="">-- New Unsaved Graph --</option>
          {savedWorkflows.map((wf) => (
            <option key={wf._id || wf.workflowId} value={wf._id || wf.workflowId}>
              {wf.name} {wf.isActive ? '●' : '○'}
            </option>
          ))}
        </select>

        <button
          onClick={onNewWorkflow}
          title="Clear Canvas"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-slate-300"
        >
          <Plus size={15} />
        </button>

        <input
          type="text"
          value={workflowName}
          onChange={(e) => setWorkflowName?.(e.target.value)}
          placeholder="Rule Pipeline Name"
          className="bg-slate-800 border border-slate-700 rounded px-3 py-1 text-sm w-48"
        />
      </div>

      <div className="flex items-center gap-2.5">
        {statusMsg && <span className="text-xs text-amber-300 max-w-xs truncate">{statusMsg}</span>}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium px-2.5 py-1.5 rounded"
        >
          <FolderUp size={14} />
          Import
        </button>

        <button
          onClick={onExportJson}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium px-2.5 py-1.5 rounded"
        >
          <Download size={14} />
          Export
        </button>

        <button
          onClick={onSimulatePulse}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-3 py-1.5 rounded"
        >
          <Zap size={14} />
          Test Glow
        </button>

        {activeWorkflowId && (
          <button
            onClick={onToggleActive}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded border ${
              isActive
                ? 'bg-emerald-950 border-emerald-600 text-emerald-300'
                : 'bg-slate-800 border-slate-600 text-slate-400'
            }`}
          >
            {isActive ? <Pause size={14} /> : <Play size={14} />}
            {isActive ? 'Active' : 'Paused'}
          </button>
        )}

        <button
          onClick={onDeploy}
          className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold px-3.5 py-1.5 rounded shadow"
        >
          <UploadCloud size={16} />
          Deploy
        </button>
      </div>
    </header>
  );
}