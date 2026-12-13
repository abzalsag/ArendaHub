import { useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/Button'
import Input from '../../components/Input'
import type { UserProfileData } from './types'
import { validateProfile } from './validation'
import type { ProfileErrors } from './validation'

interface ProfileEditFormProps {
  user: UserProfileData
  onSave: (user: UserProfileData) => void
  onCancel: () => void
  isLoading?: boolean
}

const fields = [
  { name: 'fullName', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
  { name: 'university', label: 'University', type: 'text', autoComplete: 'organization' },
] as const

export default function ProfileEditForm({
  user,
  onSave,
  onCancel,
  isLoading = false,
}: ProfileEditFormProps) {
  const [form, setForm] = useState(user)
  const [errors, setErrors] = useState<ProfileErrors>({})

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmed: UserProfileData = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      university: form.university.trim(),
    }
    const nextErrors = validateProfile(trimmed)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length === 0) onSave(trimmed)
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6"
    >
      <h2 className="text-2xl font-bold">Edit profile</h2>

      {fields.map((field) => (
        <Input
          key={field.name}
          label={field.label}
          type={field.type}
          autoComplete={field.autoComplete}
          value={form[field.name]}
          error={errors[field.name]}
          onChange={(event) =>
            setForm((previous) => ({
              ...previous,
              [field.name]: event.target.value,
            }))
          }
        />
      ))}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={isLoading}>
          Save changes
        </Button>

        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
