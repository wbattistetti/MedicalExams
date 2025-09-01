import { useReducer } from 'react';
import { AppState, AppAction, TenantManifest, RecognitionDictionary } from '../domain/types';
import { mergeToEffective } from '../domain/merge';
import { validateManifest } from '../domain/validators';
import { getSectionItemKeys, calculateTriState } from '../utils/tree';

const initialState: AppState = {
  masterCatalog: null,
  tenantManifest: null,
  effectiveCatalog: null,
  selectedItem: null,
  searchQuery: '',
  modalityFilter: '',
  tagFilter: '',
  errors: [],
  recognitionDictionary: null,
  rightPanelMode: 'details',
  dictionaryTab: 'body'
};

function createDefaultManifest(tenantId: string, catalogVersion: number): TenantManifest {
  return {
    tenantId,
    catalogVersion,
    include: [],
    exclude: [],
    overrides: [],
    recognitionPolicy: 'recognize-all',
    messages: {
      notHandledTitle: 'Esame non disponibile in questa sede',
      notHandledBody: 'Hai chiesto {{exam}}. Possiamo proporre: {{alternatives}}.'
    }
  };
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'LOAD_MASTER': {
      const master = action.payload;
      let manifest = state.tenantManifest;
      
      // Se non c'è manifest, creane uno di default
      if (!manifest) {
        manifest = createDefaultManifest('default_tenant', master.version);
      }
      
      const effective = mergeToEffective(master, manifest);
      const errors = validateManifest(manifest, master, effective);
      
      return {
        ...state,
        masterCatalog: master,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        errors
      };
    }
    case 'LOAD_DICTIONARY': {
      return { ...state, recognitionDictionary: sortDictionary(action.payload) };
    }

    case 'SET_DICTIONARY': {
      return { ...state, recognitionDictionary: sortDictionary(action.payload) };
    }

    case 'SET_RIGHT_PANEL': {
      return { ...state, rightPanelMode: action.payload };
    }
    case 'SET_DICTIONARY_TAB': {
      return { ...state, dictionaryTab: action.payload };
    }
    
    case 'LOAD_MANIFEST': {
      const manifest = action.payload;
      if (!state.masterCatalog) {
        return { ...state, errors: ['Carica prima il catalogo master'] };
      }
      
      const effective = mergeToEffective(state.masterCatalog, manifest);
      const errors = validateManifest(manifest, state.masterCatalog, effective);
      
      return {
        ...state,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        errors
      };
    }
    
    case 'SET_POLICY': {
      if (!state.tenantManifest) return state;
      
      const updatedManifest = {
        ...state.tenantManifest,
        recognitionPolicy: action.payload
      };
      
      const effective = state.masterCatalog ? 
        mergeToEffective(state.masterCatalog, updatedManifest) : null;
      
      return {
        ...state,
        tenantManifest: updatedManifest,
        effectiveCatalog: effective
      };
    }
    
    case 'TOGGLE_SECTION': {
      if (!state.tenantManifest || !state.masterCatalog) return state;
      
      const sectionKey = action.payload;
      const manifest = { ...state.tenantManifest };
      
      // Trova la sezione nel catalogo master
      const section = findSectionInMaster(state.masterCatalog.sections, sectionKey);
      if (!section) return state;
      
      // Ottieni tutti gli item della sezione
      const sectionItemKeys = getSectionItemKeys(section);
      const activeCount = sectionItemKeys.filter(key => 
        state.effectiveCatalog!.keys.includes(key)
      ).length;
      
      const triState = calculateTriState(sectionItemKeys.length, activeCount);
      
      if (triState === 'checked') {
        // Sezione completamente selezionata - deseleziona tutto
        manifest.include = manifest.include.filter(rule => rule.section !== sectionKey);
        // Rimuovi anche eventuali item individuali di questa sezione
        manifest.include = manifest.include.filter(rule => 
          !rule.item || !sectionItemKeys.includes(rule.item)
        );
        // Aggiungi tutti gli item agli esclusi se erano inclusi via sezione
        if (!manifest.exclude) manifest.exclude = [];
        sectionItemKeys.forEach(itemKey => {
          if (!manifest.exclude!.some(rule => rule.item === itemKey)) {
            manifest.exclude!.push({ item: itemKey });
          }
        });
      } else {
        // Sezione non completamente selezionata - seleziona tutto
        manifest.include.push({ section: sectionKey });
        // Rimuovi eventuali esclusioni per item di questa sezione
        if (manifest.exclude) {
          manifest.exclude = manifest.exclude.filter(rule => 
            !sectionItemKeys.includes(rule.item)
          );
        }
        // Rimuovi eventuali inclusioni individuali (ora coperte dalla sezione)
        manifest.include = manifest.include.filter(rule => 
          !rule.item || !sectionItemKeys.includes(rule.item)
        );
      }
      
      const effective = mergeToEffective(state.masterCatalog, manifest);
      const errors = validateManifest(manifest, state.masterCatalog, effective);
      
      return {
        ...state,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        errors
      };
    }
    
    case 'TOGGLE_ITEM': {
      if (!state.tenantManifest || !state.masterCatalog) return state;
      
      const itemKey = action.payload;
      const manifest = { ...state.tenantManifest };
      
      const isCurrentlyActive = state.effectiveCatalog?.keys.includes(itemKey) || false;
      
      if (isCurrentlyActive) {
        // L'item è attivo - disattivalo
        manifest.include = manifest.include.filter(rule => rule.item !== itemKey);
        if (!manifest.exclude) manifest.exclude = [];
        if (!manifest.exclude.some(rule => rule.item === itemKey)) {
          manifest.exclude.push({ item: itemKey });
        }
        
        // Controlla se la sezione padre deve essere deselezionata
        const containingSectionKey = findContainingSectionKey(state.masterCatalog.sections, itemKey);
        if (containingSectionKey) {
          const section = findSectionInMaster(state.masterCatalog.sections, containingSectionKey);
          if (section) {
            const sectionItemKeys = getSectionItemKeys(section);
            // Calcola quanti item della sezione saranno ancora attivi dopo questa modifica
            const tempEffective = mergeToEffective(state.masterCatalog, manifest);
            const stillActiveInSection = sectionItemKeys.filter(key => 
              tempEffective.keys.includes(key)
            ).length;
            
            // Se non ci sono più item attivi nella sezione, rimuovi l'inclusione della sezione
            if (stillActiveInSection === 0) {
              manifest.include = manifest.include.filter(rule => rule.section !== containingSectionKey);
            }
          }
        }
      } else {
        // L'item non è attivo - attivalo
        if (manifest.exclude) {
          manifest.exclude = manifest.exclude.filter(rule => rule.item !== itemKey);
        }
        manifest.include.push({ item: itemKey });

        // Se dopo l'attivazione tutti gli item della sezione risultano attivi,
        // promuovi la sezione a inclusione di sezione (più semplice da gestire)
        const containingSectionKey = findContainingSectionKey(state.masterCatalog.sections, itemKey);
        if (containingSectionKey) {
          const section = findSectionInMaster(state.masterCatalog.sections, containingSectionKey);
          if (section) {
            const sectionItemKeys = getSectionItemKeys(section);
            const tempEffective = mergeToEffective(state.masterCatalog, manifest);
            const stillActiveInSection = sectionItemKeys.filter(key => tempEffective.keys.includes(key)).length;
            if (stillActiveInSection === sectionItemKeys.length) {
              // Rimuovi inclusioni individuali della sezione e aggiungi la sezione intera
              manifest.include = manifest.include.filter(rule => !rule.item || !sectionItemKeys.includes(rule.item));
              manifest.include.push({ section: containingSectionKey });
              // Mantieni eventuali exclude espliciti (servono per disattivare singoli item)
            }
          }
        }
      }
      
      const effective = mergeToEffective(state.masterCatalog, manifest);
      const errors = validateManifest(manifest, state.masterCatalog, effective);
      
      return {
        ...state,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        errors
      };
    }
    
    case 'SELECT_ITEM':
      return { ...state, selectedItem: action.payload };
    
    case 'SET_SEARCH':
      return { ...state, searchQuery: action.payload };
    
    case 'SET_MODALITY_FILTER':
      return { ...state, modalityFilter: action.payload };
    
    case 'SET_TAG_FILTER':
      return { ...state, tagFilter: action.payload };
    
    case 'EDIT_OVERRIDE': {
      if (!state.tenantManifest || !state.masterCatalog) return state;
      
      const { key, required, askOrder, defaults } = action.payload;
      const manifest = { ...state.tenantManifest };
      
      if (!manifest.overrides) {
        manifest.overrides = [];
      }
      
      // Trova o crea override
      let override = manifest.overrides.find(o => o.key === key);
      if (!override) {
        override = { key };
        manifest.overrides.push(override);
      }
      
      if (required !== undefined) override.required = required;
      if (askOrder !== undefined) override.askOrder = askOrder;
      if (defaults !== undefined) override.defaults = defaults;
      
      const effective = mergeToEffective(state.masterCatalog, manifest);
      const errors = validateManifest(manifest, state.masterCatalog, effective);
      
      return {
        ...state,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        errors
      };
    }
    
    case 'RESET_SELECTION': {
      if (!state.masterCatalog) return state;
      
      const manifest = createDefaultManifest('default_tenant', state.masterCatalog.version);
      const effective = mergeToEffective(state.masterCatalog, manifest);
      
      return {
        ...state,
        tenantManifest: manifest,
        effectiveCatalog: effective,
        selectedItem: null,
        errors: []
      };
    }
    
    case 'SET_ERRORS':
      return { ...state, errors: action.payload };
    
    default:
      return state;
  }
}

export function useAppStore() {
  return useReducer(appReducer, initialState);
}

function sortDictionary(dict: RecognitionDictionary | null | undefined): RecognitionDictionary | null {
  if (!dict) return dict || null;
  const sorted = {
    ...dict,
    bodyParts: [...(dict.bodyParts || [])].sort((a, b) => a.key.localeCompare(b.key))
  };
  return sorted;
}

function findSectionInMaster(sections: any[], sectionKey: string): any {
  for (const section of sections) {
    if (section.key === sectionKey) return section;
    if (section.sections) {
      const found = findSectionInMaster(section.sections, sectionKey);
      if (found) return found;
    }
  }
  return null;
}

function findContainingSectionKey(sections: any[], itemKey: string): string | null {
  for (const section of sections) {
    if (section.items && section.items.some((item: any) => item.key === itemKey)) {
      return section.key;
    }
    if (section.sections) {
      const found = findContainingSectionKey(section.sections, itemKey);
      if (found) return found;
    }
  }
  return null;
}