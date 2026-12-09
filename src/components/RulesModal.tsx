import React, { useState } from 'react';
import { BookOpen, Sparkles, Swords, Trophy, X } from 'lucide-react';
import {
  RANK_TIERS,
  getExpRequiredForLevel,
  getLevelUpCoinReward,
} from '../data/progression';
import { playUiClickSfx } from '../utils/sound';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'rank' | 'level' | 'tactics';
}

const RANK_MULT_ROWS = [
  { label: 'Hạng 1 (Quán quân)', mult: '×2.0', sample: '200 Xu → +400 RP', accent: 'text-amber-700 bg-amber-50 border-amber-300' },
  { label: 'Hạng 2 (Á quân)', mult: '×1.5', sample: '200 Xu → +300 RP', accent: 'text-indigo-800 bg-indigo-50 border-indigo-200' },
  { label: 'Hạng 3 (Quý quân)', mult: '×1.0', sample: '200 Xu → +200 RP', accent: 'text-slate-800 bg-white border-slate-200' },
  { label: 'Hạng 4', mult: '×0.8', sample: 'Giảm 0.2 mỗi bậc', accent: 'text-slate-700 bg-white border-slate-200' },
  { label: 'Hạng 5', mult: '×0.6', sample: 'Giảm 0.2 mỗi bậc', accent: 'text-slate-700 bg-white border-slate-200' },
  { label: 'Hạng 6', mult: '×0.4', sample: 'Giảm 0.2 mỗi bậc', accent: 'text-slate-700 bg-white border-slate-200' },
  { label: 'Hạng 7', mult: '×0.2', sample: 'Giảm 0.2 mỗi bậc', accent: 'text-slate-700 bg-white border-slate-200' },
  { label: 'Hạng 8 trở đi', mult: '×0.0', sample: '0 RP (vẫn nhận Xu & EXP)', accent: 'text-slate-500 bg-slate-50 border-slate-200' },
];

