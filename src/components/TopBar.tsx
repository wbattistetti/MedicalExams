import React, { useRef } from 'react';
import { Upload, Download, Save, FileText, Settings, Edit3, Trash2, MessageSquare, BookOpen, Wrench } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { AppState, AppAction, MasterCatalog, TenantManifest, RecognitionDictionary } from '../domain/types';
import { parseYaml, parseJson, stringifyYaml, stringifyJson } from '../utils/yaml';

interface TopBarProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function TopBar({ state, dispatch }: TopBarProps) {
  const masterFileRef = useRef<HTMLInputElement>(null);
  const manifestFileRef = useRef<HTMLInputElement>(null);
  const dictFileRef = useRef<HTMLInputElement>(null);
  const [showDictEditor, setShowDictEditor] = React.useState(false);
  const [newDictKey, setNewDictKey] = React.useState<string>('');
  const [newDictSynonyms, setNewDictSynonyms] = React.useState<string>('');
  const [highlightKey, setHighlightKey] = React.useState<string | null>(null);
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [hoverKey, setHoverKey] = React.useState<string | null>(null);
  const [editingBodyIdx, setEditingBodyIdx] = React.useState<number | null>(null);
  const [editingModIdx, setEditingModIdx] = React.useState<number | null>(null);

  const addDictionaryEntry = () => {
    const key = newDictKey.trim();
    if (!key) return;
    const synonyms = newDictSynonyms
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const current = state.recognitionDictionary || { bodyParts: [] };
    const exists = current.bodyParts.some(e => e.key.toLowerCase() === key.toLowerCase());
    const next = JSON.parse(JSON.stringify(current));
    if (exists) {
      // Se esiste già, evidenzia la riga esistente
      setHighlightKey(key);
    } else {
      next.bodyParts.push({ key, synonyms });
      dispatch({ type: 'SET_DICTIONARY', payload: next });
      setHighlightKey(key);
    }
    setNewDictKey('');
    setNewDictSynonyms('');
  };

  React.useEffect(() => {
    if (!showDictEditor || !highlightKey) return;
    const el = document.querySelector(`[data-dict-key="${highlightKey}"]`);
    if (el) {
      (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const t = setTimeout(() => setHighlightKey(null), 1200);
    return () => clearTimeout(t);
  }, [highlightKey, showDictEditor]);

  const handleLoadMaster = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        let catalog: MasterCatalog;
        
        if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
          catalog = parseYaml<MasterCatalog>(content);
        } else {
          catalog = parseJson<MasterCatalog>(content);
        }
        
        dispatch({ type: 'LOAD_MASTER', payload: catalog });
      } catch (error) {
        dispatch({ type: 'SET_ERRORS', payload: [`Errore caricamento catalogo: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`] });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleLoadManifest = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        let manifest: TenantManifest;
        
        if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
          manifest = parseYaml<TenantManifest>(content);
        } else {
          manifest = parseJson<TenantManifest>(content);
        }
        
