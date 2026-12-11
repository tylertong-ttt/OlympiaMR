import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Database,
  Droplets,
  Edit3,
  Eye,
  Frame,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import type { BgFitMode } from '../App';
import { useAuth } from '../context/AuthContext';
import { COLLECTION_LABELS, RARITY_META, getCoverImageUrl } from '../data/catalog';
import {
  ADMIN_EMAIL,
  LIMITS,
  type ItemRarity,
  type ShopCategory,
  type ShopItem,
} from '../types/game';
import { playEquipSfx, playPurchaseSfx, playUiClickSfx } from '../utils/sound';
import { AvatarView } from './AvatarView';
import { HopeStarIcon, OlympiaCoinIcon, ShieldItemIcon } from './GameIcons';

interface ShopViewProps {
  onPreviewBackground: (bg: ShopItem | null) => void;
  previewingBackground: ShopItem | null;
  bgBlur: number;
  onChangeBgBlur: (blur: number) => void;
  bgFitMode: BgFitMode;
  onChangeBgFitMode: (mode: BgFitMode) => void;
}

const BLUR_PRESETS: Array<{ label: string; value: number }> = [
  { label: 'Sắc nét', value: 0 },
  { label: 'Nhẹ', value: 4 },
  { label: 'Vừa', value: 10 },
  { label: 'Mơ màng', value: 18 },
];

const MAIN_TABS: Array<{ id: ShopCategory; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'frame', label: 'Khung Viền', icon: Frame },
  { id: 'avatar', label: 'Avatar', icon: UserCircle2 },
  { id: 'cover', label: 'Ảnh Bìa', icon: ImageIcon },
  { id: 'background', label: 'Nền Website', icon: Monitor },
];

const RARITIES: Array<'All' | ItemRarity> = ['All', 'Common', 'Rare', 'Epic', 'Legendary'];

const CATEGORY_LABELS: Record<ShopCategory, string> = {
  frame: 'Khung Viền',
  avatar: 'Avatar Chibi',
  cover: 'Ảnh Bìa Hồ Sơ',
  background: 'Nền Website',
  title: 'Danh hiệu',
  effect: 'Hiệu ứng',
  other: 'Vật phẩm khác',
};

