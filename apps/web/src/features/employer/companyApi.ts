const companyVerificationStatuses = [
  "PENDING",
  "VERIFIED",
  "REJECTED",
] as const;

type CompanyVerificationStatus = (typeof companyVerificationStatuses)[number];

type CompanySocialLinks = {
  linkedin?: string;
  github?: string;
  facebook?: string;
};

const COMPANY_SIZE_OPTIONS = [
  { value: "1-10", label: "1–10 employees (Startup)" },
  { value: "11-50", label: "11–50 employees (Small)" },
  { value: "51-200", label: "51–200 employees (Growing)" },
  { value: "201-500", label: "201–500 employees (Mid-size)" },
  { value: "501-1000", label: "501–1,000 employees (Large)" },
  { value: "1000+", label: "1,000+ employees (Enterprise)" },
] as const;

const INDUSTRY_SUGGESTIONS = [
  "Information Technology & Software",
  "Artificial Intelligence & Data",
  "Fintech & Banking",
  "E-commerce & Retail",
  "EdTech & Education",
  "Healthcare & Biotech",
  "Gaming & Digital Media",
  "Telecommunications",
  "Consulting & Enterprise Services",
  "Logistics & Supply Chain",
] as const;

const BENEFIT_SUGGESTIONS = [
  "13th-month salary & performance bonus",
  "Hybrid / flexible working hours",
  "MacBook / modern workstation provided",
  "Premium health insurance & annual checkup",
  "Mentorship program for interns & freshers",
  "Learning & certification budget",
  "Team building & annual company trip",
  "Free snacks, coffee & lunch allowance",
] as const;

const TECH_STACK_SUGGESTIONS = [
  "TypeScript",
  "React",
  "Node.js",
  "NestJS",
  "Python",
  "FastAPI",
  "Java",
  "Spring Boot",
  "Go",
  "PostgreSQL",
  "Docker",
  "Kubernetes",
  "AWS",
] as const;

type CompanyApiProfile = {
  id: string;
  name: string;
  tagline?: string | null;
  description: string | null;
  website: string | null;
  location: string | null;
  address?: string | null;
  industry?: string | null;
  companySize?: string | null;
  foundedYear?: number | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  benefits?: string[];
  techStack?: string[];
  socialLinks?: CompanySocialLinks;
  logoUrl?: string | null;
  coverUrl?: string | null;
  taxCode: string | null;
  verificationStatus: CompanyVerificationStatus;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type CreateCompanyRequest = {
  name: string;
  tagline?: string;
  description?: string;
  website?: string;
  location?: string;
  address?: string;
  industry?: string;
  companySize?: string;
  foundedYear?: number;
  contactEmail?: string;
  contactPhone?: string;
  benefits?: string[];
  techStack?: string[];
  socialLinks?: CompanySocialLinks;
  taxCode?: string;
};

type UpdateCompanyRequest = {
  name?: string;
  tagline?: string | null;
  description?: string | null;
  website?: string | null;
  location?: string | null;
  address?: string | null;
  industry?: string | null;
  companySize?: string | null;
  foundedYear?: number | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  benefits?: string[] | null;
  techStack?: string[] | null;
  socialLinks?: CompanySocialLinks | null;
  taxCode?: string | null;
};

type CompanyProfileFormValues = {
  name: string;
  description: string;
  website: string;
  location: string;
  taxCode: string;
  tagline?: string;
  address?: string;
  industry?: string;
  companySize?: string;
  foundedYear?: string;
  contactEmail?: string;
  contactPhone?: string;
  benefits?: string[];
  techStack?: string[];
  linkedin?: string;
  github?: string;
  facebook?: string;
};

type CompanyProfileField = keyof CompanyProfileFormValues;
type CompanyProfileFieldErrors = Partial<Record<CompanyProfileField, string>>;

type CompanyApiFailurePresentation = {
  message: string;
  fieldErrors: CompanyProfileFieldErrors;
};

type CompanyApiFailure = {
  status: number;
  code?: string;
  message: string;
  details: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeCompanyApiFailure(
  status: number,
  payload: unknown,
): CompanyApiFailure {
  const body = isRecord(payload) ? payload : {};
  const rawMessage = body.message;
  const details = Array.isArray(rawMessage)
    ? rawMessage.filter((item): item is string => typeof item === "string")
    : [];
  const message =
    typeof rawMessage === "string"
      ? rawMessage
      : details.length > 0
        ? details.join(" ")
        : "Company request failed.";

  return {
    status,
    ...(typeof body.code === "string" ? { code: body.code } : {}),
    message,
    details,
  };
}

function getCompanyVerificationLabel(
  status: CompanyVerificationStatus,
): string {
  switch (status) {
    case "PENDING":
      return "Pending verification";
    case "VERIFIED":
      return "Verified";
    case "REJECTED":
      return "Rejected";
  }
}

function getCompanyVerificationDescription(
  status: CompanyVerificationStatus,
): string {
  switch (status) {
    case "PENDING":
      return "Your company profile is waiting for administrator review.";
    case "VERIFIED":
      return "Your company profile has been verified.";
    case "REJECTED":
      return "Review the company details and update them if needed. This page does not provide a rejection reason or let you change the verification status. The status after an update is determined by the API response.";
  }
}

function sameStringArray(a?: string[], b?: string[]): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) return false;
  return left.every((item, idx) => item === right[idx]);
}

