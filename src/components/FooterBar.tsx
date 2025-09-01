import React from 'react';
import { CheckCircle, RotateCcw, AlertTriangle } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { AppState, AppAction } from '../domain/types';
import { validateManifest } from '../domain/validators';
import { stringifyYaml, stringifyJson } from '../utils/yaml';

interface FooterBarProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function FooterBar({ state, dispatch }: FooterBarProps) {
  // Export rimosso per ora su richiesta

  const handleValidate = () => {
    if (!state.masterCatalog || !state.tenantManifest || !state.effectiveCatalog) {
      dispatch({ type: 'SET_ERRORS', payload: ['Carica catalogo e manifest per validare'] });
      return;
    }

    const errors = validateManifest(
      state.tenantManifest,
      state.masterCatalog,
      state.effectiveCatalog
    );
    
    dispatch({ type: 'SET_ERRORS', payload: errors });
  };

  const handleReset = () => {
    dispatch({ type: 'RESET_SELECTION' });
  };

  const hasErrors = state.errors.length > 0;
  const isValid = !hasErrors && state.tenantManifest && state.effectiveCatalog;

  return (
    <div className="border-t bg-white px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {/* Status */}
          <div className="flex items-center gap-2">
            {isValid ? (
              <Badge variant="default" className="gap-1 bg-green-100 text-green-800 border-green-200">
                <CheckCircle className="h-3 w-3" />
                Configurazione Valida
              </Badge>
            ) : hasErrors ? (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                {state.errors.length} Errori
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                In Configurazione
              </Badge>
            )}
          </div>

          {/* Error Details */}
          {hasErrors && (
            <div className="text-sm text-red-600 max-w-md">
              <details className="cursor-pointer">
                <summary className="hover:text-red-800">
                  Mostra errori ({state.errors.length})
                </summary>
                <ul className="mt-2 space-y-1 text-xs">
                  {state.errors.map((error, index) => (
                    <li key={index} className="flex items-start gap-1">
                      <span className="text-red-400">•</span>
                      <span>{error}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleValidate}
            disabled={!state.tenantManifest}
            className="gap-2"
          >
            <CheckCircle className="h-4 w-4" />
            Valida
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={!state.tenantManifest}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>

          
        </div>
      </div>
    </div>
  );
}

function findItemInMaster(sections: any[], itemKey: string): any {
  for (const section of sections) {
    if (section.items) {
      const item = section.items.find((item: any) => item.key === itemKey);
      if (item) return item;
    }
    if (section.sections) {
      const found = findItemInMaster(section.sections, itemKey);
      if (found) return found;
    }
  }
  return null;
}