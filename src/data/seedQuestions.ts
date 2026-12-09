import type { QuestionDifficulty, QuestionType } from '../types/game';

export interface SeedQuestion {
  text: string;
  answer: string;
  explanation: string;
  category: string;
  difficulty: QuestionDifficulty;
  points: 10 | 20 | 30;
  type: QuestionType;
}

export const QUESTION_CATEGORIES = [
  'Tin tức thời sự',
  'Lịch sử',
  'Địa lý',
  'Văn học',
  'Toán học',
  'Thời tiết',
  'Khoa học',
  'Máy tính',
  'Thuật ngữ chuyên ngành',
] as const;

export const SEED_QUESTIONS: SeedQuestion[] = [
  {
    text: 'Loại khí nào chiếm tỷ lệ lớn nhất (khoảng 78%) trong bầu khí quyển Trái Đất?',
    answer: 'Khí Nitơ (N₂)',
    explanation: 'Khí quyển Trái Đất gồm khoảng 78% Nitơ, 21% Oxy và 1% các khí khác như Argon, CO₂.',
    category: 'Khoa học',
    difficulty: 1,
    points: 10,
    type: 'regular',
  },
  {
    text: 'Tác phẩm "Truyện Kiều" của đại thi hào Nguyễn Du gồm tổng cộng bao nhiêu câu thơ lục bát?',
    answer: '3.254 câu thơ',
    explanation: 'Truyện Kiều được sáng tác bằng chữ Nôm theo thể lục bát, gồm đúng 3.254 câu.',
    category: 'Văn học',
    difficulty: 1,
    points: 10,
    type: 'regular',
  },
  {
    text: 'Trong hệ thống đo lường dữ liệu máy tính, 1 Byte bằng bao nhiêu Bit?',
    answer: '8 Bit',
    explanation: 'Một Byte tiêu chuẩn hiện đại gồm 8 Bit, biểu diễn được 256 giá trị khác nhau.',
    category: 'Máy tính',
    difficulty: 1,
    points: 10,
    type: 'regular',
  },
  {
    text: 'Dãy núi nào được mệnh danh là "nóc nhà Đông Dương" với đỉnh cao 3.147,3m?',
    answer: 'Dãy Hoàng Liên Sơn (đỉnh Fansipan)',
    explanation: 'Đỉnh Fansipan thuộc dãy Hoàng Liên Sơn tại Lào Cai - Lai Châu là ngọn núi cao nhất Việt Nam và Đông Dương.',
    category: 'Địa lý',
    difficulty: 1,
    points: 10,
    type: 'regular',
  },
  {
    text: 'Tổng các góc trong của một hình ngũ giác lồi bằng bao nhiêu độ?',
    answer: '540 độ',
    explanation: 'Áp dụng công thức (n - 2) × 180° với n = 5 ta có 3 × 180° = 540°.',
    category: 'Toán học',
    difficulty: 1,
    points: 10,
    type: 'regular',
  },
  {
    text: 'Hiện tượng khí hậu nào xảy ra khi nhiệt độ mặt nước biển vùng xích đạo phía Đông Thái Bình Dương nóng lên bất thường?',
    answer: 'El Niño',
    explanation: 'El Niño gây biến đổi dòng khí quyển toàn cầu, thường dẫn tới hạn hán ở Đông Nam Á và mưa lớn ở Nam Mỹ.',
    category: 'Thời tiết',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Triều đại nào ở Việt Nam đã tổ chức khoa thi Tiến sĩ đầu tiên tại Văn Miếu - Quốc Tử Giám vào năm 1075?',
    answer: 'Nhà Lý (dưới thời vua Lý Nhân Tông)',
    explanation: 'Khoa thi Minh Kinh bác học năm Ất Mão (1075) là kỳ thi nho học đầu tiên trong lịch sử Việt Nam, Lê Văn Thịnh đỗ đầu.',
    category: 'Lịch sử',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Trong kinh tế học, thuật ngữ "Lạm phát đình trệ" (Stagflation) mô tả sự kết hợp của hai yếu tố bất lợi nào?',
    answer: 'Lạm phát cao kết hợp tăng trưởng kinh tế trì trệ (và thất nghiệp cao)',
    explanation: 'Stagflation ghép từ Stagnation (đình trệ) và Inflation (lạm phát), là bài toán khó với chính sách tiền tệ.',
    category: 'Thuật ngữ chuyên ngành',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Thế vận hội Mùa hè Olympic 2028 sẽ được đăng cai tổ chức tại thành phố nào?',
    answer: 'Los Angeles (Hoa Kỳ)',
    explanation: 'Los Angeles trở thành thành phố thứ ba trên thế giới (sau London và Paris) đăng cai Olympic mùa hè 3 lần (1932, 1984, 2028).',
    category: 'Tin tức thời sự',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'TRICKY YES/NO: Đúng hay Sai — Trên sao Kim (Venus), một ngày tự quay quanh trục dài hơn một năm quay quanh Mặt Trời của chính nó?',
    answer: 'ĐÚNG (YES)',
    explanation: 'Sao Kim mất khoảng 243 ngày Trái Đất để tự quay một vòng, nhưng chỉ mất khoảng 225 ngày Trái Đất để quay quanh Mặt Trời!',
    category: 'Khoa học',
    difficulty: 3,
    points: 30,
    type: 'betting',
  },
  {
    text: 'Giao thức mạng nào dùng cổng mặc định 443 để mã hóa dữ liệu truyền tải trên trình duyệt web?',
    answer: 'HTTPS (HTTP over TLS/SSL)',
    explanation: 'HTTPS bảo vệ tính toàn vẹn và bảo mật giữa trình duyệt và máy chủ bằng chứng chỉ TLS.',
    category: 'Máy tính',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Số nguyên tố chẵn duy nhất trong tập hợp các số tự nhiên là số nào, và số nguyên tố nhỏ nhất có 3 chữ số là số nào?',
    answer: 'Số 2 và số 101',
    explanation: 'Mọi số chẵn lớn hơn 2 đều chia hết cho 2; 101 là số nguyên tố đầu tiên lớn hơn 100.',
    category: 'Toán học',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Eo biển nào ngăn cách châu Âu (Tây Ban Nha) và châu Phi (Ma-rốc), nối liền Đại Tây Dương với Địa Trung Hải?',
    answer: 'Eo biển Gibraltar',
    explanation: 'Ở điểm hẹp nhất, eo biển Gibraltar chỉ rộng khoảng 14,3 km.',
    category: 'Địa lý',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'Trong y học và sinh học, "CRISPR-Cas9" là thuật ngữ chỉ công nghệ đột phá nào?',
    answer: 'Công nghệ chỉnh sửa gen (cắt ghép DNA chính xác)',
    explanation: 'Jennifer Doudna và Emmanuelle Charpentier đã giành giải Nobel Hóa học năm 2020 nhờ phát triển công cụ chỉnh sửa gen CRISPR-Cas9.',
    category: 'Thuật ngữ chuyên ngành',
    difficulty: 3,
    points: 30,
    type: 'regular',
  },
  {
    text: 'TRICKY YES/NO: Đúng hay Sai — Đại học Oxford ở Anh đã bắt đầu giảng dạy trước khi Đế chế Aztec thành lập kinh đô Tenochtitlan?',
    answer: 'ĐÚNG (YES)',
    explanation: 'Hoạt động giảng dạy tại Oxford ghi nhận từ năm 1096, trong khi kinh đô Tenochtitlan của người Aztec được thành lập vào năm 1325!',
    category: 'Lịch sử',
    difficulty: 3,
    points: 30,
    type: 'betting',
  },
  {
    text: 'Thang đo tốc độ gió bão hiện đại gồm 5 cấp từ cấp 1 đến cấp 5 (dựa trên vận tốc gió duy trì) mang tên hai nhà khoa học nào?',
    answer: 'Thang bão Saffir-Simpson',
    explanation: 'Được kỹ sư Herbert Saffir và nhà khí tượng học Robert Simpson xây dựng để đánh giá mức độ tàn phá của bão.',
    category: 'Thời tiết',
    difficulty: 3,
    points: 30,
    type: 'regular',
  },
  {
    text: 'Ai là nhà văn Việt Nam đầu tiên nhận giải thưởng văn học ASEAN với tiểu thuyết nổi tiếng về đề tài hậu chiến "Nỗi buồn chiến tranh"?',
    answer: 'Nhà văn Bảo Ninh',
    explanation: 'Bảo Ninh (tên thật Hoàng Ấu Phương) nổi tiếng với "Nỗi buồn chiến tranh" (1990), dịch ra hàng chục ngôn ngữ và nhận giải thưởng Văn học châu Á/ASEAN.',
    category: 'Văn học',
    difficulty: 3,
    points: 30,
    type: 'regular',
  },
  {
    text: 'Sứ mệnh thám hiểm không gian nào của NASA đặt mục tiêu đưa con người quay trở lại bề mặt Mặt Trăng trong thập niên 2020?',
    answer: 'Chương trình Artemis',
    explanation: 'Artemis là chị em song sinh của Apollo trong thần thoại Hy Lạp, kế thừa sứ mệnh Apollo chinh phục Mặt Trăng.',
    category: 'Tin tức thời sự',
    difficulty: 2,
    points: 20,
    type: 'regular',
  },
  {
    text: 'TRICKY YES/NO: Đúng hay Sai — Trong ngôn ngữ lập trình JavaScript, biểu thức `typeof null` trả về chuỗi `"null"`?',
    answer: 'SAI (NO) — Trả về "object"',
    explanation: 'Đây là một lỗi lịch sử nổi tiếng từ phiên bản đầu tiên của JavaScript năm 1995 vẫn được giữ lại để đảm bảo tương thích ngược!',
    category: 'Máy tính',
    difficulty: 3,
    points: 30,
    type: 'betting',
  },
  {
    text: 'TRICKY YES/NO: Đúng hay Sai — Thành phố Istanbul của Thổ Nhĩ Kỳ là thành phố duy nhất trên thế giới nằm trải dài trên cả hai châu lục Á và Âu?',
    answer: 'SAI (NO)',
    explanation: 'Ngoài Istanbul, còn có các thành phố khác nằm vắt qua hai châu lục như Atyrau (Kazakhstan), Magnitogorsk và Orenburg (Nga), hay Suez (Ai Cập)!',
    category: 'Địa lý',
    difficulty: 3,
    points: 30,
    type: 'betting',
  },
];

