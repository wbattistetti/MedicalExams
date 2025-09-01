import { EffectiveCatalog, ExamItem, RecognitionDictionary } from './types';

export interface ExamPath {
  modality?: string;
  bodyPart?: string;
  laterality?: string;
  contrast?: string;
  body_subpart?: string;
  // Doppler-specific axes
  exam_family?: string;
  vascular_flow?: 'venous' | 'arterial';
  limb_group?: 'upper' | 'lower';
  [key: string]: string | undefined;
}

export interface PathMatch {
  path: ExamPath;
  items: ExamItem[];
  isComplete: boolean;
  nextField?: string;
  nextOptions?: string[];
  nextQuestion?: string;
  correctionPath?: ExamPath; // when suggesting a correction (e.g., modality swap)
}

// Mappa i termini dell'utente ai valori standardizzati
const TERM_MAPPINGS = {
  modality: {
    'tac': 'CT',
    'tc': 'CT', 
    'ct': 'CT',
    'rm': 'MR',
    'mr': 'MR',
    'risonanza': 'MR',
    'risonanza magnetica': 'MR',
    'rx': 'XR',
    'radiografia': 'XR',
    'raggi': 'XR',
    'eco': 'US',
    'ecografia': 'US',
    'us': 'US'
  },
  bodyPart: {
    // Core MSK
    'ginocchio': 'knee', 'knee': 'knee',
    'spalla': 'shoulder', 'shoulder': 'shoulder',
    'anca': 'hip', 'hip': 'hip',
    'polso': 'wrist', 'wrist': 'wrist',
    'caviglia': 'ankle', 'ankle': 'ankle',
    'mano': 'hand', 'hand': 'hand',
    'piede': 'foot', 'foot': 'foot',
    // Spine
    'colonna lombare': 'lumbar_spine', 'rachide lombare': 'lumbar_spine', 'lombare': 'lumbar_spine', 'lumbar spine': 'lumbar_spine', 'lumbar_spine': 'lumbar_spine',
    'colonna cervicale': 'cervical_spine', 'rachide cervicale': 'cervical_spine', 'cervicale': 'cervical_spine', 'cervical spine': 'cervical_spine', 'cervical_spine': 'cervical_spine',
    // Neuro/Head
    'encefalo': 'brain', 'brain': 'brain',
    'cranio': 'head', 'testa': 'head', 'head': 'head',
    // Abdomen / Pelvis / Chest
    'addome': 'abdomen', 'abdomen': 'abdomen', 'pancia': 'abdomen',
    'pelvi': 'pelvis', 'bacino': 'pelvis', 'pelvis': 'pelvis',
    'torace': 'chest', 'chest': 'chest', 'polmoni': 'chest',
    // ENT examples
    'seni paranasali': 'sinuses', 'seni': 'sinuses', 'paranasali': 'sinuses', 'sinuses': 'sinuses',
    // Fingers/Toes map to hand/foot to allow graceful handling
    'dito': 'hand', 'dita': 'hand',
    'pollice': 'hand', 'indice': 'hand', 'medio': 'hand', 'anulare': 'hand', 'mignolo': 'hand', 'dito mignolo': 'hand',
    'alluce': 'foot', 'dito del piede': 'foot', 'dita del piede': 'foot'
  },
  laterality: {
    'destro': 'right',
    'dx': 'right',
    'right': 'right',
    'destra': 'right',
    'sinistro': 'left',
    'sx': 'left', 
    'left': 'left',
    'sinistra': 'left',
    'bilaterale': 'bilateral',
    'bilateral': 'bilateral',
    'entrambi': 'bilateral',
    'tutti e due': 'bilateral'
  },
  contrast: {
    'con': 'yes',
    'con contrasto': 'yes',
    'with contrast': 'yes',
    'sì': 'yes',
    'si': 'yes',
    'yes': 'yes',
    'iodio': 'yes',
    'gadolinio': 'yes',
    'senza': 'no',
    'senza contrasto': 'no',
    'without contrast': 'no',
    'no': 'no',
    'none': 'no'
  }
};