export const ShopView: React.FC<ShopViewProps> = ({
  onPreviewBackground,
  previewingBackground,
  bgBlur,
  onChangeBgBlur,
  bgFitMode,
  onChangeBgFitMode,
}) => {
  const {
    firebaseUser,
    isAdmin,
    shopItems,
    appSettings,
    activeBackground,
    currentDisplayName,
    currentAvatarId,
    currentAvatarDataUrl,
    currentFrameId,
    currentCoverId,
    accumulatedCoins,
    isItemOwned,
    signInGoogle,
    purchaseShopItem,
    equipShopItem,
    adminSaveShopItem,
    adminDeleteShopItem,
    adminSeedDefaultShop,
    adminSaveAppSettings,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<ShopCategory>('frame');
  const [rarityFilter, setRarityFilter] = useState<'All' | ItemRarity>('All');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Interactive Live Profile Card Preview State (mix-and-match Frame + Avatar + Cover before buying!)
  const [previewFrameId, setPreviewFrameId] = useState<string | null>(null);
  const [previewAvatarId, setPreviewAvatarId] = useState<string | null>(null);
  const [previewCoverId, setPreviewCoverId] = useState<string | null>(null);

  // Admin Tyler studio state
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'catalog' | 'settings'>('catalog');
  const [editingItem, setEditingItem] = useState<Omit<ShopItem, 'updatedBy' | 'updatedAt'> | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    announcement: appSettings.announcement ?? '',
    defaultBettingSec: appSettings.defaultBettingSec,
    shieldCost: appSettings.shieldCost,
    hopeStarCost: appSettings.hopeStarCost,
    soundEnabledByDefault: appSettings.soundEnabledByDefault,
  });

  useEffect(() => {
    setSettingsForm({
      announcement: appSettings.announcement ?? '',
      defaultBettingSec: appSettings.defaultBettingSec,
      shieldCost: appSettings.shieldCost,
      hopeStarCost: appSettings.hopeStarCost,
      soundEnabledByDefault: appSettings.soundEnabledByDefault,
    });
  }, [
    appSettings.announcement,
    appSettings.defaultBettingSec,
    appSettings.shieldCost,
    appSettings.hopeStarCost,
    appSettings.soundEnabledByDefault,
  ]);

  const visibleItems = useMemo(() => {
    return shopItems.filter((item) => {
      if (item.category !== activeTab) return false;
      const r = item.rarity ?? 'Common';
      if (rarityFilter !== 'All' && r !== rarityFilter) return false;
      if (collectionFilter !== 'all' && (item.setTag ?? 'classic') !== collectionFilter) return false;
      return true;
    });
  }, [shopItems, activeTab, rarityFilter, collectionFilter]);

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of shopItems) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [shopItems]);

  const isEquipped = (item: ShopItem): boolean => {
    if (item.category === 'background') return activeBackground.id === item.id;
    if (item.category === 'frame') return currentFrameId === item.id;
    if (item.category === 'avatar') return currentAvatarId === item.id && !currentAvatarDataUrl;
    if (item.category === 'cover') return currentCoverId === item.id;
    return false;
  };

  const handleBuyOrEquip = async (item: ShopItem) => {
    setFeedback(null);
    if (!firebaseUser) {
      setFeedback({ type: 'err', text: 'Hãy đăng nhập Google để mua và trang bị vật phẩm vĩnh viễn.' });
      return;
    }
    setBusyId(item.id);
    try {
      if (isItemOwned(item)) {
        await equipShopItem(item);
        playEquipSfx();
        if (item.category === 'background') onPreviewBackground(null);
        if (item.category === 'frame') setPreviewFrameId(null);
        if (item.category === 'avatar') setPreviewAvatarId(null);
        if (item.category === 'cover') setPreviewCoverId(null);
        setFeedback({ type: 'ok', text: `Đã trang bị "${item.name}"!` });
      } else {
        const res = await purchaseShopItem(item);
        if (res.ok) {
          playPurchaseSfx();
          if (item.category === 'background') onPreviewBackground(null);
          if (item.category === 'frame') setPreviewFrameId(null);
          if (item.category === 'avatar') setPreviewAvatarId(null);
          if (item.category === 'cover') setPreviewCoverId(null);
        }
        setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handlePreviewItem = (item: ShopItem) => {
    playEquipSfx();
    if (item.category === 'background') {
      onPreviewBackground(previewingBackground?.id === item.id ? null : item);
    } else if (item.category === 'frame') {
      setPreviewFrameId((prev) => (prev === item.id ? null : item.id));
    } else if (item.category === 'avatar') {
      setPreviewAvatarId((prev) => (prev === item.id ? null : item.id));
    } else if (item.category === 'cover') {
      setPreviewCoverId((prev) => (prev === item.id ? null : item.id));
    }
  };

  const hasProfilePreview = Boolean(previewFrameId || previewAvatarId || previewCoverId);
  const shownFrameId = previewFrameId ?? currentFrameId;
  const shownAvatarId = previewAvatarId ?? currentAvatarId;
  const shownAvatarDataUrl = previewAvatarId ? '' : currentAvatarDataUrl;
  const shownCoverId = previewCoverId ?? currentCoverId;
  const shownCoverUrl = getCoverImageUrl(shownCoverId, shopItems);

  const openNewProductForm = () => {
    setAdminOpen(true);
    setAdminTab('catalog');
    setEditingItem({
      id: `${activeTab}_${Date.now().toString(36)}`,
      name: '',
      description: '',
      category: activeTab,
      rarity: 'Rare',
      setTag: 'classic',
      price: 180,
      imageUrl: '',
      previewGradient: 'linear-gradient(135deg, #1e3a8a 0%, #7c3aed 55%, #f59e0b 100%)',
      accentColor: '#eab308',
      isDefault: false,
      isActive: true,
      sortOrder: shopItems.length + 1,
    });
  };

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingAdmin(true);
    setFeedback(null);
    try {
      await adminSaveShopItem(editingItem);
      setFeedback({ type: 'ok', text: `Tyler đã cập nhật "${editingItem.name}" (${editingItem.price} xu · ${editingItem.rarity}) lên hệ thống.` });
      setEditingItem(null);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi cập nhật cửa hàng.' });
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdmin(true);
    setFeedback(null);
    try {
      await adminSaveAppSettings(settingsForm);
      setFeedback({ type: 'ok', text: 'Tyler đã lưu cài đặt toàn hệ thống thành công.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi lưu cài đặt.' });
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="fantasy-card rounded-2xl p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-800 mb-1.5">
            <span>Xu tích luỹ từ các trận đấu</span>
            <span>·</span>
            <span className="truncate">Quản trị: Tyler ({ADMIN_EMAIL})</span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-200/80 border border-amber-400 text-amber-950 font-bold">
                <Crown className="w-3.5 h-3.5" /> Admin Toàn Quyền · Sở hữu tất cả
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">
            Cửa hàng Kho Báu Olympia
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            Dùng xu tích luỹ để mở khoá <strong>Khung Viền</strong>, <strong>Avatar Chibi</strong>,{' '}
            <strong>Ảnh Bìa Hồ Sơ (1500×500 · 3:1)</strong> và <strong>Nền Website</strong> theo độ hiếm.
            <span className="inline-flex items-center gap-1 text-indigo-800 font-medium ml-1 flex-wrap">
              Thẻ chiến thuật (
              <ShieldItemIcon className="w-4 h-4" /> Khiên Bảo Hộ,
              <HopeStarIcon className="w-4 h-4" /> Ngôi Sao Hy Vọng) chỉ mua trực tiếp trong trận bằng xu trận đấu.
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="px-4 sm:px-5 py-3 rounded-2xl bg-indigo-950 text-amber-50 flex items-center gap-3 shadow-md">
            <OlympiaCoinIcon className="w-9 h-9" />
            <div>
              <div className="text-[11px] text-indigo-200">Số dư xu tích luỹ</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-300">
                {accumulatedCoins.toLocaleString('vi-VN')} xu
              </div>
            </div>
          </div>

          {!firebaseUser && (
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="gold-action-btn px-4 py-3 rounded-2xl text-xs font-bold cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              Đăng nhập Google để mua
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setAdminOpen((v) => !v)}
              className="px-4 py-3 rounded-2xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              {adminOpen ? 'Đóng Quản trị Tyler' : 'Quản trị & Cài đặt (Tyler)'}
            </button>
          )}
        </div>
      </div>

      {/* Live Website Background Preview Bar with Quick Blur Slider */}
      {previewingBackground && (
        <div className="royal-stage rounded-2xl px-5 py-4 text-amber-50 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-amber-400/55">
          <div className="flex items-center gap-2.5 text-sm">
            <Eye className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              Đang xem trực tiếp <strong>Nền Website</strong>:{' '}
              <strong className="text-amber-300">{previewingBackground.name}</strong> (
              {previewingBackground.price === 0 ? 'Miễn phí' : `${previewingBackground.price.toLocaleString('vi-VN')} xu`})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
              <Droplets className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-xs text-amber-100 whitespace-nowrap">Làm mờ:</span>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={bgBlur}
                onChange={(e) => onChangeBgBlur(Number(e.target.value))}
                className="olympia-slider w-24"
                aria-label="Độ mờ nền website"
              />
              <span className="font-mono tabular-nums text-xs font-bold text-amber-300 w-9 text-right">
                {bgBlur}px
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                onPreviewBackground(null);
              }}
              className="btn-glass px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Trở về nền đang dùng
            </button>
          </div>
        </div>
      )}

      {/* Interactive Live Profile Card Preview — Full Uncropped 1500x500 (3:1) Cover + Dedicated Identity Strip */}
      <div className="fantasy-card rounded-2xl overflow-hidden border-amber-400/45">
        <div className="relative w-full aspect-[3/1] overflow-hidden bg-indigo-950">
          <img
            src={shownCoverUrl}
            alt="Ảnh bìa xem trước (1500×500)"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-all duration-500 block"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b132b]/55 via-transparent to-transparent pointer-events-none" />

          <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-4 flex flex-wrap items-center gap-2">
            <span className="px-2.5 sm:px-3 py-1 rounded-lg bg-slate-950/75 text-amber-200 text-[11px] font-semibold backdrop-blur-md border border-amber-300/35">
              {hasProfilePreview ? 'Đang xem thử phối đồ' : 'Ảnh bìa 1500×500 (3:1)'}
            </span>
            {hasProfilePreview && (
              <button
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setPreviewFrameId(null);
                  setPreviewAvatarId(null);
                  setPreviewCoverId(null);
                }}
                className="btn-glass px-2.5 py-1 rounded-lg text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Đặt lại
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Identity Strip underneath Cover so Avatar & Frame NEVER obscure Cover Art */}
        <div className="bg-gradient-to-r from-[#0e1738] via-[#192556] to-[#111b40] px-4 sm:px-7 py-3.5 sm:py-4 flex items-center gap-4 sm:gap-6">
          <div className="pl-2 py-1 shrink-0">
            <AvatarView
              avatarId={shownAvatarId}
              avatarDataUrl={shownAvatarDataUrl}
              frameId={shownFrameId}
              displayName={currentDisplayName}
              size="lg"
              shopItems={shopItems}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg sm:text-2xl font-bold text-white drop-shadow-md truncate">
              {currentDisplayName}
            </div>
            <div className="text-xs text-amber-200/90 mt-0.5 leading-snug">
              Bấm &ldquo;Xem thử&rdquo; trên bất kỳ Khung, Avatar hay Ảnh bìa nào để phối trực tiếp tại đây
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tyler Exclusive Admin Management Studio */}
      {isAdmin && adminOpen && (
        <div className="fantasy-card rounded-2xl p-6 space-y-5 border-amber-500/60">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-amber-900/10">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-700" />
                Trung tâm Quản trị — Tyler ({ADMIN_EMAIL})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Quyền tối cao: sở hữu toàn bộ vật phẩm, tùy chỉnh giá &amp; độ hiếm, thêm sản phẩm mới và cấu hình thông số toàn ứng dụng.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAdminTab('catalog')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  adminTab === 'catalog' ? 'bg-indigo-950 text-amber-200' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Kho sản phẩm
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('settings')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  adminTab === 'settings' ? 'bg-indigo-950 text-amber-200' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                Cài đặt hệ thống
              </button>
            </div>
          </div>

          {adminTab === 'catalog' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setSavingAdmin(true);
                    await adminSeedDefaultShop();
                    setSavingAdmin(false);
                    setFeedback({ type: 'ok', text: 'Đã đồng bộ toàn bộ 80+ sản phẩm gốc lên Firestore!' });
                  }}
                  disabled={savingAdmin}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5" />
                  Đồng bộ toàn bộ danh mục gốc
                </button>
                <button
                  type="button"
                  onClick={openNewProductForm}
                  className="gold-action-btn px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Thêm sản phẩm mới
                </button>
              </div>

              {editingItem && (
                <form
                  onSubmit={handleAdminSave}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-white border border-amber-300"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tên sản phẩm</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.SHOP_NAME_MAX}
                      value={editingItem.name}
                      onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      placeholder="VD: Thanh Long Vờn Mây"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Giá (xu)</label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        required
                        value={editingItem.price}
                        onChange={(e) => setEditingItem({ ...editingItem, price: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Danh mục</label>
                      <select
                        value={editingItem.category}
                        onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value as ShopCategory })}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value="frame">Khung Viền</option>
                        <option value="avatar">Avatar</option>
                        <option value="cover">Ảnh Bìa (3:1)</option>
                        <option value="background">Nền Website</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Độ hiếm</label>
                      <select
                        value={editingItem.rarity ?? 'Common'}
                        onChange={(e) => setEditingItem({ ...editingItem, rarity: e.target.value as ItemRarity })}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value="Common">Common</option>
                        <option value="Rare">Rare</option>
                        <option value="Epic">Epic</option>
                        <option value="Legendary">Legendary</option>
                      </select>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả ngắn</label>
                    <input
                      type="text"
                      maxLength={LIMITS.SHOP_DESC_MAX}
                      value={editingItem.description}
                      onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Đường dẫn ảnh (URL/Asset)</label>
                    <input
                      type="text"
                      value={editingItem.imageUrl}
                      onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      placeholder="/assets/frames/..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Bộ sưu tập</label>
                    <select
                      value={editingItem.setTag ?? 'classic'}
                      onChange={(e) => setEditingItem({ ...editingItem, setTag: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {Object.entries(COLLECTION_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isActive}
                        onChange={(e) => setEditingItem({ ...editingItem, isActive: e.target.checked })}
                      />
                      Hiển thị công khai trong Cửa hàng
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingItem(null)}
                        className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Huỷ
                      </button>
                      <button
                        type="submit"
                        disabled={savingAdmin}
                        className="gold-action-btn px-5 py-2 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        {savingAdmin ? 'Đang lưu...' : 'Lưu lên Firestore'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-amber-300">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Thông báo toàn hệ thống (hiển thị tại Sảnh)</label>
                <input
                  type="text"
                  maxLength={240}
                  value={settingsForm.announcement}
                  onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })}
                  placeholder="VD: Giải đấu Olympia Cuối Tuần mở cửa lúc 20:00!"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Thời gian đếm ngược Cá cược mặc định (giây)</label>
                <input
                  type="number"
                  min={10}
                  max={60}
                  value={settingsForm.defaultBettingSec}
                  onChange={(e) => setSettingsForm({ ...settingsForm, defaultBettingSec: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={settingsForm.soundEnabledByDefault}
                    onChange={(e) => setSettingsForm({ ...settingsForm, soundEnabledByDefault: e.target.checked })}
                  />
                  Bật hiệu ứng âm thanh RPG mặc định
                </label>
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="gold-action-btn px-5 py-2 rounded-lg text-xs font-bold cursor-pointer"
                >
                  {savingAdmin ? 'Đang lưu...' : 'Lưu cài đặt hệ thống'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Primary Category Tabs + Rarity Filter Bar — Mobile Scroll-Safe */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Main 4 Category Tabs */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0b1430]/78 backdrop-blur-xl border border-amber-300/30 shadow-lg overflow-x-auto no-scrollbar">
            {MAIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setActiveTab(tab.id);
                    setCollectionFilter('all');
                  }}
                  className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] ${
                    active
                      ? 'gold-action-btn'
                      : 'text-amber-50/88 hover:text-white hover:bg-white/12'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {tab.label}
                  <span
                    className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-slate-950/15 text-slate-950 font-bold' : 'bg-white/12 text-amber-200'
                    }`}
                  >
                    {tabCounts[tab.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Rarity Filter */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0b1430]/72 backdrop-blur-xl border border-amber-200/25 overflow-x-auto no-scrollbar">
            {RARITIES.map((r) => {
              const active = rarityFilter === r;
              const meta = r === 'All' ? null : RARITY_META[r];
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    setRarityFilter(r);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-amber-50/85 hover:text-white hover:bg-white/12'
                  }`}
                >
                  {meta && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                    />
                  )}
                  {r === 'All' ? 'Mọi độ hiếm' : r}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collection sub-filter for Frames & Avatars */}
        {(activeTab === 'frame' || activeTab === 'avatar') && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => {
                playUiClickSfx();
                setCollectionFilter('all');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                collectionFilter === 'all'
                  ? 'gold-action-btn'
                  : 'btn-glass text-amber-100/90'
              }`}
            >
              Tất cả bộ sưu tập
            </button>
            {Object.entries(COLLECTION_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playUiClickSfx();
                  setCollectionFilter(key);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  collectionFilter === key
                    ? 'gold-action-btn'
                    : 'btn-glass text-amber-100/90'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Website Background Fit & Blur Control Strip inside Nền Website Tab */}
        {activeTab === 'background' && (
          <div className="royal-stage rounded-2xl p-4 sm:p-5 text-amber-50 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  Hiển thị &amp; Làm mờ nền Website ({bgBlur}px)
                </div>
                <div className="text-xs text-indigo-100/80">
                  Chọn &ldquo;Thấy đủ hình&rdquo; để giữ trọn bức họa toàn cảnh trên cả điện thoại và máy tính.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    onChangeBgFitMode('fit');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    bgFitMode === 'fit' ? 'gold-action-btn' : 'text-amber-100 hover:bg-white/10'
                  }`}
                >
                  <Minimize2 className="w-3.5 h-3.5" /> Thấy đủ hình
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiClickSfx();
                    onChangeBgFitMode('cover');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    bgFitMode === 'cover' ? 'gold-action-btn' : 'text-amber-100 hover:bg-white/10'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5" /> Lấp đầy màn
                </button>
              </div>

              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={bgBlur}
                onChange={(e) => onChangeBgBlur(Number(e.target.value))}
                aria-label="Thanh trượt làm mờ nền website"
                className="olympia-slider w-32 sm:w-40"
              />
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {BLUR_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      playUiClickSfx();
                      onChangeBgBlur(preset.value);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      bgBlur === preset.value
                        ? 'gold-action-btn'
                        : 'bg-white/10 hover:bg-white/20 text-amber-100 border border-white/15'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Items Grid — Category-Aware Aspect Ratios (Covers 3:1 full-width, Backgrounds ambient-fit 16:9, Frames/Avatars 2-col mobile) */}
      {visibleItems.length === 0 ? (
        <div className="fantasy-card rounded-2xl p-10 text-center text-slate-600 text-sm">
          Không tìm thấy vật phẩm nào khớp với bộ lọc độ hiếm này.
        </div>
      ) : (
        <div
          className={
            activeTab === 'cover'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5'
              : activeTab === 'background'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'
                : 'grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5'
          }
        >
          {visibleItems.map((item) => {
            const owned = isItemOwned(item);
            const equipped = isEquipped(item);
            const canAfford = accumulatedCoins >= item.price;
            const rarity = item.rarity ?? 'Common';
            const rarityMeta = RARITY_META[rarity];

            const isCurrentlyPreviewed =
              (item.category === 'background' && previewingBackground?.id === item.id) ||
              (item.category === 'frame' && previewFrameId === item.id) ||
              (item.category === 'avatar' && previewAvatarId === item.id) ||
              (item.category === 'cover' && previewCoverId === item.id);

            return (
              <div
                key={item.id}
                className={`fantasy-card fantasy-card-interactive rounded-2xl overflow-hidden flex flex-col border-2 ${
                  rarityMeta.borderClass
                } ${rarityMeta.glowClass} ${!item.isActive ? 'opacity-65' : ''}`}
              >
                {/* Visual Stage: Exact 3:1 for Covers (1500x500 zero crop), Ambient-Fit 16:9 for Backgrounds (zero crop), Safe headroom for Frames/Avatars */}
                <div
                  className={`relative w-full overflow-hidden flex items-center justify-center ${
                    item.category === 'cover'
                      ? 'aspect-[3/1]'
                      : item.category === 'background'
                        ? 'aspect-[16/9]'
                        : 'h-44 sm:h-52'
                  }`}
                  style={{
                    background:
                      item.category === 'frame' || item.category === 'avatar'
                        ? 'radial-gradient(circle at 50% 45%, rgba(30,43,88,0.94) 0%, rgba(11,17,38,0.98) 100%)'
                        : item.previewGradient,
                  }}
                >
                  {item.category === 'frame' ? (
                    <div className="pb-2 flex items-center justify-center">
                      <div className="sm:hidden">
                        <AvatarView
                          avatarId={shownAvatarId}
                          avatarDataUrl={shownAvatarDataUrl}
                          frameId={item.id}
                          size="lg"
                          shopItems={shopItems}
                        />
                      </div>
                      <div className="hidden sm:block">
                        <AvatarView
                          avatarId={shownAvatarId}
                          avatarDataUrl={shownAvatarDataUrl}
                          frameId={item.id}
                          size="xl"
                          shopItems={shopItems}
                        />
                      </div>
                    </div>
                  ) : item.category === 'avatar' ? (
                    <div className="pb-2 flex items-center justify-center">
                      <div className="sm:hidden">
                        <AvatarView
                          avatarId={item.id}
                          frameId={shownFrameId}
                          size="lg"
                          shopItems={shopItems}
                        />
                      </div>
                      <div className="hidden sm:block">
                        <AvatarView
                          avatarId={item.id}
                          frameId={shownFrameId}
                          size="xl"
                          shopItems={shopItems}
                        />
                      </div>
                    </div>
                  ) : item.category === 'cover' && item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center transition-transform duration-300 hover:scale-[1.03] block"
                    />
                  ) : item.category === 'background' && item.imageUrl ? (
                    <>
                      {/* Blurred ambient backdrop + uncropped object-contain foreground so 3:1 & 16:9 art both show 100% */}
                      <img
                        src={item.imageUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-center scale-110 blur-md opacity-65 pointer-events-none"
                      />
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="relative z-10 w-full h-full object-contain object-center transition-transform duration-300 hover:scale-[1.03]"
                      />
                    </>
                  ) : (
                    <Sparkles className="w-12 h-12 text-amber-100/80" />
                  )}

                  {/* Rarity Pill */}
                  <span
                    className={`absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-20 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-wider border shadow-sm ${rarityMeta.badgeClass}`}
                  >
                    {rarity}
                  </span>

                  {/* Live Preview Button */}
                  <button
                    type="button"
                    onClick={() => handlePreviewItem(item)}
                    className={`absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 z-20 px-2 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                      isCurrentlyPreviewed
                        ? 'gold-action-btn'
                        : 'btn-glass'
                    }`}
                  >
                    <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    {isCurrentlyPreviewed
                      ? 'Đang xem'
                      : item.category === 'background'
                        ? 'Xem thử nền'
                        : 'Xem thử'}
                  </button>
                </div>

                {/* Card Body */}
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-500 mb-1">
                      <span className="truncate">
                        {item.setTag && COLLECTION_LABELS[item.setTag]
                          ? COLLECTION_LABELS[item.setTag]
                          : CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-800 shrink-0 inline-flex items-center gap-1">
                        {item.exclusiveUnlock === 'rank_olympia' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Crown className="w-3.5 h-3.5" />
                            3.500+ RP
                          </span>
                        ) : item.price === 0 ? (
                          'Miễn phí'
                        ) : (
                          <>
                            <OlympiaCoinIcon className="w-3.5 h-3.5" />
                            {item.price.toLocaleString('vi-VN')}
                          </>
                        )}
                      </span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 sm:pt-3 border-t border-amber-900/12">
                    {equipped ? (
                      <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-700">
                        <Check className="w-4 h-4 shrink-0" /> Đang dùng
                      </span>
                    ) : owned ? (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleBuyOrEquip(item)}
                        className="btn-royal px-3 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[38px]"
                      >
                        {busyId === item.id ? 'Đang áp dụng...' : 'Áp dụng'}
                      </button>
                    ) : item.exclusiveUnlock === 'rank_olympia' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFeedback({
                            type: 'err',
                            text: 'Khung Avatar Nguyệt Quế Mùa là phần thưởng ĐỘC QUYỀN — chỉ mở khoá khi đạt bậc Rank cao nhất Đỉnh Olympia (3.500+ RP) tại mục Xếp hạng → Rank Mùa Giải.',
                          })
                        }
                        className="px-2.5 sm:px-3 py-2 rounded-xl text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1.5 bg-amber-100/90 border border-amber-400 text-amber-950 cursor-pointer min-h-[38px]"
                      >
                        <Crown className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                        <span className="truncate">Độc quyền Đỉnh Olympia</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === item.id || (!canAfford && Boolean(firebaseUser))}
                        onClick={() => void handleBuyOrEquip(item)}
                        className={`px-3 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap min-h-[38px] ${
                          !firebaseUser || canAfford
                            ? 'gold-action-btn cursor-pointer'
                            : 'bg-slate-200/90 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!canAfford && firebaseUser ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <OlympiaCoinIcon className="w-4 h-4" />
                        )}
                        {busyId === item.id ? 'Đang mua...' : `Mua ${item.price.toLocaleString('vi-VN')}`}
                      </button>
                    )}

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAdminOpen(true);
                            setAdminTab('catalog');
                            setEditingItem({
                              id: item.id,
                              name: item.name,
                              description: item.description,
                              category: item.category,
                              rarity: item.rarity ?? 'Common',
                              setTag: item.setTag ?? 'classic',
                              price: item.price,
                              imageUrl: item.imageUrl,
                              previewGradient: item.previewGradient,
                              accentColor: item.accentColor,
                              isDefault: item.isDefault,
                              isActive: item.isActive,
                              sortOrder: item.sortOrder,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          title="Sửa giá / độ hiếm (Tyler)"
                          className="p-1.5 rounded-lg text-indigo-900 hover:bg-amber-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {!item.isDefault && (
                          <button
                            type="button"
                            onClick={() => void adminDeleteShopItem(item.id)}
                            title="Xoá sản phẩm"
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