function hasCompanyProfileChanges(
  current: CompanyProfileFormValues,
  initial: CompanyProfileFormValues,
): boolean {
  const keys = new Set<keyof CompanyProfileFormValues>([
    ...(Object.keys(current) as (keyof CompanyProfileFormValues)[]),
    ...(Object.keys(initial) as (keyof CompanyProfileFormValues)[]),
  ]);
  for (const field of keys) {
    if (field === "benefits" || field === "techStack") {
      if (!sameStringArray(current[field], initial[field])) return true;
      continue;
    }
    if ((current[field] ?? "") !== (initial[field] ?? "")) return true;
  }
  return false;
}

function createCompanySaveGuard() {
  let saving = false;
  return {
    tryStart() {
      if (saving) return false;
      saving = true;
      return true;
    },
    finish() {
      saving = false;
    },
  };
}

function cleanSocialPayload(
  values: CompanyProfileFormValues,
): CompanySocialLinks {
  const links: CompanySocialLinks = {};
  const linkedin = values.linkedin?.trim() ?? "";
  const github = values.github?.trim() ?? "";
  const facebook = values.facebook?.trim() ?? "";
  if (linkedin) links.linkedin = linkedin;
  if (github) links.github = github;
  if (facebook) links.facebook = facebook;
  return links;
}

