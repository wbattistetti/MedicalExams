# Manuale Sistema di Selezione Esami Medici

## Indice
1. [Panoramica del Sistema](#panoramica-del-sistema)
2. [Architettura Software](#architettura-software)
3. [Modello Dati](#modello-dati)
4. [Algoritmi Principali](#algoritmi-principali)
5. [Interfaccia Utente](#interfaccia-utente)
6. [Flussi di Lavoro](#flussi-di-lavoro)
7. [Configurazione e Personalizzazione](#configurazione-e-personalizzazione)
8. [Validazione e Sicurezza](#validazione-e-sicurezza)
9. [Estensibilità](#estensibilità)

---

## Panoramica del Sistema

### Scopo
Il sistema è progettato per gestire la selezione e configurazione di esami medici per diverse strutture sanitarie (tenant). Permette di:

- **Definire un catalogo master** completo di tutti gli esami disponibili
- **Configurare cataloghi specifici per tenant** selezionando solo gli esami pertinenti
- **Personalizzare parametri** di raccolta dati per ogni esame
- **Fornire un assistente conversazionale** per la prenotazione guidata
- **Validare configurazioni** per garantire coerenza e completezza

### Casi d'Uso Principali
1. **Amministratore di Sistema**: Gestisce il catalogo master e definisce nuovi esami
2. **Amministratore Tenant**: Configura il subset di esami per la propria struttura
3. **Operatore Prenotazioni**: Usa l'assistente per guidare i pazienti nella prenotazione
4. **Sistema Esterno**: Integra via API per automatizzare prenotazioni

---

## Architettura Software

### Architettura Generale
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   State Mgmt    │    │   Domain Logic  │
│   (React/UI)    │◄──►│   (Reducer)     │◄──►│   (Pure Funcs)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Components    │    │   Actions       │    │   Algorithms    │
│   - TopBar      │    │   - LOAD_*      │    │   - Merge       │
│   - LeftTree    │    │   - TOGGLE_*    │    │   - Validate    │
│   - ChatDialog  │    │   - SET_*       │    │   - Index       │
│   - RightDetails│    │   - EDIT_*      │    │   - DecisionTree│
│   - FooterBar   │    │   - RESET_*     │    │   - Recognition │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Principi Architetturali

#### 1. **Separation of Concerns**
- **Domain Logic**: Logica di business pura, senza dipendenze UI
- **State Management**: Gestione stato centralizzata con reducer pattern
- **UI Components**: Componenti presentazionali riutilizzabili
- **Utils**: Funzioni di utilità generiche

#### 2. **Unidirectional Data Flow**
```
User Action → Dispatch → Reducer → State Update → UI Re-render
```

#### 3. **Immutable State**
- Tutti gli aggiornamenti di stato creano nuovi oggetti
- Garantisce predictabilità e facilita debugging
- Supporta time-travel debugging e undo/redo

#### 4. **Pure Functions**
- Algoritmi implementati come funzioni pure
- Input determinano output senza side effects
- Facilita testing e reasoning

---

## Modello Dati

### Strutture Principali

#### 1. **ExamItem** - Singolo Esame
```typescript
interface ExamItem {
  key: string;                    // Identificatore univoco (es. "MR_knee")
  displayName: string;            // Nome visualizzato (es. "RM ginocchio")
  modality: string;               // Modalità (MR, CT, XR, US, VISIT)
  bodyPart?: string;              // Parte anatomica (knee, abdomen, ...)
  orderCode: string;              // Codice per sistema di ordinazione
  required: string[];             // Campi obbligatori da raccogliere
  askOrder: string[];             // Ordine di presentazione domande
  defaults?: Record<string, any>; // Valori predefiniti
  synonyms?: string[];            // Sinonimi per riconoscimento
  tags?: string[];                // Tag per categorizzazione
  version?: string;               // Versione dell'esame
}
```

#### 2. **CatalogSection** - Sezione Gerarchica
```typescript
interface CatalogSection {
  key: string;                    // Identificatore sezione
  name: string;                   // Nome visualizzato
  sections?: CatalogSection[];    // Sottosezioni (ricorsivo)
  items?: ExamItem[];             // Esami foglia
}
```

#### 3. **MasterCatalog** - Catalogo Completo
```typescript
interface MasterCatalog {
  version: number;                // Versione del catalogo
  sections: CatalogSection[];     // Struttura gerarchica
}
```

#### 4. **TenantManifest** - Configurazione Tenant
```typescript
interface TenantManifest {
  tenantId: string;               // ID struttura
  catalogVersion: number;         // Versione catalogo di riferimento
  include: Array<{                // Regole di inclusione
    section?: string;             // Includi intera sezione
    item?: string;                // Includi singolo esame
  }>;
  exclude?: Array<{               // Regole di esclusione
    item: string;                 // Escludi specifico esame
  }>;
  overrides?: Array<{             // Personalizzazioni
    key: string;                  // Esame da personalizzare
    required?: string[];          // Nuovi campi richiesti
    askOrder?: string[];          // Nuovo ordine domande
    defaults?: Record<string,any>; // Nuovi valori default
  }>;
  recognitionPolicy: "active-only"|"recognize-all"; // Politica riconoscimento
  messages?: {                    // Messaggi personalizzati
    notHandledTitle?: string;
    notHandledBody?: string;      // Placeholders: {{exam}}, {{alternatives}}
  };
}
```

### Relazioni tra Entità

```
MasterCatalog (1) ──► CatalogSection (N) ──► ExamItem (N)
                                │
                                ▼
TenantManifest (1) ──► EffectiveCatalog (1) ──► EffectiveItem (N)
```

---

## Algoritmi Principali

### 1. **Algoritmo di Merge (Master + Manifest → Effective)**

#### Scopo
Combina il catalogo master con il manifest del tenant per produrre il catalogo effettivo.

#### Processo
```typescript
function mergeToEffective(master: MasterCatalog, manifest: TenantManifest): EffectiveCatalog {
  // 1. Raccolta tutti gli item dal master
  const allItems = collectAllItems(master.sections);
  
  // 2. Applica regole di inclusione
  const includedKeys = processIncludeRules(manifest.include, master.sections);
  
  // 3. Applica regole di esclusione
  const excludedKeys = processExcludeRules(manifest.exclude);
  
  // 4. Calcola set finale (inclusi - esclusi)
  const finalKeys = includedKeys.filter(key => !excludedKeys.has(key));
  
  // 5. Applica override personalizzazioni
  const effectiveItems = applyOverrides(finalKeys, allItems, manifest.overrides);
  
  return { items: effectiveItems, keys: Object.keys(effectiveItems) };
}
```

#### Complessità
- **Temporale**: O(n + m) dove n = item totali, m = regole manifest
- **Spaziale**: O(n) per memorizzare catalogo effettivo

### 2. **Algoritmo di Riconoscimento Esami**

#### Scopo
Riconosce l'esame richiesto dall'utente tramite linguaggio naturale.

#### Fasi del Riconoscimento

##### Fase 1: Indicizzazione
```typescript
function buildRecognitionIndex(catalog: EffectiveCatalog): RecognitionIndex {
  const entries: RecognitionIndexEntry[] = [];
  
  Object.values(catalog.items).forEach(item => {
    // Indicizza nome display (peso 100)
    entries.push({
      pattern: new RegExp(escapeRegExp(item.displayName), 'i'),
      key: item.key,
      weight: 100
    });
    
    // Indicizza sinonimi (peso 80)
    item.synonyms?.forEach(synonym => {
      entries.push({
        pattern: new RegExp(escapeRegExp(synonym), 'i'),
        key: item.key,
        weight: 80
      });
    });
  });
  
  return { entries };
}
```

##### Fase 2: Ricerca Fuzzy
```typescript
function searchInIndex(index: RecognitionIndex, query: string): SearchResult[] {
  const results: SearchResult[] = [];
  const normalizedQuery = normalizeQuery(query);
  
  index.entries.forEach(entry => {
    // 1. Exact match (peso +50)
    if (entry.pattern.test(normalizedQuery)) {
      results.push({ key: entry.key, weight: entry.weight + 50 });
    }
    // 2. Partial match (peso +30)
    else if (partialMatch(entry, normalizedQuery)) {
      results.push({ key: entry.key, weight: entry.weight + 30 });
    }
    // 3. Fuzzy word match (peso variabile)
    else {
      const fuzzyWeight = calculateFuzzyMatch(entry, normalizedQuery);
      if (fuzzyWeight > 10) {
        results.push({ key: entry.key, weight: fuzzyWeight });
      }
    }
  });
  
  return deduplicateAndSort(results);
}
```

##### Fase 3: Normalizzazione Termini
```typescript
const TERM_MAPPINGS = {
  modality: {
    'tac': 'CT', 'tc': 'CT', 'ct': 'CT',
    'rm': 'MR', 'mr': 'MR', 'risonanza': 'MR',
    'rx': 'XR', 'radiografia': 'XR'
  },
  bodyPart: {
    'ginocchio': 'knee', 'spalla': 'shoulder',
    'addome': 'abdomen', 'torace': 'chest'
  },
  laterality: {
    'destro': 'right', 'dx': 'right',
    'sinistro': 'left', 'sx': 'left'
  }
};
```

### 3. **Algoritmo Decision Tree per Disambiguazione**

#### Scopo
Guida l'utente attraverso domande progressive per identificare univocamente l'esame.

#### Processo
```typescript
function findPathMatches(catalog: EffectiveCatalog, path: ExamPath): PathMatch {
  // 1. Filtra esami compatibili con path corrente
  let matches = filterByPath(catalog.items, path);
  
  // 2. Se match univoco → completo
  if (matches.length === 1) {
    return { path, items: matches, isComplete: true };
  }
  
  // 3. Se nessun match → errore
  if (matches.length === 0) {
    return { path, items: [], isComplete: false };
  }
  
  // 4. Determina prossimo campo da chiedere
  const nextField = getNextFieldToAsk(matches, path);
  if (!nextField) {
    return { path, items: matches, isComplete: false };
  }
  
  // 5. Genera domanda e opzioni
  const options = getOptionsForField(matches, nextField);
  const question = generateQuestion(nextField, options);
  
  return {
    path, items: matches, isComplete: false,
    nextField, nextOptions: options, nextQuestion: question
  };
}
```

#### Gerarchia Disambiguazione
1. **Modalità** (MR, CT, XR, US) - Priorità massima
2. **Parte Anatomica** (knee, abdomen, chest, ...)
3. **Lateralità** (right, left, bilateral) - Se richiesta
4. **Contrasto** (yes, no) - Se richiesto

### 4. **Algoritmo di Validazione**

#### Scopo
Verifica la coerenza e completezza delle configurazioni.

#### Controlli Implementati
```typescript
function validateManifest(manifest: TenantManifest, master: MasterCatalog, effective: EffectiveCatalog): string[] {
  const errors: string[] = [];
  
  // 1. Controllo versioni
  if (manifest.catalogVersion !== master.version) {
    errors.push(`Versione catalogo non corrispondente`);
  }
  
  // 2. Controllo esistenza riferimenti
  manifest.include.forEach(rule => {
    if (rule.section && !sectionExists(master.sections, rule.section)) {
      errors.push(`Sezione non trovata: ${rule.section}`);
    }
    if (rule.item && !itemExists(master.sections, rule.item)) {
      errors.push(`Item non trovato: ${rule.item}`);
    }
  });
  
  // 3. Controllo coerenza override
  manifest.overrides?.forEach(override => {
    // askOrder ⊆ required
    if (override.askOrder && override.required) {
      const invalidFields = override.askOrder.filter(field => 
        !override.required!.includes(field)
      );
      if (invalidFields.length > 0) {
        errors.push(`askOrder contiene campi non in required: ${invalidFields.join(', ')}`);
      }
    }
  });
  
  // 4. Controllo duplicati orderCode
  const orderCodes = new Set<string>();
  Object.values(effective.items).forEach(item => {
    if (orderCodes.has(item.orderCode)) {
      errors.push(`OrderCode duplicato: ${item.orderCode}`);
    }
    orderCodes.add(item.orderCode);
  });
  
  return errors;
}
```

---

## Interfaccia Utente

### Layout Principale
```
┌─────────────────────────────────────────────────────────────┐
│                        TopBar                               │
│  [Logo] [Stats] [Load] [Policy] [Export]                   │
├─────────────┬─────────────────────────┬─────────────────────┤
│             │                         │                     │
│ ChatDialog  │       LeftTree          │    RightDetails     │
│             │     (Catalog Tree)      │   (Item Details)    │
│ - Messages  │   - Search/Filters      │   - Configuration   │
│ - Input     │   - Hierarchical View   │   - Overrides       │
│ - Options   │   - Checkboxes          │   - Preview         │
│             │   - Selection           │   - Synonyms        │
│             │                         │                     │
├─────────────┴─────────────────────────┴─────────────────────┤
│                       FooterBar                             │
│  [Status] [Errors] [Validate] [Reset] [Export]             │
└─────────────────────────────────────────────────────────────┘
```

### Componenti Principali

#### 1. **TopBar**
- **Caricamento file**: Master catalog e tenant manifest (YAML/JSON)
- **Statistiche**: Contatori sezioni/esami attivi/totali
- **Policy toggle**: Switch tra "active-only" e "recognize-all"
- **Export rapido**: Download configurazione corrente

#### 2. **ChatDialog** (Assistente Conversazionale)
- **Interfaccia chat**: Messaggi bot/utente con timestamp
- **Riconoscimento NLP**: Parse input utente in linguaggio naturale
- **Disambiguazione guidata**: Domande progressive per identificare esame
- **Raccolta dati**: Acquisizione parametri richiesti (indication, eGFR, ...)
- **Debug panel**: Informazioni tecniche per sviluppatori

#### 3. **LeftTree** (Catalogo Gerarchico)
- **Vista ad albero**: Struttura gerarchica espandibile
- **Checkbox tri-state**: 
  - ✓ Checked: Tutti gli item della sezione attivi
  - ◐ Indeterminate: Alcuni item attivi
  - ☐ Unchecked: Nessun item attivo
- **Ricerca e filtri**: Per modalità, tag, testo libero
- **Selezione item**: Click per vedere dettagli nel pannello destro

#### 4. **RightDetails** (Dettagli e Configurazione)
- **Visualizzazione item**: Metadati completi dell'esame selezionato
- **Modalità edit**: Modifica override per required/askOrder/defaults
- **Anteprima dialogo**: Simula conversazione utente
- **Gestione sinonimi**: Visualizzazione termini riconosciuti

#### 5. **FooterBar** (Stato e Azioni)
- **Indicatori stato**: Validazione, errori, completezza
- **Azioni globali**: Validate, Reset, Export finale
- **Dettagli errori**: Espansione per vedere errori specifici

---

## Flussi di Lavoro

### 1. **Setup Iniziale Tenant**

```mermaid
graph TD
    A[Carica Master Catalog] --> B[Crea Manifest Vuoto]
    B --> C[Seleziona Sezioni/Esami]
    C --> D[Configura Override]
    D --> E[Valida Configurazione]
    E --> F{Errori?}
    F -->|Sì| G[Correggi Errori] --> E
    F -->|No| H[Esporta Manifest]
```

#### Dettagli Implementativi
1. **Caricamento Master**: Parse YAML/JSON → Validazione schema → Store in state
2. **Creazione Manifest**: Template default con policy "recognize-all"
3. **Selezione**: Toggle sezioni/item → Aggiornamento include/exclude
4. **Override**: Modifica required/askOrder/defaults per esami specifici
5. **Validazione**: Controlli coerenza → Lista errori
6. **Export**: Serializzazione YAML/JSON → Download

### 2. **Prenotazione Guidata (Chat)**

```mermaid
graph TD
    A[Input Utente] --> B[Parse NLP]
    B --> C[Ricerca Fuzzy]
    C --> D{Match Trovati?}
    D -->|0| E[Messaggio Errore]
    D -->|1| F[Esame Identificato]
    D -->|N>1| G[Disambiguazione]
    G --> H[Domanda Utente]
    H --> I[Risposta Utente]
    I --> J[Aggiorna Path]
    J --> C
    F --> K[Raccolta Dati]
    K --> L[Completamento]
```

#### Algoritmo di Parse NLP
```typescript
function parseUserInput(input: string): ExamPath {
  const normalized = input.toLowerCase();
  const path: ExamPath = {};
  
  // Estrazione modalità (priorità a frasi più lunghe)
  const modalityEntries = Object.entries(TERM_MAPPINGS.modality)
    .sort((a, b) => b[0].length - a[0].length);
  
  for (const [term, value] of modalityEntries) {
    if (normalized.includes(term)) {
      path.modality = value;
      break;
    }
  }
  
  // Ripeti per bodyPart, laterality, contrast...
  return path;
}
```

### 3. **Gestione Stato Tri-State**

#### Algoritmo Calcolo Stato Checkbox
```typescript
function calculateTriState(totalChildren: number, activeChildren: number): TriState {
  if (activeChildren === 0) return 'unchecked';
  if (activeChildren === totalChildren) return 'checked';
  return 'indeterminate';
}
```

#### Propagazione Cambiamenti
```typescript
function toggleSection(sectionKey: string, currentState: AppState): AppState {
  const section = findSection(currentState.masterCatalog.sections, sectionKey);
  const sectionItemKeys = getSectionItemKeys(section);
  const activeCount = countActiveItems(sectionItemKeys, currentState.effectiveCatalog);
  const triState = calculateTriState(sectionItemKeys.length, activeCount);
  
  if (triState === 'checked') {
    // Deseleziona tutto: rimuovi da include, aggiungi a exclude
    return deselectSection(sectionKey, sectionItemKeys, currentState);
  } else {
    // Seleziona tutto: aggiungi a include, rimuovi da exclude
    return selectSection(sectionKey, sectionItemKeys, currentState);
  }
}
```

---

## Configurazione e Personalizzazione

### 1. **Politiche di Riconoscimento**

#### Active-Only
- **Comportamento**: Riconosce solo esami attivi nel tenant
- **Vantaggi**: Evita confusione, guida verso esami disponibili
- **Uso**: Tenant con catalogo molto specifico

#### Recognize-All
- **Comportamento**: Riconosce tutti gli esami del master, suggerisce alternative
- **Vantaggi**: Maggiore flessibilità, gestione richieste "fuori catalogo"
- **Uso**: Tenant con ampio catalogo o hub di riferimento

### 2. **Sistema di Override**

#### Tipi di Override Supportati
```typescript
interface Override {
  key: string;                    // Esame target
  required?: string[];            // Nuova lista campi obbligatori
  askOrder?: string[];            // Nuovo ordine presentazione
  defaults?: Record<string, any>; // Nuovi valori predefiniti
}
```

#### Esempi Pratici
```yaml
overrides:
  - key: MR_knee
    askOrder: [laterality, indication, contrast]  # Cambia ordine
    defaults: { contrast: none }                  # Forza "senza contrasto"
  
  - key: CT_abdomen
    required: [contrast, indication]              # Rimuovi eGFR
    defaults: { contrast: iodine }                # Default iodio
```

### 3. **Messaggi Personalizzati**

#### Template con Placeholder
```yaml
messages:
  notHandledTitle: "Esame non disponibile"
  notHandledBody: "Hai richiesto {{exam}}. Alternative: {{alternatives}}"
```

#### Sostituzione Runtime
```typescript
function formatMessage(template: string, exam: string, alternatives: string[]): string {
  return template
    .replace('{{exam}}', exam)
    .replace('{{alternatives}}', alternatives.join(', '));
}
```

---

## Validazione e Sicurezza

### 1. **Validazione Schema**

#### Controlli Strutturali
- **Formato file**: YAML/JSON ben formato
- **Schema compliance**: Tutti i campi obbligatori presenti
- **Tipi dati**: Validazione tipi per ogni campo
- **Riferimenti**: Esistenza di sezioni/item referenziati

#### Controlli Logici
- **Versioni**: Compatibilità tra master e manifest
- **Coerenza override**: askOrder ⊆ required
- **Unicità**: orderCode non duplicati
- **Completezza**: required non vuoto

### 2. **Gestione Errori**

#### Strategia Multi-Livello
```typescript
// 1. Errori di parsing (file malformati)
try {
  const catalog = parseYaml<MasterCatalog>(content);
} catch (error) {
  dispatch({ type: 'SET_ERRORS', payload: [`Parse error: ${error.message}`] });
}

// 2. Errori di validazione (logica business)
const errors = validateManifest(manifest, master, effective);
dispatch({ type: 'SET_ERRORS', payload: errors });

// 3. Errori runtime (operazioni fallite)
const handleSaveOverride = () => {
  try {
    const defaults = JSON.parse(editDefaults);
    // ... logica salvataggio
  } catch (error) {
    dispatch({ type: 'SET_ERRORS', payload: [`JSON malformato: ${error.message}`] });
  }
};
```

#### Feedback Utente
- **Indicatori visivi**: Badge colorati per stato (valido/errori/warning)
- **Dettagli espandibili**: Lista errori con descrizioni specifiche
- **Prevenzione**: Disabilitazione azioni non valide
- **Recovery**: Suggerimenti per correzione errori

---

## Estensibilità

### 1. **Aggiunta Nuove Modalità**

#### Processo
1. **Estendi enum modalità** in types.ts
2. **Aggiungi mappings** in decisionTree.ts
3. **Aggiorna display names** per UI
4. **Testa riconoscimento** con nuovi termini

#### Esempio
```typescript
// 1. Nuovo tipo
type Modality = "MR"|"CT"|"XR"|"US"|"PET"|"SPECT";

// 2. Nuovi mappings
const TERM_MAPPINGS = {
  modality: {
    // ... esistenti
    'pet': 'PET',
    'tomografia emissione': 'PET',
    'spect': 'SPECT',
    'scintigrafia': 'SPECT'
  }
};

// 3. Display names
const DISPLAY_NAMES = {
  modality: {
    // ... esistenti
    'PET': 'PET/TC',
    'SPECT': 'Scintigrafia'
  }
};
```

### 2. **Nuovi Campi Raccolta Dati**

#### Aggiunta Campo Custom
```typescript
// 1. Estendi ExamItem
interface ExamItem {
  // ... campi esistenti
  customFields?: Array<{
    name: string;
    type: 'text'|'number'|'select'|'boolean';
    required: boolean;
    options?: string[];
    validation?: RegExp;
  }>;
}

// 2. Aggiorna algoritmo raccolta
function getFieldQuestion(field: string): string {
  const customQuestions: Record<string, string> = {
    // ... esistenti
    'patient_id': 'Inserisci il codice paziente:',
    'insurance_type': 'Tipo di assicurazione? (pubblica/privata)',
    'urgency_level': 'Livello urgenza? (routine/urgente/emergenza)'
  };
  
  return customQuestions[field] || `Inserisci valore per ${field}:`;
}
```

### 3. **Integrazione Sistemi Esterni**

#### API Design
```typescript
// Endpoint per riconoscimento
POST /api/recognize
{
  "query": "rm ginocchio destro",
  "tenantId": "clinica_san_luca",
  "context": { "userId": "123", "sessionId": "abc" }
}

Response:
{
  "matches": [
    {
      "examKey": "MR_knee_right",
      "displayName": "RM ginocchio destro",
      "confidence": 0.95,
      "orderCode": "MR_KNEE_R"
    }
  ],
  "needsDisambiguation": false,
  "nextQuestion": null
}

// Endpoint per prenotazione
POST /api/book
{
  "examKey": "MR_knee_right",
  "patientData": {
    "laterality": "right",
    "indication": "dolore post trauma",
    "contrast": "no"
  },
  "tenantId": "clinica_san_luca"
}
```

### 4. **Plugin System**

#### Architettura Plugin
```typescript
interface Plugin {
  name: string;
  version: string;
  hooks: {
    beforeRecognition?: (query: string) => string;
    afterRecognition?: (results: SearchResult[]) => SearchResult[];
    beforeValidation?: (manifest: TenantManifest) => TenantManifest;
    afterMerge?: (effective: EffectiveCatalog) => EffectiveCatalog;
  };
}

// Registro plugin
class PluginManager {
  private plugins: Plugin[] = [];
  
  register(plugin: Plugin) {
    this.plugins.push(plugin);
  }
  
  executeHook<T>(hookName: keyof Plugin['hooks'], data: T): T {
    return this.plugins.reduce((acc, plugin) => {
      const hook = plugin.hooks[hookName];
      return hook ? hook(acc) : acc;
    }, data);
  }
}
```

---

## Performance e Ottimizzazioni

### 1. **Indicizzazione**
- **Pre-computazione**: Indici di ricerca calcolati al caricamento
- **Caching**: Risultati ricerca cachati per query ripetute
- **Lazy loading**: Sezioni caricate on-demand per cataloghi grandi

### 2. **Rendering Ottimizzato**
- **Virtualizzazione**: Lista virtualizzata per migliaia di esami
- **Memoization**: React.memo per componenti costosi
- **Debouncing**: Input search con debounce 300ms

### 3. **Memory Management**
- **Cleanup**: Rimozione listener e timer al unmount
- **Weak references**: Per evitare memory leak in indici
- **Garbage collection**: Pulizia periodica cache obsolete

---

## Algoritmi Avanzati

### 1. **Fuzzy Matching Avanzato**

#### Algoritmo Levenshtein Modificato
```typescript
function calculateEditDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];
  
  // Inizializzazione matrice
  for (let i = 0; i <= str1.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= str2.length; j++) {
    matrix[0][j] = j;
  }
  
  // Calcolo distanza
  for (let i = 1; i <= str1.length; i++) {
    for (let j = 1; j <= str2.length; j++) {
      const cost = str1[i-1] === str2[j-1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i-1][j] + 1,      // Deletion
        matrix[i][j-1] + 1,      // Insertion
        matrix[i-1][j-1] + cost  // Substitution
      );
    }
  }
  
  return matrix[str1.length][str2.length];
}

function calculateSimilarity(str1: string, str2: string): number {
  const distance = calculateEditDistance(str1, str2);
  const maxLength = Math.max(str1.length, str2.length);
  return maxLength === 0 ? 1 : (maxLength - distance) / maxLength;
}
```

### 2. **Algoritmo di Ranking Intelligente**

#### Fattori di Scoring
```typescript
interface ScoringFactors {
  exactMatch: number;        // 100 - Match esatto
  partialMatch: number;      // 80 - Match parziale
  synonymMatch: number;      // 60 - Match sinonimo
  fuzzyMatch: number;        // 40 - Match fuzzy
  modalityBonus: number;     // 20 - Bonus modalità riconosciuta
  bodyPartBonus: number;     // 15 - Bonus parte anatomica
  recentUsage: number;       // 10 - Bonus uso recente
  tenantPreference: number;  // 5 - Preferenza tenant
}

function calculateFinalScore(
  baseScore: number, 
  item: ExamItem, 
  context: SearchContext
): number {
  let score = baseScore;
  
  // Bonus modalità
  if (context.detectedModality === item.modality) {
    score += ScoringFactors.modalityBonus;
  }
  
  // Bonus parte anatomica
  if (context.detectedBodyPart === item.bodyPart) {
    score += ScoringFactors.bodyPartBonus;
  }
  
  // Bonus uso recente
  if (context.recentExams.includes(item.key)) {
    score += ScoringFactors.recentUsage;
  }
  
  // Penalty per esami complessi
  if (item.required.length > 5) {
    score -= 5;
  }
  
  return Math.max(0, Math.min(100, score));
}
```

### 3. **Algoritmo di Ottimizzazione Domande**

#### Minimizzazione Domande
```typescript
function optimizeQuestionOrder(items: ExamItem[], currentPath: ExamPath): string[] {
  // Calcola entropia per ogni campo possibile
  const fields = ['modality', 'bodyPart', 'laterality', 'contrast'];
  const entropies = fields.map(field => ({
    field,
    entropy: calculateFieldEntropy(items, field, currentPath)
  }));
  
  // Ordina per entropia decrescente (massima discriminazione)
  return entropies
    .sort((a, b) => b.entropy - a.entropy)
    .map(e => e.field);
}

function calculateFieldEntropy(items: ExamItem[], field: string, path: ExamPath): number {
  if (path[field]) return 0; // Campo già specificato
  
  const values = getFieldValues(items, field);
  const total = values.reduce((sum, v) => sum + v.count, 0);
  
  // Calcola entropia Shannon
  return values.reduce((entropy, value) => {
    const probability = value.count / total;
    return entropy - (probability * Math.log2(probability));
  }, 0);
}
```

---

## Monitoraggio e Analytics

### 1. **Metriche di Sistema**
- **Tempo riconoscimento**: Latenza media identificazione esami
- **Tasso successo**: % riconoscimenti corretti vs fallimenti
- **Passi disambiguazione**: Numero medio domande per identificazione
- **Utilizzo esami**: Frequenza prenotazione per tipo esame

### 2. **Logging Strutturato**
```typescript
interface LogEvent {
  timestamp: ISODate;
  tenantId: string;
  sessionId: string;
  eventType: 'recognition'|'disambiguation'|'booking'|'error';
  data: {
    query?: string;
    recognizedExam?: string;
    confidence?: number;
    steps?: number;
    errorType?: string;
  };
}
```

### 3. **A/B Testing Framework**
```typescript
interface ExperimentConfig {
  name: string;
  variants: {
    control: AlgorithmConfig;
    treatment: AlgorithmConfig;
  };
  trafficSplit: number; // 0.0 - 1.0
  metrics: string[];
}
```

---

## Deployment e Manutenzione

### 1. **Versioning Strategy**
- **Semantic Versioning**: Major.Minor.Patch per cataloghi
- **Backward Compatibility**: Supporto versioni precedenti manifest
- **Migration Scripts**: Aggiornamento automatico configurazioni

### 2. **Backup e Recovery**
- **Snapshot automatici**: Backup configurazioni prima modifiche
- **Rollback**: Ripristino versioni precedenti
- **Audit trail**: Log completo modifiche con timestamp/utente

### 3. **Monitoring Produzione**
- **Health checks**: Validazione periodica configurazioni
- **Performance monitoring**: Latenza operazioni critiche
- **Error tracking**: Aggregazione e alerting errori
- **Usage analytics**: Statistiche utilizzo per ottimizzazioni

---

## Conclusioni

Il sistema implementa un'architettura modulare e scalabile per la gestione di cataloghi medici multi-tenant. I punti di forza principali sono:

### Vantaggi Architetturali
1. **Separazione responsabilità**: Domain logic separato da UI
2. **Immutabilità**: State management predictable e debuggabile
3. **Composabilità**: Componenti riutilizzabili e testabili
4. **Estensibilità**: Plugin system per customizzazioni

### Vantaggi Algoritmici
1. **Riconoscimento robusto**: Fuzzy matching con normalizzazione termini
2. **Disambiguazione intelligente**: Decision tree ottimizzato
3. **Validazione completa**: Controlli multi-livello per coerenza
4. **Performance**: Indicizzazione e caching per scalabilità

### Vantaggi UX
1. **Interfaccia intuitiva**: Tri-state checkboxes e feedback visivo
2. **Assistente conversazionale**: Guida naturale per utenti non tecnici
3. **Configurazione flessibile**: Override granulari senza complessità
4. **Feedback immediato**: Validazione real-time e preview

Il sistema è pronto per deployment in produzione e può gestire cataloghi di migliaia di esami con performance ottimali e user experience eccellente.