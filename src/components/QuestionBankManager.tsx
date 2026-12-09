import React, { useState } from 'react';
import { BookPlus, Check, FileUp, Play, Plus, Sparkles, Swords, Trash2, X } from 'lucide-react';
import {
  parseImportedQuestions,
  QUESTION_CATEGORIES,
  SEED_QUESTIONS,
} from '../data/seedQuestions';
import { addQuestionsToBank, deleteQuestionFromBank } from '../services/roomService';
import type { HostQuestion, QuestionDifficulty, QuestionType } from '../types/game';

interface QuestionBankManagerProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  hostUid: string;
  questions: HostQuestion[];
  currentQuestionId?: string;
  onSelectQuestion: (q: HostQuestion) => void;
}

export const QuestionBankManager: React.FC<QuestionBankManagerProps> = ({
  open,
  onClose,
  roomCode,
  hostUid,
  questions,
  currentQuestionId,
  onSelectQuestion,
}) => {
  const [tab, setTab] = useState<'list' | 'add' | 'import'>('list');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all');

  // Quick Add state
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState('');
  const [explanation, setExplanation] = useState('');
  const [category, setCategory] = useState<string>(QUESTION_CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(1);
  const [qType, setQType] = useState<QuestionType>('regular');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Import state
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importText, setImportText] = useState('');

  if (!open) return null;

  const filtered = questions.filter((q) => {
    if (categoryFilter !== 'all' && q.category !== categoryFilter) return false;
    if (typeFilter !== 'all' && q.type !== typeFilter) return false;
    return true;
  });

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !answer.trim()) return;
    setBusy(true);
    setMsg('');
    try {
      const points: 10 | 20 | 30 = difficulty === 3 ? 30 : difficulty === 2 ? 20 : 10;
      await addQuestionsToBank(
        roomCode,
        hostUid,
        [{ text, answer, explanation, category, difficulty, points, type: qType }],
        questions.length,
      );
      setText('');
      setAnswer('');
      setExplanation('');
      setMsg('Đã thêm câu hỏi mới vào ngân hàng phòng.');
      setTab('list');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Lỗi thêm câu hỏi.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    setBusy(true);
    setMsg('');
    try {
      const parsed = parseImportedQuestions(importText, importFormat);
      if (parsed.length === 0) {
        setMsg('Không tìm thấy câu hỏi hợp lệ nào trong dữ liệu.');
        return;
      }
      await addQuestionsToBank(roomCode, hostUid, parsed, questions.length);
      setImportText('');
      setMsg(`Đã nhập thành công ${parsed.length} câu hỏi!`);
      setTab('list');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Định dạng dữ liệu không hợp lệ.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setImportFormat(file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json');
    setImportText(content);
  };

  const handleSeedMore = async () => {
    setBusy(true);
    setMsg('');
    try {
      await addQuestionsToBank(roomCode, hostUid, SEED_QUESTIONS, questions.length);
      setMsg(`Đã nạp thêm ${SEED_QUESTIONS.length} câu hỏi mẫu đa lĩnh vực.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="fantasy-card w-full max-w-4xl rounded-2xl p-6 max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-amber-900/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Ngân hàng câu hỏi ({questions.length} câu)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Chỉ Quản trò xem được đáp án. Chọn câu hỏi để chiếu ngay lên màn hình tất cả người chơi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Danh sách câu hỏi
            </button>
            <button
              type="button"
              onClick={() => setTab('add')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'add' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5" /> Thêm nhanh
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'import' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" /> Import JSON / CSV
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSeedMore()}
            className="px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Nạp 20 câu mẫu đa lĩnh vực
          </button>
        </div>

        {msg && <p className="text-xs font-semibold text-indigo-800 mb-3">{msg}</p>}

        {tab === 'list' && (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800"
              >
                <option value="all">Tất cả lĩnh vực</option>
                {QUESTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | QuestionType)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800"
              >
                <option value="all">Mọi loại câu hỏi</option>
                <option value="regular">Câu thường (+10/+20/+30 xu)</option>
                <option value="betting">Câu Cá cược (Tricky Yes/No)</option>
              </select>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Chưa có câu hỏi phù hợp. Hãy thêm mới hoặc nạp 20 câu mẫu!
                </div>
              ) : (
                filtered.map((q, idx) => {
                  const isActive = q.id === currentQuestionId;
                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isActive
                          ? 'bg-indigo-950 text-amber-50 border-amber-400'
                          : q.used
                            ? 'bg-slate-100/80 border-slate-200 text-slate-500'
                            : 'bg-white border-amber-900/15 text-slate-900'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs mb-1 ${isActive ? 'text-amber-300' : 'text-slate-500'}`}>
                          #{idx + 1} · {q.category} ·{' '}
                          {q.type === 'betting' ? (
                            <span className="font-bold text-amber-600 inline-flex items-center gap-1">
                              <Swords className="w-3 h-3" /> Cá cược Tricky Yes/No
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums font-semibold">
                              Cấp {q.difficulty} (+{q.points} xu)
                            </span>
                          )}
                          {q.used && ' · Đã dùng'}
                        </div>
                        <p className="text-sm font-semibold leading-snug">{q.text}</p>
                        <p className={`text-xs mt-1 ${isActive ? 'text-emerald-300' : 'text-emerald-800'}`}>
                          Đáp án: <strong>{q.answer}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectQuestion(q);
                            onClose();
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            q.type === 'betting'
                              ? 'gold-action-btn'
                              : isActive
                                ? 'bg-white text-indigo-950'
                                : 'bg-indigo-950 text-amber-50 hover:bg-indigo-900'
                          }`}
                        >
                          {q.used ? <Check className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          {isActive ? 'Chiếu lại' : 'Chiếu câu này'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteQuestionFromBank(roomCode, q.id)}
                          aria-label="Xoá câu hỏi"
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {tab === 'add' && (
          <form onSubmit={handleQuickAdd} className="space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lĩnh vực</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm"
                >
                  {QUESTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Loại câu hỏi</label>
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as QuestionType)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm"
                >
                  <option value="regular">Câu hỏi thường</option>
                  <option value="betting">Cá cược (Tricky Yes/No)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cấp độ thưởng</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(Number(e.target.value) as QuestionDifficulty)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm"
                >
                  <option value={1}>Cấp 1 (Dễ · +10 xu)</option>
                  <option value={2}>Cấp 2 (Trung bình · +20 xu)</option>
                  <option value={3}>Cấp 3 (Khó · +30 xu)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nội dung câu hỏi</label>
              <textarea
                rows={3}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm"
                placeholder="Nhập câu hỏi kiến thức hoặc câu Tricky Yes/No..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Đáp án chính xác</label>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm"
                  placeholder="VD: ĐÚNG (YES) hoặc Khí Nitơ..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Giải thích thêm (tuỳ chọn)</label>
                <input
                  type="text"
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm"
                  placeholder="Thông tin thú vị sau khi mở đáp án..."
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="gold-action-btn px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <BookPlus className="w-4 h-4" />
                {busy ? 'Đang lưu...' : 'Lưu vào ngân hàng'}
              </button>
            </div>
          </form>
        )}

        {tab === 'import' && (
          <form onSubmit={handleImportSubmit} className="space-y-4 overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportFormat('json')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    importFormat === 'json' ? 'bg-indigo-950 text-amber-50' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  Định dạng JSON
                </button>
                <button
                  type="button"
                  onClick={() => setImportFormat('csv')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    importFormat === 'csv' ? 'bg-indigo-950 text-amber-50' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  Định dạng CSV
                </button>
              </div>
              <label className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-indigo-900 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5">
                <FileUp className="w-3.5 h-3.5" />
                Chọn file .json / .csv
                <input type="file" accept=".json,.csv,.txt" onChange={handleFileImport} className="hidden" />
              </label>
            </div>

            <p className="text-xs text-slate-600">
              {importFormat === 'json'
                ? 'Mẫu JSON: [{"category":"Lịch sử","difficulty":2,"type":"regular","text":"Câu hỏi?","answer":"Đáp án","explanation":"Giải thích"}]'
                : 'Mẫu CSV (mỗi dòng 1 câu): category,difficulty,type,text,answer,explanation'}
            </p>

            <textarea
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono"
              placeholder={
                importFormat === 'json'
                  ? '[\n  {"category":"Khoa học","difficulty":1,"type":"regular","text":"Nước sôi ở bao nhiêu độ C?","answer":"100°C"}\n]'
                  : 'category,difficulty,type,text,answer,explanation\nKhoa học,1,regular,"Nước sôi ở bao nhiêu độ C?",100°C,Ở áp suất 1 atm'
              }
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="gold-action-btn px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                {busy ? 'Đang nhập...' : 'Nhập danh sách câu hỏi'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
