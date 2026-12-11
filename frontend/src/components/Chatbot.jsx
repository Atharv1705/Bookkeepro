import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  FileText,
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
import { getDefaultTaxYear, getSupportedTaxYears } from '../utils/taxYear';

const STORAGE_KEY = 'user_chat_session_id';
const SUPPORTED_YEARS_TEXT = [...getSupportedTaxYears()].sort((a, b) => a - b).join(', ');

const FAQ_DATA = {
  Account: [
    {
      q: 'How do I reset my password?',
      a: 'Go to the login page and click "Forgot Password". Enter your email and we\'ll send a reset link.',
    },
    {
      q: 'How do I verify my email?',
      a: 'Check your inbox for a verification email from ABC CPA. Click the link inside to verify.',
    },
    {
      q: 'How do I update my profile?',
      a: 'Go to your Profile page to update your name, phone number, or change your password.',
    },
  ],
  Documents: [
    {
      q: 'What file types are accepted?',
      a: 'We accept PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, and ZIP files. Maximum file size is 10 MB.',
    },
    {
      q: 'What does "Pending" status mean?',
      a: 'Your document has been uploaded and is waiting for an admin to review it.',
    },
    {
      q: 'What does "Rejected" mean?',
      a: 'The admin found an issue. Check the review note for details and re-upload a corrected version.',
    },
  ],
  'Tax Filing': [
    {
      q: 'What tax years are supported?',
      a: `We currently support the 3-year filing window covering tax years ${SUPPORTED_YEARS_TEXT}.`,
    },
    {
      q: 'What personal documents do I need?',
      a: 'An Individual Taxpayer Organizer along with your W-2s, 1099s, or supporting forms for your tax year.',
    },
  ],
  Security: [
    {
      q: 'Is my data secure?',
      a: 'Yes. All files are protected by role-based access controls and short-lived signed access tokens.',
    },
  ],
};

export default function Chatbot() {
  const { user, authFetch } = useAuth();
  const { isOpen, setIsOpen } = useChatbot();
  const location = useLocation();
  const navigate = useNavigate();
  const [view, setView] = useState('menu');
  const [activeCategory, setActiveCategory] = useState(null);
  const [inputText, setInputText] = useState('');
  const [menuInput, setMenuInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);

  const userId = user?.id;
  const userRole = user?.role;

  useEffect(() => {
    if (!userId || userRole === 'admin' || userRole === 'super_admin') {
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
        console.error('Failed to load chat history', e);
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

  const handleDocStatusCheck = async () => {
    if (!user) return;
    setMessages((prev) => [...prev, { type: 'user', role: 'user', text: 'Check my document status' }]);
    setView('chat');
    try {
      const res = await authFetch('/api/chatbot/doc-status');
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, { type: 'bot', role: 'assistant', text: data.message }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { type: 'bot', role: 'assistant', text: 'Could not fetch your document status right now.' },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { type: 'bot', role: 'assistant', text: 'Network error occurred.' },
      ]);
    }
  };

  const handleUploadShortcut = (type) => {
    setIsOpen(false);
    navigate(type === 'personal' ? '/upload-personal' : '/upload-business');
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

      const lower = text.toLowerCase();
      let suggestedAction = null;
      if (
        lower.includes('upload') &&
        (lower.includes('personal') || lower.includes('w-2') || lower.includes('w2') || lower.includes('1099'))
      ) {
        suggestedAction = { type: 'navigate', dest: 'personal', label: 'Go to Personal Upload' };
      } else if (
        lower.includes('upload') &&
        (lower.includes('business') || lower.includes('llc') || lower.includes('s-corp') || lower.includes('partnership'))
      ) {
        suggestedAction = { type: 'navigate', dest: 'business', label: 'Go to Business Upload' };
      }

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
          setMessages((prev) => [
            ...prev,
            {
              type: 'bot',
              role: 'assistant',
              text: data.content || "Sorry, I couldn't understand that.",
              ...(suggestedAction ? { action: suggestedAction } : {}),
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              type: 'bot',
              role: 'assistant',
              text: suggestedAction
                ? `You can open the ${suggestedAction.dest === 'personal' ? 'Personal' : 'Business'} Upload page directly below.`
                : 'Having trouble connecting. Please try again.',
              ...(suggestedAction ? { action: suggestedAction } : {}),
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            type: 'bot',
            role: 'assistant',
            text: suggestedAction
              ? `You can open the ${suggestedAction.dest === 'personal' ? 'Personal' : 'Business'} Upload page directly below.`
              : 'Network error. Please try again.',
            ...(suggestedAction ? { action: suggestedAction } : {}),
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [messages, authFetch, sessionId],
  );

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
    user.role === 'admin' ||
    user.role === 'super_admin' ||
    location.pathname.startsWith('/admin')
  ) {
    return null;
  }

  return (
    <>
      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label="Open chat assistant"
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
            aria-label="Client Vault AI Assistant"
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
                    ABC CPA Vault Assistant
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    Online · TY {getDefaultTaxYear()} Document &amp; Filing Guidance
                  </p>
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
                  aria-label="Close AI Assistant"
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
                      How can our AI assistant help you today?
                    </p>
                    <form onSubmit={handleMenuAsk} className="flex gap-2">
                      <input
                        type="text"
                        value={menuInput}
                        onChange={(e) => setMenuInput(e.target.value)}
                        placeholder="Ask anything about your filings..."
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

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleUploadShortcut('personal')}
                      className="flex items-center gap-2 p-3 rounded-xl bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-semibold text-[#0B1320] cursor-pointer text-left"
                    >
                      <FileText className="w-4 h-4 text-[#0D7A63] shrink-0" />
                      <span>Upload Personal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUploadShortcut('business')}
                      className="flex items-center gap-2 p-3 rounded-xl bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-semibold text-[#0B1320] cursor-pointer text-left"
                    >
                      <Building2 className="w-4 h-4 text-[#112238] shrink-0" />
                      <span>Upload Business</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Quick Actions &amp; Topics
                    </p>

                    <button
                      type="button"
                      onClick={handleDocStatusCheck}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-[#0D7A63] text-xs font-medium text-[#0B1320] cursor-pointer text-left"
                    >
                      <ClipboardList className="w-4 h-4 text-[#0D7A63] shrink-0" />
                      <span>Check My Document Status</span>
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
                        <span>{cat} FAQ</span>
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
                    {activeCategory} Questions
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
                          dangerouslySetInnerHTML={{ __html: formatChatMessage(msg.text) }}
                        />
                      ) : (
                        <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-[#112238] text-white px-3.5 py-2.5 text-xs leading-relaxed">
                          {msg.text}
                        </div>
                      )}

                      {msg.action?.type === 'navigate' && (
                        <button
                          type="button"
                          onClick={() => handleUploadShortcut(msg.action.dest)}
                          className="mt-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                        >
                          {msg.action.label}
                        </button>
                      )}
                    </div>
                  ))}

                  {isTyping && (
                    <div className="inline-block rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs italic text-slate-500">
                      ABC CPA Assistant is typing…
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
                  Need direct partner help?{' '}
                  <Link to="/contact" onClick={() => setIsOpen(false)} className="font-semibold text-[#0D7A63] underline">
                    Contact Advisory Desk
                  </Link>
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
