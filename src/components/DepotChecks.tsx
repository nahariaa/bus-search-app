import checks from '../../.tools/generated/depot-checks.json';

export default function DepotChecks({ id, primaryOnly = false }: { id: string; primaryOnly?: boolean }) {
  const sources = checks[id as keyof typeof checks];
  const primary = sources.filter(s => s.area === id);
  const others = sources.slice(primary.length);
  const row = (s: typeof primary[number]) => <li key={s.file} className="py-1">
    <a href={s.url} className="inline-block py-1 font-medium text-blue-700 underline">{s.title} PDF</a>
    {' · '}Last verified {s.date ? <time dateTime={s.date}>{s.date}</time> : '— check pending'}
    <p>{s.status}. Previous check {s.previous}.
      {s.published && ' Published ' + s.published}{s.effective && ' Effective ' + s.effective}</p>
  </li>;
  return <div className="text-sm leading-relaxed text-slate-700">
    <ul>{primary.map(row)}</ul>
    {!primaryOnly && <>
      <p>We compared the published PDFs with our archive. These checks do not date publication, confirm service or verify phone numbers.</p>
      {others.length > 0 && <details><summary className="cursor-pointer py-3 font-semibold">Other supporting PDFs ({others.length})</summary>
        <ul>{others.map(row)}</ul></details>}
    </>}
  </div>;
}
