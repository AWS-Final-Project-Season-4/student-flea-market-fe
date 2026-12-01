import {
  ALLOWED_IMAGE_TYPES,
  MAX_AVATAR_BYTES,
  uploadAvatar,
  uploadCover,
  validateImageFile,
  waitForImage,
} from '@/lib/media-api';
import type { TrustMetricsDto, UserDto } from '@/types/auth';

const MAX_RAW_CROP_SOURCE_BYTES = 20 * 1024 * 1024;

export function validateProfileSourceFile(file: File, language: 'vi' | 'en'): string | null {
  const isVi = language === 'vi';
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return isVi
      ? 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.'
      : 'Only JPG, PNG or WebP images are allowed.';
  }
  if (file.size > MAX_RAW_CROP_SOURCE_BYTES) {
    return isVi
      ? 'Ảnh gốc quá lớn (tối đa 20 MB).'
      : 'Source image is too large (max 20 MB).';
  }
  return null;
}

export async function uploadCroppedProfileImage(
  croppedFile: File,
  kind: 'avatar' | 'cover',
  language: 'vi' | 'en'
): Promise<UserDto> {
  const sizeErr = validateImageFile(croppedFile, MAX_AVATAR_BYTES);
  if (sizeErr) {
    throw new Error(
      language === 'vi'
        ? 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP tối đa 5 MB.'
        : sizeErr
    );
  }
  const updated = kind === 'avatar' ? await uploadAvatar(croppedFile) : await uploadCover(croppedFile);
  const targetUrl = kind === 'avatar' ? updated.avatarUrl : updated.coverUrl;
  if (targetUrl) {
    await waitForImage(targetUrl, 8, 1500);
  }
  return updated;
}

export interface NormalizedTrustRank {
  trustPoints: number;
  rankName: string;
  nextRankName: string | null;
  nextRankThreshold: number | null;
  pointsToNextRank: number;
  progressPercent: number;
  hasVerifiedBadge: boolean;
  hasWarning: boolean;
  completedSalesCount: number;
  ratingAverage: number | null;
  ratingCount: number;
  confirmedReportCount: number;
}

export const TRUST_MILESTONES = [
  {
    minPoints: 0,
    viTitle: 'Người bán mới',
    enTitle: 'New Seller',
    viDesc: 'Bắt đầu giao dịch an toàn tại ký túc xá và khuôn viên trường.',
    enDesc: 'Starting out on verified campus exchanges.',
    verified: false,
  },
  {
    minPoints: 30,
    viTitle: 'Người bán tin cậy',
    enTitle: 'Trusted Member',
    viDesc: 'Đã có lịch sử giao dịch thành công và đánh giá tích cực từ người mua.',
    enDesc: 'Proven track record of clean transactions.',
    verified: false,
  },
  {
    minPoints: 100,
    viTitle: 'Seller Uy tín',
    enTitle: 'Verified Seller',
    viDesc: 'Mở khóa Tích xanh Uy tín (yêu cầu đánh giá ≥ 4.0★ & không có vi phạm).',
    enDesc: 'Unlocks the Verified Blue Badge (requires ≥ 4.0★ & zero confirmed reports).',
    verified: true,
  },
  {
    minPoints: 250,
    viTitle: 'Đối tác Vàng',
    enTitle: 'Gold Partner',
    viDesc: 'Cấp tín nhiệm cao nhất, nổi bật độ tin cậy hàng đầu trên sàn.',
    enDesc: 'Highest campus reputation tier with Verified Blue Badge.',
    verified: true,
  },
] as const;

