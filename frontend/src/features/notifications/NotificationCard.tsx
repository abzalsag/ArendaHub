import {t} from '../../translate'

import Button from '../../components/Button'
import type { NotificationItem } from './types'

interface NotificationCardProps {
  notification: NotificationItem
  onRead: (id: string) => void
}

export default function NotificationCard({
  notification,
  onRead,
}: NotificationCardProps) {
  return (
    <article
      className={`rounded-2xl border p-5 transition-colors ${
        notification.isRead
          ? 'border-gray-200 bg-white'
          : 'border-blue-200 bg-blue-50'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {!notification.isRead && (
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            )}

            <h3 className="font-semibold text-gray-900">
              {t(notification.title)}
            </h3>
          </div>

          <p className="mt-2 text-sm text-gray-600">
            {t(notification.message)}
          </p>

          <p className="mt-3 text-xs text-gray-500">
            {notification.createdAt}
          </p>
        </div>

        <span className="text-xs text-gray-500">
          {t(notification.isRead ? 'Прочитано' : 'Новое')}
        </span>
      </div>

      {!notification.isRead && (
        <Button
          variant="secondary"
          className="mt-4 text-sm"
          onClick={() => onRead(notification.id)}
        >{t('Отметить прочитанным')} </Button>
      )}
    </article>
  )
}
