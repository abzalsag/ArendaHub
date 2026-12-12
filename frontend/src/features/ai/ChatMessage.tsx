
import type { ChatMessage as Message } from './types'

interface ChatMessageProps {
  message: Message
}

export default function ChatMessage({
  message,
}: ChatMessageProps) {
  const isUser = message.role === 'user'

  return (
    <div
      className={`flex ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      <div
        className={`max-w-[80%] rounded-2xl px-5 py-3 ${
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-gray-100 text-gray-900'
        }`}
      >
        <p className="mb-1 text-xs font-semibold opacity-70">
          {isUser ? 'You' : 'AI Assistant'}
        </p>

        <p className="whitespace-pre-wrap break-words">
          {message.content}
        </p>

        <p className="mt-2 text-xs opacity-60">
          {message.createdAt}
        </p>
      </div>
    </div>
  )
}
