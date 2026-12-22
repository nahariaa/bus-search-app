import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Phone, X } from 'lucide-react';
import { checked, sources, standsFor, type Stand } from '@/lib/stands';
import { BUS_STAND_ENQUIRIES_URL } from '@/lib/site';
import './enquiries.css';

export function SourceLinks({ contacts }: { contacts: Stand[] }) {
  const refs = new Set(contacts.flatMap(stand => stand.lines.map(line => line.source)));
  return <div className="desk-sources">
    {Array.from(refs, key => <a key={key} href={sources[key][1]}>{sources[key][0]}</a>)}
    {contacts.some(stand => stand.area === 'delhi') &&
      <a href="https://delhitourism.gov.in/transport/city_bus.html">Delhi Tourism terminal contacts</a>}
    {refs.size > 0 && <span>Source checked <time dateTime={checked}>{checked}</time></span>}
  </div>;
}

function PhoneLine({ stand, line }: { stand: Stand; line: Stand['lines'][number] }) {
  const [feedback, setFeedback] = useState<'copied' | 'manual'>();
  const { href, display, desk } = line;
  const label = stand.name + ', ' + desk + ', ' + display;
  async function copy() {
    try {
      await navigator.clipboard.writeText(display);
      setFeedback('copied');
    } catch {
      setFeedback('manual');
    }
  }
  return <div className="phone-line">
    <p>{desk}</p>
    <div className="dial-actions">
      <a className="phone-number" href={href} tabIndex={0} aria-label={'Dial ' + label}>{display}</a>
      <a className="dial" href={href} tabIndex={0} aria-label={'Call ' + label}><Phone aria-hidden />Call</a>
      <button type="button" onClick={copy} aria-label={'Copy ' + label}>
        {feedback === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}Copy
      </button>
    </div>
    <div role="status">{feedback === 'copied' ? 'Copied ' + display : feedback === 'manual' &&
      <label>Copy this number manually
        <input readOnly value={display} onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()} />
      </label>}</div>
  </div>;
}

export function PhoneLines({ stand, compact = false }: { stand: Stand; compact?: boolean }) {
  const [first, ...others] = stand.lines;
  const extra = others.map(line => <PhoneLine key={line.href} stand={stand} line={line} />);
  return <>
    <PhoneLine stand={stand} line={first} />
    {compact && others.length ? <details>
      <summary>{others.length === 1 ? 'Another number' : 'More numbers'} for {stand.name}</summary>
      {extra}
    </details> : extra}
  </>;
}

type Ends = { fromId?: string; toId?: string };

function Endpoints({ fromId, toId, native = false }: Ends & { native?: boolean }) {
  const ends = [{ label: 'From', id: fromId }, { label: 'To', id: toId }]
    .map(end => ({ ...end, choices: standsFor(end.id) }));
  const contacts = ends.flatMap(end => end.choices);
  return <>
    {ends.map(({ id, label, choices }) => choices.length > 0 && <div key={label} className="endpoint">
      {choices.length > 1 && <p className="choice-label">{label} · Choose your terminal</p>}
      {id === 'karnal' && <p>Only the Old Bus Stand is listed. Check your terminal.</p>}
      {choices.map(stand => <div key={stand.id} className="stand-choice">
        <div className="stand-name">{choices.length === 1 && label + ' · '}<Link to={stand.path}>{stand.name}</Link></div>
        {native ? stand.lines.map(line => <a key={line.href} className="native-number" href={line.href}
          aria-label={`Call ${stand.name}, ${line.desk}, ${line.display}`}>{line.desk} · {line.display}</a>)
          : <PhoneLines compact stand={stand} />}
      </div>)}
    </div>)}
    {ends.some(end => !end.choices.length) && <p className="desk-gap">
      {contacts.length ? `No confirmed number for the ${ends[0].choices.length ? 'destination' : 'boarding point'}.`
        : 'No confirmed number for these stops. Check the official directory or browse other stands.'}
    </p>}
    {contacts.length > 0 && <SourceLinks contacts={contacts} />}
    <div className="desk-help"><Link to="/bus-stands">All bus stands</Link>
      <a href={BUS_STAND_ENQUIRIES_URL}>Official Haryana Roadways directory</a></div>
  </>;
}

export function RouteEnquiries(props: Ends) {
  return <section id="enquiries" tabIndex={-1} aria-labelledby="stand-help">
    <h2 id="stand-help">Bus stand enquiries</h2>
    <Endpoints {...props} native />
  </section>;
}

function Chooser({ onClose, ...ends }: Ends & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return <dialog className="desk-sheet" ref={dialog} aria-labelledby="desk-title"
    onCancel={close} onClick={event => {
      if (event.target === event.currentTarget) close();
    }} onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, a, summary, input'))
        .filter(item => item.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }}>
    <div className="desk-inner">
      <header><h2 id="desk-title">Bus stand enquiries</h2>
        <button type="button" onClick={close} aria-label="Close enquiries"><X aria-hidden /></button>
      </header>
      <Endpoints {...ends} />
    </div>
  </dialog>;
}

export function Enquiries({ route, ...ends }: Ends & { route?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);
  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return <>
    <a className="ask" href={route ? '#enquiries' : '/bus-stands'} ref={trigger} tabIndex={0}
      aria-haspopup="dialog" aria-label="Bus stand enquiries" onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
        event.preventDefault();
        setOpen(true);
      }}><Phone aria-hidden />Enquiries</a>
    {open && <Chooser {...ends} onClose={dismiss} />}
  </>;
}
