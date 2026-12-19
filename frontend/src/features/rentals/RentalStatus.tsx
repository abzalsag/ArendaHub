import {t} from '../../translate'

interface RentalStatusProps {
  status: string
}

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  confirmed: 'bg-blue-100 text-blue-700',
  active: 'bg-purple-100 text-purple-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-700',
}

export default function RentalStatus({
  status,
}: RentalStatusProps) {
  const style =
    statusStyles[status.toLowerCase()] ??
    'bg-gray-100 text-gray-700'

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1
        text-xs font-semibold capitalize ${style}`}
    >
      {{pending:'На рассмотрении',confirmed:t('Подтверждено'),active:'В аренде',completed:'Завершено',cancelled:'Отменено',rejected:'Отклонено'}[status] ?? status}
    </span>
  )
}
