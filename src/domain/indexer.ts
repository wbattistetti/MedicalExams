import { MasterCatalog, EffectiveCatalog, RecognitionIndex, RecognitionIndexEntry } from './types';

export function buildMasterIndex(master: MasterCatalog): RecognitionIndex {
  const entries: RecognitionIndexEntry[] = [];
  
  function processItems(sections: any[]) {
    sections.forEach(section => {
      if (section.items) {
        section.items.forEach((item: any) => {
          // Aggiungi displayName con peso alto
          entries.push({
            pattern: new RegExp(escapeRegExp(item.displayName), 'i'),
            key: item.key,
            weight: 100
          });
          
          // Aggiungi synonyms con peso medio
          if (item.synonyms) {
            item.synonyms.forEach((synonym: string) => {
              entries.push({
                pattern: new RegExp(escapeRegExp(synonym), 'i'),
                key: item.key,
                weight: 80
              });
            });
          }
        });
      }
      if (section.sections) {
        processItems(section.sections);
      }
    });
  }
  
  processItems(master.sections);
  return { entries };
}

export function buildActiveIndex(effective: EffectiveCatalog): RecognitionIndex {
  const entries: RecognitionIndexEntry[] = [];
  
  Object.values(effective.items).forEach(item => {
    // Aggiungi displayName
    entries.push({
      pattern: new RegExp(escapeRegExp(item.displayName), 'i'),
      key: item.key,
      weight: 100
    });
    
    // Aggiungi synonyms
    if (item.synonyms) {
      item.synonyms.forEach(synonym => {
        entries.push({
          pattern: new RegExp(escapeRegExp(synonym), 'i'),
          key: item.key,
          weight: 80
        });
      });
    }
  });
  
  return { entries };
}

export function searchInIndex(index: RecognitionIndex, query: string): Array<{ key: string; weight: number }> {
  const results: Array<{ key: string; weight: number }> = [];
  const normalizedQuery = query.toLowerCase().trim();
  
  // Normalizza termini comuni
  const normalizedTerms: Record<string, string[]> = {
    'tac': ['tc', 'ct'],
    'tc': ['tac', 'ct'],
    'ct': ['tac', 'tc'],
    'rm': ['mr', 'risonanza'],
    'mr': ['rm', 'risonanza'],
    'risonanza': ['rm', 'mr'],
    'rx': ['radiografia', 'raggi'],
    'radiografia': ['rx', 'raggi'],
    'raggi': ['rx', 'radiografia']
  };
  
  // Espandi la query con sinonimi
  const queryTerms = [normalizedQuery];
  if (normalizedTerms[normalizedQuery]) {
    queryTerms.push(...normalizedTerms[normalizedQuery]);
  }
  
  index.entries.forEach(entry => {
    const patternText = entry.pattern.source.toLowerCase().replace(/\\\./g, '.');
    
    queryTerms.forEach(queryTerm => {
      // Exact match (highest priority)
      if (entry.pattern.test(queryTerm)) {
        results.push({ key: entry.key, weight: entry.weight + 50 });
      }
      // Partial word match
      else if (patternText.includes(queryTerm) || queryTerm.includes(patternText)) {
        results.push({ key: entry.key, weight: entry.weight + 30 });
      }
      // Word-based fuzzy matching
      else {
        const queryWords = queryTerm.split(/\s+/);
        const patternWords = patternText.split(/\s+/);
        
        let matchCount = 0;
        queryWords.forEach(qWord => {
          patternWords.forEach(pWord => {
            if (pWord.includes(qWord) || qWord.includes(pWord)) {
              matchCount++;
            }
          });
        });
        
        if (matchCount > 0) {
          const fuzzyWeight = Math.floor((matchCount / Math.max(queryWords.length, patternWords.length)) * entry.weight);
          if (fuzzyWeight > 10) {
            results.push({ key: entry.key, weight: fuzzyWeight });
          }
        }
      }
    });
  });
  
  // Rimuovi duplicati e ordina per peso decrescente
  const uniqueResults = new Map<string, number>();
  results.forEach(result => {
    const existing = uniqueResults.get(result.key);
    if (!existing || result.weight > existing) {
      uniqueResults.set(result.key, result.weight);
    }
  });
  
  return Array.from(uniqueResults.entries())
    .map(([key, weight]) => ({ key, weight }))
    .sort((a, b) => b.weight - a.weight);
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}