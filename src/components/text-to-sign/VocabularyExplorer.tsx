import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  X, 
  BookOpen, 
  Hand, 
  Info
} from 'lucide-react';
import { Button } from '../ui/Button';
import { 
  ISL_VOCABULARY, 
  ISLSignDefinition, 
  ISL_VOCABULARY_VERSION 
} from '../../config/isl-vocabulary';

interface VocabularyExplorerProps {
  selectedSignId?: string | null;
  onSelectSign?: (sign: ISLSignDefinition) => void;
}

export const VocabularyExplorer: React.FC<VocabularyExplorerProps> = ({
  selectedSignId: initialSelectedSignId,
  onSelectSign
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedHandRequirement, setSelectedHandRequirement] = useState<string>('all');
  const [activeSign, setActiveSign] = useState<ISLSignDefinition | null>(() => {
    if (initialSelectedSignId) {
      return ISL_VOCABULARY.find((s) => s.id === initialSelectedSignId) || null;
    }
    return null;
  });

  useEffect(() => {
    if (initialSelectedSignId) {
      const match = ISL_VOCABULARY.find((s) => s.id === initialSelectedSignId);
      if (match) {
        setActiveSign(match);
      }
    }
  }, [initialSelectedSignId]);

  // Extract unique categories from actual configuration
  const categories = useMemo(() => {
    const cats = new Set<string>();
    ISL_VOCABULARY.forEach((s) => cats.add(s.category));
    return ['all', ...Array.from(cats)];
  }, []);

  // Filtered signs based strictly on query and filters
  const filteredSigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ISL_VOCABULARY.filter((sign) => {
      // Category filter
      if (selectedCategory !== 'all' && sign.category !== selectedCategory) {
        return false;
      }
      // Hand requirement filter
      if (selectedHandRequirement !== 'all' && sign.handRequirement !== selectedHandRequirement) {
        return false;
      }
      // Search query filter
      if (!q) return true;
      const matchesLabel = sign.label.toLowerCase().includes(q);
      const matchesHindi = sign.hindiLabel.toLowerCase().includes(q);
      const matchesId = sign.id.toLowerCase().includes(q);
      const matchesCategory = sign.category.toLowerCase().includes(q);
      const matchesInstruction = sign.instructionPrompt.toLowerCase().includes(q);
      return matchesLabel || matchesHindi || matchesId || matchesCategory || matchesInstruction;
    });
  }, [searchQuery, selectedCategory, selectedHandRequirement]);

  const handleSelect = (sign: ISLSignDefinition) => {
    setActiveSign(sign);
    if (onSelectSign) {
      onSelectSign(sign);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedHandRequirement('all');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 text-sm">
                Interactive ISL Vocabulary Explorer
              </h3>
              <p className="text-[11px] text-slate-500">
                Verified Curriculum Database ({ISL_VOCABULARY_VERSION})
              </p>
            </div>
          </div>

          <span className="text-[11px] font-medium text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-md self-start sm:self-auto">
            {filteredSigns.length} of {ISL_VOCABULARY.length} Signs Indexed
          </span>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-4 space-y-3">
          <div className="relative">
            <label htmlFor="isl-vocab-search" className="sr-only">
              Search Indian Sign Language vocabulary
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="isl-vocab-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by sign (e.g. 'Namaste', 'Water', 'खाना', 'Book')..."
              className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                aria-label="Clear search query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Category:</span>
            {categories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-colors ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
                aria-pressed={selectedCategory === cat}
              >
                {cat === 'all' ? 'All Categories' : cat.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content: Split List and Detail */}
      <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100 min-h-[360px]">
        {/* Left Side: Sign Grid / List (md: 6 cols) */}
        <div className="md:col-span-6 p-4 max-h-[460px] overflow-y-auto space-y-2">
          {filteredSigns.length > 0 ? (
            filteredSigns.map((sign) => {
              const isSelected = activeSign?.id === sign.id;
              return (
                <button
                  type="button"
                  key={sign.id}
                  onClick={() => handleSelect(sign)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-start justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isSelected
                      ? 'bg-indigo-50/70 border-indigo-300 ring-1 ring-indigo-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                  aria-pressed={isSelected}
                  aria-label={`View details for ${sign.label} (${sign.hindiLabel})`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-900">
                        {sign.label}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 font-sans">
                        {sign.hindiLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <span className="capitalize px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200/80">
                        {sign.category.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span className="capitalize">
                        {sign.handRequirement.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span className="capitalize">{sign.motionType}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                      sign.verificationStatus === 'officially_sourced'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {sign.verificationStatus === 'officially_sourced' ? 'ISLRTC' : 'Review'}
                  </span>
                </button>
              );
            })
          ) : (
            /* Empty State */
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Search className="w-5 h-5" />
              </div>
              <h4 className="text-xs font-semibold text-slate-700">
                No matching verified signs found
              </h4>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed">
                {searchQuery
                  ? `No verified entries match "${searchQuery}". This prototype currently indexes 10 verified lexical ISL signs and 1 idle class.`
                  : 'No signs match the selected filter criteria.'}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            </div>
          )}
        </div>

        {/* Right Side: Selected Sign Detail (md: 6 cols) */}
        <div className="md:col-span-6 p-5 flex flex-col justify-between bg-slate-50/30">
          {activeSign ? (
            <div className="space-y-4">
              {/* Header */}
              <div className="pb-3 border-b border-slate-200/80">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                      Category: {activeSign.category.replace('_', ' ')}
                    </span>
                    <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                      {activeSign.label}
                    </h4>
                    <p className="text-xs text-slate-500 font-medium font-sans">
                      Hindi: {activeSign.hindiLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-1 rounded-md ${
                        activeSign.verificationStatus === 'officially_sourced'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {activeSign.verificationStatus === 'officially_sourced'
                        ? 'Verified (ISLRTC)'
                        : 'Requires Expert Confirmation'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSign(null)}
                      className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      aria-label="Close sign details"
                      title="Close sign details"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Execution Instructions */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Hand className="w-3.5 h-3.5 text-indigo-600" />
                  Verified Articulation & Instructions:
                </span>
                <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200/80 leading-relaxed font-normal">
                  {activeSign.instructionPrompt}
                </p>
              </div>

              {/* Technical Specifications Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 block font-medium">Hand Requirement</span>
                  <span className="font-semibold text-slate-800 capitalize">
                    {activeSign.handRequirement.replace('_', ' ')}
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 block font-medium">Motion Dynamic</span>
                  <span className="font-semibold text-slate-800 capitalize">
                    {activeSign.motionType} Gesture
                  </span>
                </div>
              </div>

              {/* Official Source Note */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Curriculum Source Reference:
                </span>
                <p className="text-[11px] text-slate-600 bg-indigo-50/50 border border-indigo-100 p-2.5 rounded-lg leading-relaxed">
                  {activeSign.officialSourceNote || 'Source documentation not explicitly recorded.'}
                </p>
              </div>

              {/* Regional Variant Note */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Regional Variant Information:
                </span>
                <p className="text-[11px] text-slate-600 bg-white border border-slate-200/80 p-2.5 rounded-lg leading-relaxed">
                  {activeSign.regionalVariantNote ? (
                    activeSign.regionalVariantNote
                  ) : (
                    <span className="text-slate-400 italic">None documented / Standard pan-Indian form.</span>
                  )}
                </p>
              </div>

              {/* Honest Asset Status */}
              <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/70 text-[11px] text-amber-900 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Asset Status:</strong> Digital video demonstration and 3D avatar animations are planned for Milestone 4. No synthetic media is fabricated.
                </span>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
                <BookOpen className="w-6 h-6" />
              </div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Select a Sign to View Details
              </h4>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Click any sign in the list on the left to inspect its official ISLRTC curriculum reference, handshape requirements, and articulation notes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