        dispatch({ type: 'LOAD_MANIFEST', payload: manifest });
      } catch (error) {
        dispatch({ type: 'SET_ERRORS', payload: [`Errore caricamento manifest: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`] });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleLoadDictionary = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        let dict: RecognitionDictionary;
        if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
          dict = parseYaml<RecognitionDictionary>(content);
        } else {
          dict = parseJson<RecognitionDictionary>(content);
        }
        dispatch({ type: 'LOAD_DICTIONARY', payload: dict });
      } catch (error) {
        dispatch({ type: 'SET_ERRORS', payload: [`Errore caricamento dizionario: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`] });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleSaveManifest = (format: 'yaml' | 'json') => {
    if (!state.tenantManifest) return;

    try {
      const content = format === 'yaml' 
        ? stringifyYaml(state.tenantManifest)
        : stringifyJson(state.tenantManifest);
      
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `manifest.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      dispatch({ type: 'SET_ERRORS', payload: [`Errore salvataggio: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`] });
    }
  };

  const togglePolicy = () => {
    const newPolicy = state.tenantManifest?.recognitionPolicy === 'active-only' 
      ? 'recognize-all' 
      : 'active-only';
    dispatch({ type: 'SET_POLICY', payload: newPolicy });
  };

  const getStats = () => {
    if (!state.masterCatalog || !state.effectiveCatalog) {
      return { sections: 0, active: 0, total: 0 };
    }

    const totalItems = getAllItemsCount(state.masterCatalog.sections);
    const activeItems = state.effectiveCatalog.keys.length;
    const includedSections = state.tenantManifest?.include.filter(rule => rule.section).length || 0;

    return { sections: includedSections, active: activeItems, total: totalItems };
  };

  const stats = getStats();

  return (
    <div className="border-b bg-white px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold text-gray-900">
            Pannello Selezione Esami
          </h1>
          
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              <Settings className="h-3 w-3" />
              Sezioni: {stats.sections}
            </Badge>
            <Badge variant="default" className="gap-1">
              <FileText className="h-3 w-3" />
              Attivi: {stats.active}
            </Badge>
            <Badge variant="secondary" className="gap-1">
              Totali: {stats.total}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={state.rightPanelMode === 'chat' ? 'default' : 'outline'}
            size="sm"
            onClick={() => dispatch({ type: 'SET_RIGHT_PANEL', payload: 'chat' })}
            className="gap-2"
          >
            <MessageSquare className="h-4 w-4" />
            Chat
          </Button>
          <Button
            variant={state.rightPanelMode === 'details' ? 'default' : 'outline'}
            size="sm"
            onClick={() => dispatch({ type: 'SET_RIGHT_PANEL', payload: 'details' })}
            className="gap-2"
          >
            <BookOpen className="h-4 w-4" />
            Dettagli
          </Button>
          <Button
            variant={state.rightPanelMode === 'dictionary' ? 'default' : 'outline'}
            size="sm"
            onClick={() => dispatch({ type: 'SET_RIGHT_PANEL', payload: 'dictionary' })}
            className="gap-2"
          >
            <Wrench className="h-4 w-4" />
            Dizionario
          </Button>
        </div>
      </div>

      <input
        ref={masterFileRef}
        type="file"
        accept=".json,.yaml,.yml"
        onChange={handleLoadMaster}
        className="hidden"
      />
      
      <input
        ref={manifestFileRef}
        type="file"
        accept=".json,.yaml,.yml"
        onChange={handleLoadManifest}
        className="hidden"
      />

      <input
        ref={dictFileRef}
        type="file"
        accept=".json,.yaml,.yml"
        onChange={handleLoadDictionary}
        className="hidden"
      />

      {showDictEditor && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-md shadow-lg w-[720px] max-w-[95vw] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Dizionario Parti del Corpo</h2>
              <button className="text-sm" onClick={() => setShowDictEditor(false)}>Chiudi</button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto border rounded">
              {/* Row di inserimento rapida */}
              <div className="flex gap-2 p-2 border-b bg-gray-50">
                <input
                  className="w-40 border rounded px-2 py-1"
                  placeholder="Key (EN)"
                  value={newDictKey}
                  onChange={(e) => setNewDictKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addDictionaryEntry();
                  }}
                />
                <input
                  className="flex-1 border rounded px-2 py-1"
                  placeholder="Sinonimi IT separati da virgola"
                  value={newDictSynonyms}
                  onChange={(e) => setNewDictSynonyms(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addDictionaryEntry();
                  }}
                />
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-2 w-40">Key (EN)</th>
                    <th className="text-left p-2">Sinonimi (IT, separati da virgola)</th>
                    <th className="text-right p-2 w-20">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {(state.recognitionDictionary?.bodyParts || []).map((entry, idx) => (
                    <tr
                      key={idx}
                      className={`border-t ${highlightKey === entry.key ? 'bg-yellow-50' : ''}`}
                      data-dict-key={entry.key}
                      onMouseEnter={() => setHoverKey(entry.key)}
                      onMouseLeave={() => setHoverKey(null)}
                      onClick={() => setSelectedKey(entry.key)}
                    >
                      <td className="p-2 align-top">
                        <input
                          className="w-full border rounded px-2 py-1"
                          value={entry.key}
                          readOnly={editingBodyIdx !== idx}
                          onDoubleClick={() => setEditingBodyIdx(idx)}
                          onChange={(e) => {
                            if (editingBodyIdx !== idx) return;
                            const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                            next.bodyParts[idx].key = e.target.value;
                            dispatch({ type: 'SET_DICTIONARY', payload: next });
                          }}
                          onBlur={() => setEditingBodyIdx(null)}
                        />
                      </td>
                      <td className="p-2">
                        <textarea
                          className="w-full border rounded px-2 py-1 h-9 resize-none"
                          rows={1}
                          value={entry.synonyms.join(', ')}
                          placeholder="es.: ginocchio, rotula, compartimento mediale"
                          readOnly={editingBodyIdx !== idx}
                          onDoubleClick={() => setEditingBodyIdx(idx)}
                          onChange={(e) => {
                            if (editingBodyIdx !== idx) return;
                            const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                            next.bodyParts[idx].synonyms = e.target.value
                              .split(',')
                              .map((s: string) => s.trim())
                              .filter((s: string) => s.length > 0);
                            dispatch({ type: 'SET_DICTIONARY', payload: next });
                          }}
                          onBlur={() => setEditingBodyIdx(null)}
                        />
                      </td>
                      <td className="p-2 text-right align-top">
                        {(hoverKey === entry.key || selectedKey === entry.key) && (
                        <button
                          type="button"
                          className="relative z-10 inline-flex items-center justify-center border rounded p-1 text-xs hover:bg-red-50 text-red-600"
                          title="Elimina riga"
                          onClick={() => {
                            const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                            next.bodyParts = next.bodyParts.filter((e: any, i: number) => i !== idx);
                            dispatch({ type: 'SET_DICTIONARY', payload: next });
                            setSelectedKey(null);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Elimina</span>
                        </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* Modality dictionary */}
              <div className="p-2 border-t bg-gray-50 mt-4">
                <h3 className="text-sm font-medium mb-2">Dizionario Sigle (Modalità)</h3>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left p-2 w-40">Sigla</th>
                      <th className="text-left p-2">Sinonimi (IT, separati da virgola)</th>
                      <th className="text-right p-2 w-20">Azioni</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(state.recognitionDictionary?.modalities || []).map((entry, idx) => (
                      <tr
                        key={idx}
                        className="border-t"
                        onMouseEnter={() => setHoverKey(`mod:${idx}`)}
                        onMouseLeave={() => setHoverKey(null)}
                      >
                        <td className="p-2 align-top">
                          <input
                            className="w-full border rounded px-2 py-1"
                            value={entry.key}
                            readOnly={editingModIdx !== idx}
                            onDoubleClick={() => setEditingModIdx(idx)}
                            onChange={(e) => {
                              if (editingModIdx !== idx) return;
                              const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                              next.modalities[idx].key = e.target.value.toUpperCase();
                              dispatch({ type: 'SET_DICTIONARY', payload: next });
                            }}
                            onBlur={() => setEditingModIdx(null)}
                          />
                        </td>
                        <td className="p-2">
                          <textarea
                            className="w-full border rounded px-2 py-1 h-9 resize-none"
                            rows={1}
                            value={entry.synonyms.join(', ')}
                            placeholder="es.: tac, tomografia, ct"
                            readOnly={editingModIdx !== idx}
                            onDoubleClick={() => setEditingModIdx(idx)}
                            onChange={(e) => {
                              if (editingModIdx !== idx) return;
                              const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                              next.modalities[idx].synonyms = e.target.value
                                .split(',')
                                .map((s: string) => s.trim())
                                .filter((s: string) => s.length > 0);
                              dispatch({ type: 'SET_DICTIONARY', payload: next });
                            }}
                            onBlur={() => setEditingModIdx(null)}
                          />
                        </td>
                        <td className="p-2 text-right align-top">
                          {hoverKey === `mod:${idx}` && (
                            <button
                              type="button"
                              className="relative z-10 inline-flex items-center justify-center border rounded p-1 text-xs hover:bg-red-50 text-red-600"
                              title="Elimina riga"
                              onClick={() => {
                                const next = JSON.parse(JSON.stringify(state.recognitionDictionary));
                                next.modalities = next.modalities.filter((_: any, i: number) => i !== idx);
                                dispatch({ type: 'SET_DICTIONARY', payload: next });
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                              <span className="sr-only">Elimina</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end mt-3 gap-2">
                <button
                  className="border rounded px-3 py-1 text-sm"
                  onClick={() => {
                    const blob = new Blob([
                      JSON.stringify(state.recognitionDictionary || { bodyParts: [] }, null, 2)
                    ], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'recognitionDictionary.json';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >Esporta JSON</button>
                <button
                  className="border rounded px-3 py-1 text-sm"
                  onClick={() => setShowDictEditor(false)}
                >Chiudi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getAllItemsCount(sections: any[]): number {
  let count = 0;
  sections.forEach(section => {
    if (section.items) count += section.items.length;
    if (section.sections) count += getAllItemsCount(section.sections);
  });
  return count;
}