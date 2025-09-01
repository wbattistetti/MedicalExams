import React, { useEffect } from 'react';
import { TopBar } from './TopBar';
import { ChatDialog } from './ChatDialog';
import { LeftTree } from './LeftTree';
import { RightDetails } from './RightDetails';
import { DictionaryPanel } from './DictionaryPanel';
import { FooterBar } from './FooterBar';
import { useAppStore } from '../state/store';

export function AppShell() {
  const [state, dispatch] = useAppStore();

  // Carica il catalogo di esempio all'avvio
  useEffect(() => {
    // Carica il catalogo dal file JSON
    fetch('/Exams.json')
      .then(response => response.json())
      .then(catalog => {
        dispatch({ type: 'LOAD_MASTER', payload: catalog });
      })
      .catch(error => {
        console.error('Errore caricamento catalogo:', error);
        dispatch({ type: 'SET_ERRORS', payload: [`Errore caricamento catalogo: ${error.message}`] });
      });
  }, [dispatch]);

  useEffect(() => {
    // Carica dizionario di riconoscimento di default
    fetch('/recognitionDictionary.json')
      .then(response => response.json())
      .then(dict => {
        dispatch({ type: 'LOAD_DICTIONARY', payload: dict });
      })
      .catch(() => {
        // dizionario opzionale: ignora errori
      });
  }, [dispatch]);

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <TopBar state={state} dispatch={dispatch} />
      
      <div className="flex-1 flex overflow-hidden">
        <div className="w-1/2 min-w-[420px] border-r bg-white">
          <LeftTree state={state} dispatch={dispatch} />
        </div>
        <div className="flex-1 overflow-hidden">
          {state.rightPanelMode === 'chat' && (
            <ChatDialog state={state} dispatch={dispatch} />
          )}
          {state.rightPanelMode === 'details' && (
            <RightDetails state={state} dispatch={dispatch} />
          )}
          {state.rightPanelMode === 'dictionary' && (
            <DictionaryPanel state={state} dispatch={dispatch} />
          )}
        </div>
      </div>
      
      <FooterBar state={state} dispatch={dispatch} />
    </div>
  );
}