import { useState } from 'react'
import ProfileInfo from './ProfileInfo'
import ProfileEditForm from './ProfileEditForm'
import UserProducts from './UserProducts'
import type { UserProfileData, UserProduct } from './types'

interface UserProfileProps {
  user: UserProfileData
  products: UserProduct[]
  onSave: (user: UserProfileData) => void
}

export default function UserProfile({
  user,
  products,
  onSave,
}: UserProfileProps) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-8 text-3xl font-bold">
        My profile
      </h1>

      <div className="grid items-start gap-8 md:grid-cols-2">
        {isEditing ? (
          <ProfileEditForm
            user={user}
            onSave={(updatedUser) => {
              onSave(updatedUser)
              setIsEditing(false)
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <ProfileInfo
            user={user}
            onEdit={() => setIsEditing(true)}
          />
        )}

        <UserProducts products={products} />
      </div>
    </div>
  )
}