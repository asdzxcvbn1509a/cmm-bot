const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const express = require('express');
const cors = require('cors');

require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const PORT = process.env.PORT || 3000;
const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'cmm-bot';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.post('/api/chat', async (req, res) => {
  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];

  // ถ้า client ปิดการเชื่อมต่อก่อนตอบเสร็จ (ปิดหน้า/กดหยุด) ให้ยกเลิก request ไป Ollama ด้วย
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) controller.abort();
  });

  try {
    // เชื่อมต่อกับ Ollama API
    const ollamaResponse = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: true, // เปิด streaming
        messages,
      }),
      signal: controller.signal,
    });

    if (!ollamaResponse.ok || !ollamaResponse.body) {
      const errorText = await ollamaResponse.text();
      return res
        .status(500)
        .json({ error: `Ollama request failed: ${errorText}` });
    }

    // Stream response กลับไปยัง client (NDJSON ของ Ollama: บรรทัดละหนึ่ง JSON object)
    res.set({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    await pipeline(Readable.fromWeb(ollamaResponse.body), res);
  } catch (error) {
    if (controller.signal.aborted) return; // client ปิดการเชื่อมต่อไปแล้ว
    if (res.headersSent) return; // stream ขาดกลางทาง pipeline ปิด response ให้แล้ว

    const message =
      error instanceof Error ? error.message : 'Internal server error';
    // fetch ล้มเหลวจะได้แค่ "fetch failed" สาเหตุจริง (เช่น ECONNREFUSED) อยู่ใน error.cause
    const cause = error?.cause?.message || error?.cause?.code;
    res.status(500).json({ error: cause ? `${message}: ${cause}` : message });
  }
});

// ให้ error จาก express.json() (body ไม่ใช่ JSON หรือใหญ่เกิน) ตอบเป็น JSON แทนหน้า HTML
// ต้องรับครบ 4 พารามิเตอร์ Express ถึงจะนับเป็น error handler
app.use((err, req, res, next) => {
  res
    .status(err.status || 500)
    .json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Ollama: ${OLLAMA_BASE_URL} (model: ${OLLAMA_MODEL})`);
});
