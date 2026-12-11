export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string;
  isIOS: boolean;
  isAndroid: boolean;
}

export function detectInAppBrowser(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return { isInApp: false, appName: '', isIOS: false, isAndroid: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  if (/Zalo/i.test(ua)) {
    return { isInApp: true, appName: 'Zalo', isIOS, isAndroid };
  }
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) {
    return { isInApp: true, appName: /Messenger/i.test(ua) ? 'Messenger' : 'Facebook', isIOS, isAndroid };
  }
  if (/Instagram/i.test(ua)) {
    return { isInApp: true, appName: 'Instagram', isIOS, isAndroid };
  }
  if (/BytedanceWebview|TikTok|musical_ly/i.test(ua)) {
    return { isInApp: true, appName: 'TikTok', isIOS, isAndroid };
  }
  if (/Line\//i.test(ua)) {
    return { isInApp: true, appName: 'LINE', isIOS, isAndroid };
  }
  if (/MicroMessenger/i.test(ua)) {
    return { isInApp: true, appName: 'WeChat', isIOS, isAndroid };
  }
  // Generic Android WebView (wv) or iOS UIWebView/WKWebView lacking Safari token
  const isAndroidWebView = isAndroid && /; wv\)/i.test(ua);
  const isIOSWebView =
    isIOS && /AppleWebKit/i.test(ua) && !/Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
  if (isAndroidWebView || isIOSWebView) {
    return { isInApp: true, appName: 'trình duyệt nhúng', isIOS, isAndroid };
  }

  return { isInApp: false, appName: '', isIOS, isAndroid };
}

export function mapAuthErrorToVietnamese(err: unknown): {
  title: string;
  message: string;
  suggestExternalBrowser: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      title: 'Bạn đã đóng cửa sổ đăng nhập',
      message: 'Hãy bấm đăng nhập lại nếu bạn muốn kết nối tài khoản Google.',
      suggestExternalBrowser: false,
    };
  }

  if (
    code === 'auth/missing-initial-state' ||
    rawMessage.toLowerCase().includes('missing initial state') ||
    rawMessage.toLowerCase().includes('sessionstorage')
  ) {
    return {
      title: 'Trình duyệt đang chặn phiên đăng nhập Google',
      message:
        'Trình duyệt hiện tại (Zalo/Messenger hoặc chế độ ẩn danh/chặn cookie) không lưu được phiên đăng nhập Google. Hãy mở trang bằng Safari hoặc Chrome để đăng nhập bình thường, hoặc chọn Chơi nhanh (Guest).',
      suggestExternalBrowser: true,
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      title: 'Trình duyệt đã chặn cửa sổ bật lên (Popup)',
      message:
        'Hãy cho phép mở cửa sổ bật lên cho trang web này hoặc mở bằng Safari / Chrome để đăng nhập Google.',
      suggestExternalBrowser: true,
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      title: 'Tên miền chưa được cấp phép trên Firebase',
      message:
        'Quản trị viên cần thêm tên miền trang web này vào Firebase Console → Authentication → Settings → Authorized domains.',
      suggestExternalBrowser: false,
    };
  }

  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      title: 'Trình duyệt không hỗ trợ đăng nhập Google trực tiếp',
      message:
        'Hãy mở liên kết này bằng trình duyệt Safari hoặc Chrome (không dùng trình duyệt tích hợp trong ứng dụng nhắn tin) hoặc chọn Chơi nhanh.',
      suggestExternalBrowser: true,
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      title: 'Lỗi kết nối mạng khi đăng nhập',
      message: 'Vui lòng kiểm tra kết nối Wi-Fi / 4G và thử lại.',
      suggestExternalBrowser: false,
    };
  }

  return {
    title: 'Không thể đăng nhập Google lúc này',
    message:
      rawMessage ||
      'Đã xảy ra sự cố khi kết nối Google. Bạn có thể mở bằng Safari/Chrome hoặc chọn Chơi nhanh (Guest) để vào phòng ngay.',
    suggestExternalBrowser: true,
  };
}
