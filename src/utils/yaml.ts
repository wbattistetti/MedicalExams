import * as yaml from 'js-yaml';

export function parseYaml<T>(content: string): T {
  try {
    return yaml.load(content) as T;
  } catch (error) {
    throw new Error(`Errore parsing YAML: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}

export function stringifyYaml(data: any): string {
  try {
    return yaml.dump(data, {
      indent: 2,
      lineWidth: 120,
      noRefs: true,
      sortKeys: false
    });
  } catch (error) {
    throw new Error(`Errore generazione YAML: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}

export function parseJson<T>(content: string): T {
  try {
    return JSON.parse(content) as T;
  } catch (error) {
    throw new Error(`Errore parsing JSON: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}

export function stringifyJson(data: any): string {
  try {
    return JSON.stringify(data, null, 2);
  } catch (error) {
    throw new Error(`Errore generazione JSON: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}