
import { useState } from 'react'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import Spinner from '../../components/Spinner'
import NotificationCard from './NotificationCard'
import type { NotificationItem } from './types'

interface NotificationListProps {
  notifications: NotificationItem[]
  onRead: (id: string) => void
  onReadAll: () => void
  isLoading?: boolean
  error?: string
}

export default function NotificationList({
  notifications,
  onRead,
  onReadAll,
  isLoading = false,
  error,
}: NotificationListProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length

  const filteredNotifications =
    filter === 'unread'
      ? notifications.filter((item) => !item.isRead)
      : notifications

  return (
    <section className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Notifications
          </h1>

          <p className="mt-2 text-gray-500">
            {unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={onReadAll}
          disabled={unreadCount === 0 || isLoading}
        >
          Mark all as read
        </Button>
      </div>

      <div className="mb-6 flex gap-3">
        <Button
          variant={filter === 'all' ? 'primary' : 'secondary'}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          All
        </Button>

        <Button
          variant={filter === 'unread' ? 'primary' : 'secondary'}
          aria-pressed={filter === 'unread'}
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up."
        />
      ) : (
        <div className="space-y-4">
          {filteredNotifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onRead={onRead}
            />
          ))}
        </div>
      )}
    </section>
  )
}
