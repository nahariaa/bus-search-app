export type SearchData = typeof import('./search-places');
let pending: Promise<SearchData> | undefined;
let ready: SearchData | undefined;
export const getSearchData = () => ready;
// Share one suggestion request across both inputs, submissions and subsequent edits.
export function loadSearchData() {
  return pending ??= import('./search-places').then(places => { ready = places; return places; })
    .catch(error => { pending = undefined; throw error; });
}

type Engine = typeof import('./search-engine');
let engine: Promise<Engine> | undefined;
export function loadSearchEngine() {
  return engine ??= import('./search-engine').then(data => {
    // Once loaded for a fallback search, the matcher can also serve the editor.
    ready ??= data;
    return data;
  }).catch(error => { engine = undefined; throw error; });
}
