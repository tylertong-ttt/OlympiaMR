import { toPng } from 'html-to-image';
import type { MatchResultPlayer } from '../types/game';

export function formatMatchChatSummary(
  title: string,
  roomCode: string,
  date: Date,
  questionCount: number,
  results: MatchResultPlayer[],
): string {
  const dateStr = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines: string[] = [
    `🏆 KẾT QUẢ ${title.toUpperCase()}`,
    `📅 Ngày ${dateStr} (${timeStr}) · Phòng #${roomCode} · ${questionCount} câu hỏi`,
    '────────────────────────',
  ];

  results.forEach((p, idx) => {
    const rank = p.rank || idx + 1;
    const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
    const betNote = p.betTotal > 0 ? ` (Cá cược: ${p.betWins}/${p.betTotal})` : '';
    lines.push(`${medal} Top ${rank}: ${p.displayName} — ${p.coins} xu${betNote}`);
  });

  lines.push('────────────────────────');
  lines.push('✨ Chúc mừng các nhà leo núi Đường lên đỉnh Olympia Mở rộng!');
  return lines.join('\n');
}

export async function exportPosterToPng(element: HTMLElement, fileName: string): Promise<void> {
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#111a3a',
    style: {
      transform: 'scale(1)',
      transformOrigin: 'top left',
    },
  });

  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  link.click();
}
