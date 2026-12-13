import type { UserProfileData } from './types'

export type ProfileErrors = Partial<Record<keyof UserProfileData, string>>

// Name and phone limits mirror backend/internal/domain/user/user.go.
export function validateProfile(user: UserProfileData): ProfileErrors {
  const errors: ProfileErrors = {}
  const nameLength = [...user.fullName].length

  if (nameLength === 0) errors.fullName = 'Please enter your name.'
  else if (nameLength > 100) errors.fullName = 'Name must be at most 100 characters.'

  if (!/^[^\s@]+@[^\s@]+$/.test(user.email)) {
    errors.email = 'Please enter a valid email address.'
  }

  if ([...user.phone].length > 32) {
    errors.phone = 'Phone must be at most 32 characters.'
  }

  return errors
}
