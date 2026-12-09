import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calculator,
  Crown,
  Flame,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  RANK_TIERS,
  calculateMatchRP,
  getRankMultiplier,
  getRankTierForRP,
} from '../data/progression';
import { playUiClickSfx } from '../utils/sound';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

type GuideSection = 'quickstart' | 'tactics' | 'betting' | 'rank' | 'achievements';

const SECTIONS: Array<{
  id: GuideSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'quickstart', label: 'Bắt đầu nhanh', icon: Users },
  { id: 'tactics', label: 'Bấm chuông & Thẻ', icon: Bell },
  { id: 'betting', label: 'Cá cược Tricky', icon: Swords },
  { id: 'rank', label: 'Rank & Tính RP', icon: Trophy },
  { id: 'achievements', label: 'Săn Thành Tựu', icon: Award },
];

export const GuideView: React.FC<{ onGoHome?: () => void }> = ({ onGoHome }) => {
  const [section, setSection] = useState<GuideSection>('quickstart');

  // Interactive RP Simulator state
  const [simCoins, setSimCoins] = useState<number>(200);
  const [simRank, setSimRank] = useState<number>(1);
  const simMult = getRankMultiplier(simRank);
  const simRP = calculateMatchRP(simCoins, simRank);
  const simSampleTier = getRankTierForRP(simRP);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="fantasy-card rounded-2xl p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-amber-800 mb-1 inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Cẩm nang chính thức · Đường lên đỉnh Olympia Mở rộng
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">
            Hướng Dẫn Người Chơi &amp; Luật Đấu Trường
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1.5 max-w-2xl">
            Nắm trọn cơ chế bấm chuông mili-giây, thẻ chiến thuật trong trận, sàn đấu giá Tricky Yes/No và lộ trình leo Rank Đỉnh Olympia mùa giải 6 tháng.
          </p>
        </div>

        {onGoHome && (
          <button
            type="button"
            onClick={() => {
              playUiClickSfx();
              onGoHome();
            }}
            className="gold-action-btn px-5 py-3 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
          >
            Vào Sảnh đấu ngay
          </button>
        )}
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0b1430]/78 backdrop-blur-xl border border-amber-300/30 overflow-x-auto no-scrollbar">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playUiClickSfx();
                setSection(s.id);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                active ? 'gold-action-btn' : 'text-amber-50/88 hover:text-white hover:bg-white/12'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Section 1: Quick Start */}
      {section === 'quickstart' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="fantasy-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              1. Dành cho Người Chơi (Thí sinh)
            </h2>
            <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-950 text-amber-300 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  <strong>Đăng nhập Google</strong> (khuyên dùng) để lưu Xu tích luỹ, Điểm Rank mùa giải, 20 Thành Tựu và mở khoá Khung Viền / Avatar / Ảnh Bìa. Hoặc chọn <strong>Chơi nhanh (Guest)</strong> nếu chỉ muốn vào phòng ngay lập tức.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-950 text-amber-300 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Nhập <strong>Mã phòng 6 ký tự</strong> hoặc quét mã QR từ màn hình Quản trò. Nếu Quản trò đã tạo sẵn tên bạn, hãy bấm <strong>Liên kết vị trí</strong> để giữ nguyên số xu hiện có.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-950 text-amber-300 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Khi trận đấu khép lại, toàn bộ số <strong>Xu trận đấu</strong> của tài khoản Google sẽ được tự động quy đổi sang <strong>Xu tích luỹ</strong> (tiêu trong Cửa hàng) và tính <strong>Điểm Rank (RP)</strong>.
                </span>
              </li>
            </ol>
          </div>

          <div className="fantasy-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              2. Dành cho Quản Trò (Host)
            </h2>
            <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Tạo phòng thi đấu mới tại Sảnh đấu, đặt tiêu đề và số câu mục tiêu (mặc định 35 câu). Có thể chia sẻ <strong>Mã phòng</strong> hoặc <strong>Mã QR</strong> cho người chơi tham gia.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Hỗ trợ <strong>đọc câu hỏi trực tiếp bên ngoài</strong>: chọn nhanh mức thưởng <strong>+10 / +20 / +30 Xu</strong> hoặc <strong>⚔️ Câu Cá cược (Tricky Yes/No)</strong> để đồng bộ thẻ trạng thái sang toàn bộ người chơi ngay lập tức.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Xem thứ tự bấm chuông chính xác từng mili-giây, bấm cộng xu cho thí sinh trả lời đúng hoặc <strong>Reset chuông</strong> để nhường cơ hội cho người tiếp theo. Cuối trận có thể xuất <strong>Ảnh PNG Vinh Danh</strong> hoặc copy kết quả gửi Zalo.
                </span>
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* Section 2: Buzzer & Tactical Cards */}
      {section === 'tactics' && (
        <div className="space-y-5">
          <div className="fantasy-card rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Cơ chế Bấm Chuông (Buzzer) Mili-giây
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Khi Quản trò mở chuông, nút <strong>BẤM CHUÔNG</strong> trên màn hình người chơi sẽ phát sáng. Hệ thống ghi nhận thời gian phản xạ chính xác đến từng mili-giây (VD: <span className="font-mono font-bold text-indigo-900">+0.42s</span>) và xếp thứ tự #1, #2, #3 ngay trên bảng Quản trò. Bấm chuông nhanh nhất (Top 1 chuông) và trả lời đúng sẽ được tính vào kỷ lục <strong>Tia Chớp Bấm Chuông</strong>!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Khiên Bảo Hộ */}
            <div className="fantasy-card rounded-2xl p-6 border-2 border-sky-300/80 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-sky-100 border border-sky-300 flex items-center justify-center shrink-0">
                  <ShieldItemIcon className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">Khiên Bảo Hộ</h3>
                  <div className="text-xs font-bold text-sky-800 inline-flex items-center gap-1.5">
                    <OlympiaCoinIcon className="w-4 h-4" /> 20 Xu trong trận · Hoặc 1 Thẻ Khiên miễn phí từ Rank Học Giả
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Kích hoạt trực tiếp trên màn hình thi đấu trước khi trả lời câu hỏi Cá cược. Nếu bạn trả lời <strong>SAI</strong> trong vòng Cá cược Tricky Yes/No, Khiên sẽ tự động vỡ thay bạn và <strong>giảm 50% số xu bị mất</strong>!
              </p>
              <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs text-sky-900 font-medium">
                Mẹo: Đạt mốc <strong>Rank Học Giả (500 RP)</strong> để nhận <strong>1 Thẻ Khiên Bảo Hộ miễn phí</strong>, kích hoạt không tốn 20 xu trong trận!
              </div>
            </div>

            {/* Ngôi Sao Hy Vọng */}
            <div className="fantasy-card rounded-2xl p-6 border-2 border-amber-300/90 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                  <HopeStarIcon className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">Ngôi Sao Hy Vọng</h3>
                  <div className="text-xs font-bold text-amber-800 inline-flex items-center gap-1.5">
                    <OlympiaCoinIcon className="w-4 h-4" /> 15 Xu trong trận · Chỉ mua trực tiếp trong trận
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Khi đang kích hoạt Ngôi Sao Hy Vọng, nếu bạn trả lời đúng câu hỏi mức <strong>+20 Xu</strong> hoặc <strong>+30 Xu</strong>, số xu thưởng sẽ được <strong>NHÂN ĐÔI (×2)</strong> thành <strong>+40 Xu</strong> hoặc <strong>+60 Xu</strong> ngay lập tức!
              </p>
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 font-medium">
                Lưu ý: Hai thẻ chiến thuật này chỉ sử dụng bằng Xu trận đấu (không bán ở Cửa hàng ngoài) để đảm bảo công bằng tuyệt đối.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Tricky Yes/No Betting */}
      {section === 'betting' && (
        <div className="fantasy-card rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
              <Swords className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Luật Đấu Giá Cá Cược (Tricky Yes / No)
              </h2>
              <p className="text-xs text-slate-600">
                Bước ngoặt kịch tính giúp người chơi bứt phá điểm số hoặc lội ngược dòng ngoạn mục
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                step: 'Bước 1',
                title: 'Mở sàn cược',
                desc: 'Quản trò bật Câu Cá cược kèm đồng hồ đếm ngược (15–20 giây). Bạn đặt từ tối thiểu 10 Xu đến tối đa All-in toàn bộ xu hiện có.',
              },
              {
                step: 'Bước 2',
                title: 'Đấu giá quyền trả lời',
                desc: 'Khi hết giờ hoặc Quản trò bấm "Chốt cược", người đặt mức xu CAO NHẤT sẽ giành quyền trả lời (bằng xu thì ai gửi sớm hơn thắng).',
              },
              {
                step: 'Bước 3',
                title: 'Trả lời ĐÚNG → ×2 Xu',
                desc: 'Trả lời đúng sẽ nhận gấp đôi số xu đã cược (lời thêm +100% số xu đặt cược). Nếu All-in từ 50 Xu trở lên sẽ tính thành tựu Tất Tay!',
              },
              {
                step: 'Bước 4',
                title: 'Trả lời SAI → Mất cược',
                desc: 'Trả lời sai sẽ mất toàn bộ số xu đã đặt. Nếu có bật sẵn Khiên Bảo Hộ, bạn chỉ bị trừ 50% số xu cược.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl bg-white border border-amber-900/12 p-4 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">{item.step}</div>
                <div className="font-display text-base font-bold text-slate-900">{item.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 4: Seasonal Rank & Interactive RP Calculator */}
      {section === 'rank' && (
        <div className="space-y-5">
          {/* Interactive RP Calculator */}
          <div className="royal-stage rounded-3xl p-5 sm:p-7 text-amber-50 border border-amber-400/35 space-y-5">
            <div className="flex items-center gap-2.5">
              <Calculator className="w-5 h-5 text-amber-300" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Máy Tính Điểm Rank (RP) Tương Tác
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-amber-200">
                  Xu cuối trận (BaseCoins): <span className="font-mono text-white">{simCoins} Xu</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={10}
                  value={simCoins}
                  onChange={(e) => setSimCoins(Number(e.target.value))}
                  className="olympia-slider w-full"
                />
                <div className="flex justify-between text-[11px] font-mono text-indigo-200">
                  <span>0 Xu</span>
                  <span>250 Xu</span>
                  <span>500 Xu</span>
                  <span>1.000 Xu</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-amber-200">
                  Thứ hạng chung cuộc trong trận
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        playUiClickSfx();
                        setSimRank(r);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        simRank === r
                          ? 'gold-action-btn'
                          : 'bg-white/10 text-amber-100 hover:bg-white/20 border border-white/10'
                      }`}
                    >
                      #{r}{r === 8 ? '+' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950/60 border border-amber-300/40 p-4 text-center space-y-1">
                <div className="text-xs text-indigo-200">
                  {simCoins} Xu × <strong className="text-amber-300">×{simMult.toFixed(1)}</strong> (Hạng {simRank}{simRank === 8 ? '+' : ''})
                </div>
                <div className="font-mono tabular-nums text-3xl font-extrabold text-amber-300">
                  +{simRP.toLocaleString('vi-VN')} RP
                </div>
                <div className="text-[11px] text-indigo-200/85">
                  Tương đương bậc khởi đầu: <strong>{simSampleTier.name}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 5 Tiers Compact Overview */}
          <div className="fantasy-card rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Chu kỳ 6 Tháng (Mùa 1: 01/01–30/06 · Mùa 2: 01/07–31/12)
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Đạt mốc RP để nhận thưởng trực tiếp tại mục Xếp hạng → Rank Mùa Giải. Khung Avatar Nguyệt Quế Mùa chỉ mở ở 3.500+ RP và không bán bằng xu.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {RANK_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-2xl p-4 border text-center flex flex-col items-center gap-2 ${
                    tier.id === 'olympia'
                      ? 'bg-indigo-950 text-amber-50 border-amber-400'
                      : 'bg-white border-amber-900/12'
                  }`}
                >
                  <img
                    src={tier.emblemUrl}
                    alt={tier.fullName}
                    className="w-16 h-16 object-contain"
                  />
                  <div className={`font-display text-sm font-bold ${tier.id === 'olympia' ? 'text-amber-200' : 'text-slate-900'}`}>
                    {tier.fullName}
                  </div>
                  <div className={`text-[11px] font-mono tabular-nums font-bold ${tier.id === 'olympia' ? 'text-amber-300' : 'text-indigo-800'}`}>
                    {tier.maxRP !== null ? `${tier.minRP.toLocaleString('vi-VN')}–${tier.maxRP.toLocaleString('vi-VN')} RP` : '3.500+ RP'}
                  </div>
                  <p className={`text-[11px] leading-snug ${tier.id === 'olympia' ? 'text-indigo-100' : 'text-slate-600'}`}>
                    {tier.rewardSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Section 5: Achievement Hunting Tips */}
      {section === 'achievements' && (
        <div className="fantasy-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Mẹo Chinh Phục 20 Thành Tựu Đa Tầng
              </h2>
              <p className="text-xs text-slate-600">
                Hoàn thành các mốc để nhận lên đến hàng nghìn Xu tích luỹ mở khoá Khung &amp; Bìa Huyền Thoại
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-2xl bg-white border border-amber-900/12 p-4 space-y-1.5">
              <div className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-600" /> Chuyên Cần &amp; Vinh Quang
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Chỉ cần hoàn thành trọn vẹn các trận đấu với tài khoản Google để cộng dồn số trận (1 / 5 / 15 / 30 trận) và số lần Top 1 (1 / 5 / 10 / 20 lần — tối đa +1.000 Xu ở mốc Vị Thần Trên Đỉnh Olympia).
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-amber-900/12 p-4 space-y-1.5">
              <div className="font-bold text-slate-900">Tốc Độ Bấm Chuông &amp; Chuỗi Bất Bại</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Giữ vị trí <strong>#1 bấm chuông</strong> và trả lời đúng 5 hoặc 10 lần trong 1 trận để mở khoá Tia Chớp Bấm Chuông. Trả lời đúng liên tiếp 5 hoặc 10 câu không bị gián đoạn để đạt Chuỗi Bất Bại.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-amber-900/12 p-4 space-y-1.5">
              <div className="font-bold text-slate-900">Chuyên Gia Câu Khó (30 Xu)</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tập trung bứt tốc ở các câu Cấp độ 3 (+30 Xu): đúng 3 câu và 6 câu trong 1 trận mở khoá Bách Khoa Toàn Thư I &amp; II; tích luỹ đủ 50 câu 30 Xu nhận ngay +350 Xu ở mốc Bộ Não Siêu Việt.
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-amber-900/12 p-4 space-y-1.5">
              <div className="font-bold text-slate-900">Tất Tay (All-in) &amp; Cú Lội Ngược Dòng</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Đặt cược toàn bộ số xu hiện có (tối thiểu 50 Xu) và thắng câu Cá cược để tính <strong>Tất Tay</strong>. Hệ thống tự chụp bảng hạng ở nửa đầu trận — nếu bạn đang ở <strong>hạng 4 trở xuống</strong> nhưng kết trận ở <strong>Top 1</strong>, thành tựu <strong>Cú Lội Ngược Dòng (+180 Xu)</strong> sẽ tự động mở khoá!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