export const RulesModal: React.FC<RulesModalProps> = ({
  open,
  onClose,
  initialTab = 'rank',
}) => {
  const [tab, setTab] = useState<'rank' | 'level' | 'tactics'>(initialTab);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/78 backdrop-blur-sm">
      <div className="fantasy-card w-full max-w-3xl rounded-3xl overflow-hidden max-h-[92vh] flex flex-col border-2 border-amber-400/60 shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0e1738] via-[#1c285e] to-[#131d47] px-5 sm:px-7 py-5 text-amber-50 border-b border-amber-300/35 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Cẩm nang chi tiết
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white truncate">
                Luật Chơi &amp; Cơ Chế Đấu Trường
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              onClose();
            }}
            aria-label="Đóng cẩm nang"
            className="btn-glass p-2 rounded-xl text-amber-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Required Tabs */}
        <div className="px-4 sm:px-6 pt-4 pb-2 bg-amber-50/70 border-b border-amber-900/12 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'rank' as const, label: 'Điểm & Hệ số Rank', icon: Trophy },
            { id: 'level' as const, label: 'Cơ chế Level & EXP', icon: Sparkles },
            { id: 'tactics' as const, label: 'Thẻ Chiến Thuật', icon: Swords },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setTab(item.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                  active
                    ? 'btn-royal'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-amber-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* TAB 1: RANK & RP */}
          {tab === 'rank' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-indigo-950 text-amber-50 p-4 sm:p-5 border border-amber-300/35 space-y-2">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Công thức tính Điểm Rank (RP) cuối trận
                </div>
                <div className="font-mono text-sm sm:text-base font-bold text-white">
                  RP nhận được = Math.max(0, Xu cuối trận) × Hệ số Thứ hạng
                </div>
                <p className="text-xs text-indigo-100/90 leading-relaxed">
                  Mùa giải kéo dài <strong>6 tháng</strong>: <strong>Mùa 1 (01/01 – 30/06)</strong> và{' '}
                  <strong>Mùa 2 (01/07 – 31/12)</strong>. Hết mùa hệ thống tự động lưu huy hiệu bậc cao nhất vào hồ sơ và đặt lại điểm mùa về 0 RP.
                </p>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-slate-900 mb-2.5">
                  Bảng Hệ Số Thứ Hạng
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RANK_MULT_ROWS.map((row) => (
                    <div
                      key={row.label}
                      className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs ${row.accent}`}
                    >
                      <div>
                        <div className="font-bold">{row.label}</div>
                        <div className="text-[11px] opacity-80">{row.sample}</div>
                      </div>
                      <span className="font-mono text-sm font-extrabold">{row.mult}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-slate-900 mb-2.5">
                  5 Bậc Rank &amp; Quà Mốc Mùa Giải
                </h3>
                <div className="space-y-2">
                  {RANK_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className={`rounded-xl px-3.5 py-2.5 border flex items-center gap-3 ${
                        tier.id === 'olympia'
                          ? 'bg-indigo-950 text-amber-50 border-amber-400'
                          : 'bg-white border-amber-900/12 text-slate-800'
                      }`}
                    >
                      <img src={tier.emblemUrl} alt={tier.name} className="w-10 h-10 object-contain shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold">{tier.name}</span>
                          <span
                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              tier.id === 'olympia'
                                ? 'bg-amber-400/20 text-amber-300'
                                : 'bg-indigo-50 text-indigo-800'
                            }`}
                          >
                            {tier.maxRP !== null
                              ? `${tier.minRP.toLocaleString('vi-VN')} – ${tier.maxRP.toLocaleString('vi-VN')} RP`
                              : `${tier.minRP.toLocaleString('vi-VN')}+ RP`}
                          </span>
                        </div>
                        <div
                          className={`text-xs mt-0.5 ${
                            tier.id === 'olympia' ? 'text-indigo-100' : 'text-slate-600'
                          }`}
                        >
                          Quà: {tier.rewardSummary}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LEVEL & EXP */}
          {tab === 'level' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-indigo-950 text-amber-50 p-4 sm:p-5 border border-amber-300/35 space-y-2.5">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Hệ thống Level &amp; Kinh Nghiệm (EXP Vĩnh Viễn)
                </div>
                <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
                  Khác với Điểm Rank mùa giải reset mỗi 6 tháng, <strong>Level &amp; EXP</strong> được tích luỹ vĩnh viễn theo tài khoản Google của bạn. Mỗi khi lên cấp, hệ thống tự động thưởng thêm Xu tích luỹ ngay lập tức!
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                    <div className="font-mono text-lg font-extrabold text-emerald-300">+100 EXP</div>
                    <div className="text-[11px] text-indigo-100">Hoàn thành trận đấu</div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                    <div className="font-mono text-lg font-extrabold text-amber-300">+15 EXP</div>
                    <div className="text-[11px] text-indigo-100">Mỗi câu trả lời đúng</div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                    <div className="font-mono text-lg font-extrabold text-sky-300">+50 EXP</div>
                    <div className="text-[11px] text-indigo-100">Thưởng lọt Top 3 chung cuộc</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Mốc Kinh Nghiệm &amp; Phần Thưởng Lên Cấp Tự Động
                </h3>
                <p className="text-xs text-slate-600">
                  Công thức kinh nghiệm cần từ <strong>Lv.L → Lv.(L+1)</strong>:{' '}
                  <span className="font-mono font-bold text-indigo-900">200 + (L − 1) × 100 EXP</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[2, 3, 5, 10].map((lv) => (
                    <div
                      key={lv}
                      className={`rounded-xl p-3 border text-center space-y-1 ${
                        lv % 10 === 0
                          ? 'bg-amber-50 border-amber-400'
                          : lv % 5 === 0
                            ? 'bg-indigo-50 border-indigo-300'
                            : 'bg-white border-amber-900/12'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900">Đạt Lv.{lv}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Cần {getExpRequiredForLevel(lv - 1).toLocaleString('vi-VN')} EXP
                      </div>
                      <div className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-amber-700">
                        <OlympiaCoinIcon className="w-3.5 h-3.5" />
                        +{getLevelUpCoinReward(lv)} Xu
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 leading-relaxed">
                  <strong>Quy tắc thưởng tự động:</strong> Mỗi lần lên cấp thường nhận <strong>+50 Xu</strong>, các mốc chia hết cho 5 (Lv.5, 15, 25...) nhận <strong>+150 Xu</strong>, các mốc chia hết cho 10 (Lv.10, 20, 30...) nhận <strong>+300 Xu</strong> cộng trực tiếp vào ví Xu tích luỹ!
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TACTICAL CARDS */}
          {tab === 'tactics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white border-2 border-sky-300 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-sky-100 border border-sky-300 flex items-center justify-center shrink-0">
                      <ShieldItemIcon className="w-10 h-10" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">Khiên Bảo Hộ</h3>
                      <div className="text-xs font-bold text-sky-800 inline-flex items-center gap-1">
                        <OlympiaCoinIcon className="w-3.5 h-3.5" /> 20 Xu trong trận · Hoặc Thẻ miễn phí
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Kích hoạt trực tiếp trước khi trả lời <strong>Câu Cá cược (Tricky Yes/No)</strong>. Nếu trả lời sai, Khiên sẽ tự vỡ thay bạn và <strong>giảm 50% số xu bị mất</strong> (làm tròn lên).
                  </p>
                  <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] text-sky-900 font-medium">
                    Đạt mốc Rank <strong>Học Giả (500 RP)</strong> để nhận <strong>1 Thẻ Khiên miễn phí</strong> — kích hoạt không tốn 20 Xu trong trận!
                  </div>
                </div>

                <div className="rounded-2xl bg-white border-2 border-amber-300 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                      <HopeStarIcon className="w-10 h-10" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">Ngôi Sao Hy Vọng</h3>
                      <div className="text-xs font-bold text-amber-800 inline-flex items-center gap-1">
                        <OlympiaCoinIcon className="w-3.5 h-3.5" /> 15 Xu trong trận
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Kích hoạt trước khi trả lời câu hỏi thường mức <strong>+20 Xu</strong> hoặc <strong>+30 Xu</strong>. Nếu bạn trả lời đúng, tiền thưởng sẽ lập tức được <strong>NHÂN ĐÔI (×2)</strong> lên +40 Xu hoặc +60 Xu!
                  </p>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-950 font-medium">
                    Công bằng tuyệt đối: Chỉ mua bằng Xu kiếm được ngay trong ván đấu, không bán tại Cửa hàng ngoài.
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 text-amber-50 p-4 border border-amber-300/30 text-xs leading-relaxed">
                <strong className="text-amber-300">Mẹo kết hợp:</strong> Dùng <em>Ngôi Sao Hy Vọng</em> ở câu 30 Xu để kiếm nhanh +60 Xu (lời ròng +45 Xu), sau đó giữ sẵn <em>Khiên Bảo Hộ</em> khi tham gia đấu giá Cá cược lớn để bảo toàn điểm số leo Top 1 (×2.0 RP)!
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-amber-900/12 bg-white/80 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              onClose();
            }}
            className="gold-action-btn px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
          >
            Đã hiểu!
          </button>
        </div>
      </div>
    </div>
  );
};
