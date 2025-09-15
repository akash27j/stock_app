import React, { useEffect, useRef, useState } from "react";
import api from "../services/api"; // axios baseURL -> http://localhost:5050/api and token interceptor

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! You can ask me only related to stock market." }
  ]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  async function sendMessage(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const history = [...messages, { role: "user", content: text }];
    setMessages(history);
    setInput("");
    setLoading(true);

    try {
      // Matches Gemini generateContent shape we're using on the server (messages -> contents). :contentReference[oaicite:1]{index=1}
      const { data } = await api.post("/ai/chat", { messages: history });
      const bot = data.reply || "Sorry, I couldn't generate a response.";
      setMessages([...history, { role: "assistant", content: bot }]);
    } catch (err) {
      setMessages([...history, { role: "assistant", content: err.response?.data?.error || "AI error. Try again." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-root">
      <button className="chat-toggle" onClick={() => setOpen(!open)}>{open ? "×" : "Chat"}</button>
      {open && (
        <div className="chat-card">
          <div className="chat-header">Assistant</div>
          <div className="chat-body">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                <div className="bubble">{m.content}</div>
              </div>
            ))}
            {loading && <div className="msg assistant"><div className="bubble">Thinking…</div></div>}
            <div ref={endRef} />
          </div>
          <form className="chat-input" onSubmit={sendMessage}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your message…" />
            <button disabled={loading}>Send</button>
          </form>
        </div>
      )}
    </div>
  );
}
