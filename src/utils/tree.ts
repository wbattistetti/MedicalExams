import { TriState } from '../domain/types';

export function calculateTriState(
  totalChildren: number,
  activeChildren: number
): TriState {
  if (activeChildren === 0) return 'unchecked';
  if (activeChildren === totalChildren) return 'checked';
  return 'indeterminate';
}

export function getAllItemKeys(sections: any[]): string[] {
  const keys: string[] = [];
  
  function traverse(section: any) {
    if (section.items) {
      section.items.forEach((item: any) => keys.push(item.key));
    }
    if (section.sections) {
      section.sections.forEach(traverse);
    }
  }
  
  sections.forEach(traverse);
  return keys;
}

export function getSectionItemKeys(section: any): string[] {
  const keys: string[] = [];
  
  function traverse(sec: any) {
    if (sec.items) {
      sec.items.forEach((item: any) => keys.push(item.key));
    }
    if (sec.sections) {
      sec.sections.forEach(traverse);
    }
  }
  
  traverse(section);
  return keys;
}