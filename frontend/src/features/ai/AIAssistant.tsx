
import ChatHistory from './ChatHistory'
import ChatInput from './ChatInput'
import type { ChatMessage } from './types'

interface AIAssistantProps {
  messages: ChatMessage[]
  onSend: (message: string) => void
  isLoading?: boolean
  error?: string
}

export default function AIAssistant({
  messages,
  onSend,
  isLoading = false,
  error,
}: AIAssistantProps) {
  return (
    <section className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-bold text-gray-900">
        AI Assistant
      </h1>

      <p className="mb-6 mt-2 text-gray-500">
        Your personal rental assistant
      </p>

      <div className="flex h-[70dvh] max-h-[600px] min-h-96 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-4 border-b border-gray-200 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
            AI
          </div>

          <div>
            <h2 className="font-bold">
              Arenda Hub Assistant
            </h2>

            <p className="text-sm text-gray-500">
              Rental support
            </p>
          </div>
        </div>

        <ChatHistory
          messages={messages}
          isLoading={isLoading}
        />

        {error && (
          <p
            role="alert"
            className="mx-4 mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-600"
          >
            {error}
          </p>
        )}

        <ChatInput
          onSend={onSend}
          isLoading={isLoading}
        />
      </div>
    </section>
  )
}
