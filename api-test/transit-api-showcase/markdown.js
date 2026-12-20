// Render the Markdown features used by summary.md. Escape text before creating HTML.
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

function inline(text) {
  const tokens = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let html = '';
  let cursor = 0;
  for (const match of text.matchAll(tokens)) {
    html += escapeHtml(text.slice(cursor, match.index));
    if (match[1]) html += `<code>${escapeHtml(match[1])}</code>`;
    else if (match[2]) html += `<strong>${inline(match[2])}</strong>`;
    else {
      const url = match[4];
      const allowed = /^https?:\/\//i.test(url) || /^[a-z0-9-]+\.md$/i.test(url);
      html += allowed ? `<a href="${escapeHtml(url)}">${inline(match[3])}</a>` : escapeHtml(match[0]);
    }
    cursor = match.index + match[0].length;
  }
  return html + escapeHtml(text.slice(cursor));
}

function cells(line) {
  return line.trim().slice(1, -1).split('|').map(value => value.trim());
}

export function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (line.startsWith('|') && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const headers = cells(line).map(value => `<th scope="col">${inline(value)}</th>`).join('');
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(`<tr>${cells(lines[i]).map(value => `<td>${inline(value)}</td>`).join('')}</tr>`);
        i++;
      }
      blocks.push(`<div class="summary-table" tabindex="0" role="region" aria-label="Comparison table"><table><thead><tr>${headers}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
      continue;
    }

    const list = line.match(/^(-|\d+\.)\s+(.+)$/);
    if (list) {
      const ordered = list[1] !== '-';
      const pattern = ordered ? /^\d+\.\s+(.+)$/ : /^-\s+(.+)$/;
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length) {
        const item = lines[i].trim().match(pattern);
        if (!item) break;
        items.push(`<li>${inline(item[1])}</li>`);
        i++;
      }
      blocks.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const paragraph = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\||-\s|\d+\.\s)/.test(lines[i].trim())) {
      paragraph.push(lines[i].trim());
      i++;
    }
    blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
  }
  return blocks.join('\n');
}

export function renderSummary(markdown) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>City comparison · Situbus</title>
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/summary.css">
</head>
<body>
  <header class="summary-header"><div class="shell summary-header-inner">
    <a class="summary-home" href="/">← Situbus API atlas</a>
    <a class="summary-source" href="/summary.md">View Markdown source ↗</a>
  </div></header>
  <main class="shell summary-document">${renderMarkdown(markdown)}</main>
</body>
</html>`;
}
