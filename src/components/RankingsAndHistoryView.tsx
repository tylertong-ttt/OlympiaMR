import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Flame,
  History,
  Loader2,
  Sparkles,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getCoverImageUrl } from '../data/catalog';
import {
  calculateMatchEXP,
  calculateMatchRP,
  getLevelFromTotalExp,
  getRankTierForRP,
} from '../data/progression';
import { db } from '../firebase/config';
import type { LeaderboardEntry, MatchRecord } from '../types/game';
import { formatMatchChatSummary } from '../utils/exportResults';
import { playUiClickSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { OlympiaCoinIcon } from './GameIcons';
import { PlayerIdentity } from './PlayerIdentity';
import { computeMatchMvps } from './PodiumView';
import { SeasonalRankPanel } from './SeasonalRankPanel';

export type RankingsSubTab = 'rank' | 'leaderboard' | 'history';

interface RankingsAndHistoryViewProps {
  initialTab?: RankingsSubTab;
}

type SortKey = 'seasonRP' | 'accumulatedCoins' | 'totalWins' | 'totalMatches' | 'betRate';

export const RankingsAndHistoryView: React.FC<RankingsAndHistoryViewProps> = ({
  initialTab = 'rank',
}) => {
  const {
    firebaseUser,
    isAdmin,
    shopItems,
    currentSeason,
    claimableRankCount,
    claimMatchRewards,
    adminDeleteMatch,
  } = useAuth();

  const [tab, setTab] = useState<RankingsSubTab>(initialTab);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('seasonRP');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [copiedMatchId, setCopiedMatchId] = useState<string | null>(null);
  const [claimBanner, setClaimBanner] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (tab === 'rank') {
      setLoading(false);
      return;
    }
    let active = true;
    const loadData = async () => {
      setLoading(true);
      try {
        if (tab === 'leaderboard') {
          const q = query(
            collection(db, 'leaderboard'),
            where('isPublic', '==', true),
            limit(100),
          );
          const snap = await getDocs(q);
          if (!active) return;
          const list: LeaderboardEntry[] = [];
          snap.forEach((d) => list.push(d.data() as LeaderboardEntry));
          setEntries(list);
        } else {
          const q = query(
            collection(db, 'matches'),
            where('isPublic', '==', true),
            limit(50),
          );
          const snap = await getDocs(q);
          if (!active) return;
          const list: MatchRecord[] = [];
          snap.forEach((d) => list.push(d.data() as MatchRecord));
          list.sort((a, b) => {
            const ta = a.finishedAt ? a.finishedAt.toMillis() : 0;
            const tb = b.finishedAt ? b.finishedAt.toMillis() : 0;
            return tb - ta;
          });
          setMatches(list);
        }
      } catch (err) {
        console.warn('Could not load rankings/history:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadData();
    return () => {
      active = false;
    };
  }, [tab]);

  const getEntrySeasonRP = (u: LeaderboardEntry) =>
    u.seasonId === currentSeason.id ? (u.seasonRP ?? 0) : 0;

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      if (sortKey === 'seasonRP') {
        const ra = getEntrySeasonRP(a);
        const rb = getEntrySeasonRP(b);
        return rb - ra || b.accumulatedCoins - a.accumulatedCoins;
      }
      if (sortKey === 'totalWins') return b.totalWins - a.totalWins || b.accumulatedCoins - a.accumulatedCoins;
      if (sortKey === 'totalMatches') return b.totalMatches - a.totalMatches || b.accumulatedCoins - a.accumulatedCoins;
      if (sortKey === 'betRate') {
        const ra = a.betTotal > 0 ? a.betWins / a.betTotal : -1;
        const rb = b.betTotal > 0 ? b.betWins / b.betTotal : -1;
        return rb - ra || b.betWins - a.betWins;
      }
      return b.accumulatedCoins - a.accumulatedCoins;
    });
  }, [entries, sortKey, currentSeason.id]);

  const handleCopyMatch = async (m: MatchRecord) => {
    const dt = m.finishedAt ? m.finishedAt.toDate() : new Date();
    const text = formatMatchChatSummary(m.title, m.roomCode, dt, m.questionCount, m.results);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMatchId(m.id);
      setTimeout(() => setCopiedMatchId(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleClaimFromHistory = async (m: MatchRecord) => {
    setClaimBanner('');
    const res = await claimMatchRewards(m);
    if (res.claimed) {
      const lvText = res.leveledUpTo
        ? ` · Lên Cấp ${res.leveledUpTo} (+${res.levelUpBonusCoins.toLocaleString('vi-VN')} xu thưởng)!`
        : '';
      setClaimBanner(
        `Đã nhận +${res.coinsEarned.toLocaleString('vi-VN')} xu, +${res.earnedRP.toLocaleString('vi-VN')} RP & +${res.earnedEXP.toLocaleString('vi-VN')} EXP từ trận "${m.title}"${lvText}`,
      );
    } else if (res.alreadyClaimed) {
      setClaimBanner('Bạn đã nhận thưởng từ trận đấu này trước đó rồi.');
    } else {
      setClaimBanner(
        res.error ||
          'Không tìm thấy tài khoản Google của bạn trong danh sách thí sinh trận đấu này.',
      );
    }
  };

  const handleDeleteMatch = async (matchId: string, title: string) => {
    setDeletingId(matchId);
    setClaimBanner('');
    try {
      await adminDeleteMatch(matchId);
      setMatches((prev) => prev.filter((item) => item.id !== matchId));
      setConfirmDeleteId(null);
      setClaimBanner(`Đã xoá vĩnh viễn trận đấu "${title}" khỏi lịch sử.`);
    } catch (err) {
      setClaimBanner(
        err instanceof Error ? `Xoá trận thất bại: ${err.message}` : 'Không thể xoá trận đấu.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & 3-Way Sub-Tab Switch */}
      <div className="fantasy-card rounded-2xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-amber-800 mb-1">
            {currentSeason.label} ({currentSeason.dateRangeLabel}) · Thành tích mùa giải &amp; dài hạn
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {tab === 'rank'
              ? 'Rank Mùa Giải Olympia'
              : tab === 'leaderboard'
                ? 'Bảng Xếp Hạng Tổng'
                : 'Lịch Sử & Thống Kê Trận Đấu'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-900/8 border border-amber-900/12 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              setTab('rank');
            }}
            className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
              tab === 'rank' ? 'btn-royal' : 'text-slate-700 hover:text-slate-950 hover:bg-white/65'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Rank Mùa Giải
            {claimableRankCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-extrabold inline-flex items-center justify-center">
                {claimableRankCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              setTab('leaderboard');
            }}
            className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
              tab === 'leaderboard' ? 'btn-royal' : 'text-slate-700 hover:text-slate-950 hover:bg-white/65'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Bảng Xếp Hạng
          </button>

          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              setTab('history');
            }}
            className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
              tab === 'history' ? 'btn-royal' : 'text-slate-700 hover:text-slate-950 hover:bg-white/65'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch Sử &amp; Thống Kê
          </button>
        </div>
      </div>

      {claimBanner && (
        <div className="rounded-xl bg-amber-100 border border-amber-400 px-4 py-3 text-xs font-bold text-amber-950">
          {claimBanner}
        </div>
      )}

      {tab === 'rank' ? (
        <SeasonalRankPanel />
      ) : loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-amber-100 gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-amber-300" />
          <span className="text-sm">Đang tải dữ liệu giải đấu...</span>
        </div>
      ) : tab === 'leaderboard' ? (
        <div className="fantasy-card rounded-2xl p-4 sm:p-6 space-y-5">
          {/* Sort Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Hiển thị {sortedEntries.length} nhà leo núi có tài khoản Google
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'seasonRP', label: 'Rank mùa (RP)' },
                  { id: 'accumulatedCoins', label: 'Xu tích luỹ' },
                  { id: 'totalWins', label: 'Top 1' },
                  { id: 'totalMatches', label: 'Số trận' },
                  { id: 'betRate', label: 'Thắng cược' },
                ] as { id: SortKey; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setSortKey(opt.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    sortKey === opt.id
                      ? 'bg-white text-indigo-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {sortedEntries.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Chưa có dữ liệu xếp hạng. Hãy đăng nhập Google và hoàn thành ván đầu tiên!
            </p>
          ) : (
            <div className="space-y-5">
              {/* Top #1 Champion 1500x500 (3:1) Profile Cover Showcase */}
              {(() => {
                const champ = sortedEntries[0];
                const coverUrl = getCoverImageUrl(champ.activeCoverId, shopItems);
                const champRP = getEntrySeasonRP(champ);
                const champTier = getRankTierForRP(champRP);
                return (
                  <div className="rounded-2xl overflow-hidden border border-amber-400/60 shadow-lg bg-[#0d1533]">
                    <div className="relative w-full aspect-[3/1] overflow-hidden bg-indigo-950">
                      <img
                        src={coverUrl}
                        alt={`Ảnh bìa của ${champ.displayName}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center block"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090f24]/60 via-transparent to-transparent pointer-events-none" />
                      <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 border border-amber-300/40 text-[11px] font-bold text-amber-300 backdrop-blur-md">
                        <Crown className="w-3.5 h-3.5" /> Hạng #1 Bảng Xếp Hạng
                      </div>
                    </div>
                    <div className="bg-gradient-to-r from-[#0c1430] via-[#172454] to-[#0f193b] px-4 sm:px-7 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 sm:gap-6 min-w-0 pl-1.5">
                        <AvatarView
                          avatarId={champ.avatarId}
                          avatarDataUrl={champ.avatarDataUrl}
                          frameId={champ.frameId}
                          displayName={champ.displayName}
                          shopItems={shopItems}
                          size="lg"
                        />
                        <div className="min-w-0 text-amber-50">
                          <PlayerIdentity
                            displayName={champ.displayName}
                            seasonRP={champRP}
                            activeTitle={champ.activeTitle}
                            level={getLevelFromTotalExp(champ.exp ?? 0).level}
                            showLevel
                            theme="dark"
                            size="md"
                          />
                          <div className="text-xs text-amber-100/85 mt-1 flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-amber-200">
                              {champTier.name} · {champRP.toLocaleString('vi-VN')} RP
                            </span>
                            <span>·</span>
                            <span>
                              {champ.totalWins} lần Quán quân · {champ.totalMatches} trận
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0 ml-auto">
                        <div className="text-[11px] text-amber-200/80">Xu tích luỹ</div>
                        <div className="font-mono tabular-nums text-xl sm:text-2xl font-extrabold text-amber-300 inline-flex items-center gap-1.5 mt-0.5">
                          <OlympiaCoinIcon className="w-6 h-6" />
                          {champ.accumulatedCoins.toLocaleString('vi-VN')}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-amber-900/15 text-xs text-slate-500">
                      <th className="py-2.5 pr-3">Hạng</th>
                      <th className="py-2.5 pr-3">Nhà leo núi</th>
                      <th className="py-2.5 pr-3">Rank mùa</th>
                      <th className="py-2.5 pr-3 text-right">Xu tích luỹ</th>
                      <th className="py-2.5 pr-3 text-right">Top 1</th>
                      <th className="py-2.5 pr-3 text-right">Số trận</th>
                      <th className="py-2.5 text-right">Thắng cược</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-900/10 text-sm">
                    {sortedEntries.map((u, idx) => {
                      const rate = u.betTotal > 0 ? Math.round((u.betWins / u.betTotal) * 100) : 0;
                      const isMe = firebaseUser?.uid === u.uid;
                      const entryRP = getEntrySeasonRP(u);
                      const tier = getRankTierForRP(entryRP);
                      const entryLevel = getLevelFromTotalExp(u.exp ?? 0).level;
                      return (
                        <tr key={u.uid} className={isMe ? 'bg-amber-50/80' : ''}>
                          <td className="py-3.5 pr-3 font-mono font-bold text-slate-700">#{idx + 1}</td>
                          <td className="py-3.5 pr-3">
                            <div className="flex items-center gap-3">
                              <AvatarView
                                avatarId={u.avatarId}
                                avatarDataUrl={u.avatarDataUrl}
                                frameId={u.frameId}
                                displayName={u.displayName}
                                shopItems={shopItems}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <PlayerIdentity
                                    displayName={u.displayName}
                                    seasonRP={entryRP}
                                    activeTitle={u.activeTitle}
                                    level={entryLevel}
                                    showLevel
                                    size="sm"
                                  />
                                  {isMe && <span className="text-xs font-bold text-amber-700">(Bạn)</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3">
                            <div className="inline-flex items-center gap-2 whitespace-nowrap">
                              <img
                                src={tier.emblemUrl}
                                alt={tier.name}
                                className="w-7 h-7 object-contain shrink-0"
                              />
                              <div>
                                <div className="text-xs font-bold text-slate-900 leading-tight">{tier.name}</div>
                                <div className="font-mono tabular-nums text-[11px] font-semibold text-indigo-700">
                                  {entryRP.toLocaleString('vi-VN')} RP
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3 text-right font-mono tabular-nums font-extrabold text-amber-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <OlympiaCoinIcon className="w-4 h-4" />{' '}
                              {u.accumulatedCoins.toLocaleString('vi-VN')}
                            </span>
                          </td>
                          <td className="py-3.5 pr-3 text-right font-mono tabular-nums font-bold text-indigo-900">
                            {u.totalWins}
                          </td>
                          <td className="py-3.5 pr-3 text-right font-mono tabular-nums text-slate-600">
                            {u.totalMatches}
                          </td>
                          <td className="py-3.5 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                            {u.betTotal > 0 ? `${rate}% (${u.betWins}/${u.betTotal})` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {matches.length === 0 ? (
            <div className="fantasy-card rounded-2xl p-12 text-center text-sm text-slate-500">
              Chưa có trận đấu nào kết thúc. Hãy tạo phòng và chinh phục đỉnh Olympia!
            </div>
          ) : (
            matches.map((m) => {
              const dt = m.finishedAt ? m.finishedAt.toDate() : new Date();
              const expanded = expandedMatchId === m.id;
              const winner = m.results[0];
              const userPlayed = Boolean(
                firebaseUser?.uid && m.results.some((r) => r.uid === firebaseUser.uid),
              );
              const mvps = computeMatchMvps(m.results).slice(0, 3);
              const isConfirmingDelete = confirmDeleteId === m.id;

              return (
                <div key={m.id} className="fantasy-card rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="text-xs text-slate-500">
                        {dt.toLocaleDateString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · Phòng #{m.roomCode} · Quản trò {m.hostName} · {m.questionCount} câu hỏi
                      </div>
                      <h3 className="font-display text-xl font-bold text-slate-900">{m.title}</h3>
                      {winner && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-900 font-semibold">
                          <span>Quán quân:</span>
                          <PlayerIdentity
                            displayName={winner.displayName}
                            rankTierId={winner.rankTierId}
                            activeTitle={winner.activeTitle}
                            size="xs"
                          />
                          <span>
                            ({winner.coins.toLocaleString('vi-VN')} xu · +
                            {(winner.earnedRP ?? calculateMatchRP(winner.coins, 1)).toLocaleString('vi-VN')} RP) ·{' '}
                            {m.results.length} thí sinh
                          </span>
                        </div>
                      )}

                      {/* Match MVP Summary Chips */}
                      {mvps.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {mvps.map((aw) => (
                            <span
                              key={aw.id}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${aw.tone}`}
                            >
                              <span>
                                {aw.emoji} {aw.title}:
                              </span>
                              <span className="font-extrabold">{aw.player.displayName}</span>
                              <span className="opacity-80 font-medium">({aw.stat})</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {userPlayed && (
                        <button
                          type="button"
                          onClick={() => void handleClaimFromHistory(m)}
                          className="gold-action-btn px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Nhận xu, RP &amp; EXP
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopyMatch(m)}
                        className="btn-pearl px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copiedMatchId === m.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedMatchId === m.id ? 'Đã copy' : 'Copy Zalo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedMatchId(expanded ? null : m.id)}
                        className="btn-royal px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {expanded ? 'Thu gọn' : 'Chi tiết & Thống kê'}
                        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {/* Admin-only Match Delete Control (Inline 2-Step Confirmation) */}
                      {isAdmin &&
                        (!isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(m.id)}
                            title="Quản trị viên: Xoá trận đấu này khỏi lịch sử"
                            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Xoá
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-300">
                            <span className="text-[11px] font-bold text-rose-900">Xoá vĩnh viễn?</span>
                            <button
                              type="button"
                              disabled={deletingId === m.id}
                              onClick={() => void handleDeleteMatch(m.id, m.title)}
                              className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === m.id ? 'Đang xoá...' : 'Xác nhận'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                            >
                              Huỷ
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>

                  {expanded && (
                    <div className="pt-3 border-t border-amber-900/10 grid grid-cols-1 md:grid-cols-2 gap-3">
                      {m.results.map((r) => {
                        const rp = r.earnedRP ?? calculateMatchRP(r.coins, r.rank);
                        const exp = r.earnedEXP ?? calculateMatchEXP(r.correctCount, r.rank);
                        const c10 = r.correct10 ?? 0;
                        const c20 = r.correct20 ?? 0;
                        const c30 = r.correct30 ?? r.hard30Correct ?? 0;
                        const avgSec = (r.avgBuzzMs ?? 0) > 0 ? `${((r.avgBuzzMs ?? 0) / 1000).toFixed(2)}s` : null;
                        const minSec =
                          (r.fastestBuzzMs ?? 0) > 0 ? `${((r.fastestBuzzMs ?? 0) / 1000).toFixed(2)}s` : null;

                        return (
                          <div
                            key={r.playerId}
                            className="p-3.5 rounded-xl bg-white border border-amber-900/12 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-xs font-bold text-slate-500">#{r.rank}</span>
                                <AvatarView
                                  avatarId={r.avatarId}
                                  frameId={r.frameId}
                                  displayName={r.displayName}
                                  shopItems={shopItems}
                                  size="xs"
                                />
                                <PlayerIdentity
                                  displayName={r.displayName}
                                  rankTierId={r.rankTierId}
                                  activeTitle={r.activeTitle}
                                  size="sm"
                                />
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono tabular-nums text-xs font-extrabold text-amber-700">
                                  {r.coins.toLocaleString('vi-VN')} xu
                                </div>
                                <div className="font-mono tabular-nums text-[11px] font-bold text-indigo-700">
                                  +{rp.toLocaleString('vi-VN')} RP ·{' '}
                                  <span className="text-emerald-700">+{exp.toLocaleString('vi-VN')} EXP</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-1.5 border-t border-slate-100">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                                Đúng {r.correctCount} (10:{c10} · 20:{c20} · 30:{c30})
                              </span>
                              {avgSec && (
                                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-900 font-semibold inline-flex items-center gap-0.5 font-mono">
                                  <Zap className="w-3 h-3" /> TB {avgSec}
                                  {minSec ? ` (Min ${minSec})` : ''}
                                </span>
                              )}
                              {!avgSec && (r.fastestBuzzCount ?? 0) > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-semibold inline-flex items-center gap-0.5">
                                  <Zap className="w-3 h-3" /> Bấm #1: {r.fastestBuzzCount}
                                </span>
                              )}
                              {(r.betTotal > 0 || (r.betCoinsWon ?? 0) > 0 || (r.betCoinsLost ?? 0) > 0) && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 font-semibold font-mono">
                                  Cược {r.betWins}/{r.betTotal} (+{r.betCoinsWon ?? 0} / -{r.betCoinsLost ?? 0})
                                </span>
                              )}
                              {(r.tacticalUsedCount ?? 0) > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-semibold">
                                  Thẻ: {r.tacticalUsedCount}
                                </span>
                              )}
                              {(r.maxStreak ?? 0) > 1 && (
                                <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 font-semibold inline-flex items-center gap-0.5">
                                  <Flame className="w-3 h-3" /> Chuỗi {r.maxStreak}
                                </span>
                              )}
                              {r.comebackWin && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold">
                                  Lội ngược dòng
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
