import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  DoorOpen,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { playUiClickSfx } from '../utils/sound';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

export const ONBOARDING_SEEN_KEY = 'olympia_onboarding_seen_v1';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRules?: () => void;
}

interface StepItem {
  number: number;
  tag: string;
  title: string;
  description: string;
  highlights: string[];
  accentBg: string;
  icon: React.ReactNode;
}

const STEPS: StepItem[] = [
  {
    number: 1,
    tag: 'Bước 1 · Vào phòng',
    title: 'Nhập Mã Phòng hoặc Quét Mã QR',
    description:
      'Tại Sảnh đấu, nhập Mã phòng 6 ký tự từ Quản trò hoặc quét mã QR để bước vào đấu trường ngay lập tức.',
    highlights: [
      'Khuyên dùng Đăng nhập Google để tự động cộng Xu tích luỹ, Điểm Rank (RP) & Level sau mỗi trận.',
      'Nếu Quản trò đã tạo sẵn tên của bạn trong phòng, chọn "Liên kết vị trí" để nhận lại đúng bảng điểm.',
    ],
    accentBg: 'from-indigo-900 via-blue-900 to-indigo-950',
    icon: <DoorOpen className="w-8 h-8 text-amber-300" />,
  },
  {
    number: 2,
    tag: 'Bước 2 · Nghe & Bấm chuông',
    title: 'Phản Xạ Mili-giây Giành Quyền Trả Lời',
    description:
      'Quản trò đọc câu hỏi trực tiếp bên ngoài và mở chuông. Ngay khi nút BẤM CHUÔNG phát sáng, hãy chạm thật nhanh!',
    highlights: [
      'Hệ thống đo tốc độ phản xạ chính xác đến từng mili-giây (VD: 0.38s) và xếp hạng #1, #2, #3.',
      'Trả lời đúng nhận +10, +20 hoặc +30 Xu tuỳ cấp độ câu hỏi — nhanh nhất ván nhận danh hiệu ⚡ Vua Tốc Độ.',
    ],
    accentBg: 'from-amber-800 via-amber-700 to-indigo-950',
    icon: <Bell className="w-8 h-8 text-amber-200" />,
  },
  {
    number: 3,
    tag: 'Bước 3 · Đấu giá Cá cược',
    title: 'Sàn Đấu Giá Tricky Yes / No',
    description:
      'Khi Quản trò mở Câu Cá cược, sàn đấu giá sẽ đếm ngược 15–20 giây để mọi người đặt cược số Xu mình sẵn sàng đánh đổi.',
    highlights: [
      'Đặt tối thiểu 10 Xu đến tối đa All-in toàn bộ xu trong trận. Người cược cao nhất giành quyền trả lời.',
      'Trả lời ĐÚNG nhận gấp đôi số xu đã cược! Trả lời SAI mất toàn bộ xu cược (trừ khi có Khiên Bảo Hộ).',
    ],
    accentBg: 'from-rose-900 via-purple-950 to-indigo-950',
    icon: <Swords className="w-8 h-8 text-rose-300" />,
  },
  {
    number: 4,
    tag: 'Bước 4 · Dùng Thẻ & Săn Quà',
    title: 'Thẻ Chiến Thuật, Rank Mùa & Cửa Hàng',
    description:
      'Kết hợp thông minh 2 Thẻ Chiến Thuật trong trận để nhân đôi xu hoặc giảm rủi ro, rồi dùng xu tích luỹ mở khoá kho vật phẩm cực chất!',
    highlights: [
      'Khiên Bảo Hộ (-20 Xu hoặc Thẻ miễn phí từ Rank Học Giả): giảm 50% xu mất khi sai câu Cá cược.',
      'Ngôi Sao Hy Vọng (-15 Xu): nhân đôi (×2) tiền thưởng ở câu +20 Xu hoặc +30 Xu.',
    ],
    accentBg: 'from-emerald-900 via-teal-950 to-indigo-950',
    icon: <Sparkles className="w-8 h-8 text-amber-300" />,
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  onOpenRules,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const current = STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  const finishAndClose = () => {
    try {
      localStorage.setItem(ONBOARDING_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    setStepIndex(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/78 backdrop-blur-sm">
      <div className="fantasy-card w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-400/60">
        {/* Visual Top Stage */}
        <div
          className={`relative bg-gradient-to-br ${current.accentBg} px-5 sm:px-7 pt-6 pb-6 text-amber-50 border-b border-amber-300/30`}
        >
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              finishAndClose();
            }}
            aria-label="Đóng hướng dẫn"
            className="btn-glass absolute top-3.5 right-3.5 p-2 rounded-xl text-amber-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Progress Dots */}
          <div className="flex items-center gap-2 mb-5 pr-10">
            {STEPS.map((s, idx) => (
              <button
                key={s.number}
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setStepIndex(idx);
                }}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? 'w-10 bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                    : idx < stepIndex
                      ? 'w-5 bg-amber-400/65'
                      : 'w-5 bg-white/25 hover:bg-white/40'
                }`}
                aria-label={`Chuyển tới ${s.tag}`}
              />
            ))}
            <span className="ml-auto font-mono text-xs font-bold text-amber-200">
              {stepIndex + 1} / {STEPS.length}
            </span>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/12 border border-amber-300/40 flex items-center justify-center shrink-0 shadow-inner">
              {current.icon}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                {current.tag}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mt-0.5 leading-snug">
                {current.title}
              </h2>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-7 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">{current.description}</p>

          {/* Step 4 visual icons preview */}
          {stepIndex === 3 && (
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-center space-y-1">
                <ShieldItemIcon className="w-9 h-9 mx-auto" />
                <div className="text-[11px] font-bold text-sky-950">Khiên Bảo Hộ</div>
                <div className="text-[10px] text-sky-700">Giảm 50% mất xu</div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-center space-y-1">
                <HopeStarIcon className="w-9 h-9 mx-auto" />
                <div className="text-[11px] font-bold text-amber-950">Ngôi Sao Hy Vọng</div>
                <div className="text-[10px] text-amber-800">×2 câu 20/30 Xu</div>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-2.5 text-center space-y-1">
                <OlympiaCoinIcon className="w-9 h-9 mx-auto" />
                <div className="text-[11px] font-bold text-indigo-950">Xu Tích Luỹ</div>
                <div className="text-[10px] text-indigo-700">Mở Khung &amp; Avatar</div>
              </div>
            </div>
          )}

          <ul className="space-y-2.5">
            {current.highlights.map((h, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-xl bg-white border border-amber-900/12 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{h}</span>
              </li>
            ))}
          </ul>

          {/* Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-amber-900/12">
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                finishAndClose();
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              Bỏ qua
            </button>

            <div className="flex items-center gap-2">
              {isLast && onOpenRules && (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    finishAndClose();
                    onOpenRules();
                  }}
                  className="btn-pearl px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Xem Luật chi tiết
                </button>
              )}

              {!isFirst && (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setStepIndex((i) => Math.max(0, i - 1));
                  }}
                  className="btn-pearl px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Quay lại
                </button>
              )}

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
                  }}
                  className="gold-action-btn px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Tiếp theo
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    finishAndClose();
                  }}
                  className="gold-action-btn px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Sẵn sàng leo đỉnh!
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
