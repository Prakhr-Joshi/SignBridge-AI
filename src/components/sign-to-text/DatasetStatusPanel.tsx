import React, { useState, useEffect, useCallback } from 'react';
import { Database, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { classifierManager } from '../../services/ai/classifier-manager';
import { ISL_VOCABULARY } from '../../config/isl-vocabulary';

interface DatasetStatusPanelProps {
  className?: string;
  onStatusChange?: () => void;
}

export const DatasetStatusPanel: React.FC<DatasetStatusPanelProps> = ({ className = '', onStatusChange }) => {
  const knnClassifier = classifierManager.getKnnClassifier();

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [totalSamples, setTotalSamples] = useState<number>(knnClassifier.getSampleCount());
  const [signers, setSigners] = useState<string[]>(knnClassifier.getSigners());
  const [classDistribution, setClassDistribution] = useState<Record<string, number>>(
    knnClassifier.getClassDistribution()
  );

  const refreshStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      await knnClassifier.loadModel('/data/knn_samples.json');
    } catch {
      // Ignored
    } finally {
      setTotalSamples(knnClassifier.getSampleCount());
      setSigners(knnClassifier.getSigners());
      setClassDistribution(knnClassifier.getClassDistribution());
      setIsLoading(false);
      onStatusChange?.();
    }
  }, [knnClassifier, onStatusChange]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const isReady = totalSamples > 0;
  const coveredClassesCount = Object.keys(classDistribution).filter(
    (k) => (classDistribution[k] || 0) > 0
  ).length;

  return (
    <div className={`bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Database className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Dataset Status (k-NN)
            </h4>
            <span className="text-[10px] text-slate-500">
              Runtime Source: <code className="font-mono text-indigo-600">/data/knn_samples.json</code>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshStatus}
          disabled={isLoading}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors disabled:opacity-50"
          title="Reload dataset from /data/knn_samples.json"
          aria-label="Reload dataset status"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
          <span>{isLoading ? 'Checking...' : 'Check Data'}</span>
        </button>
      </div>

      {/* Status Banner */}
      <div
        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
          isReady
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
            : 'bg-amber-50/80 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2">
          {isReady ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          )}
          <span className="font-semibold text-[11px]">
            {isReady
              ? `Dataset Loaded: ${totalSamples} samples across ${signers.length} signer${signers.length !== 1 ? 's' : ''}`
              : 'No Dataset Loaded: /data/knn_samples.json missing or empty'}
          </span>
        </div>
        <span className="text-[10px] font-medium opacity-80 hidden sm:inline">
          {isReady ? 'Ready for Demo' : 'Zero Mock AI'}
        </span>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] text-slate-400 block font-medium">Total Samples</span>
          <span className="text-sm font-bold text-slate-800">{totalSamples}</span>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] text-slate-400 block font-medium">Signers</span>
          <span className="text-xs font-bold text-indigo-700 truncate block" title={signers.join(', ')}>
            {signers.length > 0 ? signers.join(', ') : 'None'}
          </span>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] text-slate-400 block font-medium">Classes Loaded</span>
          <span className="text-sm font-bold text-slate-800">{coveredClassesCount} / 11</span>
        </div>
      </div>

      {/* Per-Class Distribution Pill Grid */}
      <div>
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
          Per-Class Sample Counts (10 ISL Signs + Idle Noise)
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 text-[11px]">
          {ISL_VOCABULARY.map((sign) => {
            const count = classDistribution[sign.id] || 0;
            const hasData = count > 0;
            return (
              <div
                key={sign.id}
                className={`px-2 py-1 rounded-md border flex items-center justify-between text-[11px] ${
                  hasData
                    ? 'bg-indigo-50/70 border-indigo-200 text-indigo-900 font-medium'
                    : 'bg-slate-50 border-slate-200/60 text-slate-400'
                }`}
                title={`${sign.label}: ${count} samples`}
              >
                <span className="truncate pr-1">{sign.id}</span>
                <span className={`font-mono font-bold ${hasData ? 'text-indigo-700' : 'text-slate-400'}`}>
                  {count}
                </span>
              </div>
            );
          })}
          {/* idle_noise class */}
          <div
            className={`px-2 py-1 rounded-md border flex items-center justify-between text-[11px] ${
              (classDistribution['idle_noise'] || 0) > 0
                ? 'bg-indigo-50/70 border-indigo-200 text-indigo-900 font-medium'
                : 'bg-slate-50 border-slate-200/60 text-slate-400'
            }`}
            title={`Idle / Noise: ${classDistribution['idle_noise'] || 0} samples`}
          >
            <span className="truncate pr-1">idle_noise</span>
            <span
              className={`font-mono font-bold ${
                (classDistribution['idle_noise'] || 0) > 0 ? 'text-indigo-700' : 'text-slate-400'
              }`}
            >
              {classDistribution['idle_noise'] || 0}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