// Nomi display per le domande
const DISPLAY_NAMES = {
  modality: {
    'CT': 'TAC/TC',
    'MR': 'Risonanza Magnetica',
    'XR': 'Radiografia',
    'US': 'Ecografia'
  },
  bodyPart: {
    'knee': 'ginocchio',
    'shoulder': 'spalla',
    'hip': 'anca',
    'wrist': 'polso',
    'ankle': 'caviglia',
    'hand': 'mano',
    'foot': 'piede',
    'lumbar_spine': 'colonna lombare',
    'cervical_spine': 'colonna cervicale',
    'brain': 'encefalo',
    'head': 'cranio',
    'abdomen': 'addome', 
    'chest': 'torace',
    'pelvis': 'pelvi',
    'sinuses': 'seni paranasali'
  },
  laterality: {
    'right': 'destro',
    'left': 'sinistro',
    'bilateral': 'bilaterale'
  },
  contrast: {
    'yes': 'con contrasto',
    'no': 'senza contrasto'
  }
};

export function parseUserInput(input: string, dictionary?: RecognitionDictionary | null): ExamPath {
  const normalized = input.toLowerCase();
  const path: ExamPath = {};
  
  // Detect exam family "doppler"
  if (normalized.includes('doppler')) {
    path.exam_family = 'doppler';
  }
  
  // Cerca modalità (priorità alle frasi più lunghe) + dictionary
  const dictModPairs: Array<[string,string]> = [];
  if (dictionary?.modalities?.length) {
    dictionary.modalities.forEach(entry => {
      entry.synonyms.forEach(s => dictModPairs.push([s.toLowerCase(), entry.key]));
    });
  }

  const modalityEntries = [...Object.entries(TERM_MAPPINGS.modality), ...dictModPairs]
    .sort((a, b) => b[0].length - a[0].length);
  
  for (const [term, value] of modalityEntries) {
    if (normalized.includes(term)) {
      path.modality = value;
      break;
    }
  }
  
  // Cerca parte del corpo
  // Merge dictionary body part synonyms if provided
  const dictPairs: Array<[string, string]> = [];
  if (dictionary?.bodyParts?.length) {
    dictionary.bodyParts.forEach(entry => {
      entry.synonyms.forEach(s => {
        dictPairs.push([s.toLowerCase(), entry.key]);
      });
    });
  }

  const bodyPartEntries = [...Object.entries(TERM_MAPPINGS.bodyPart), ...dictPairs]
    .sort((a, b) => b[0].length - a[0].length);
    
  for (const [term, value] of bodyPartEntries) {
    if (normalized.includes(term)) {
      path.bodyPart = value;
      break;
    }
  }
  
  // Cerca lateralità
  const lateralityEntries = Object.entries(TERM_MAPPINGS.laterality)
    .sort((a, b) => b[0].length - a[0].length);
    
  for (const [term, value] of lateralityEntries) {
    if (normalized.includes(term)) {
      path.laterality = value;
      break;
    }
  }
  
  // Cerca contrasto
  const contrastEntries = Object.entries(TERM_MAPPINGS.contrast)
    .sort((a, b) => b[0].length - a[0].length);
    
  for (const [term, value] of contrastEntries) {
    if (normalized.includes(term)) {
      path.contrast = value;
      break;
    }
  }
  
  // Doppler specific parsing
  if (path.exam_family === 'doppler') {
    // Flow
    if (/(venos|vene)/.test(normalized)) {
      path.vascular_flow = 'venous';
    }
    if (/(arterios|arterie)/.test(normalized)) {
      path.vascular_flow = 'arterial';
    }
    // Limb group
    if (/(arti superiori|bracci|avambracci)/.test(normalized)) {
      path.limb_group = 'upper';
    }
    if (/(arti inferiori|gamb|cosci|polpacci)/.test(normalized)) {
      path.limb_group = 'lower';
    }
  }
  
  // Cerca sotto-distretto (es. addome completo/superiore/inferiore)
  const subpartPairs: Array<[string, string]> = [
    ['completo', 'complete'], ['completa', 'complete'], ['complete', 'complete'],
    ['superiore', 'upper'], ['alto', 'upper'], ['upper', 'upper'],
    ['inferiore', 'lower'], ['basso', 'lower'], ['lower', 'lower']
  ];
  const subpartEntries = subpartPairs.sort((a, b) => b[0].length - a[0].length);
  for (const [term, value] of subpartEntries) {
    if (normalized.includes(term)) {
      path.body_subpart = value;
      break;
    }
  }
  
  return path;
}

