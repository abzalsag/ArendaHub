import {t} from '../../translate'
import { l } from '../../market'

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
    <section className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-gray-900">
        Jarvis · OpenJarvis
      </h1>

      <p className="mb-6 mt-2 text-gray-500">{l('Задайте вопрос или укажите товар и бюджет. При подключении OpenAI вопрос и каталог передаются провайдеру.', 'Сұрақ қойыңыз немесе тауар мен бюджетті жазыңыз. OpenAI қосылса, сұрақ пен каталог провайдерге жіберіледі.', 'Ask a question or enter an item and budget. If OpenAI is enabled, it receives the question and catalog.')} </p>

      <div className="flex h-[600px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-4 border-b border-gray-200 p-5">
          <img src="/jarvis.png" alt="Джарвис" className="size-16 rounded-full" />

          <div>
            <h2 className="font-bold">
              Jarvis
            </h2>

            <p className="text-sm text-gray-500">{t('Помощник по аренде')} </p>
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
