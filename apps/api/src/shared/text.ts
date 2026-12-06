// deixa o texto em minúsculas, sem acento e sem hífen/apóstrofo, para comparar nomes escritos de jeitos diferentes
export function normalize(text: string): string {

  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[-'’`´]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
