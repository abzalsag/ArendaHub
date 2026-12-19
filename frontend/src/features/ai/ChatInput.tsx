import {t} from '../../translate'

import { useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/Button'

interface ChatInputProps {
  onSend: (message: string) => void
  isLoading?: boolean
}

export default function ChatInput({
  onSend,
  isLoading = false,
}: ChatInputProps) {
  const [message, setMessage] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const text = message.trim()

    if (!text || isLoading) return

    onSend(text)
    setMessage('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex gap-3 border-t border-gray-200 bg-white p-4"
    >
      <input
        aria-label="Сообщение"
        type="text" maxLength={2000}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder={t('Напишите Джарвису…')}
        disabled={isLoading}
        className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
      />

      <Button
        type="submit"
        disabled={!message.trim()}
        isLoading={isLoading}
      >{t('Отправить')} </Button>
    </form>
  )
}
