// A deliberately small Markdown reader for the documented showcase format.
// Headings and prose stay readable; fenced JSON carries executable requests.
export function parseCatalog(markdown) {
  const [intro, ...categoryBlocks] = markdown.split(/^## /m);
  const title = intro.match(/^# (.+)$/m)?.[1];
  const cityBlock = intro.match(/```city\s*\n([\s\S]*?)\n```/);
  if (!title || !cityBlock) throw new Error('Catalog needs a title and a city block');
  const city = JSON.parse(cityBlock[1]);
  city.title = title;
  city.intro = intro.replace(/^# .+\n/, '').replace(/```city[\s\S]*?```/, '').trim();
  city.categories = categoryBlocks.map(block => {
    const [overview, ...apiBlocks] = block.split(/^### /m);
    const [name, ...descriptionLines] = overview.trim().split('\n');
    return {
      name: name.trim(),
      description: descriptionLines.join('\n').trim(),
      apis: apiBlocks.map(apiBlock => {
        const [apiName] = apiBlock.split('\n');
        const requestMatch = apiBlock.match(/```request\s*\n([\s\S]*?)\n```/);
        if (!requestMatch) throw new Error(`${apiName} has no request block`);
        const request = JSON.parse(requestMatch[1]);
        const sampleJson = apiBlock.match(/```sample-json\s*\n([\s\S]*?)\n```/);
        const sampleXml = apiBlock.match(/```sample-xml\s*\n([\s\S]*?)\n```/);
        const metadata = {};
        for (const match of apiBlock.matchAll(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/gm)) {
          const key = match[1].trim().toLowerCase();
          if (key !== 'field' && !key.startsWith('-')) metadata[key] = match[2].trim();
        }
        const prose = apiBlock.split(/\n\|\s*Field\s*\|/i)[0].replace(/^.+\n/, '').trim();
        return { title: apiName.trim(), description: prose, metadata, request, sample: sampleJson ? JSON.parse(sampleJson[1]) : sampleXml?.[1] ?? null };
      })
    };
  });
  return city;
}
