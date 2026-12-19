import { ImageResponse } from 'next/og';
import { getChallenge } from '@/features/lobby/data';
import { GAME_TEXT } from '@/features/matches/games';
import { formatMoney } from '@/lib/money';
import { nameOf } from '@/lib/names';

export const alt = 'A challenge on Betaway';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The picture is drawn without the stylesheet, so these repeat tokens from globals.css.
const COLOURS = { ground: '#0d1014', ink: '#f2f5f9', muted: '#9ba8b9', brand: '#ffd21f' };

/** The picture that other apps show with a shared challenge. */
export default async function ChallengeImage({ params }: { params: Promise<{ id: string }> }) {
  const challenge = await getChallenge((await params).id);
  const [poster] = challenge?.players ?? [];
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: COLOURS.ground,
        color: COLOURS.ink,
        borderLeft: `24px solid ${COLOURS.brand}`,
      }}
    >
      <div style={{ display: 'flex', fontSize: 40, fontWeight: 700 }}>Betaway</div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 44, color: COLOURS.muted }}>
          {poster ? `${nameOf(poster).slice(0, 40)} challenges you` : 'You are challenged'}
        </div>
        <div style={{ display: 'flex', fontSize: 112, fontWeight: 700, lineHeight: 1.1 }}>
          {challenge ? GAME_TEXT[challenge.game].name : 'Play for stakes'}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 44 }}>
        <div style={{ display: 'flex', color: COLOURS.brand, fontWeight: 700 }}>
          {/* The built-in font has no naira sign. */}
          {challenge
            ? `Winner takes ${formatMoney(challenge.stake * challenge.seats).replace('₦', 'NGN ')}`
            : ''}
        </div>
        <div style={{ display: 'flex', color: COLOURS.muted }}>Test money</div>
      </div>
    </div>,
    size,
  );
}
