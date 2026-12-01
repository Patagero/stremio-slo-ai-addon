const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.CACHE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'slo-dedupe-'));
process.env.OPENSUBTITLES_API_KEY = 'key';
process.env.GEMINI_API_KEY = 'test-key';
delete process.env.OPENSUBTITLES_USERNAME;
delete process.env.TMDB_API_KEY;

const axios = require('axios');
const { translateSubtitle } = require('../index');

function italianSrt(count) {
  const cues = [];
  for (let i = 1; i <= count; i++) {
    const s = 10 + i * 4;
    const t = n => `00:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')},000`;
    cues.push(`${i}\n${t(s)} --> ${t(s + 2)}\nRiga ${i}.`);
  }
  return cues.join('\n\n') + '\n';
}

function geminiReply(text) {
  return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
}

test('two requests that end up on the same source subtitle share one translation', async t => {
  t.mock.method(axios, 'get', async (url, options = {}) => {
    if (url.endsWith('/subtitles')) {
      const params = options.params || {};
      if (params.moviehash || params.languages !== 'it') return { data: { data: [] } };
      return { data: { data: [{ attributes: { language: 'it', release: 'Film.2026.WEB', download_count: 10, files: [{ file_id: 555, file_name: 'Film.2026.WEB.it.srt' }] } }] } };
    }
    return { data: italianSrt(30) };
  });
  t.mock.method(axios, 'post', async () => ({ data: { link: 'https://dl.example/555.srt' } }));

  const calls = { translate: 0, analysis: 0 };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const prompt = body.contents[0].parts[0].text;
    if (prompt.includes('character-gender reference sheet')) { calls.analysis += 1; return geminiReply('{"characters":[]}'); }
    if (prompt.includes('GENDER and NUMBER')) return geminiReply('{"fixes":[]}');
    calls.translate += 1;
    const ids = [...prompt.matchAll(/\[id=(\d+)/g)].map(m => m[1]);
    return geminiReply(JSON.stringify({ translations: ids.map(id => ({ id, text: `Vrstica ${id}.` })) }));
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  // "Prevod iz HR" ne najde hrvaških in preklopi na IT; "Prevod iz IT" vzame isti italijanski podnapis.
  const [fromHr, fromIt] = await Promise.all([
    translateSubtitle('tt7000001', 'hr', 'hash1', false, null, null, {}),
    translateSubtitle('tt7000001', 'it', 'hash1', false, null, null, {})
  ]);

  assert.equal(calls.translate, 1);
  assert.equal(calls.analysis, 1);
  assert.match(fromHr, /Vrstica 30\./);
  assert.equal(fromIt, fromHr);
});
