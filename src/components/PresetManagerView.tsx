import React, { useRef, useState } from 'react';
import { Download, Upload, Star, Copy, Trash2, Plus, RotateCcw } from 'lucide-react';
import { Preset, PresetCategory } from '../types/synth';
import { exportReaperPresetBank, triggerBlobDownload } from '../vst3/juceProjectGenerator';

interface PresetManagerViewProps {
  presets: Preset[];
  activePresetId: string;
  isDirty: boolean;
  onSelectPreset: (preset: Preset) => void;
  onSaveNewPreset: (name: string, category: PresetCategory, notes: string) => void;
  onUpdateActivePreset: () => void;
  onDuplicatePreset: (preset: Preset) => void;
  onDeletePreset: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onInitPatch: () => void;
  onImportPresets: (imported: Preset[]) => void;
}

const CATEGORIES: Array<PresetCategory | 'Усі' | 'Обрані'> = [
  'Усі',
  'Обрані',
  'Bass',
  'Lead',
  'Pad',
  'Arp/Seq',
  'Brass',
  'FX',
];

export const PresetManagerView: React.FC<PresetManagerViewProps> = ({
  presets,
  activePresetId,
  isDirty,
  onSelectPreset,
  onSaveNewPreset,
  onUpdateActivePreset,
  onDuplicatePreset,
  onDeletePreset,
  onToggleFavorite,
  onInitPatch,
  onImportPresets,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PresetCategory | 'Усі' | 'Обрані'>('Усі');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<PresetCategory>('Lead');
  const [newNotes, setNewNotes] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = presets.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.notes.toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;
    if (categoryFilter === 'Усі') return true;
    if (categoryFilter === 'Обрані') return p.favorite;
    return p.category === categoryFilter;
  });

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onSaveNewPreset(newName.trim(), newCategory, newNotes.trim());
    setNewName('');
    setNewNotes('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(presets, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, 'ladder37-presets-bank.json');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const valid = arr.filter((item) => item && item.name && item.params);
      if (valid.length === 0) {
        setImportError('Файл не містить валідних пресетів Ladder-37.');
        return;
      }
      onImportPresets(valid);
    } catch {
      setImportError('Помилка читання JSON файлу пресетів.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const activePreset = presets.find((p) => p.id === activePresetId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      {/* Left Column: Preset Browser Table (8 cols) */}
      <section className="lg:col-span-8 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">Бібліотека пресетів</h2>
            <span className="text-xs font-mono tabular-nums text-zinc-500">
              {filtered.length} із {presets.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук за назвою або описом..."
              className="bg-[#141720] border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-amber-500 w-52"
            />
            <button
              type="button"
              onClick={onInitPatch}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161A23] hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Init Patch
            </button>
          </div>
        </div>

        {/* Category Segmented Filter */}
        <div className="flex flex-wrap items-center gap-1 bg-[#0B0D12] p-1 rounded-md border border-zinc-800/70">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Preset List */}
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-md">
            Жоден пресет не відповідає поточному фільтру. Скиньте пошук або збережіть власний патч праворуч.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70 border border-zinc-800 rounded-md overflow-hidden">
            {filtered.map((preset) => {
              const isSelected = preset.id === activePresetId;
              return (
                <div
                  key={preset.id}
                  onClick={() => onSelectPreset(preset)}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-amber-500/10' : 'bg-[#0D1016] hover:bg-[#141822]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(preset.id);
                      }}
                      className={`p-1 rounded transition-colors ${
                        preset.favorite ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-400'
                      }`}
                      aria-label="Додати в обрані"
                    >
                      <Star className="w-3.5 h-3.5" fill={preset.favorite ? 'currentColor' : 'none'} />
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-semibold truncate ${isSelected ? 'text-amber-300' : 'text-zinc-100'}`}>
                          {preset.name}
                        </span>
                        {isSelected && isDirty && (
                          <span className="text-[11px] font-mono text-amber-400">*змінено</span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 truncate">
                        <span>{preset.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{preset.author}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{preset.params.filterSlope}dB</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{preset.notes || 'Без приміток'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicatePreset(preset);
                      }}
                      className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded transition-colors"
                      title="Дублювати пресет"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {!preset.isFactory && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeletePreset(preset.id);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded transition-colors"
                        title="Видалити пресет"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right Column: Save & Export for REAPER (4 cols) */}
      <section className="lg:col-span-4 bg-[#0F1218] border border-zinc-800 rounded-lg p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <h2 className="text-sm font-semibold text-zinc-100">Збереження та експорт</h2>
          <span className="text-xs font-mono text-zinc-500">JSON / .RPL</span>
        </div>

        {activePreset && !activePreset.isFactory && isDirty && (
          <button
            type="button"
            onClick={onUpdateActivePreset}
            className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold rounded-md transition-colors"
          >
            Оновити «{activePreset.name}»
          </button>
        )}

        <form onSubmit={handleSaveNew} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-400" htmlFor="preset-name-input">
              Назва нового пресету
            </label>
            <input
              id="preset-name-input"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Напр., Dark Studio Sub"
              className="bg-[#141720] border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-400" htmlFor="preset-cat-select">
              Категорія
            </label>
            <select
              id="preset-cat-select"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as PresetCategory)}
              className="bg-[#141720] border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
            >
              <option value="Bass">Bass</option>
              <option value="Lead">Lead</option>
              <option value="Pad">Pad</option>
              <option value="Arp/Seq">Arp/Seq</option>
              <option value="Brass">Brass</option>
              <option value="FX">FX</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-400" htmlFor="preset-notes-input">
              Студійні нотатки (опційно)
            </label>
            <textarea
              id="preset-notes-input"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Призначення, MPE-відгук або рекомендації для міксу..."
              className="bg-[#141720] border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-amber-500 resize-none"
            />
          </div>

          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 py-2 px-4 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Зберегти поточний стан як пресет
          </button>
        </form>

        <div className="border-t border-zinc-800/80 pt-3 flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-300">Експорт та імпорт банків</span>

          <button
            type="button"
            onClick={() => exportReaperPresetBank(presets)}
            className="flex items-center justify-center gap-2 py-2 px-3 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 rounded-md text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Експортувати банк для REAPER (.RPL)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center justify-center gap-1.5 py-2 px-3 bg-[#161A23] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-md text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Експорт JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 py-2 px-3 bg-[#161A23] hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-md text-xs font-medium transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Імпорт JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importError && <p className="text-xs text-rose-400">{importError}</p>}
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Формат <code className="font-mono text-zinc-300">.RPL</code> імпортується напряму у вікні FX у REAPER через кнопку <em>«+» -&gt; Import preset library (.rpl)</em>.
          </p>
        </div>
      </section>
    </div>
  );
};
