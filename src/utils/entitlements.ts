import type {
  AccessFeature,
  AccessLimit,
  LockedFeature,
  SubscriptionAccess,
} from "../types/subscription";

/** منطق خالصِ دسترسی بر پایهٔ پاسخ GET /landing/subscription/access/ (بدون React؛ قابل تست) */

export const canUsePanel = (access?: SubscriptionAccess | null): boolean => {
  if (!access) return false;
  if (typeof access.can_use_panel === "boolean") return access.can_use_panel;
  return access.status === "trial" || access.status === "paid";
};

export interface FeatureIndex {
  allowedKeys: Set<string>;
  featureMap: Map<string, AccessFeature>;
  features: AccessFeature[];
  lockedFeatures: LockedFeature[];
  permissions: string[];
  limits: Record<string, AccessLimit>;
}

export const buildFeatureIndex = (
  access?: SubscriptionAccess | null,
): FeatureIndex => {
  const features: AccessFeature[] = access?.features ?? [];
  const featureMap = new Map<string, AccessFeature>();
  const allowedKeys = new Set<string>();
  for (const item of features) {
    const key = item?.key?.trim().toLowerCase();
    if (!key) continue;
    featureMap.set(key, item);
    allowedKeys.add(key);
  }
  return {
    allowedKeys,
    featureMap,
    features,
    lockedFeatures: access?.locked_features ?? [],
    permissions: access?.permissions ?? [],
    limits: access?.limits ?? {},
  };
};

/**
 * منو/بخش باز است اگر اشتراک معتبر باشد و ویژگی صراحتاً «قفل» نباشد.
 * کلیدی که هیچ ویژگی‌ای در سرور برایش تعریف نشده (نه فعال نه قفل) توسط پلن محدود نمی‌شود؛
 * دسترسی واقعی را همیشه بک‌اند (ACL + اشتراک) اعمال می‌کند. این از قفل‌شدن بی‌دلیل منو
 * در اثر ناهماهنگی کلیدها جلوگیری می‌کند.
 */
export const hasFeatureKey = (
  index: FeatureIndex,
  panelOk: boolean,
  key?: string | null,
): boolean => {
  if (!key) return panelOk;
  if (!panelOk) return false;
  const k = key.toLowerCase();
  if (index.allowedKeys.has(k)) return true;
  return !isLockedKey(index, k);
};

export const hasPermissionCode = (
  index: FeatureIndex,
  panelOk: boolean,
  code?: string | null,
): boolean => {
  if (!code) return panelOk;
  if (!panelOk) return false;
  return index.permissions.includes(code);
};

export const isLockedKey = (index: FeatureIndex, key?: string | null) =>
  !!key &&
  index.lockedFeatures.some((f) => f.key.toLowerCase() === key.toLowerCase());

export const limitReached = (limit?: AccessLimit | null): boolean =>
  !!limit && limit.limit !== null && limit.used >= limit.limit;

/** متن قفل: مالک «ارتقا» می‌بیند؛ کارمند فقط پیام «با مدیر سالن هماهنگ کنید» (بدون دکمهٔ ارتقا). */
export const lockedNotice = (
  access: SubscriptionAccess | null | undefined,
  featureTitle?: string,
) => {
  const employee = access?.role === "employee";
  const expired = !canUsePanel(access);
  const name = featureTitle ? `«${featureTitle}»` : "این قابلیت";
  if (expired) {
    return {
      title: access?.state === "canceled" ? "اشتراک لغو شده است" : "اشتراک منقضی شده است",
      description: employee
        ? "اشتراک سالن فعال نیست. با مدیر سالن هماهنگ کنید."
        : "برای ادامه استفاده از پنل، یک پلن فعال تهیه کنید.",
      showUpgrade: !employee,
    };
  }
  return {
    title: `${name} در پلن فعلی فعال نیست`,
    description: employee
      ? "این قابلیت در پلن سالن شما فعال نیست. با مدیر سالن هماهنگ کنید."
      : "برای استفاده از این بخش، پلن مناسب را انتخاب کنید.",
    showUpgrade: !employee,
  };
};

export type GateKind = "loading" | "allow" | "expired" | "locked" | "missing";

/**
 * تصمیم Route Guard (خالص و قابل تست). redirect فقط برای مالک است؛
 * کارمند به /plans (صفحهٔ مخصوص مالک) هدایت نمی‌شود و پیام قفل می‌بیند.
 */
export const gateDecision = (args: {
  isLoading: boolean;
  panelOk: boolean;
  status: string | null;
  key: string | null | undefined;
  isLocked: boolean;
  hasFeature: boolean;
  redirectOnLocked?: boolean;
  role?: string | null;
}): { kind: GateKind; redirect: boolean } => {
  const redirectAllowed = !!args.redirectOnLocked && args.role !== "employee";
  if (args.isLoading) return { kind: "loading", redirect: false };
  if (!args.panelOk || args.status === "blocked")
    return { kind: "expired", redirect: redirectAllowed };
  if (args.key === null || args.key === undefined)
    return { kind: "allow", redirect: false };
  if (args.isLocked) return { kind: "locked", redirect: redirectAllowed };
  if (!args.hasFeature) return { kind: "missing", redirect: redirectAllowed };
  return { kind: "allow", redirect: false };
};