export function normalizeTrustRank(
  trust: TrustMetricsDto | null | undefined,
  language: 'vi' | 'en'
): NormalizedTrustRank {
  const sales = trust?.completedSalesCount ?? 0;
  const avg = trust?.ratingAverage ?? null;
  const ratingCount = trust?.ratingCount ?? 0;
  const reports = trust?.confirmedReportCount ?? 0;
  const hasWarning = Boolean(trust?.hasWarning || reports >= 1);

  const computedPoints =
    trust?.trustPoints !== undefined
      ? trust.trustPoints
      : Math.max(
          0,
          sales * 10 +
            (ratingCount > 0 && avg !== null ? Math.round(ratingCount * avg * 2) : 0) -
            reports * 50
        );

  const isVi = language === 'vi';

  if (hasWarning) {
    return {
      trustPoints: computedPoints,
      rankName: trust?.rankName || (isVi ? 'Cần cảnh giác' : 'Warning'),
      nextRankName: null,
      nextRankThreshold: null,
      pointsToNextRank: 0,
      progressPercent: 0,
      hasVerifiedBadge: false,
      hasWarning: true,
      completedSalesCount: sales,
      ratingAverage: avg,
      ratingCount,
      confirmedReportCount: reports,
    };
  }

  let rankName = trust?.rankName;
  let nextRankName = trust?.nextRankName ?? null;
  let nextRankThreshold = trust?.nextRankThreshold ?? null;
  let pointsToNextRank = trust?.pointsToNextRank ?? 0;
  let prevThreshold = 0;

  if (computedPoints >= 250) {
    rankName ||= isVi ? 'Đối tác Vàng' : 'Gold Partner';
    nextRankName = null;
    nextRankThreshold = null;
    pointsToNextRank = 0;
    prevThreshold = 250;
  } else if (computedPoints >= 100) {
    rankName ||= isVi ? 'Seller Uy tín' : 'Verified Seller';
    nextRankName ||= isVi ? 'Đối tác Vàng' : 'Gold Partner';
    nextRankThreshold ||= 250;
    pointsToNextRank = Math.max(0, nextRankThreshold - computedPoints);
    prevThreshold = 100;
  } else if (computedPoints >= 30) {
    rankName ||= isVi ? 'Người bán tin cậy' : 'Trusted Member';
    nextRankName ||= isVi ? 'Seller Uy tín' : 'Verified Seller';
    nextRankThreshold ||= 100;
    pointsToNextRank = Math.max(0, nextRankThreshold - computedPoints);
    prevThreshold = 30;
  } else {
    rankName ||= isVi ? 'Người bán mới' : 'New Seller';
    nextRankName ||= isVi ? 'Người bán tin cậy' : 'Trusted Member';
    nextRankThreshold ||= 30;
    pointsToNextRank = Math.max(0, nextRankThreshold - computedPoints);
    prevThreshold = 0;
  }

  const goodRating = avg === null || avg >= 4.0;
  const hasVerifiedBadge =
    trust?.hasVerifiedBadge !== undefined
      ? trust.hasVerifiedBadge
      : computedPoints >= 100 && goodRating && !hasWarning;

  const progressPercent =
    nextRankThreshold === null
      ? 100
      : Math.min(
          100,
          Math.max(
            4,
            Math.round(((computedPoints - prevThreshold) / Math.max(1, nextRankThreshold - prevThreshold)) * 100)
          )
        );

  return {
    trustPoints: computedPoints,
    rankName,
    nextRankName,
    nextRankThreshold,
    pointsToNextRank,
    progressPercent: computedPoints === 0 ? 0 : progressPercent,
    hasVerifiedBadge,
    hasWarning: false,
    completedSalesCount: sales,
    ratingAverage: avg,
    ratingCount,
    confirmedReportCount: reports,
  };
}

export function formatMemberSince(iso: string | null | undefined, language: 'vi' | 'en'): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatFullDate(iso: string | null | undefined, language: 'vi' | 'en'): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function translateProfileServerMessage(raw: string, language: 'vi' | 'en'): string {
  if (language === 'en') return raw;
  const lower = raw.toLowerCase();
  if (lower.includes('unable to connect to backend server')) {
    return 'Không thể kết nối máy chủ backend.';
  }
  if (lower.includes('full name cannot be blank')) {
    return 'Họ và tên không được để trống.';
  }
  if (lower.includes('full name must be at least 2 characters')) {
    return 'Họ và tên phải có ít nhất 2 ký tự.';
  }
  if (lower.includes('full name must not exceed 150 characters')) {
    return 'Họ và tên không được vượt quá 150 ký tự.';
  }
  if (lower.includes('invalid phone number format')) {
    return 'Số điện thoại không hợp lệ (gồm 9–15 chữ số, có thể bắt đầu bằng +).';
  }
  return raw;
}
