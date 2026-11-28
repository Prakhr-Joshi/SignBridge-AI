import React from 'react';

interface StatusBadgeProps {
  status: 'active' | 'in-progress' | 'planned' | 'idle' | 'error' | 'ready' | 'completed';
  label?: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, size = 'sm' }) => {
  const configs = {
    completed: {
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
      dot: 'bg-emerald-500',
      defaultLabel: 'Completed'
    },
    active: {
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
      dot: 'bg-emerald-500 animate-pulse',
      defaultLabel: 'Live / Active'
    },
    ready: {
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-indigo-500/20',
      dot: 'bg-indigo-500',
      defaultLabel: 'Ready'
    },
    'in-progress': {
      color: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
      dot: 'bg-amber-500',
      defaultLabel: 'In Development'
    },
    planned: {
      color: 'bg-slate-100 text-slate-600 border-slate-200 ring-slate-400/20',
      dot: 'bg-slate-400',
      defaultLabel: 'Planned'
    },
    idle: {
      color: 'bg-slate-50 text-slate-500 border-slate-200 ring-slate-300/20',
      dot: 'bg-slate-400',
      defaultLabel: 'Inactive'
    },
    error: {
      color: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
      dot: 'bg-rose-500',
      defaultLabel: 'Error / Blocked'
    }
  };

  const current = configs[status];
  const sizeStyles = size === 'sm' ? 'text-xs px-2.5 py-0.5 gap-1.5' : 'text-sm px-3 py-1 gap-2';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${current.color} ${sizeStyles}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
      <span>{label || current.defaultLabel}</span>
    </span>
  );
};
