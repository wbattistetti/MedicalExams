import React, { useState, useEffect } from 'react';
import { Save, RotateCcw, Eye, Edit3, Tag, Code, Stethoscope } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { AppState, AppAction, ExamItem } from '../domain/types';

interface RightDetailsProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function RightDetails({ state, dispatch }: RightDetailsProps) {
  const [editMode, setEditMode] = useState(false);
  const [editRequired, setEditRequired] = useState<string>('');
  const [editAskOrder, setEditAskOrder] = useState<string>('');
  const [editDefaults, setEditDefaults] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);

  const selectedItem = state.selectedItem && state.effectiveCatalog?.items[state.selectedItem];
  const originalItem = state.selectedItem && state.masterCatalog ? 
    findItemInMaster(state.masterCatalog.sections, state.selectedItem) : null;

  useEffect(() => {
    if (selectedItem) {
      setEditRequired(selectedItem.required.join(', '));
      setEditAskOrder(selectedItem.askOrder.join(', '));
      setEditDefaults(JSON.stringify(selectedItem.defaults || {}, null, 2));
      setEditMode(false);
    }
  }, [selectedItem]);

  const handleSaveOverride = () => {
    if (!selectedItem) return;

    try {
      const required = editRequired.split(',').map(s => s.trim()).filter(Boolean);
      const askOrder = editAskOrder.split(',').map(s => s.trim()).filter(Boolean);
      const defaults = editDefaults.trim() ? JSON.parse(editDefaults) : {};

      dispatch({
        type: 'EDIT_OVERRIDE',
        payload: {
          key: selectedItem.key,
          required,
          askOrder,
          defaults
        }
      });
      
      setEditMode(false);
    } catch (error) {
      dispatch({ 
        type: 'SET_ERRORS', 
        payload: [`Errore salvataggio override: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`] 
      });
    }
  };

  const handleResetToDefault = () => {
    if (!originalItem) return;
    
    setEditRequired(originalItem.required.join(', '));
    setEditAskOrder(originalItem.askOrder.join(', '));
    setEditDefaults(JSON.stringify(originalItem.defaults || {}, null, 2));
  };

  const hasChanges = () => {
    if (!originalItem) return false;
    
    const currentRequired = editRequired.split(',').map(s => s.trim()).filter(Boolean);
    const currentAskOrder = editAskOrder.split(',').map(s => s.trim()).filter(Boolean);
    let currentDefaults = {};
    
    try {
      currentDefaults = editDefaults.trim() ? JSON.parse(editDefaults) : {};
    } catch {
      return true; // Invalid JSON counts as change
    }
    
    return (
      JSON.stringify(currentRequired) !== JSON.stringify(originalItem.required) ||
      JSON.stringify(currentAskOrder) !== JSON.stringify(originalItem.askOrder) ||
      JSON.stringify(currentDefaults) !== JSON.stringify(originalItem.defaults || {})
    );
  };

  if (!selectedItem) {
    return (
      <div className="flex-1 bg-white p-6">
        <div className="h-full flex items-center justify-center text-gray-500">
          <div className="text-center">
            <Stethoscope className="mx-auto h-12 w-12 mb-4 text-gray-300" />
            <p>Seleziona un esame per vedere i dettagli</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white p-6 overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {selectedItem.displayName}
            </h2>
            <div className="flex items-center gap-2 mb-4">
              <Badge variant="default">{selectedItem.modality}</Badge>
              {selectedItem.bodyPart && (
                <Badge variant="outline">{selectedItem.bodyPart}</Badge>
              )}
              <Badge variant="secondary" className="gap-1">
                <Code className="h-3 w-3" />
                {selectedItem.orderCode}
              </Badge>
              {selectedItem.version && (
                <Badge variant="outline">v{selectedItem.version}</Badge>
              )}
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPreview(!showPreview)}
              className="gap-2"
            >
              <Eye className="h-4 w-4" />
              Anteprima
            </Button>
            <Button
              variant={editMode ? "default" : "outline"}
              size="sm"
              onClick={() => setEditMode(!editMode)}
              className="gap-2"
            >
              <Edit3 className="h-4 w-4" />
              {editMode ? 'Annulla' : 'Modifica'}
            </Button>
          </div>
        </div>

        {/* Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Configurazione Esame</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Campi Richiesti
              </label>
              {editMode ? (
                <Input
                  value={editRequired}
                  onChange={(e) => setEditRequired(e.target.value)}
                  placeholder="laterality, contrast, indication"
                />
              ) : (
                <div className="flex flex-wrap gap-1">
                  {selectedItem.required.map(field => (
                    <Badge key={field} variant="outline">{field}</Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ordine Domande
              </label>
              {editMode ? (
                <Input
                  value={editAskOrder}
                  onChange={(e) => setEditAskOrder(e.target.value)}
                  placeholder="laterality, contrast, indication"
                />
              ) : (
                <div className="flex flex-wrap gap-1">
                  {selectedItem.askOrder.map((field, index) => (
                    <Badge key={field} variant="secondary" className="gap-1">
                      <span className="text-xs">{index + 1}</span>
                      {field}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Valori Default
              </label>
              {editMode ? (
                <textarea
                  value={editDefaults}
                  onChange={(e) => setEditDefaults(e.target.value)}
                  className="w-full h-20 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder='{ "contrast": "none" }'
                />
              ) : (
                <pre className="text-xs bg-gray-50 p-3 rounded-md overflow-x-auto">
                  {JSON.stringify(selectedItem.defaults || {}, null, 2)}
                </pre>
              )}
            </div>

            {editMode && (
              <div className="flex gap-2 pt-4 border-t">
                <Button onClick={handleSaveOverride} className="gap-2">
                  <Save className="h-4 w-4" />
                  Salva Override
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleResetToDefault}
                  className="gap-2"
                  disabled={!hasChanges()}
                >
                  <RotateCcw className="h-4 w-4" />
                  Ripristina Default
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Synonyms */}
        {selectedItem.synonyms && selectedItem.synonyms.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Tag className="h-5 w-5" />
                Sinonimi per Riconoscimento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1">
                {selectedItem.synonyms.map(synonym => (
                  <Badge key={synonym} variant="outline" className="text-xs">
                    {synonym}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tags */}
        {selectedItem.tags && selectedItem.tags.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tag</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1">
                {selectedItem.tags.map(tag => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Preview Dialog */}
        {showPreview && (
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader>
              <CardTitle className="text-lg text-blue-900">
                Anteprima Dialogo Utente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <p className="text-sm text-blue-800">
                  <strong>Esame:</strong> {selectedItem.displayName}
                </p>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-blue-900">Domande in ordine:</p>
                  {selectedItem.askOrder.map((field, index) => (
                    <div key={field} className="flex items-center gap-2 text-sm text-blue-800">
                      <span className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-medium">
                        {index + 1}
                      </span>
                      <span>{field}</span>
                      {selectedItem.defaults?.[field] && (
                        <Badge variant="outline" className="text-xs">
                          default: {String(selectedItem.defaults[field])}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function findItemInMaster(sections: any[], itemKey: string): ExamItem | null {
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