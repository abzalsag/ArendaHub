import {t} from '../../translate'
import { useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/Button'
import type { UserProfileData } from './types'

interface ProfileEditFormProps {
  user: UserProfileData
  onSave: (user: UserProfileData) => void
  onCancel: () => void
  isLoading?: boolean
}

export default function ProfileEditForm({
  user,
  onSave,
  onCancel,
  isLoading = false,
}: ProfileEditFormProps) {
  const [form, setForm] = useState(user)

  const fields = [
    { name: 'fullName', label: 'Имя и фамилия', type: 'text' },
    { name: 'email', label: 'Электронная почта', type: 'email' },
    { name: 'phone', label: 'Телефон', type: 'tel' },
    { name: 'university', label: 'Университет', type: 'text' },
  ] as const

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave(form)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6"
    >
      <h2 className="text-2xl font-bold">{t('Изменить профиль')}</h2>

      {fields.map((field) => (
        <label key={field.name} className="block">
          <span className="mb-2 block text-sm font-medium">
            {t(field.label)}
          </span>

          <input
            type={field.type}
            value={form[field.name]}
            required
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                [field.name]: event.target.value,
              }))
            }
            className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
          />
        </label>
      ))}

      <div className="flex gap-3">
        <Button type="submit" isLoading={isLoading}>{t('Сохранить изменения')} </Button>

        <Button variant="secondary" onClick={onCancel}>{t('Отмена')} </Button>
      </div>
    </form>
  )
}