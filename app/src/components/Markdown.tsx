import type { ReactNode } from 'react';

/**
 * Tiny Markdown renderer: #/##/### headings, - and 1. lists (nested by indent),
 * | tables |, > example boxes, **bold**, paragraphs.
 */

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

const LIST_RE = /^(\s*)(-|\d+\.)\s+(.*)$/;
const TABLE_RE = /^\s*\|.*\|\s*$/;

type Item = { indent: number; ordered: boolean; text: string };

/** Renders list items starting at `start` that sit at indent >= `indent`; returns the node and next index. */
function renderList(items: Item[], start: number, key: string): [ReactNode, number] {
  const base = items[start].indent;
  const ordered = items[start].ordered;
  const lis: ReactNode[] = [];
  let i = start;
  while (i < items.length && items[i].indent >= base) {
    if (items[i].indent > base) {
      // A deeper item with no parent at this level: attach to the previous item.
      const [sub, next] = renderList(items, i, `${key}-${i}`);
      lis.push(<li key={`${key}-s${i}`} className="md-nested">{sub}</li>);
      i = next;
      continue;
    }
    const text = items[i].text;
    let sub: ReactNode = null;
    let next = i + 1;
    if (next < items.length && items[next].indent > base) {
      [sub, next] = renderList(items, next, `${key}-${next}`);
    }
    lis.push(
      <li key={`${key}-${i}`}>
        {inline(text)}
        {sub}
      </li>,
    );
    i = next;
  }
  return [ordered ? <ol key={key}>{lis}</ol> : <ul key={key}>{lis}</ul>, i];
}

function cells(row: string): string[] {
  return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const content = inline(h[2]);
      blocks.push(level === 1 ? <h2 key={i}>{content}</h2> : level === 2 ? <h3 key={i}>{content}</h3> : <h4 key={i}>{content}</h4>);
      i++;
      continue;
    }
    if (LIST_RE.test(line)) {
      const items: Item[] = [];
      while (i < lines.length && LIST_RE.test(lines[i])) {
        const m = LIST_RE.exec(lines[i])!;
        items.push({ indent: m[1].length, ordered: m[2] !== '-', text: m[3] });
        i++;
      }
      let k = 0;
      while (k < items.length) {
        const [node, next] = renderList(items, k, `l${i}-${k}`);
        blocks.push(node);
        k = next;
      }
      continue;
    }
    if (TABLE_RE.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && TABLE_RE.test(lines[i])) {
        if (!/^\s*\|[\s|:-]+\|\s*$/.test(lines[i])) rows.push(cells(lines[i]));
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div className="md-table" key={`t${i}`}>
          <table>
            <thead>
              <tr>{head.map((c, k) => <th key={k}>{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, rk) => (
                <tr key={rk}>{r.map((c, k) => <td key={k}>{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith('>')) {
      const parts: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        parts.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div className="example" key={`ex${i}`}>
          {parts.map((p, k) => (p.trim() ? <p key={k}>{inline(p)}</p> : null))}
        </div>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^#{1,3}\s|^>/.test(lines[i]) && !LIST_RE.test(lines[i]) && !TABLE_RE.test(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={`p${i}`}>{inline(para.join(' '))}</p>);
  }
  return <div className="md">{blocks}</div>;
}
