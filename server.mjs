import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const MAX_BODY_BYTES = 15 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function analyzeReceiptWithGemini(imageDataUrl) {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY not configured on server');
  }
  const parts = String(imageDataUrl || '').split(',');
  if (parts.length < 2) {
    throw new Error('Invalid imageDataUrl');
  }
  const base64Data = parts[1];
  const mimeMatch = parts[0].match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const promptText = `Você é um assistente de prestação de contas corporativas no Brasil. Analise a imagem deste comprovante/recibo e retorne APENAS um objeto JSON válido (sem markdown, sem crases) com os seguintes campos:
{
  "product": "descrição curta do produto ou serviço principal",
  "location": "nome do estabelecimento ou prestador",
  "date": "YYYY-MM-DD",
  "time": "HH:MM",
  "amount": 0.00,
  "category": "Alimentação | Transporte | Hospedagem | Combustível | Material | Outros"
}
Se algum campo não estiver visível, faça a melhor inferência possível ou deixe string vazia.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: promptText },
          { inline_data: { mime_type: mimeType, data: base64Data } }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errTxt = await response.text().catch(() => '');
    throw new Error(`Gemini HTTP ${response.status}: ${errTxt.slice(0, 200)}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = text.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (req.method === 'GET' && pathname === '/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'reembolsa-ai',
      geminiConfigured: Boolean(GEMINI_API_KEY)
    });
  }

  if (req.method === 'POST' && pathname === '/api/analyze') {
    try {
      const body = await readJsonBody(req);
      const result = await analyzeReceiptWithGemini(body.imageDataUrl);
      return sendJson(res, 200, result);
    } catch (err) {
      const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : (err.message === 'INVALID_JSON' ? 400 : 502);
      return sendJson(res, status, { error: err.message || 'Analysis failed' });
    }
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(PUBLIC_DIR, safeRel);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      if (fs.existsSync(fallback)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return req.method === 'HEAD' ? res.end() : fs.createReadStream(fallback).pipe(res);
      }
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    return req.method === 'HEAD' ? res.end() : fs.createReadStream(filePath).pipe(res);
  }

  res.writeHead(405);
  res.end('Method Not Allowed');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ReembolsaAI listening on http://0.0.0.0:${PORT} (Gemini: ${Boolean(GEMINI_API_KEY)})`);
});
