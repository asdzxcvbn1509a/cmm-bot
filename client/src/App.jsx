import { useEffect, useRef, useState } from 'react'

const EXAMPLE_QUESTIONS = [
  'หลักสูตรนี้มีทั้งหมดกี่หน่วยกิต?',
  'เรียนที่ไหน และเรียนวันเวลาไหน?',
  'จบแล้วประกอบอาชีพอะไรได้บ้าง?',
]

function App() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState('')
  const abortRef = useRef(null)
  const bottomRef = useRef(null)

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่หรือมี token เพิ่ม
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  function appendToLastMessage(text) {
    setMessages((prev) => {
      const last = prev[prev.length - 1]
      return [...prev.slice(0, -1), { ...last, content: last.content + text }]
    })
  }

  function removeEmptyLastMessage() {
    setMessages((prev) => {
      const last = prev[prev.length - 1]
      return last?.role === 'assistant' && !last.content
        ? prev.slice(0, -1)
        : prev
    })
  }

  async function sendMessage(text) {
    const content = text.trim()
    if (!content || isStreaming) return

    // ไม่ต้องส่ง system message เพราะ SYSTEM prompt อยู่ใน Modelfile แล้ว
    const history = [...messages, { role: 'user', content }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setInput('')
    setError('')
    setIsStreaming(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      })

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null)
        throw new Error(
          data?.error || `เกิดข้อผิดพลาด (HTTP ${response.status})`,
        )
      }

      // response เป็น NDJSON ของ Ollama: บรรทัดละหนึ่ง JSON object
      const handleLine = (line) => {
        if (!line.trim()) return
        const data = JSON.parse(line)
        if (data.error) throw new Error(data.error)
        if (data.message?.content) appendToLastMessage(data.message.content)
      }

      const reader = response.body.getReader()
      // stream: true กันตัวอักษรไทย (หลายไบต์) ที่ถูกตัดข้าม chunk ไม่ให้เพี้ยน
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()
        lines.forEach(handleLine)
      }
      handleLine(buffer + decoder.decode())
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message)
    } finally {
      removeEmptyLastMessage()
      setIsStreaming(false)
      abortRef.current = null
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="flex h-dvh flex-col bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-lg font-semibold text-slate-900">
            ผู้ช่วยหลักสูตร วท.บ. วิทยาการคอมพิวเตอร์ประยุกต์-มัลติมีเดีย
          </h1>
          <p className="text-sm text-slate-500">
            ถามข้อมูลเกี่ยวกับหลักสูตรได้เลยครับ
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
          {messages.length === 0 && (
            <div className="mt-12 text-center">
              <p className="text-slate-500">ลองถามคำถามเหล่านี้</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {EXAMPLE_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => sendMessage(question)}
                    className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm transition hover:border-indigo-400 hover:text-indigo-600"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, index) => {
            const isUser = message.role === 'user'
            const isTyping =
              isStreaming && index === messages.length - 1 && !message.content
            return (
              <div
                key={index}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white'
                  }`}
                >
                  {isTyping ? (
                    <span className="animate-pulse text-slate-400">
                      กำลังพิมพ์...
                    </span>
                  ) : (
                    message.content
                  )}
                </div>
              </div>
            )
          })}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </main>

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-white px-4 py-3"
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="พิมพ์คำถามเกี่ยวกับหลักสูตร..."
            autoFocus
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          {isStreaming ? (
            <button
              key="stop"
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="rounded-xl bg-slate-700 px-5 py-2.5 font-medium text-white transition hover:bg-slate-800"
            >
              หยุด
            </button>
          ) : (
            <button
              key="send"
              type="submit"
              disabled={!input.trim()}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ส่ง
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

export default App
