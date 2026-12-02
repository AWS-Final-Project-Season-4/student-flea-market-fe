///////////////////////////////////////////////////////////
//                                                       //
//               LANGUAGE STORE (ZUSTAND)                //
//                                                       //
///////////////////////////////////////////////////////////

import { create } from 'zustand';

export type Language = 'vi' | 'en';

export const DICTIONARY = {
  vi: {
    navbar: {
      slogan: 'Mua bán • Trao đổi • Kết nối sinh viên',
      emptyCartTitle: 'Chưa Có Sản Phẩm',
      emptyCartDesc: 'Giỏ hàng của bạn đang trống. Hãy bắt đầu mua sắm nào!',
      shopNow: 'Mua sắm ngay',
      searchPlaceholder: 'Tìm kiếm trên SFM',
      suggestions: 'Gợi ý:',
      adminPortal: 'Cổng Admin',
      login: 'Đăng nhập',
      register: 'Đăng ký',
      logout: 'Đăng xuất',
      signedInAs: 'Đăng nhập:',
      searchAria: 'Mở tìm kiếm',
      closeAria: 'Đóng tìm kiếm',
      cartAria: 'Giỏ hàng',
      langToggle: 'Đổi ngôn ngữ',
      notificationsAria: 'Thông báo',
      notificationsTitle: 'Thông báo',
      notificationsEmptyTitle: 'Chưa có thông báo mới',
      notificationsEmptyDesc: 'Cập nhật về đơn hàng, yêu cầu đổi đồ và hoạt động tài khoản sẽ hiển thị tại đây.',
      notificationsOrdersLink: 'Xem Đơn hàng & Đổi đồ',
      notificationsSettingsLink: 'Cài đặt thông báo',
      messagesLabel: 'Tin nhắn',
      popularSearches: [
        'Sách giáo trình',
        'Quạt mini để bàn',
        'Ấm siêu tốc',
        'Đèn bàn LED',
        'Tai nghe',
        'Bàn gấp KTX',
        'Nồi cơm điện mini',
        'Máy tính Casio',
      ],
    },
    hero: {
      badge: 'STUDENT FLEA MARKET',
      headlinePart1: 'Trao đổi đồ dùng sinh viên',
      headlinePart2: 'Tiết kiệm & An toàn',
      subtitle: 'Giáo trình, quạt điện, ấm đun, đồ dùng học tập giá hạt dẻ từ bạn bè cùng trường.',
      btnBrowse: 'Xem đồ đang bán',
      btnPost: 'Đăng đồ cần pass (Free)',
      trustBadge1: 'Gặp mặt trực tiếp - Giao dịch an toàn',
      trustBadge2: 'Khu vực KTX & Quanh trường',
    },
    categories: {
      all: 'Tất cả',
      books: 'Sách & Giáo trình',
      electronics: 'Đồ điện tử',
      'dorm-living': 'Đồ KTX & Đời sống',
      fashion: 'Thời trang',
      'beauty-health': 'Sắc đẹp & Sức khỏe',
      'sports-supplements': 'Thể thao & Thực phẩm bổ sung',
      'stationery-study': 'Dụng cụ học tập',
      'food-drinks': 'Đồ ăn & Thức uống',
      sach: 'Sách',
      'giao-duc-tai-lieu': 'Dụng cụ & Tài liệu học tập',
      'dung-cu-tai-lieu-hoc-tap': 'Dụng cụ & Tài liệu học tập',
      'thoi-trang': 'Thời trang',
      'do-gia-dung': 'Đồ gia dụng',
      'dien-tu': 'Điện tử',
      'the-thao-thuc-pham-bo-sung': 'Thể thao & Thực phẩm bổ sung',
      'sac-dep-suc-khoe': 'Sắc đẹp & Sức khỏe',
      'the-thao-suc-khoe': 'Thể thao & Sức khỏe',
      'phu-kien-xe': 'Phụ kiện xe',
      'xe-co-phu-kien': 'Phụ kiện xe',
      'nhac-cu': 'Nhạc cụ',
      khac: 'Khác',
    },
    home: {
      recentTitle: 'Đồ sinh viên mới đăng',
      searchResultsTitle: 'Kết quả tìm kiếm',
      itemsCount: 'món đồ',
      seeAll: 'Xem tất cả',
      searchingFor: 'Kết quả tìm kiếm cho:',
      matchingFound: 'món đồ phù hợp',
      clearFilter: 'Xóa bộ lọc',
      emptyTitle: 'Không tìm thấy món đồ phù hợp.',
      emptySubtitle: 'Hãy thử tìm bằng từ khóa hoặc danh mục khác nhé!',
      footerDesc: 'Nền tảng mua bán & trao đổi đồ dùng sinh viên.',
      termsOfService: 'Điều khoản sử dụng',
      privacyPolicy: 'Chính sách bảo mật',
      refundDispute: 'Hoàn tiền & Khiếu nại',
    },
    productCard: {
      contactBtn: 'Liên hệ / Trao đổi',
      conditionLabel: 'Tình trạng',
    },
    authRequired: {
      contactTitle: 'Đăng nhập để liên hệ',
      contactDesc: 'Vui lòng đăng nhập với tài khoản sinh viên để trao đổi và mua món đồ này.',
      postItemTitle: 'Đăng nhập để đăng đồ pass',
      postItemDesc: 'Vui lòng đăng nhập với tài khoản sinh viên để đăng bán đồ cũ miễn phí.',
      cartTitle: 'Đăng nhập để mua sắm',
      cartDesc: 'Vui lòng đăng nhập với tài khoản sinh viên để xem giỏ hàng và mua sắm món đồ bạn yêu thích.',
      chatTitle: 'Đăng nhập để nhắn tin',
      chatDesc: 'Vui lòng đăng nhập với tài khoản sinh viên để xem tin nhắn và trao đổi với người bán.',
    },
    authPrompt: {
      title: 'Xin chào!',
      desc: 'Bạn có muốn đăng nhập hoặc đăng ký để trải nghiệm mua sắm đồ sinh viên tốt nhất?',
    },
    sellerContact: {
      title: 'Liên hệ người bán & Trao đổi',
      subtitle: 'Thương lượng và hẹn gặp trực tiếp tại khuôn viên trường',
      verifiedStudent: 'Sinh viên đã xác thực',
      copy: 'Sao chép',
      copied: 'Đã sao chép',
    },
    register: {
      title: 'Tạo tài khoản',
      subtitle: 'Chào mừng bạn! Vui lòng điền thông tin để đăng ký tài khoản sinh viên.',
      fullName: 'Họ và tên',
      fullNamePlaceholder: 'Họ và tên (vd: Nguyễn Văn A)',
      username: 'Tên tài khoản',
      usernamePlaceholder: 'Tên tài khoản (vd: nguyenvana)',
      email: 'Email sinh viên hoặc cá nhân',
      emailPlaceholder: 'Địa chỉ email (vd: alex@gmail.com)',
      phoneNumber: 'Số điện thoại',
      phoneNumberPlaceholder: 'Số điện thoại (vd: +84 987 654 321)',
      password: 'Mật khẩu',
      passwordPlaceholder: 'Mật khẩu (tối thiểu 8 ký tự, hoa, thường, số, ký tự đặc biệt)',
      confirmPassword: 'Xác nhận mật khẩu',
      confirmPasswordPlaceholder: 'Nhập lại mật khẩu',
      campusToggle: 'Thông tin trường & KTX (Tùy chọn)',
      schoolName: 'Tên trường Đại học / Cao đẳng',
      schoolNamePlaceholder: 'Trường ĐH / CĐ (vd: Đại học FPT)',
      studentCode: 'Mã số sinh viên (MSSV)',
      studentCodePlaceholder: 'Mã SV (vd: SE123456)',
      btnSubmit: 'Đăng ký tài khoản',
      haveAccount: 'Đã có tài khoản?',
      loginNow: 'Đăng nhập ngay',
      otpTitle: 'Xác thực Email của bạn',
      otpSubtitle: 'Chúng tôi đã gửi mã xác thực 6 chữ số đến:',
      btnVerify: 'Xác thực & Kích hoạt tài khoản',
      resend: 'Gửi lại mã xác thực',
      resendIn: 'Gửi lại sau',
      successTitle: 'Tài khoản đã xác thực!',
      successSubtitle: 'Tài khoản Student Flea Market của bạn đã được kích hoạt. Đang chuyển đến đăng nhập...',
    },
    postItemModal: {
      title: 'Đăng đồ cần pass (Miễn phí)',
      subtitle: 'Chia sẻ đồ dùng, giáo trình giá hạt dẻ cho bạn bè trong trường',
      itemName: 'Tên món đồ',
      itemNamePlaceholder: 'Ví dụ: Quạt mini Senko, Giáo trình Giải tích 1...',
      category: 'Danh mục',
      price: 'Giá bán (VND)',
      freeGift: 'Tặng miễn phí (0đ)',
      condition: 'Tình trạng đồ',
      location: 'Khu vực giao dịch / KTX',
      locationPlaceholder: 'Ví dụ: KTX Khu A, KTX Khu B, Cổng trường...',
      description: 'Mô tả chi tiết',
      descPlaceholder: 'Mô tả tình trạng món đồ, phụ kiện kèm theo, thời gian rảnh...',
      submitBtn: 'Đăng tin ngay (Miễn phí)',
      successToast: 'Đã đăng món đồ thành công! Tin của bạn đã hiển thị trên chợ.',
    },
  },
  en: {
    navbar: {
      slogan: 'Buying & Selling • Exchanging • Connecting Students',
      emptyCartTitle: 'No Products Yet',
      emptyCartDesc: 'Your shopping cart is empty. Start shopping now!',
      shopNow: 'Shop Now',
      searchPlaceholder: 'Search on SFM',
      suggestions: 'Suggestions:',
      adminPortal: 'Admin Portal',
      login: 'Login',
      register: 'Register',
      logout: 'Logout',
      signedInAs: 'Signed in as:',
      searchAria: 'Open search',
      closeAria: 'Close search',
      cartAria: 'Shopping cart',
      langToggle: 'Change language',
      notificationsAria: 'Notifications',
      notificationsTitle: 'Notifications',
      notificationsEmptyTitle: 'No new notifications',
      notificationsEmptyDesc: 'Updates about your orders, trade requests, and account activity will appear here.',
      notificationsOrdersLink: 'View Orders & Trades',
      notificationsSettingsLink: 'Notification Settings',
      messagesLabel: 'Messages',
      popularSearches: [
        'Textbooks',
        'Desk fan',
        'Electric kettle',
        'Desk lamp',
        'Headphones',
        'Dorm table',
        'Mini rice cooker',
        'Casio calculator',
      ],
    },
    hero: {
      badge: 'STUDENT FLEA MARKET',
      headlinePart1: 'Campus Student Exchange',
      headlinePart2: 'Save More, Trade Safe',
      subtitle: 'Textbooks, desk fans, electric kettles, and study essentials at friendly student prices.',
      btnBrowse: 'Browse Listings',
      btnPost: 'Post an Item (Free)',
      trustBadge1: 'Face-to-face meetups - Safe deals',
      trustBadge2: 'Dormitory & Campus Area',
    },
    categories: {
      all: 'All',
      books: 'Books & Textbooks',
      electronics: 'Electronics',
      'dorm-living': 'Dorm & Living',
      fashion: 'Fashion',
      'beauty-health': 'Beauty & Health',
      'sports-supplements': 'Sports & Supplements',
      'stationery-study': 'Stationery & Study',
      'food-drinks': 'Food & Drinks',
      sach: 'Books',
      'giao-duc-tai-lieu': 'Study Tools & Materials',
      'dung-cu-tai-lieu-hoc-tap': 'Study Tools & Materials',
      'thoi-trang': 'Fashion',
      'do-gia-dung': 'Home & Dorm',
      'dien-tu': 'Electronics',
      'the-thao-thuc-pham-bo-sung': 'Sports & Supplements',
      'sac-dep-suc-khoe': 'Beauty & Health',
      'the-thao-suc-khoe': 'Sports & Health',
      'phu-kien-xe': 'Vehicle Accessories',
      'xe-co-phu-kien': 'Vehicle Accessories',
      'nhac-cu': 'Musical Instruments',
      khac: 'Other',
    },
    home: {
      recentTitle: 'Newly posted seller items',
      searchResultsTitle: 'Search results',
      itemsCount: 'items',
      seeAll: 'See all',
      searchingFor: 'Search results for:',
      matchingFound: 'matching items found',
      clearFilter: 'Clear filter',
      emptyTitle: 'No items matched your search criteria.',
      emptySubtitle: 'Try a different keyword or category!',
      footerDesc: 'A platform for students to exchange items.',
      termsOfService: 'Terms of Service',
      privacyPolicy: 'Privacy Policy',
      refundDispute: 'Refund & Dispute',
    },
    productCard: {
      contactBtn: 'Contact / Exchange',
      conditionLabel: 'Condition',
    },
    authRequired: {
      contactTitle: 'Login to contact seller',
      contactDesc: 'Please login with your student account to contact seller and exchange this item.',
      postItemTitle: 'Login to post an item',
      postItemDesc: 'Please login with your student account to post your pre-loved student gear for free.',
      cartTitle: 'Login to start shopping',
      cartDesc: 'Please login with your student account to access your cart and start shopping.',
      chatTitle: 'Login to open messages',
      chatDesc: 'Please login with your student account to read messages and chat with campus sellers.',
    },
    authPrompt: {
      title: 'Hi!',
      desc: 'Would you like to register or login to enjoy the best experience on Student Flea Market?',
    },
    sellerContact: {
      title: 'Contact Seller & Exchange',
      subtitle: 'Negotiate and arrange a direct meetup on campus',
      verifiedStudent: 'Verified Student',
      copy: 'Copy',
      copied: 'Copied',
    },
    register: {
      title: 'Create Account',
      subtitle: 'Welcome! Please fill in your details to create a student account.',
      fullName: 'Full Name',
      fullNamePlaceholder: 'Full Name (e.g. Alex Johnson)',
      username: 'Username',
      usernamePlaceholder: 'Username (e.g. alex_johnson)',
      email: 'Student or personal email',
      emailPlaceholder: 'Email Address (e.g. alex@gmail.com)',
      phoneNumber: 'Phone number',
      phoneNumberPlaceholder: 'Phone Number (e.g. +84 987 654 321)',
      password: 'Password',
      passwordPlaceholder: 'Password (min 8 chars, upper, lower, number, special)',
      confirmPassword: 'Confirm Password',
      confirmPasswordPlaceholder: 'Confirm Password',
      campusToggle: 'Campus details (Optional)',
      schoolName: 'University / College Name',
      schoolNamePlaceholder: 'University / School (e.g. FPT University)',
      studentCode: 'Student ID Code (MSSV)',
      studentCodePlaceholder: 'Student ID (e.g. SE123456)',
      btnSubmit: 'Create Account',
      haveAccount: 'Already have an account?',
      loginNow: 'Login now',
      otpTitle: 'Verify Your Email',
      otpSubtitle: 'We have sent a 6-digit verification code to:',
      btnVerify: 'Verify & Activate Account',
      resend: 'Resend verification code',
      resendIn: 'Resend in',
      successTitle: 'Account Verified!',
      successSubtitle: 'Your Student Flea Market account has been activated. Redirecting you to sign in...',
    },
    postItemModal: {
      title: 'Post an Item (Free Listing)',
      subtitle: 'Share pre-loved essentials & textbooks with campus peers',
      itemName: 'Item title',
      itemNamePlaceholder: 'E.g.: Senko desk fan, Calculus 1 textbook...',
      category: 'Category',
      price: 'Price (VND)',
      freeGift: 'Giveaway (0 VND)',
      condition: 'Condition',
      location: 'Pickup / Campus Area',
      locationPlaceholder: 'E.g.: Dorm Area A, Dorm Area B, Main Campus Gate...',
      description: 'Description',
      descPlaceholder: 'Describe item condition, included accessories, pickup time...',
      submitBtn: 'Publish Item (Free)',
      successToast: 'Item published successfully! Your listing is now live.',
    },
  },
} as const;

interface LanguageState {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  language: 'vi', // Default to Vietnamese

  setLanguage: (lang: Language) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('sfm_lang', lang);
        document.documentElement.lang = lang;
      } catch (e) {
        console.error(e);
      }
    }
    set({ language: lang });
  },

  toggleLanguage: () => {
    const nextLang: Language = get().language === 'vi' ? 'en' : 'vi';
    get().setLanguage(nextLang);
  },
}));

// Initialize language from localStorage on client
if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem('sfm_lang') as Language | null;
    if (saved === 'vi' || saved === 'en') {
      useLanguageStore.setState({ language: saved });
      document.documentElement.lang = saved;
    }
  } catch (e) {
    console.error(e);
  }
}
