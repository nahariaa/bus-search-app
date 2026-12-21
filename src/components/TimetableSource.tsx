import type { BusRoute } from '@/lib/timetable';
import { documentTitle, type Citation } from '@/lib/document-source';
import { ANDROID_TIMETABLE_APP_URL, ANDROID_TIMETABLE_NAME } from '@/lib/android-source';

export function DocumentLink({ source, page }: { source: Citation; page?: number }) {
  if (source.versionStatus === 'unchecked') {
    return <a href={source.officialIndex}>Official depot index</a>;
  }
  const exactPage = page && source.versionStatus === 'byte-match';
  return <a href={exactPage ? `${source.officialUrl}#page=${page}` : source.officialUrl}
    aria-label={exactPage ? `Open official PDF, page ${page}` : undefined}>
    {source.versionStatus === 'different-version' ? 'Download current PDF' : 'Open official PDF'}
  </a>;
}

// Presence alone opts text out of snippets, including data-nosnippet="false".
export function TechnicalReference({ children, exclude }: { children: string; exclude?: boolean }) {
  return exclude ? <span data-nosnippet="">{children}</span> : children;
}

export default function TimetableSource({ route, source, excludeReferences }: {
  route: BusRoute; source?: Citation; excludeReferences?: boolean;
}) {
  const { android, pdfPage, operatingDepot, sourceTimetable } = route;
  const changed = source?.versionStatus === 'different-version';
  return <div className="evidence">
    {route.via && <p><b>Via</b> {route.via}</p>}
    {android && <>
      <p className="stop-title">Published stop times · Trip {android.tripNumber}</p>
      <ol aria-label="Stops in travel order">
        {android.stops.map((stop, index) => <li key={index}>
          <span>{stop.name}</span>
          {stop.time ? <time dateTime={stop.time}>{stop.time}</time> : <span aria-label="Time unavailable">—</span>}
        </li>)}
      </ol>
      {android.stops.some(stop => !stop.time) && <p className="caution">— Time unavailable</p>}
    </>}
    {operatingDepot && <p><b>Operating depot</b> {operatingDepot}{route.depotSource === 'filename' && ' (from timetable title)'}</p>}
    {pdfPage && <div className="citation">
      <p>{documentTitle(sourceTimetable)} · {changed && 'archived '}PDF page {pdfPage}</p>
      {changed && <p className="caution">The current download differs from the archived timetable.</p>}
      {source?.versionStatus === 'unchecked' && <p className="caution">The current PDF version is unverified.</p>}
      {source && <DocumentLink source={source} page={pdfPage} />}
    </div>}
    {android && <p className="app-source">
      <a href={ANDROID_TIMETABLE_APP_URL}>{ANDROID_TIMETABLE_NAME}</a>
      <span>Android timetable {android.version}</span>
    </p>}
    <details className="technical">
      <summary>Timetable source · Technical details</summary>
      <dl>
        {pdfPage && <><dt>Source file</dt><dd>{sourceTimetable}</dd></>}
        {(!operatingDepot || !route.operator) && <><dt>{!operatingDepot && !route.operator
          ? 'Operating depot and operator' : !operatingDepot ? 'Operating depot' : 'Operator'}</dt><dd>Not published</dd></>}
        {route.operator && <><dt>Operator in source</dt><dd>{route.operator}</dd></>}
        {route.viaSource && <><dt>Route wording in source</dt><dd>{route.viaSource}</dd></>}
        {!route.sourceRefs.includes(route.id) && <><dt>Record ID</dt><dd><TechnicalReference exclude={excludeReferences}>{route.id}</TechnicalReference></dd></>}
        <dt>Source references</dt>
        <dd>{route.sourceRefs.length
          ? <TechnicalReference exclude={excludeReferences}>{route.sourceRefs.join(', ')}</TechnicalReference>
          : 'Not published'}</dd>
      </dl>
    </details>
  </div>;
}