export function findPathMatches(effective: EffectiveCatalog, path: ExamPath): PathMatch {
  const items = Object.values(effective.items);
  
  console.log('=== FIND PATH MATCHES ===');
  console.log('Input path:', path);
  console.log('Available items:', items.length);
  console.log('Items details:', items.map(item => ({
    key: item.key,
    modality: item.modality,
    bodyPart: item.bodyPart,
    required: item.required
  })));
  
  // When doppler family is detected, restrict candidates to vascular doppler items
  const candidateItems = path.exam_family === 'doppler'
    ? items.filter(item => item.key.startsWith('US_doppler_') || (item.tags && item.tags.includes('vascolare')))
    : items;

  // Derive body part for doppler based on axes if not explicitly set
  const effectivePath: ExamPath = { ...path };
  if (!effectivePath.bodyPart && effectivePath.exam_family === 'doppler') {
    const flow = effectivePath.vascular_flow;
    const limb = effectivePath.limb_group;
    if (flow && limb) {
      if (flow === 'venous' && limb === 'lower') effectivePath.bodyPart = 'veins_lower';
      if (flow === 'arterial' && limb === 'lower') effectivePath.bodyPart = 'arteries_lower';
      if (flow === 'venous' && limb === 'upper') effectivePath.bodyPart = 'veins_upper';
      if (flow === 'arterial' && limb === 'upper') effectivePath.bodyPart = 'arteries_upper';
    }
  }

  // Filtra gli esami in base al path corrente
  let matches = candidateItems.filter(item => {
    if (effectivePath.modality && item.modality !== effectivePath.modality) return false;
    if (effectivePath.bodyPart && item.bodyPart !== effectivePath.bodyPart) return false;
    // If user specified contrast preference, bias/filter accordingly
    if (effectivePath.contrast) {
      const wantsContrast = effectivePath.contrast === 'yes';
      const requiresContrast = item.required.includes('contrast');
      const defaultContrast = (item as any).defaults?.contrast as string | undefined;
      const defaultIsNone = defaultContrast ? /^(none|no)$/i.test(defaultContrast) : false;
      // When wants contrast: accept items that require contrast or have default with contrast
      if (wantsContrast) {
        if (!(requiresContrast || (defaultContrast && !defaultIsNone))) return false;
      } else {
        // Wants no contrast: accept items that do not require contrast and prefer default none
        if (requiresContrast) return false;
        if (defaultContrast && !defaultIsNone) return false;
      }
    }
    return true;
  });
  
  console.log('Filtered matches:', matches.length);
  console.log('Matches details:', matches.map(item => ({
    key: item.key,
    modality: item.modality,
    bodyPart: item.bodyPart
  })));
  
  if (matches.length === 0) {
    // Heuristic correction: if modality+bodyPart conflict, try alternative modality for the same bodyPart
    if (effectivePath.modality && effectivePath.bodyPart) {
      const sameBodyPart = candidateItems.filter(i => i.bodyPart === effectivePath.bodyPart);
      const modalCounts = new Map<string, number>();
      sameBodyPart.forEach(i => modalCounts.set(i.modality, (modalCounts.get(i.modality) || 0) + 1));
      // Pick the most common modality for that body part if different
      let bestModality: string | undefined;
      let bestCount = -1;
      for (const [m, c] of modalCounts.entries()) {
        if (m !== effectivePath.modality && c > bestCount) { bestModality = m; bestCount = c; }
      }
      if (bestModality) {
        const correctedPath = { ...effectivePath, modality: bestModality };
        let correctedMatches = candidateItems.filter(item => {
          if (correctedPath.modality && item.modality !== correctedPath.modality) return false;
          if (correctedPath.bodyPart && item.bodyPart !== correctedPath.bodyPart) return false;
          return true;
        });
        if (correctedMatches.length > 0) {
          const nextField = getNextFieldToAsk(correctedMatches, correctedPath);
          const nextOptions = getOptionsForField(correctedMatches, nextField || 'contrast');
          const nextQuestion = generateQuestion(nextField || 'contrast', nextOptions);
          // Return original (possibly incomplete) path but attach correction suggestion
          return { path: effectivePath, items: correctedMatches, isComplete: false, nextField: nextField, nextOptions, nextQuestion, correctionPath: correctedPath };
        }
      }
    }
    // Fallback: relax filters progressively to avoid dead-ends
    const byModality = effectivePath.modality ? candidateItems.filter(i => i.modality === effectivePath.modality) : candidateItems;
    if (byModality.length > 0) {
      const nextField = getNextFieldToAsk(byModality, effectivePath);
      const nextOptions = getOptionsForField(byModality, nextField || 'bodyPart');
      const nextQuestion = generateQuestion(nextField || 'bodyPart', nextOptions);
      return { path: effectivePath, items: byModality, isComplete: false, nextField: nextField || 'bodyPart', nextOptions, nextQuestion };
    }
    return { path: effectivePath, items: [], isComplete: false };
  }

  // Determina il prossimo campo da chiedere (anche se c'è un solo match)
  const nextField = getNextFieldToAsk(matches, effectivePath);

  if (nextField) {
    const nextOptions = getOptionsForField(matches, nextField);
    const nextQuestion = generateQuestion(nextField, nextOptions);
    return {
      path: effectivePath,
      items: matches,
      isComplete: false,
      nextField,
      nextOptions,
      nextQuestion
    };
  }

  // Se non ci sono altri campi da chiedere ed esiste un solo match, il path è completo
  if (matches.length === 1) {
    return { path: effectivePath, items: matches, isComplete: true };
  }

  // Più match ma nessun campo utile per disambiguare ulteriormente
  return { path: effectivePath, items: matches, isComplete: false };
}

