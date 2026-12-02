import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const pattern = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    if (match[2] && match[3]) {
      const href = match[3];
      const safe = href.startsWith("https://") || href.startsWith("http://") || href.startsWith("mailto:");
      nodes.push(safe ? <a key={index} href={href} rel={href.startsWith("http") ? "noreferrer" : undefined}>{match[2]}</a> : match[2]);
    } else if (match[4]) nodes.push(<strong key={index}>{match[4]}</strong>);
    else if (match[5]) nodes.push(<code key={index}>{match[5]}</code>);
    else if (match[6]) nodes.push(<em key={index}>{match[6]}</em>);
    cursor = index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function cells(line: string) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((value) => value.trim());
}

export function LegalDocument({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index++; continue; }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      const Tag = `h${heading[1].length}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      blocks.push(<Tag key={index}>{inline(heading[2])}</Tag>); index++; continue;
    }
    if (line.startsWith("|")) {
      const tableRows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        const row = cells(lines[index]);
        if (!row.every((cell) => /^:?-{3,}:?$/.test(cell))) tableRows.push(row);
        index++;
      }
      const [header, ...rows] = tableRows;
      if (header) blocks.push(<div className="legal-table-wrap" key={`table-${index}`}><table><thead><tr>{header.map((cell, i) => <th key={i}>{inline(cell)}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{header.map((_, j) => <td key={j}>{inline(row[j] ?? "")}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*[-*]\s+/, "")); index++; }
      blocks.push(<ul key={`ul-${index}`}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>); continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*\d+\.\s+/, "")); index++; }
      blocks.push(<ol key={`ol-${index}`}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ol>); continue;
    }
    const paragraph = [line]; index++;
    while (index < lines.length && lines[index].trim() && !/^(#{1,6})\s+/.test(lines[index].trim()) && !lines[index].trim().startsWith("|") && !/^\s*[-*]\s+/.test(lines[index]) && !/^\d+\.\s+/.test(lines[index].trim())) { paragraph.push(lines[index].trim()); index++; }
    blocks.push(<p key={`p-${index}`}>{inline(paragraph.join(" "))}</p>);
  }
  return <>{blocks}</>;
}
