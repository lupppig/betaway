'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  DiscordLogoIcon,
  FacebookLogoIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  ShareNetworkIcon,
  TelegramLogoIcon,
  WhatsappLogoIcon,
  XLogoIcon,
} from '@phosphor-icons/react/dist/ssr';
import { useState, useSyncExternalStore } from 'react';
import { Button } from './button';
import { Notice } from './notice';

type Message = { url: string; text: string };
const query = (values: Record<string, string>) => new URLSearchParams(values).toString();

/** Apps with a page that opens a new post or message with the link in it. */
const POSTS: { name: string; icon: Icon; href: (message: Message) => string }[] = [
  {
    name: 'WhatsApp',
    icon: WhatsappLogoIcon,
    // WhatsApp shows "+" as it is, so spaces must be %20.
    href: ({ url, text }) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  },
  {
    name: 'Telegram',
    icon: TelegramLogoIcon,
    href: ({ url, text }) =>
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  },
  {
    name: 'X',
    icon: XLogoIcon,
    href: ({ url, text }) => `https://x.com/intent/post?${query({ text, url })}`,
  },
  {
    name: 'Facebook',
    icon: FacebookLogoIcon,
    href: ({ url }) => `https://www.facebook.com/sharer/sharer.php?${query({ u: url })}`,
  },
  {
    name: 'LinkedIn',
    icon: LinkedinLogoIcon,
    href: ({ url }) => `https://www.linkedin.com/sharing/share-offsite/?${query({ url })}`,
  },
];
/** These have no such page. The message is copied for pasting instead. */
const PASTES: { name: string; icon: Icon }[] = [
  { name: 'Instagram', icon: InstagramLogoIcon },
  { name: 'Discord', icon: DiscordLogoIcon },
];

const TILE =
  'press flex min-h-16 w-full flex-col items-center justify-center gap-1 rounded-md bg-surface-raised px-1 text-xs font-semibold hover:bg-line';
const subscribe = () => () => undefined;

/** Sends a link to people on other apps. `text` goes in front of it where the app allows. */
export function ShareLinks({ url, text }: Message) {
  const [copied, setCopied] = useState<{ url: string; by: string; ok: boolean } | null>(null);
  // The phone's own list of apps. Most computers do not have one.
  const canShare = useSyncExternalStore(
    subscribe,
    () => typeof navigator.share === 'function',
    () => false,
  );

  async function copy(by: string, content: string) {
    const ok = await navigator.clipboard.writeText(content).then(
      () => true,
      () => false,
    );
    setCopied({ url, by, ok });
  }

  // A link that changed has not been copied yet.
  const result = copied?.url === url ? copied : null;
  return (
    <div className="space-y-3">
      <ul aria-label="Share on" className="grid grid-cols-4 gap-2">
        {POSTS.map(({ name, icon: Icon, href }) => (
          <li key={name}>
            <a
              href={href({ url, text })}
              target="_blank"
              rel="noopener noreferrer"
              className={TILE}
            >
              <Icon aria-hidden weight="fill" className="size-6" />
              {name}
            </a>
          </li>
        ))}
        {PASTES.map(({ name, icon: Icon }) => (
          <li key={name}>
            <button
              type="button"
              className={TILE}
              onClick={() => void copy(name, `${text} ${url}`)}
            >
              <Icon aria-hidden weight="fill" className="size-6" />
              {name}
            </button>
          </li>
        ))}
        {canShare && (
          <li>
            <button
              type="button"
              className={TILE}
              // Closing the list of apps rejects, and is not a problem.
              onClick={() => void navigator.share({ url, text }).catch(() => undefined)}
            >
              <ShareNetworkIcon aria-hidden weight="fill" className="size-6" />
              More apps
            </button>
          </li>
        )}
      </ul>
      <Button variant="secondary" onClick={() => void copy('link', url)}>
        {result?.ok && result.by === 'link' ? 'Copied' : 'Copy link'}
      </Button>
      <p role="status" className={result?.ok && result.by !== 'link' ? 'text-sm' : 'sr-only'}>
        {result?.ok &&
          (result.by === 'link'
            ? 'Link copied.'
            : `Message copied. Paste it into a chat or post on ${result.by}.`)}
      </p>
      {result?.ok === false && (
        <Notice tone="error">The browser blocked copying. Select the link and copy it.</Notice>
      )}
    </div>
  );
}
