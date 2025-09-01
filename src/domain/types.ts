export type ISODate = string;

export interface ExamItem {
  key: string;                    // univoco, es. "MR_knee"
  displayName: string;            // "RM ginocchio"
  modality: "MR"|"CT"|"XR"|"US"|"VISIT"|string;
  bodyPart?: string;              // "knee","abdomen",...
  orderCode: string;              // codice interno ordinabile
  required: string[];             // campi da raccogliere
  askOrder: string[];             // ordine domande
  defaults?: Record<string, any>; // es. { contrast: "none" }
  synonyms?: string[];            // alias per riconoscimento
  tags?: string[];                // filtri rapidi
  version?: string;               // "1.0.0"
}

export interface CatalogSection {
  key: string;                    // es. "MR_MS"
  name: string;                   // "RM muscoloscheletrica"
  sections?: CatalogSection[];    // sottosezioni
  items?: ExamItem[];             // esami foglia
}

export interface MasterCatalog {
  version: number;
  sections: CatalogSection[];
}

export interface TenantManifest {
  tenantId: string;
  catalogVersion: number;
  include: Array<{ section?: string; item?: string }>;
  exclude?: Array<{ item: string }>;
  overrides?: Array<{ key: string; required?: string[]; askOrder?: string[]; defaults?: Record<string,any> }>;
  recognitionPolicy: "active-only"|"recognize-all";
  messages?: {
    notHandledTitle?: string;
    notHandledBody?: string;  // placeholders: {{exam}}, {{alternatives}}
  };
}

export interface EffectiveItem extends ExamItem {}
export interface EffectiveCatalog { 
  items: Record<string, EffectiveItem>; 
  keys: string[]; 
}

export interface RecognitionIndexEntry { 
  pattern: RegExp; 
  key: string; 
  weight: number; 
}

export interface RecognitionIndex { 
  entries: RecognitionIndexEntry[]; 
}

// Editable recognition dictionary loaded from YAML/JSON
export interface RecognitionDictionaryEntry {
  key: string;              // canonical english key, e.g., "knee"
  synonyms: string[];       // italian synonyms, e.g., ["ginocchio"]
}

export interface RecognitionDictionary {
  bodyParts: RecognitionDictionaryEntry[];
  modalities?: RecognitionDictionaryEntry[]; // e.g., MR:["rm","risonanza","risonanza magnetica"], CT:["tc","tac"]
  examPhrases?: Array<{
    examKey: string;        // e.g., "MG_mammo_screening_bi"
    phrases: string[];      // popolari: ["mammografia", "raggi al seno", ...]
  }>;
}

export type TriState = 'checked' | 'indeterminate' | 'unchecked';

// Active tab for embedded dictionary panel
export type DictionaryTab = 'body' | 'modalities' | 'examPhrases';

export interface AppState {
  masterCatalog: MasterCatalog | null;
  tenantManifest: TenantManifest | null;
  effectiveCatalog: EffectiveCatalog | null;
  selectedItem: string | null;
  searchQuery: string;
  modalityFilter: string;
  tagFilter: string;
  errors: string[];
  recognitionDictionary?: RecognitionDictionary | null;
  rightPanelMode?: 'chat' | 'details' | 'dictionary';
  dictionaryTab?: DictionaryTab;
}

export type AppAction = 
  | { type: 'LOAD_MASTER'; payload: MasterCatalog }
  | { type: 'LOAD_MANIFEST'; payload: TenantManifest }
  | { type: 'LOAD_DICTIONARY'; payload: RecognitionDictionary }
  | { type: 'SET_DICTIONARY'; payload: RecognitionDictionary }
  | { type: 'SET_RIGHT_PANEL'; payload: 'chat' | 'details' | 'dictionary' }
  | { type: 'SET_DICTIONARY_TAB'; payload: DictionaryTab }
  | { type: 'SET_POLICY'; payload: 'active-only' | 'recognize-all' }
  | { type: 'TOGGLE_SECTION'; payload: string }
  | { type: 'TOGGLE_ITEM'; payload: string }
  | { type: 'SELECT_ITEM'; payload: string | null }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'SET_MODALITY_FILTER'; payload: string }
  | { type: 'SET_TAG_FILTER'; payload: string }
  | { type: 'EDIT_OVERRIDE'; payload: { key: string; required?: string[]; askOrder?: string[]; defaults?: Record<string,any> } }
  | { type: 'RESET_SELECTION' }
  | { type: 'SET_ERRORS'; payload: string[] };