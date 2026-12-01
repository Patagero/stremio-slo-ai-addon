const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp, resolveSourceLanguages, SUPPORTED_SOURCE_LANGUAGES } = require('../index');

function get(server, path) {
  return new Promise((resolve, reject) => {
    const request = http.get({ hostname: '127.0.0.1', port: server.address().port, path }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode, body }));
    });
    request.on('error', reject);
  });
}

test('supported source languages include hr, it, and en', () => {
  assert.deepEqual(SUPPORTED_SOURCE_LANGUAGES, ['hr', 'it', 'en']);
});

test('resolveSourceLanguages handles hr explicitly', () => {
  const resolved = resolveSourceLanguages({}, 'hr', true);
  assert.deepEqual(resolved, ['hr']);
});

test('by default the stremio subtitles endpoint offers a single automatic entry', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const response = await get(server, '/subtitles/movie/tt1234567.json');
    assert.equal(response.statusCode, 200);
    const data = JSON.parse(response.body);
    // Predvajalnik naloži vse ponujene vnose naenkrat: vsak dodaten vnos bi bil še en plačljiv prevod.
    assert.deepEqual(data.subtitles.map(s => s.label), ['Slovenski prevod (AI)']);
    assert.match(data.subtitles[0].url, /\/subtitle-file\/tt1234567\/hr\.srt$/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('SOURCE_LANGUAGE_CHOICES=true also offers entries for HR, IT, and ANG', async () => {
  process.env.SOURCE_LANGUAGE_CHOICES = 'true';
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const response = await get(server, '/subtitles/movie/tt1234567.json');
    const labels = JSON.parse(response.body).subtitles.map(s => s.label);
    assert.deepEqual(labels, ['Prevod iz HR', 'Prevod iz IT', 'Prevod iz ANG']);
  } finally {
    delete process.env.SOURCE_LANGUAGE_CHOICES;
    await new Promise(resolve => server.close(resolve));
  }
});