export function parseImportedQuestions(raw: string, format: 'json' | 'csv'): SeedQuestion[] {
  const results: SeedQuestion[] = [];
  if (format === 'json') {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error('File JSON phải là một mảng danh sách câu hỏi.');
    }
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const text = String(obj.text ?? obj.question ?? '').trim();
      const answer = String(obj.answer ?? '').trim();
      if (!text || !answer) continue;
      const diffNum = Number(obj.difficulty ?? 1);
      const difficulty: QuestionDifficulty = diffNum === 3 ? 3 : diffNum === 2 ? 2 : 1;
      const points: 10 | 20 | 30 = difficulty === 3 ? 30 : difficulty === 2 ? 20 : 10;
      const type: QuestionType = String(obj.type ?? 'regular').toLowerCase() === 'betting' ? 'betting' : 'regular';
      results.push({
        text: text.slice(0, 1000),
        answer: answer.slice(0, 300),
        explanation: String(obj.explanation ?? '').trim().slice(0, 500),
        category: String(obj.category ?? 'Khoa học').trim().slice(0, 60) || 'Khoa học',
        difficulty,
        points,
        type,
      });
    }
    return results;
  }

  // CSV format: category,difficulty,type,text,answer,explanation
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  for (let i = 0; i < lines.length; i++) {
    const row = splitCsvLine(lines[i]);
    if (i === 0 && row[0]?.toLowerCase().includes('category')) continue;
    if (row.length < 5) continue;
    const category = (row[0] || 'Khoa học').trim().slice(0, 60);
    const diffNum = Number(row[1] || 1);
    const difficulty: QuestionDifficulty = diffNum === 3 ? 3 : diffNum === 2 ? 2 : 1;
    const points: 10 | 20 | 30 = difficulty === 3 ? 30 : difficulty === 2 ? 20 : 10;
    const type: QuestionType = (row[2] || 'regular').trim().toLowerCase() === 'betting' ? 'betting' : 'regular';
    const text = (row[3] || '').trim().slice(0, 1000);
    const answer = (row[4] || '').trim().slice(0, 300);
    const explanation = (row[5] || '').trim().slice(0, 500);
    if (!text || !answer) continue;
    results.push({ category, difficulty, points, type, text, answer, explanation });
  }
  return results;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}
