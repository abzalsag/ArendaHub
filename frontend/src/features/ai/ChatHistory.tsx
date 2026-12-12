import Spinner from '../../components/Spinner'
import { useEffect, useRef } from 'react'
import ChatMessage from './ChatMessage'
import type { ChatMessage as Message } from './types'

interface ChatHistoryProps {
  messages: Message[]
  isLoading?: boolean
}

export default function ChatHistory({
  messages,
  isLoading = false,
}: ChatHistoryProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    })
  }, [messages, isLoading])

  return (
    <div
      role="log"
      aria-label="Chat history"
      aria-live="polite"
      className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6"
    >
      {messages.length === 0 && (
        <div className="py-20 text-center">
          <h2 className="text-2xl font-bold text-gray-900">
            How can I help you?
          </h2>

          <p className="mt-3 text-gray-500">
            Ask me about rentals and Arenda Hub.
          </p>
        </div>
      )}

      {messages.map((message) => (
        <ChatMessage
          key={message.id}
          message={message}
        />
      ))}

      {isLoading && (
        <div
          role="status"
          className="inline-flex items-center gap-3 rounded-2xl bg-gray-100 px-5 py-4"
        >
<Spinner size="sm" />
          <span className="text-sm text-gray-500">
            AI is thinking...
          </span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}
