///////////////////////////////////////////////////////////
//                                                       //
//                   AUTH TYPES & DTOS                   //
//                                                       //
///////////////////////////////////////////////////////////

export interface TrustMetricsDto {
  level: number;
  levelName: string;
  badge: string;
  color: string;
  completedSalesCount: number;
  completedPurchaseCount: number;
  completedTransactionsCount: number;
  ratingAverage?: number | null;
  ratingCount: number;
  totalReviewCount: number;
  confirmedReportCount: number;
  hasLowRating?: boolean;
  hasWarning?: boolean;
  trustPoints?: number;
  rankName?: string;
  nextRankName?: string | null;
  nextRankThreshold?: number | null;
  pointsToNextRank?: number;
  hasVerifiedBadge?: boolean;
}

export interface UserDto {
  id: string;
  fullName: string;
  email: string;
  username?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  schoolName?: string | null;
  studentCode?: string | null;
  commonArea?: string | null;
  dormitory?: string | null;
  role: number;
  roleName: 'User' | 'Admin' | 'AiService' | 'Moderator' | string;
  isAdmin?: boolean;
  isModerator?: boolean;
  isStaff?: boolean;
  status: number;
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt?: string | null;
  sellerStatus?: number;
  sellerStatusName?: string;
  canSell?: boolean;
  banReason?: string | null;
  isBanned?: boolean;
  followersCount?: number;
  followingCount?: number;
  trust?: TrustMetricsDto | null;
  falseReportCount?: number;
  lastFalseReportWarnedAt?: string | null;
}

export function isStaffUser(
  user: Pick<UserDto, 'isAdmin' | 'isModerator' | 'isStaff' | 'role' | 'roleName'> | null | undefined
): boolean {
  if (!user) return false;
  return Boolean(
    user.isAdmin ||
      user.isModerator ||
      user.isStaff ||
      user.role === 1 ||
      user.role === 3 ||
      user.roleName === 'Admin' ||
      user.roleName === 'Moderator'
  );
}

export interface AuthResultDto {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  user: UserDto;
}

export interface LoginRequestDto {
  identifier: string; // Accepts email or username
  password: string;
  rememberMe?: boolean;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
}

export interface RegisterRequestDto {
  fullName: string;
  username: string; // Required
  email: string;
  password: string;
  confirmPassword: string;
  phoneNumber: string;
  schoolName?: string; // Optional
  studentCode?: string; // Optional
}

export interface RegisterResultDto {
  message: string;
  user: UserDto;
  verificationEmail: string;
}

export interface VerifyEmailRequestDto {
  email: string;
  code: string;
}

export interface SendVerificationCodeRequestDto {
  email: string;
}

export interface ResendVerificationCodeRequestDto {
  email: string;
}

export interface ForgotPasswordRequestDto {
  email: string;
}

export interface VerifyResetCodeRequestDto {
  email: string;
  code: string;
}

export interface ResetPasswordRequestDto {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}

export interface GoogleLoginRequestDto {
  idToken: string;
}

export interface ApiErrorResponse {
  success?: boolean;
  message?: string;
  code?: string;
  errors?: Array<string | { field?: string; message?: string }>;
}

export interface UpdateProfileRequestDto {
  fullName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  coverUrl?: string;
  bio?: string;
  schoolName?: string;
  studentCode?: string;
  commonArea?: string;
  dormitory?: string;
}

export interface ChangePasswordRequestDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SellerStatusDto {
  sellerStatus: number; // 0 = None, 1 = Pending, 2 = Approved, 3 = Rejected
  sellerStatusName: string;
  canSell: boolean;
  requestedAt?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
}

export interface SellerRequestDto {
  note?: string;
}
