import { TenantManifest, MasterCatalog, EffectiveCatalog } from './types';

export function validateManifest(
  manifest: TenantManifest,
  master: MasterCatalog,
  effective: EffectiveCatalog
): string[] {
  const errors: string[] = [];
  
  // Verifica che catalogVersion corrisponda
  if (manifest.catalogVersion !== master.version) {
    errors.push(`Versione catalogo non corrispondente: manifest=${manifest.catalogVersion}, master=${master.version}`);
  }
  
  // Verifica che le sezioni incluse esistano
  manifest.include.forEach(rule => {
    if (rule.section && !sectionExists(master.sections, rule.section)) {
      errors.push(`Sezione non trovata: ${rule.section}`);
    }
    if (rule.item && !itemExists(master.sections, rule.item)) {
      errors.push(`Item non trovato: ${rule.item}`);
    }
  });
  
  // Verifica exclude
  if (manifest.exclude) {
    manifest.exclude.forEach(rule => {
      if (!itemExists(master.sections, rule.item)) {
        errors.push(`Item da escludere non trovato: ${rule.item}`);
      }
    });
  }
  
  // Verifica override
  if (manifest.overrides) {
    manifest.overrides.forEach(override => {
      const item = effective.items[override.key];
      if (!item) {
        errors.push(`Override per item non attivo: ${override.key}`);
        return;
      }
      
      // Verifica askOrder ⊆ required
      if (override.askOrder && override.required) {
        const invalidFields = override.askOrder.filter(field => !override.required!.includes(field));
        if (invalidFields.length > 0) {
          errors.push(`askOrder contiene campi non in required per ${override.key}: ${invalidFields.join(', ')}`);
        }
      }
      
      // Verifica required non vuoto
      if (override.required && override.required.length === 0) {
        errors.push(`Required non può essere vuoto per ${override.key}`);
      }
    });
  }
  
  // Verifica orderCode duplicati
  const orderCodes = new Set<string>();
  Object.values(effective.items).forEach(item => {
    if (orderCodes.has(item.orderCode)) {
      errors.push(`OrderCode duplicato: ${item.orderCode}`);
    }
    orderCodes.add(item.orderCode);
  });
  
  return errors;
}

function sectionExists(sections: any[], sectionKey: string): boolean {
  for (const section of sections) {
    if (section.key === sectionKey) return true;
    if (section.sections && sectionExists(section.sections, sectionKey)) return true;
  }
  return false;
}

function itemExists(sections: any[], itemKey: string): boolean {
  for (const section of sections) {
    if (section.items && section.items.some((item: any) => item.key === itemKey)) return true;
    if (section.sections && itemExists(section.sections, itemKey)) return true;
  }
  return false;
}