export interface DocumentSource {
  file: string;
  sha256: string;
  officialIndex: string;
  officialUrl: string;
  versionStatus: 'byte-match' | 'different-version' | 'unchecked';
  documentCheckedOn: string | null;
  publicationDate: string | null;
  effectiveDate: string | null;
}

export type Citation = Pick<DocumentSource, 'file' | 'officialIndex' | 'officialUrl' | 'versionStatus'>;

export function documentTitle(file: string) {
  return file.replace(/\.pdf$/i, '').trim().replace(/\b[a-z]/g, letter => letter.toUpperCase());
}
