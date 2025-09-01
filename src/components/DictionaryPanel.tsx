import React from 'react';
import { Trash2 } from 'lucide-react';
import { AppState, AppAction } from '../domain/types';

interface DictionaryPanelProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function DictionaryPanel({ state, dispatch }: DictionaryPanelProps) {
  const [activeTab, setActiveTab] = React.useState<'body' | 'modalities' | 'examPhrases'>(state.dictionaryTab || 'body');

  React.useEffect(() => {
    if (state.dictionaryTab && state.dictionaryTab !== activeTab) {
      setActiveTab(state.dictionaryTab);
    }
  }, [state.dictionaryTab]);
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
    const current = state.recognitionDictionary || { bodyParts: [], modalities: [] };
    const exists = current.bodyParts?.some(e => e.key.toLowerCase() === key.toLowerCase());
    const next: any = JSON.parse(JSON.stringify(current));
    if (exists) {
      setHighlightKey(key);
    } else {
      if (!next.bodyParts) next.bodyParts = [];
      next.bodyParts.push({ key, synonyms });
      dispatch({ type: 'SET_DICTIONARY', payload: next });
      setHighlightKey(key);
    }
    setNewDictKey('');
    setNewDictSynonyms('');
  };

  React.useEffect(() => {
    if (!highlightKey) return;
    const el = document.querySelector(`[data-dict-key="${highlightKey}"]`);
    if (el) {
      (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const t = setTimeout(() => setHighlightKey(null), 1200);
    return () => clearTimeout(t);
  }, [highlightKey]);

  return (
    <div className="h-full overflow-auto p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex gap-2 mb-3">
          <button className={`px-3 py-1 border rounded text-sm ${activeTab==='body' ? 'bg-blue-600 text-white' : ''}`} onClick={()=>{ setActiveTab('body'); dispatch({ type: 'SET_DICTIONARY_TAB', payload: 'body' }); }}>Parti del corpo</button>
          <button className={`px-3 py-1 border rounded text-sm ${activeTab==='modalities' ? 'bg-blue-600 text-white' : ''}`} onClick={()=>{ setActiveTab('modalities'); dispatch({ type: 'SET_DICTIONARY_TAB', payload: 'modalities' }); }}>Sigle / modalità</button>
          <button className={`px-3 py-1 border rounded text-sm ${activeTab==='examPhrases' ? 'bg-blue-600 text-white' : ''}`} onClick={()=>{ setActiveTab('examPhrases'); dispatch({ type: 'SET_DICTIONARY_TAB', payload: 'examPhrases' }); }}>Frasi esami</button>
        </div>
        {activeTab === 'body' && (
        <>
        <h2 className="text-lg font-semibold mb-3">Dizionario Parti del Corpo</h2>
        <div className="border rounded">
          <div className="flex gap-2 p-2 border-b bg-gray-50">
            <input
              className="w-40 border rounded px-2 py-1 h-8"
              placeholder="Key (EN)"
              value={newDictKey}
              onChange={(e) => setNewDictKey(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addDictionaryEntry(); }}
            />
            <input
              className="flex-1 border rounded px-2 py-1 h-8"
              placeholder="Sinonimi IT separati da virgola"
              value={newDictSynonyms}
              onChange={(e) => setNewDictSynonyms(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addDictionaryEntry(); }}
            />
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left p-2 w-40">Key (EN)</th>
                <th className="text-left p-2">Sinonimi (IT, separati da virgola)</th>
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
                      className="w-full border rounded px-2 py-1 h-8"
                      value={entry.key}
                      readOnly={editingBodyIdx !== idx}
                      onDoubleClick={() => setEditingBodyIdx(idx)}
                      onChange={(e) => {
                        if (editingBodyIdx !== idx) return;
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
                        next.bodyParts[idx].key = e.target.value;
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}
                      onBlur={() => setEditingBodyIdx(null)}
                    />
                  </td>
                  <td className="p-2 relative">
                    <textarea
                      className="w-full border rounded px-2 py-1 h-8 resize-none"
                      rows={1}
                      value={entry.synonyms.join(', ')}
                      placeholder="es.: ginocchio, rotula, compartimento mediale"
                      readOnly={editingBodyIdx !== idx}
                      onDoubleClick={() => setEditingBodyIdx(idx)}
                      onChange={(e) => {
                        if (editingBodyIdx !== idx) return;
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
                        next.bodyParts[idx].synonyms = e.target.value
                          .split(',')
                          .map((s: string) => s.trim())
                          .filter((s: string) => s.length > 0);
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}
                      onBlur={() => setEditingBodyIdx(null)}
                    />
                    {(hoverKey === entry.key || selectedKey === entry.key) && (
                      <button
                        type="button"
                        className="absolute top-1/2 -translate-y-1/2 right-2 z-10 inline-flex items-center justify-center border rounded p-1 text-xs hover:bg-red-50 text-red-600"
                        title="Elimina riga"
                        onClick={() => {
                          const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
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
        </div>
        </>
        )}
        {activeTab === 'modalities' && (
        <div className="p-2 border rounded bg-gray-50">
          <h3 className="text-sm font-medium mb-2">Dizionario Sigle (Modalità)</h3>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left p-2 w-40">Sigla</th>
                <th className="text-left p-2">Sinonimi (IT, separati da virgola)</th>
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
                      className="w-full border rounded px-2 py-1 h-8"
                      value={entry.key}
                      readOnly={editingModIdx !== idx}
                      onDoubleClick={() => setEditingModIdx(idx)}
                      onChange={(e) => {
                        if (editingModIdx !== idx) return;
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
                        next.modalities[idx].key = e.target.value.toUpperCase();
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}
                      onBlur={() => setEditingModIdx(null)}
                    />
                  </td>
                  <td className="p-2 relative">
                    <textarea
                      className="w-full border rounded px-2 py-1 h-8 resize-none"
                      rows={1}
                      value={entry.synonyms.join(', ')}
                      placeholder="es.: tac, tomografia, ct"
                      readOnly={editingModIdx !== idx}
                      onDoubleClick={() => setEditingModIdx(idx)}
                      onChange={(e) => {
                        if (editingModIdx !== idx) return;
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
                        next.modalities[idx].synonyms = e.target.value
                          .split(',')
                          .map((s: string) => s.trim())
                          .filter((s: string) => s.length > 0);
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}
                      onBlur={() => setEditingModIdx(null)}
                    />
                    {hoverKey === `mod:${idx}` && (
                      <button
                        type="button"
                        className="absolute top-1/2 -translate-y-1/2 right-2 z-10 inline-flex items-center justify-center border rounded p-1 text-xs hover:bg-red-50 text-red-600"
                        title="Elimina riga"
                        onClick={() => {
                          const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary));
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
        )}
        {activeTab === 'examPhrases' && (
          <div className="p-2 border rounded">
            <h3 className="text-sm font-medium mb-2">Frasi popolari per esame</h3>
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-2 w-60">Exam Key</th>
                  <th className="text-left p-2">Frasi (separate da virgola)</th>
                </tr>
              </thead>
              <tbody>
                {(state.recognitionDictionary?.examPhrases || []).map((row, idx) => (
                  <tr key={idx} className="border-t" onMouseEnter={()=>setHoverKey(`phr:${idx}`)} onMouseLeave={()=>setHoverKey(null)}>
                    <td className="p-2 align-top">
                      <input className="w-full border rounded px-2 py-1 h-8" value={row.examKey} onChange={(e)=>{
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary||{examPhrases:[]}));
                        next.examPhrases[idx].examKey = e.target.value;
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}/>
                    </td>
                    <td className="p-2 relative">
                      <textarea className="w-full border rounded px-2 py-1 h-8 resize-none" rows={1} value={(row.phrases||[]).join(', ')} onChange={(e)=>{
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary||{examPhrases:[]}));
                        next.examPhrases[idx].phrases = e.target.value.split(',').map(s=>s.trim()).filter(Boolean);
                        dispatch({ type: 'SET_DICTIONARY', payload: next });
                      }}/>
                      {hoverKey===`phr:${idx}` && (
                        <button type="button" className="absolute top-1/2 -translate-y-1/2 right-2 z-10 inline-flex items-center justify-center border rounded p-1 text-xs hover:bg-red-50 text-red-600" onClick={()=>{
                          const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary||{examPhrases:[]}));
                          next.examPhrases = next.examPhrases.filter((_: any,i:number)=> i!==idx);
                          dispatch({ type: 'SET_DICTIONARY', payload: next });
                        }}><Trash2 className="h-4 w-4" /><span className="sr-only">Elimina</span></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


