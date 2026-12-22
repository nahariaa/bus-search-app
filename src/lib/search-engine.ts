import sources from '../../.tools/generated/search-sources.json';
import type { Citation } from './document-source';

export const searchSources = new Map((sources as Citation[]).map(source => [source.file, source]));

export * from './route-matching';
export { canonicalPlaceName, resolvePlace } from './timetable';
