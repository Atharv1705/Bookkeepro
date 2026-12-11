import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  HelpCircle,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChatbot } from '../context/ChatbotContext';
import { formatChatMessage } from '../utils/formatMessage';

const STORAGE_KEY = 'admin_chat_session_id';

const FAQ_DATA = {
  'Document Review': [
    {
      q: 'How do I review a document?',
      a: "From the Admin Dashboard, click on any user. You'll see their uploaded documents. Click Approve or Reject and leave a note if needed.",
    },
    {
      q: 'What happens when I reject a document?',
      a: 'The document status changes to Rejected and the user is notified. They can upload a corrected version.',
    },
    {
      q: 'How do I upload admin documents for a user?',
      a: "Go to the user's detail page → Returns for Review tab → click 'Upload Return'.",
    },
  ],
  'User Management': [
    {
      q: 'How do I see user details?',
      a: 'Click any user in the Admin Dashboard table to open their full detail view.',
    },
    {
      q: 'Can I add another admin?',
      a: 'Super Admins can only be created via the backend script `create_super_admin.py`.',
    },
  ],
  Notifications: [
    {
      q: 'How are users notified?',
      a: 'Users receive emails on signup, document submission, and when you approve or reject their documents.',
    },
  ],
};

export default function AdminChatbot() {
  const { user, authFetch } = useAuth();
  const { isOpen, setIsOpen } = useChatbot();
  const location = useLocation();
  const [view, setView] = useState('menu');
  const [activeCategory, setActiveCategory] = useState(null);
  const [inputText, setInputText] = useState('');
  const [menuInput, setMenuInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [pendingBulk, setPendingBulk] = useState(null);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);

  const userId = user?.id;
  const userRole = user?.role;

  useEffect(() => {
    if (!userId || (userRole !== 'admin' && userRole !== 'super_admin')) {
      setMessages([]);
      setSessionId(null);
      return;
    }
    async function loadHistory() {
      const savedSession = localStorage.getItem(STORAGE_KEY);
      const url = savedSession
        ? `/api/chatbot/history?session_id=${encodeURIComponent(savedSession)}`
        : '/api/chatbot/history';
      try {
        const res = await authFetch(url);
        if (res.ok) {
          const data = await res.json();
          setSessionId(data.session_id);
          localStorage.setItem(STORAGE_KEY, data.session_id);
          const loaded = data.messages
            .map((m) => ({
              type: m.role === 'user' ? 'user' : 'bot',
              role: m.role,
              text: m.content || '',
              ...m,
            }))
            .filter((m) => m.role === 'user' || m.role === 'assistant');
          setMessages(loaded);
        }
      } catch (e) {
        console.error('Failed to load admin chat history', e);
      }
    }
    loadHistory();
  }, [authFetch, userId, userRole]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname, setIsOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, view]);

  const clearHistory = () => {
    setMessages([]);
    setSessionId(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const executeBulkAction = async (action) => {
    if (!action) return;
    try {
      const res = await authFetch('/api/chatbot/admin-bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...action, confirm: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          { type: 'bot', role: 'assistant', text: `✅ ${data.message}` },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            type: 'bot',
            role: 'assistant',
            text: 'Action failed. Please try from the user detail page.',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { type: 'bot', role: 'assistant', text: 'Network error during bulk action.' },
      ]);
    } finally {
      setPendingBulk(null);
    }
  };

  const sendMessage = useCallback(
    async (text, overrideMessages) => {
      const userMsg = { type: 'user', role: 'user', text };
      const allMessages = [...(overrideMessages ?? messages), userMsg];
      setMessages(allMessages);
      setInputText('');
      setMenuInput('');
      setView('chat');
      setIsTyping(true);

      try {
        const res = await authFetch('/api/chatbot/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stream: false,
            session_id: sessionId,
            message: text,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const replyText = data.content || "Sorry, I couldn't understand that.";

          let jsonStr = replyText;
          const mdMatch = replyText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
          if (mdMatch) {
            jsonStr = mdMatch[1];
          } else {
            const firstIdx = replyText.indexOf('{');
            const lastIdx = replyText.lastIndexOf('}');
            if (firstIdx !== -1 && lastIdx !== -1) {
              jsonStr = replyText.substring(firstIdx, lastIdx + 1);
            }
          }

          if (jsonStr.includes('"bulk_action"')) {
            try {
              const parsed = JSON.parse(jsonStr);
              if (parsed.bulk_action) {
                setPendingBulk(parsed.bulk_action);
                const cleanText = replyText
                  .replace(jsonStr, '')
                  .replace(/```(?:json)?|```/g, '')
                  .trim();
                setMessages((prev) => [
                  ...prev,
                  {
                    type: 'bot',
                    role: 'assistant',
                    text: cleanText || 'I can do that. Please confirm below.',
                  },
                ]);
                setIsTyping(false);
                return;
              }
            } catch (e) {
              console.error('Failed to parse JSON:', e, jsonStr);
            }
          }

          setMessages((prev) => [...prev, { type: 'bot', role: 'assistant', text: replyText }]);
        } else {
          setMessages((prev) => [
            ...prev,
            { type: 'bot', role: 'assistant', text: 'Having trouble connecting. Please try again.' },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          { type: 'bot', role: 'assistant', text: 'Network error. Please try again.' },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [messages, authFetch, sessionId],
  );

  const handleAdminStatusCheck = () => {
    sendMessage('Give me a system overview.');
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (inputText.trim()) sendMessage(inputText.trim());
  };

  const handleMenuAsk = (e) => {
    e.preventDefault();
    if (menuInput.trim()) sendMessage(menuInput.trim(), []);
  };

  const askFaq = (faq) => {
    setMessages((prev) => [...prev, { type: 'user', text: faq.q }, { type: 'bot', text: faq.a }]);
    setView('chat');
  };

  if (
    !user ||
    (user.role !== 'admin' && user.role !== 'super_admin') ||
    !location.pathname.startsWith('/admin')
  ) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label="Open admin assistant"
        className="chatbot-fab fixed bottom-6 right-6 z-40 w-13 h-13 rounded-full bg-[#112238] hover:bg-[#1B3352] text-white shadow-xl border border-white/15 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
      >
        <Sparkles className="w-5 h-5 text-[#C59B4E]" />
        <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#0D7A63] ring-2 ring-white" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#112238]/55 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <aside
            aria-label="Practice Admin AI Assistant"
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-drawer-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#112238] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 text-[#C59B4E] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-serif text-base font-semibold text-white">
                    ABC CPA Practice Copilot
                  </h2>
                  <p className="text-[11px] text-slate-300">Live system insights &amp; bulk actions</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    title="Clear history"
                    className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close Admin Assistant"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-[#F8FAFC]">
              {view === 'menu' && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-white border border-slate-200/90 p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#0B1320]">
                      What do you need across the practice today?
                    </p>
                    <form onSubmit={handleMenuAsk} className="flex gap-2">
                      <input
                        type="text"
                        value={menuInput}
                        onChange={(e) => setMenuInput(e.target.value)}
                        placeholder="Ask e.g. who uploaded today?"
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs text-[#0B1320] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                      >
                        Ask
                      </button>
                    </form>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Quick Actions &amp; Topics
                    </p>

                    <button
                      type="button"
                      onClick={handleAdminStatusCheck}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-medium text-[#0B1320] cursor-pointer text-left"
                    >
                      <BarChart3 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                      <span>System Overview</span>
                    </button>

                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setView('chat')}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-medium text-[#0B1320] cursor-pointer text-left"
                      >
                        <MessageSquare className="w-4 h-4 text-[#112238] shrink-0" />
                        <span>Continue Conversation</span>
                      </button>
                    )}

                    {Object.keys(FAQ_DATA).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setActiveCategory(cat);
                          setView('category');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-medium text-[#0B1320] cursor-pointer text-left"
                      >
                        <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{cat}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {view === 'category' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setView('menu')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1320] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Menu
                  </button>
                  <h3 className="font-serif text-base font-semibold text-[#0B1320]">
                    {activeCategory}
                  </h3>
                  <div className="space-y-2">
                    {FAQ_DATA[activeCategory].map((faq, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => askFaq(faq)}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-medium text-[#0B1320] cursor-pointer"
                      >
                        {faq.q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {view === 'chat' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setView('menu')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1320] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Menu
                  </button>

                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex flex-col ${
                        msg.type === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      {msg.type === 'bot' ? (
                        <div
                          className="max-w-[85%] rounded-xl rounded-tl-sm bg-white border border-slate-200/90 border-l-2 border-l-[#0D7A63] px-3.5 py-2.5 text-xs text-[#0B1320] leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: formatChatMessage(msg.text, { externalLinks: true }) }}
                        />
                      ) : (
                        <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-[#112238] text-white px-3.5 py-2.5 text-xs leading-relaxed">
                          {msg.text}
                        </div>
                      )}
                    </div>
                  ))}

                  {isTyping && (
                    <div className="inline-block rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs italic text-slate-500">
                      Admin Assistant is typing…
                    </div>
                  )}

                  {pendingBulk && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Confirm bulk action</span>
                      </div>
                      <p className="text-xs text-slate-700">
                        <strong>{pendingBulk.action?.replace('_', ' ')}</strong> all pending{' '}
                        {pendingBulk.action?.split('_')[1]} docs for user ID {pendingBulk.user_id}?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => executeBulkAction(pendingBulk)}
                          className="px-3 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                        >
                          Yes, execute
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingBulk(null);
                            setMessages((prev) => [
                              ...prev,
                              {
                                type: 'bot',
                                role: 'assistant',
                                text: 'Cancelled. No changes made.',
                              },
                            ]);
                          }}
                          className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 bg-white shrink-0">
              {view === 'chat' ? (
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Ask a question..."
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs text-[#0B1320] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <p className="text-xs text-slate-500 text-center">
                  Admin tools &amp; system copilot active
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
