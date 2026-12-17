import type { MessageResponse } from '@betaway/contracts';
import { LocalTime } from '@/components/local-time';
import { nameOf } from '@/lib/names';

interface MessageItemProps {
  message: MessageResponse;
  isYours: boolean;
  canDelete: boolean;
  onDelete: () => void;
}

export function MessageItem({ message, isYours, canDelete, onDelete }: MessageItemProps) {
  const name = nameOf(message.author);
  return (
    <li>
      <div className="flex items-baseline gap-2 text-sm">
        <span className={`min-w-0 truncate font-semibold ${isYours ? 'text-brand' : ''}`}>
          {isYours ? 'You' : name}
        </span>
        <LocalTime value={message.postedAt} show="date-time" className="shrink-0 text-muted" />
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${isYours ? 'your message' : `${name}'s message`}: ${message.body}`}
            className="-my-3 ml-auto shrink-0 cursor-pointer rounded-sm px-2 py-3 text-muted underline-offset-4 hover:text-danger hover:underline"
          >
            Delete
          </button>
        )}
      </div>
      <p className="mt-0.5 wrap-anywhere whitespace-pre-wrap">{message.body}</p>
    </li>
  );
}
