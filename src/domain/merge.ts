import { MasterCatalog, TenantManifest, EffectiveCatalog, EffectiveItem } from './types';

export function mergeToEffective(
  master: MasterCatalog,
  manifest: TenantManifest
): EffectiveCatalog {
  const items: Record<string, EffectiveItem> = {};
  const includedKeys = new Set<string>();
  const excludedKeys = new Set<string>();

  // Raccogli tutti gli item dal master
  const allItems: Record<string, EffectiveItem> = {};
  
  function collectItems(sections: any[]) {
    sections.forEach(section => {
      if (section.items) {
        section.items.forEach((item: any) => {
          allItems[item.key] = { ...item };
        });
      }
      if (section.sections) {
        collectItems(section.sections);
      }
    });
  }
  
  collectItems(master.sections);

  // Processa include
  manifest.include.forEach(rule => {
    if (rule.section) {
      // Includi intera sezione
      const sectionItems = getSectionItems(master.sections, rule.section);
      sectionItems.forEach(key => includedKeys.add(key));
    } else if (rule.item) {
      // Includi singolo item
      includedKeys.add(rule.item);
    }
  });

  // Processa exclude
  if (manifest.exclude) {
    manifest.exclude.forEach(rule => {
      excludedKeys.add(rule.item);
    });
  }

  // Crea effective items (inclusi ma non esclusi)
  includedKeys.forEach(key => {
    if (!excludedKeys.has(key) && allItems[key]) {
      items[key] = { ...allItems[key] };
    }
  });

  // Applica override
  if (manifest.overrides) {
    manifest.overrides.forEach(override => {
      if (items[override.key]) {
        if (override.required) {
          items[override.key].required = [...override.required];
        }
        if (override.askOrder) {
          items[override.key].askOrder = [...override.askOrder];
        }
        if (override.defaults) {
          items[override.key].defaults = { ...override.defaults };
        }
      }
    });
  }

  return {
    items,
    keys: Object.keys(items)
  };
}

function getSectionItems(sections: any[], sectionKey: string): string[] {
  const keys: string[] = [];
  
  function findSection(secs: any[]): any {
    for (const sec of secs) {
      if (sec.key === sectionKey) return sec;
      if (sec.sections) {
        const found = findSection(sec.sections);
        if (found) return found;
      }
    }
    return null;
  }
  
  const section = findSection(sections);
  if (!section) return keys;
  
  function collectKeys(sec: any) {
    if (sec.items) {
      sec.items.forEach((item: any) => keys.push(item.key));
    }
    if (sec.sections) {
      sec.sections.forEach(collectKeys);
    }
  }
  
  collectKeys(section);
  return keys;
}