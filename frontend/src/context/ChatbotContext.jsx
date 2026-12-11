/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback } from 'react';

const ChatbotContext = createContext({
  isOpen: false,
  setIsOpen: () => {},
  openChatbot: () => {},
  closeChatbot: () => {},
  toggleChatbot: () => {},
});

export function ChatbotProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  const openChatbot = useCallback(() => setIsOpen(true), []);
  const closeChatbot = useCallback(() => setIsOpen(false), []);
  const toggleChatbot = useCallback(() => setIsOpen((prev) => !prev), []);

  return (
    <ChatbotContext.Provider value={{ isOpen, setIsOpen, openChatbot, closeChatbot, toggleChatbot }}>
      {children}
    </ChatbotContext.Provider>
  );
}

export const useChatbot = () => useContext(ChatbotContext);
