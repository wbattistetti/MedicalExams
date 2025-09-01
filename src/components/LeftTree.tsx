import React from 'react';
import { Search, Filter, ChevronDown, ChevronRight, Folder, FileText, FilePlus } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Checkbox } from './ui/checkbox';
import { AppState, AppAction, CatalogSection } from '../domain/types';
import { calculateTriState, getSectionItemKeys } from '../utils/tree';

interface LeftTreeProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export function LeftTree({ state, dispatch }: LeftTreeProps) {
  const [expandedSections, setExpandedSections] = React.useState<Set<string>>(new Set());

  const toggleSection = (sectionKey: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionKey)) {
        newSet.delete(sectionKey);
      } else {
        newSet.add(sectionKey);
      }
      return newSet;
    });
  };

  const handleSectionToggle = (sectionKey: string) => {
    dispatch({ type: 'TOGGLE_SECTION', payload: sectionKey });
  };

  const handleItemToggle = (itemKey: string) => {
    dispatch({ type: 'TOGGLE_ITEM', payload: itemKey });
  };

  const handleItemSelect = (itemKey: string) => {
    dispatch({ type: 'SELECT_ITEM', payload: itemKey });
  };

  const renderSection = (section: CatalogSection, level: number = 0) => {
    if (!state.effectiveCatalog) return null;

    const isExpanded = expandedSections.has(section.key);
    const sectionItemKeys = getSectionItemKeys(section);
    const activeCount = sectionItemKeys.filter(key => 
      state.effectiveCatalog!.keys.includes(key)
    ).length;
    const triState = calculateTriState(sectionItemKeys.length, activeCount);

    return (
      <div key={section.key} className={`${level > 0 ? 'ml-4' : ''}`}>
        {/* Section Header */}
        <div className="flex items-center gap-2 py-2 px-3 hover:bg-gray-50 rounded-md group">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleSection(section.key)}
            className="p-0 h-auto w-4 hover:bg-transparent"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-gray-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-gray-500" />
            )}
          </Button>

          <Checkbox
            checked={triState === 'checked'}
            indeterminate={triState === 'indeterminate'}
            onCheckedChange={() => handleSectionToggle(section.key)}
            className="data-[state=indeterminate]:bg-blue-100"
          />

          <Folder className="h-4 w-4 text-blue-600" />
          
          <span className="flex-1 text-sm font-medium text-gray-900">
            {section.name}
          </span>

          <Badge variant="outline" className="text-xs">
            {activeCount}/{sectionItemKeys.length}
          </Badge>
        </div>

        {/* Section Content */}
        {isExpanded && (
          <div className="ml-6">
            {/* Subsections */}
            {section.sections?.map(subsection => 
              renderSection(subsection, level + 1)
            )}

            {/* Items */}
            {section.items?.map(item => {
              const isActive = state.effectiveCatalog!.keys.includes(item.key);
              const isSelected = state.selectedItem === item.key;

              return (
                <div
                  key={item.key}
                  className={`flex items-center gap-2 py-1 px-3 hover:bg-gray-50 rounded-md cursor-pointer group ${
                    isSelected ? 'bg-blue-50 border border-blue-200' : ''
                  }`}
                  onClick={() => handleItemSelect(item.key)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleItemToggle(item.key);
                  }}
                >
                  <div className="w-4" /> {/* Spacer for alignment */}
                  
                  <Checkbox
                    checked={isActive}
                    onCheckedChange={() => {
                      handleItemToggle(item.key);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />

                  <FileText className="h-3 w-3 text-gray-400" />
                  
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 truncate">
                      {item.displayName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs" title="Codice prestazione">
                      {item.orderCode}
                    </Badge>
                    <button
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Aggiungi frasi per questo esame"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next: any = JSON.parse(JSON.stringify(state.recognitionDictionary || { examPhrases: [] }));
                        if (!next.examPhrases) next.examPhrases = [];
                        if (!next.examPhrases.some((r: any) => r.examKey === item.key)) {
                          next.examPhrases.push({ examKey: item.key, phrases: [] });
                          dispatch({ type: 'SET_DICTIONARY', payload: next });
                        }
                        dispatch({ type: 'SET_DICTIONARY_TAB', payload: 'examPhrases' });
                        dispatch({ type: 'SET_RIGHT_PANEL', payload: 'dictionary' });
                      }}
                    >
                      <FilePlus className="h-4 w-4 text-gray-500 hover:text-blue-600" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const filteredSections = React.useMemo(() => {
    if (!state.masterCatalog) return [];
    
    let sections = state.masterCatalog.sections;
    
    // Applica filtri
    if (state.searchQuery || state.modalityFilter || state.tagFilter) {
      sections = sections.map(section => filterSection(section)).filter(Boolean) as CatalogSection[];
    }
    
    return sections;
  }, [state.masterCatalog, state.searchQuery, state.modalityFilter, state.tagFilter]);

  const filterSection = (section: CatalogSection): CatalogSection | null => {
    const filteredItems = section.items?.filter(item => {
      // Filtro ricerca
      if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        const matchesSearch = 
          item.displayName.toLowerCase().includes(query) ||
          item.orderCode.toLowerCase().includes(query) ||
          item.synonyms?.some(syn => syn.toLowerCase().includes(query));
        if (!matchesSearch) return false;
      }
      
      // Filtro modalità
      if (state.modalityFilter && item.modality !== state.modalityFilter) {
        return false;
      }
      
      // Filtro tag
      if (state.tagFilter && !item.tags?.includes(state.tagFilter)) {
        return false;
      }
      
      return true;
    });

    const filteredSubsections = section.sections?.map(filterSection).filter(Boolean) as CatalogSection[];

    // Se non ci sono item o sottosezioni che passano il filtro, escludi la sezione
    if ((!filteredItems || filteredItems.length === 0) && 
        (!filteredSubsections || filteredSubsections.length === 0)) {
      return null;
    }

    return {
      ...section,
      items: filteredItems,
      sections: filteredSubsections
    };
  };

  // Auto-expand sections when searching
  React.useEffect(() => {
    if (state.searchQuery && filteredSections.length > 0) {
      const allSectionKeys = new Set<string>();
      
      function collectSectionKeys(sections: CatalogSection[]) {
        sections.forEach(section => {
          allSectionKeys.add(section.key);
          if (section.sections) {
            collectSectionKeys(section.sections);
          }
        });
      }
      
      collectSectionKeys(filteredSections);
      setExpandedSections(allSectionKeys);
    }
  }, [state.searchQuery, filteredSections]);

  if (!state.masterCatalog) {
    return (
      <div className="flex-1 bg-white p-6 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <Folder className="mx-auto h-12 w-12 mb-4 text-gray-300" />
          <p>Carica un catalogo per iniziare</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white flex flex-col h-full">
      {/* Search and Filters */}
      <div className="border-b p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Cerca esami..."
            value={state.searchQuery}
            onChange={(e) => dispatch({ type: 'SET_SEARCH', payload: e.target.value })}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2">
          <select
            value={state.modalityFilter}
            onChange={(e) => dispatch({ type: 'SET_MODALITY_FILTER', payload: e.target.value })}
            className="flex-1 h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
          >
            <option value="">Tutte le modalità</option>
            <option value="MR">RM</option>
            <option value="CT">TC</option>
            <option value="XR">RX</option>
            <option value="US">US</option>
          </select>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              dispatch({ type: 'SET_SEARCH', payload: '' });
              dispatch({ type: 'SET_MODALITY_FILTER', payload: '' });
              dispatch({ type: 'SET_TAG_FILTER', payload: '' });
            }}
            className="gap-1"
          >
            <Filter className="h-3 w-3" />
            Reset
          </Button>
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredSections.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <FileText className="mx-auto h-8 w-8 mb-2 text-gray-300" />
            <p className="text-sm">Nessun esame trovato</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredSections.map(section => renderSection(section))}
          </div>
        )}
      </div>
    </div>
  );
}