function toCompanyProfileRequest(
  mode: "create" | "update",
  values: CompanyProfileFormValues,
): CreateCompanyRequest | UpdateCompanyRequest {
  const name = values.name.trim();
  const optionalValues = {
    description: values.description.trim(),
    website: values.website.trim(),
    location: values.location.trim(),
    taxCode: values.taxCode.trim(),
    tagline: values.tagline?.trim() ?? "",
    address: values.address?.trim() ?? "",
    industry: values.industry?.trim() ?? "",
    companySize: values.companySize?.trim() ?? "",
    foundedYearRaw: values.foundedYear?.trim() ?? "",
    contactEmail: values.contactEmail?.trim() ?? "",
    contactPhone: values.contactPhone?.trim() ?? "",
  };

  const parsedYear =
    optionalValues.foundedYearRaw && /^\d{4}$/.test(optionalValues.foundedYearRaw)
      ? Number(optionalValues.foundedYearRaw)
      : undefined;

  const hasExtendedFields =
    "tagline" in values ||
    "address" in values ||
    "industry" in values ||
    "companySize" in values ||
    "foundedYear" in values ||
    "contactEmail" in values ||
    "contactPhone" in values ||
    "benefits" in values ||
    "techStack" in values ||
    "linkedin" in values ||
    "github" in values ||
    "facebook" in values;

  const cleanedBenefits = (values.benefits ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  const cleanedTechStack = (values.techStack ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  const cleanedSocials = cleanSocialPayload(values);

  if (mode === "create") {
    return {
      name,
      ...(optionalValues.description
        ? { description: optionalValues.description }
        : {}),
      ...(optionalValues.website ? { website: optionalValues.website } : {}),
      ...(optionalValues.location ? { location: optionalValues.location } : {}),
      ...(optionalValues.taxCode ? { taxCode: optionalValues.taxCode } : {}),
      ...(optionalValues.tagline ? { tagline: optionalValues.tagline } : {}),
      ...(optionalValues.address ? { address: optionalValues.address } : {}),
      ...(optionalValues.industry ? { industry: optionalValues.industry } : {}),
      ...(optionalValues.companySize
        ? { companySize: optionalValues.companySize }
        : {}),
      ...(parsedYear !== undefined ? { foundedYear: parsedYear } : {}),
      ...(optionalValues.contactEmail
        ? { contactEmail: optionalValues.contactEmail }
        : {}),
      ...(optionalValues.contactPhone
        ? { contactPhone: optionalValues.contactPhone }
        : {}),
      ...(cleanedBenefits.length > 0 ? { benefits: cleanedBenefits } : {}),
      ...(cleanedTechStack.length > 0 ? { techStack: cleanedTechStack } : {}),
      ...(Object.keys(cleanedSocials).length > 0
        ? { socialLinks: cleanedSocials }
        : {}),
    };
  }

  return {
    ...(name ? { name } : {}),
    description: optionalValues.description || null,
    website: optionalValues.website || null,
    location: optionalValues.location || null,
    taxCode: optionalValues.taxCode || null,
    ...(hasExtendedFields
      ? {
          tagline: optionalValues.tagline || null,
          address: optionalValues.address || null,
          industry: optionalValues.industry || null,
          companySize: optionalValues.companySize || null,
          foundedYear: parsedYear ?? null,
          contactEmail: optionalValues.contactEmail || null,
          contactPhone: optionalValues.contactPhone || null,
          benefits: cleanedBenefits,
          techStack: cleanedTechStack,
          socialLinks: cleanedSocials,
        }
      : {}),
  };
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateCompanyProfileForm(
  mode: "create" | "update",
  values: CompanyProfileFormValues,
): CompanyProfileFieldErrors {
  const errors: CompanyProfileFieldErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();
  const website = values.website.trim();
  const location = values.location.trim();
  const taxCode = values.taxCode.trim();
  const tagline = values.tagline?.trim() ?? "";
  const address = values.address?.trim() ?? "";
  const industry = values.industry?.trim() ?? "";
  const companySize = values.companySize?.trim() ?? "";
  const foundedYear = values.foundedYear?.trim() ?? "";
  const contactEmail = values.contactEmail?.trim() ?? "";
  const contactPhone = values.contactPhone?.trim() ?? "";
  const linkedin = values.linkedin?.trim() ?? "";
  const github = values.github?.trim() ?? "";
  const facebook = values.facebook?.trim() ?? "";

  if (mode === "create" && !name) {
    errors.name = "Tên doanh nghiệp là bắt buộc khi tạo hồ sơ.";
  } else if (name && (name.length < 2 || name.length > 255)) {
    errors.name = "Tên doanh nghiệp phải có từ 2 đến 255 ký tự.";
  }
  if (tagline.length > 180) {
    errors.tagline = "Khẩu hiệu / giới thiệu ngắn tối đa 180 ký tự.";
  }
  if (description.length > 5000) {
    errors.description = "Mô tả không được vượt quá 5000 ký tự.";
  }
  if (website.length > 255) {
    errors.website = "Website không được vượt quá 255 ký tự.";
  }
  if (location.length > 255) {
    errors.location = "Địa điểm không được vượt quá 255 ký tự.";
  }
  if (address.length > 400) {
    errors.address = "Địa chỉ trụ sở tối đa 400 ký tự.";
  }
  if (industry.length > 120) {
    errors.industry = "Ngành nghề tối đa 120 ký tự.";
  }
  if (companySize.length > 50) {
    errors.companySize = "Quy mô công ty tối đa 50 ký tự.";
  }
  if (foundedYear) {
    const num = Number(foundedYear);
    const maxYear = new Date().getFullYear() + 1;
    if (!/^\d{4}$/.test(foundedYear) || num < 1800 || num > maxYear) {
      errors.foundedYear = `Năm thành lập phải gồm 4 chữ số (1800–${maxYear}).`;
    }
  }
  if (contactEmail) {
    if (
      contactEmail.length > 255 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)
    ) {
      errors.contactEmail = "Email liên hệ tuyển dụng chưa đúng định dạng.";
    }
  }
  if (contactPhone.length > 40) {
    errors.contactPhone = "Số điện thoại tối đa 40 ký tự.";
  }
  if (linkedin && (!isSafeHttpUrl(linkedin) || linkedin.length > 300)) {
    errors.linkedin = "Liên kết LinkedIn phải bắt đầu bằng https:// hoặc http://.";
  }
  if (github && (!isSafeHttpUrl(github) || github.length > 300)) {
    errors.github = "Liên kết GitHub phải bắt đầu bằng https:// hoặc http://.";
  }
  if (facebook && (!isSafeHttpUrl(facebook) || facebook.length > 300)) {
    errors.facebook = "Liên kết Facebook phải bắt đầu bằng https:// hoặc http://.";
  }
  if (taxCode && (taxCode.length < 6 || taxCode.length > 50)) {
    errors.taxCode = "Mã số thuế phải có từ 6 đến 50 ký tự nếu được cung cấp.";
  }

  return errors;
}

function getCompanyApiFailurePresentation(
  failure: CompanyApiFailure,
): CompanyApiFailurePresentation {
  const fieldErrors: CompanyProfileFieldErrors = {};
  for (const detail of failure.details) {
    const normalized = detail.toLowerCase();
    if (normalized.includes("name ") || normalized.startsWith("name")) {
      fieldErrors.name =
        "Tên doanh nghiệp chưa hợp lệ. Hãy kiểm tra độ dài từ 2 đến 255 ký tự.";
    } else if (normalized.includes("tagline")) {
      fieldErrors.tagline = "Khẩu hiệu ngắn tối đa 180 ký tự.";
    } else if (normalized.includes("description")) {
      fieldErrors.description = "Mô tả chưa hợp lệ hoặc vượt quá 5000 ký tự.";
    } else if (normalized.includes("website")) {
      fieldErrors.website = "Website chưa hợp lệ hoặc vượt quá 255 ký tự.";
    } else if (normalized.includes("location")) {
      fieldErrors.location = "Địa điểm chưa hợp lệ hoặc vượt quá 255 ký tự.";
    } else if (normalized.includes("address")) {
      fieldErrors.address = "Địa chỉ trụ sở vượt quá 400 ký tự.";
    } else if (normalized.includes("industry")) {
      fieldErrors.industry = "Ngành nghề vượt quá 120 ký tự.";
    } else if (normalized.includes("companysize")) {
      fieldErrors.companySize = "Quy mô công ty vượt quá 50 ký tự.";
    } else if (normalized.includes("foundedyear")) {
      fieldErrors.foundedYear = "Năm thành lập không hợp lệ.";
    } else if (normalized.includes("contactemail")) {
      fieldErrors.contactEmail = "Email liên hệ tuyển dụng không hợp lệ.";
    } else if (normalized.includes("contactphone")) {
      fieldErrors.contactPhone = "Số điện thoại liên hệ vượt quá 40 ký tự.";
    } else if (normalized.includes("linkedin")) {
      fieldErrors.linkedin = "Liên kết LinkedIn phải là URL hợp lệ (https://...).";
    } else if (normalized.includes("github")) {
      fieldErrors.github = "Liên kết GitHub phải là URL hợp lệ (https://...).";
    } else if (normalized.includes("facebook")) {
      fieldErrors.facebook = "Liên kết Facebook phải là URL hợp lệ (https://...).";
    } else if (
      normalized.includes("taxcode") ||
      normalized.includes("tax code")
    ) {
      fieldErrors.taxCode =
        "Mã số thuế phải có từ 6 đến 50 ký tự nếu được cung cấp.";
    }
  }

  if (failure.status === 0) {
    return {
      message:
        "Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.",
      fieldErrors,
    };
  }
  if (failure.status === 401) {
    return {
      message:
        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
      fieldErrors,
    };
  }
  if (failure.status === 403) {
    return {
      message:
        "Tài khoản hiện tại không có quyền quản lý hồ sơ doanh nghiệp này.",
      fieldErrors,
    };
  }
  if (failure.status === 404) {
    if (failure.code === "EMPLOYER_PROFILE_NOT_FOUND") {
      return {
        message: "Tài khoản Employer chưa có hồ sơ nhà tuyển dụng liên kết.",
        fieldErrors,
      };
    }
    if (failure.code === "COMPANY_NOT_FOUND") {
      return {
        message: "Không tìm thấy hồ sơ doanh nghiệp liên kết với tài khoản.",
        fieldErrors,
      };
    }
    return {
      message: "Không tìm thấy tài nguyên doanh nghiệp được yêu cầu.",
      fieldErrors,
    };
  }
  if (failure.status === 409) {
    const conflictMessages: Record<string, string> = {
      COMPANY_ALREADY_EXISTS: "Tài khoản đã có hồ sơ doanh nghiệp liên kết.",
      TAX_CODE_EXISTS: "Mã số thuế này đã được đăng ký cho doanh nghiệp khác.",
      COMPANY_STATE_CHANGED:
        "Trạng thái hồ sơ đã thay đổi. Hãy tải lại dữ liệu trước khi sửa.",
    };
    return {
      message: failure.code
        ? (conflictMessages[failure.code] ??
          "Dữ liệu hồ sơ đang xung đột. Vui lòng tải lại và thử lại.")
        : "Dữ liệu hồ sơ đang xung đột. Vui lòng tải lại và thử lại.",
      fieldErrors,
    };
  }
  if (failure.status === 400) {
    return {
      message:
        Object.keys(fieldErrors).length > 0
          ? "Một số thông tin chưa hợp lệ. Hãy kiểm tra các trường được đánh dấu."
          : failure.message ||
            "Yêu cầu chưa hợp lệ. Vui lòng kiểm tra lại thông tin hồ sơ.",
      fieldErrors,
    };
  }
  if (failure.status >= 500) {
    return {
      message: "Máy chủ đang gặp sự cố. Dữ liệu chưa được xác nhận là đã lưu.",
      fieldErrors,
    };
  }
  return {
    message: "Không thể xử lý yêu cầu hồ sơ doanh nghiệp. Vui lòng thử lại.",
    fieldErrors,
  };
}

function computeCompanyProfileCompleteness(profile: CompanyApiProfile): {
  percent: number;
  missing: string[];
} {
  const checks: { label: string; ok: boolean; weight: number }[] = [
    { label: "Company name", ok: Boolean(profile.name?.trim()), weight: 10 },
    { label: "Tagline", ok: Boolean(profile.tagline?.trim()), weight: 10 },
    {
      label: "About description",
      ok: Boolean(profile.description && profile.description.trim().length >= 30),
      weight: 15,
    },
    { label: "Industry & size", ok: Boolean(profile.industry && profile.companySize), weight: 15 },
    { label: "Location & address", ok: Boolean(profile.location), weight: 10 },
    { label: "Website or contact email", ok: Boolean(profile.website || profile.contactEmail), weight: 10 },
    { label: "Company logo", ok: Boolean(profile.logoUrl), weight: 10 },
    { label: "Cover banner", ok: Boolean(profile.coverUrl), weight: 5 },
    { label: "Perks & benefits", ok: Boolean(profile.benefits?.length), weight: 10 },
    { label: "Tech stack", ok: Boolean(profile.techStack?.length), weight: 5 },
  ];
  const score = checks.reduce((sum, item) => sum + (item.ok ? item.weight : 0), 0);
  const missing = checks.filter((item) => !item.ok).map((item) => item.label);
  return { percent: Math.min(100, score), missing };
}

function normalizeExternalHref(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export {
  BENEFIT_SUGGESTIONS,
  COMPANY_SIZE_OPTIONS,
  INDUSTRY_SUGGESTIONS,
  TECH_STACK_SUGGESTIONS,
  companyVerificationStatuses,
  computeCompanyProfileCompleteness,
  createCompanySaveGuard,
  getCompanyVerificationLabel,
  getCompanyVerificationDescription,
  hasCompanyProfileChanges,
  getCompanyApiFailurePresentation,
  normalizeCompanyApiFailure,
  normalizeExternalHref,
  toCompanyProfileRequest,
  validateCompanyProfileForm,
};
export type {
  CompanyApiFailure,
  CompanyApiProfile,
  CompanyProfileFormValues,
  CompanyProfileFieldErrors,
  CompanySocialLinks,
  CompanyVerificationStatus,
  CreateCompanyRequest,
  UpdateCompanyRequest,
};