export function updatePathWithAnswer(
  path: ExamPath,
  field: string,
  answer: string,
  dictionary?: RecognitionDictionary | null
): ExamPath {
  const normalized = answer.toLowerCase();
  const newPath = { ...path };
  
  // Mappa la risposta al valore standardizzato
  if (field === 'bodyPart') {
    const dictPairs: Array<[string, string]> = [];
    if (dictionary?.bodyParts?.length) {
      dictionary.bodyParts.forEach(entry => {
        entry.synonyms.forEach(s => dictPairs.push([s.toLowerCase(), entry.key]));
      });
    }
    const entries = [...Object.entries(TERM_MAPPINGS.bodyPart), ...dictPairs]
      .sort((a, b) => b[0].length - a[0].length);
    for (const [term, value] of entries) {
      if (normalized.includes(term)) {
        newPath.bodyPart = value;
        break;
      }
    }
  } else if (field === 'laterality') {
    for (const [term, value] of Object.entries(TERM_MAPPINGS.laterality)) {
      if (normalized.includes(term)) {
        newPath.laterality = value;
        break;
      }
    }
  } else if (field === 'contrast') {
    for (const [term, value] of Object.entries(TERM_MAPPINGS.contrast)) {
      if (normalized.includes(term)) {
        newPath.contrast = value;
        break;
      }
    }
  } else if (field === 'modality') {
    for (const [term, value] of Object.entries(TERM_MAPPINGS.modality)) {
      if (normalized.includes(term)) {
        newPath.modality = value;
        break;
      }
    }
  } else if (field === 'body_subpart') {
    const subpartPairs: Array<[string, string]> = [
      ['completo', 'complete'], ['completa', 'complete'], ['complete', 'complete'],
      ['superiore', 'upper'], ['alto', 'upper'], ['upper', 'upper'],
      ['inferiore', 'lower'], ['basso', 'lower'], ['lower', 'lower']
    ];
    const entries = subpartPairs.sort((a, b) => b[0].length - a[0].length);
    for (const [term, value] of entries) {
      if (normalized.includes(term)) {
        newPath.body_subpart = value;
        break;
      }
    }
  }
  else if (field === 'vascular_flow') {
    if (/(venos|vene)/.test(normalized)) {
      newPath.vascular_flow = 'venous';
    }
    if (/(arterios|arterie)/.test(normalized)) {
      newPath.vascular_flow = 'arterial';
    }
  } else if (field === 'limb_group') {
    if (/(arti superiori|bracci|avambracci)/.test(normalized)) {
      newPath.limb_group = 'upper';
    }
    if (/(arti inferiori|gamb|cosci|polpacci)/.test(normalized)) {
      newPath.limb_group = 'lower';
    }
  }
  
  return newPath;
}

function getNextFieldToAsk(items: ExamItem[], currentPath: ExamPath): string | undefined {
  // Doppler axis first when applicable
  if (currentPath.exam_family === 'doppler') {
    const dopplerHierarchy = ['modality', 'vascular_flow', 'limb_group', 'laterality'];
    for (const field of dopplerHierarchy) {
      if (!currentPath[field] && hasVariationInField(items, field, currentPath)) {
        return field;
      }
    }
    return undefined;
  }

  // General order
  const hierarchy = ['modality', 'bodyPart', 'body_subpart', 'laterality', 'contrast'];
  
  for (const field of hierarchy) {
    if (!currentPath[field] && hasVariationInField(items, field, currentPath)) {
      return field;
    }
  }
  
  return undefined;
}

