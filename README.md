# แชทบอทหลักสูตรวิทยาการคอมพิวเตอร์ประยุกต์-มัลติมีเดีย

แชทบอทตอบคำถามเกี่ยวกับหลักสูตรวิทยาศาสตรบัณฑิต สาขาวิชาวิทยาการคอมพิวเตอร์ประยุกต์-มัลติมีเดีย (หลักสูตรปรับปรุง พ.ศ. 2569) คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี

ทุกอย่างรันบนเครื่องตัวเอง โมเดลภาษารันด้วย [Ollama](https://ollama.com) ไม่ต้องใช้ API key หรือบริการภายนอก

## การทำงาน

```
เบราว์เซอร์ ──► client (React + Vite, พอร์ต 5173)
                  │  POST /api/chat  (ผ่าน proxy ของ Vite)
                  ▼
                server (Express, พอร์ต 3000)
                  │  POST /api/chat  (stream: true)
                  ▼
                Ollama (พอร์ต 11434) ── โมเดล cmm-bot
```

- โมเดล `cmm-bot` สร้างจาก [`Modelfile`](Modelfile) ใช้ llama3.2 เป็นฐาน ตั้ง temperature 0 และ context 16384 token พร้อม SYSTEM prompt ที่บรรจุข้อมูลหลักสูตร
- SYSTEM prompt สั่งให้บอทตอบจากข้อมูลที่ให้ไว้เท่านั้น ถ้าไม่มีข้อมูลให้แนะนำติดต่อสถาบันโดยตรง
- คำตอบส่งกลับแบบ streaming หน้าแชทจึงแสดงคำตอบทีละส่วนระหว่างที่โมเดลกำลังสร้าง

## สิ่งที่ต้องติดตั้งก่อน

- [Node.js](https://nodejs.org) 22.12 ขึ้นไป (ทดสอบกับ v24)
- [Ollama](https://ollama.com)

## ติดตั้ง

**1. สร้างโมเดล `cmm-bot`** โดยรันที่โฟลเดอร์หลักของโปรเจกต์ (โฟลเดอร์ที่มี `Modelfile`)

```
ollama pull llama3.2
ollama create cmm-bot -f Modelfile
```

ตรวจด้วย `ollama list` ต้องเห็น `cmm-bot` ในรายการ

**2. ติดตั้ง dependencies**

```
cd server
npm install
cd ../client
npm install
```

## วิธีรัน

เปิด Ollama ไว้ก่อน (เปิดแอป Ollama หรือรัน `ollama serve`) แล้วเปิด terminal 2 หน้าต่าง

Terminal 1: server

```
cd server
npm run dev
```

Terminal 2: หน้าเว็บ

```
cd client
npm run dev
```

จากนั้นเปิด http://localhost:5173

> คำถามแรกจะรอนานกว่าปกติ (เครื่องที่ทดสอบใช้ประมาณ 30 วินาที) เพราะ Ollama ต้องโหลดโมเดลและประมวลผล SYSTEM prompt ที่ยาว คำถามถัดไปจะเร็วขึ้นมาก ถ้าไม่ได้ใช้งานสักพัก Ollama จะปล่อยโมเดลออกจากหน่วยความจำ คำถามถัดไปจึงช้าแบบเดิมอีกครั้ง

## ตั้งค่า

แก้ได้ที่ `server/.env`

| ตัวแปร | ค่าเริ่มต้น | ใช้ทำอะไร |
|---|---|---|
| `PORT` | `3000` | พอร์ตของ server |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | ที่อยู่ของ Ollama |
| `OLLAMA_MODEL` | `cmm-bot` | ชื่อโมเดลที่ใช้ตอบ |

ทุกตัวมีค่าเริ่มต้นอยู่แล้ว ไม่มีไฟล์ `.env` ก็รันได้ (`.env` ไม่ถูกเก็บใน git)

ถ้าเปลี่ยน `PORT` ต้องแก้ปลายทางของ proxy ใน [`client/vite.config.js`](client/vite.config.js) ให้เป็นพอร์ตเดียวกันด้วย

## แก้ไขข้อมูลหลักสูตร

ข้อมูลที่บอทใช้ตอบทั้งหมดอยู่ใน SYSTEM prompt ของ [`Modelfile`](Modelfile) แก้เสร็จแล้วสร้างโมเดลใหม่ด้วยคำสั่งเดิม

```
ollama create cmm-bot -f Modelfile
```

ไม่ต้องรีสตาร์ต server เพราะ server เรียก Ollama ด้วยชื่อโมเดลทุกครั้งที่มีคำถาม

## API

### `POST /api/chat`

**Request**

```json
{
  "messages": [
    { "role": "user", "content": "หลักสูตรนี้มีกี่หน่วยกิต" }
  ]
}
```

ส่งประวัติแชททั้งหมด (`role` เป็น `user` หรือ `assistant`) เพื่อให้บอทเข้าใจคำถามที่ต่อเนื่องจากคำถามก่อนหน้า ไม่ต้องส่ง `system` เพราะ SYSTEM prompt อยู่ใน `Modelfile` แล้ว

**Response เมื่อสำเร็จ:** `200` (`text/plain; charset=utf-8`)

ข้อมูลส่งมาแบบ stream เป็น JSON บรรทัดละหนึ่ง object ตามรูปแบบ `/api/chat` ของ Ollama นำ `message.content` ของทุกบรรทัดมาต่อกันจะได้คำตอบเต็ม บรรทัดสุดท้ายมี `"done": true`

```
{"model":"cmm-bot","created_at":"…","message":{"role":"assistant","content":"หลักสูตรนี้"},"done":false}
{"model":"cmm-bot","created_at":"…","message":{"role":"assistant","content":"มีจำนวน"},"done":false}
…
{"model":"cmm-bot","created_at":"…","message":{"role":"assistant","content":""},"done":true,"done_reason":"stop",…}
```

ถ้า client ตัดการเชื่อมต่อกลางคัน (ปิดหน้า หรือกดปุ่ม "หยุด") server จะยกเลิกคำขอที่ส่งไป Ollama ด้วย

**Response เมื่อผิดพลาด:** JSON `{ "error": "..." }`

| สถานะ | เกิดเมื่อ |
|---|---|
| `400` | body ไม่ใช่ JSON |
| `413` | body ใหญ่เกิน 1 MB |
| `500` | เชื่อมต่อ Ollama ไม่ได้ หรือ Ollama ตอบ error กลับมา (เช่น ไม่พบโมเดล) |

## ปัญหาที่พบบ่อย

| ข้อความที่ขึ้นในหน้าแชท | สาเหตุและวิธีแก้ |
|---|---|
| `fetch failed: ECONNREFUSED` | Ollama ไม่ได้รัน ให้เปิดแอป Ollama หรือรัน `ollama serve` |
| `Ollama request failed: {"error":"model 'cmm-bot' not found"}` | ยังไม่ได้สร้างโมเดล ให้รัน `ollama create cmm-bot -f Modelfile` |
| `เกิดข้อผิดพลาด (HTTP …)` | server ไม่ได้รัน หรือรันคนละพอร์ตกับ proxy ใน `client/vite.config.js` |

## โครงสร้างโปรเจกต์

```
.
├── Modelfile                 # นิยามโมเดล cmm-bot
├── ProgramProfile69_มคอ.2 …pdf   # เอกสาร มคอ.2 ของหลักสูตร
├── server/                   # Express API
│   ├── index.js              # POST /api/chat → Ollama (streaming)
│   └── .env                  # ค่าตั้ง (ไม่อยู่ใน git)
└── client/                   # React + Vite + Tailwind CSS
    ├── vite.config.js        # proxy /api → server
    └── src/App.jsx           # หน้าแชท
```

## คำสั่งที่ใช้บ่อย

| โฟลเดอร์ | คำสั่ง | ใช้ทำอะไร |
|---|---|---|
| `server` | `npm run dev` | รัน server และรีสตาร์ตเองเมื่อแก้โค้ด |
| `server` | `npm start` | รัน server แบบปกติ |
| `client` | `npm run dev` | รันหน้าเว็บสำหรับพัฒนา |
| `client` | `npm run build` | build หน้าเว็บเป็นไฟล์ static ใน `client/dist` |
| `client` | `npm run lint` | ตรวจโค้ดด้วย ESLint |

proxy `/api` ใน `vite.config.js` ทำงานเฉพาะตอนรันผ่าน Vite (`npm run dev` หรือ `npm run preview`) ถ้านำ `client/dist` ไปเปิดด้วยวิธีอื่น ต้องตั้งให้ `/api` ส่งต่อไปที่ server เอง