function hasVariationInField(items: ExamItem[], field: string, currentPath?: ExamPath): boolean {
  if (field === 'modality') {
    const modalities = new Set(items.map(item => item.modality));
    return modalities.size > 1;
  }
  
  if (field === 'bodyPart') {
    const bodyParts = new Set(items.map(item => item.bodyPart).filter(Boolean));
    return bodyParts.size > 1;
  }
  
  if (field === 'laterality') {
    // Controlla se gli esami richiedono lateralità o se il distretto tipicamente la richiede
    const lateralityBodyParts = new Set([
      'shoulder','wrist','hand','ankle','foot','hip','knee','breast','veins_lower','arteries_lower','veins_upper','arteries_upper'
    ]);
    return items.some(item => item.required.includes('laterality') || (
      item.bodyPart && lateralityBodyParts.has(item.bodyPart)
    ));
  }
  
  if (field === 'contrast') {
    // Controlla se gli esami richiedono contrasto
    return items.some(item => item.required.includes('contrast'));
  }
  
  if (field === 'body_subpart') {
    // Chiedi solo se gli esami richiedono questo dettaglio (es. addome completo/superiore/inferiore)
    return items.some((item: any) => item.required.includes('body_subpart'));
  }
  if (field === 'vascular_flow') {
    const flows = new Set(items.map(i => i.bodyPart).filter(Boolean).map(bp => {
      if ((bp as string).startsWith('veins_')) return 'venous';
      if ((bp as string).startsWith('arteries_')) return 'arterial';
      return '';
    }));
    if (flows.size === 1 && currentPath?.exam_family === 'doppler' && !currentPath.bodyPart) return true;
    return flows.size > 1;
  }
  if (field === 'limb_group') {
    const limbs = new Set(items.map(i => i.bodyPart).filter(Boolean).map(bp => {
      if ((bp as string).endsWith('_lower')) return 'lower';
      if ((bp as string).endsWith('_upper')) return 'upper';
      return '';
    }));
    if (limbs.size === 1 && currentPath?.exam_family === 'doppler' && !currentPath.bodyPart) return true;
    return limbs.size > 1;
  }
  
  return false;
}

function getOptionsForField(items: ExamItem[], field: string): string[] {
  // Non forniamo più liste di opzioni alla UI; verrà posta solo la domanda
  if (field === 'modality') {
    return [];
  }
  
  if (field === 'bodyPart') {
    // Non elencare opzioni: l'UI farà input libero
    return [];
  }
  
  if (field === 'laterality') {
    return [];
  }
  
  if (field === 'contrast') {
    return [];
  }
  
  if (field === 'body_subpart') {
    return [];
  }
  
  if (field === 'vascular_flow') {
    return [];
  }
  
  if (field === 'limb_group') {
    return [];
  }
  
  return [];
}

function generateQuestion(field: string, options: string[]): string {
  const questions = {
    modality: `Che tipo di esame? ${options.join(', ')}`,
    bodyPart: `Per quale parte del corpo?`,
    laterality: `Destro, sinistro o bilaterale?`,
    contrast: `Con contrasto o senza contrasto?`,
    body_subpart: `Completo, superiore o inferiore?`,
    vascular_flow: `Venoso o arterioso?`,
    limb_group: `Arti superiori o inferiori?`
  };
  
  return questions[field as keyof typeof questions] || `Scegli tra: ${options.join(', ')}`;
}

export function getExamDisplayPath(item: ExamItem, path: ExamPath): string {
  const parts: string[] = [];
  
  if (item.modality) {
    parts.push(DISPLAY_NAMES.modality[item.modality as keyof typeof DISPLAY_NAMES.modality] || item.modality);
  }
  
  if (item.bodyPart) {
    parts.push(DISPLAY_NAMES.bodyPart[item.bodyPart as keyof typeof DISPLAY_NAMES.bodyPart] || item.bodyPart);
  }
  
  if (path.body_subpart) {
    const subMap: Record<string, string> = { complete: 'completo', upper: 'superiore', lower: 'inferiore' };
    parts.push(subMap[path.body_subpart] || path.body_subpart);
  }
  
  const lateralityBodyParts = new Set([
    'shoulder','wrist','hand','ankle','foot','hip','knee','breast','veins_lower','arteries_lower'
  ]);
  if (path.laterality && (item.required.includes('laterality') || (item.bodyPart && lateralityBodyParts.has(item.bodyPart)))) {
    parts.push(DISPLAY_NAMES.laterality[path.laterality as keyof typeof DISPLAY_NAMES.laterality] || path.laterality);
  }
  
  if (path.contrast && item.required.includes('contrast')) {
    parts.push(DISPLAY_NAMES.contrast[path.contrast as keyof typeof DISPLAY_NAMES.contrast] || path.contrast);
  }
  
  return parts.join(' • ');
}