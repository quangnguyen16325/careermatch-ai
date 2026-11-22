import { useCallback, useEffect, useRef, useState } from "react";
import type { CompanyProfile } from "./types";
import {
  CompanyApiRequestError,
  createMyCompanyProfile,
  getMyCompanyProfile,
  updateMyCompanyProfile,
} from "./companyApiClient";
import {
  createCompanySaveGuard,
  getCompanyApiFailurePresentation,
  normalizeCompanyApiFailure,
} from "./companyApi";
import type {
  CompanyApiFailure,
  CreateCompanyRequest,
  UpdateCompanyRequest,
} from "./companyApi";

export function useCompanyProfile() {
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [companyLoading, setCompanyLoading] = useState(true);
  const [companyLoadError, setCompanyLoadError] = useState("");
  const [companyApiFailure, setCompanyApiFailure] =
    useState<CompanyApiFailure | null>(null);
  const [companySaving, setCompanySaving] = useState(false);
  const savingRef = useRef(createCompanySaveGuard());

  const loadCompany = useCallback(async () => {
    setCompanyLoading(true);
    setCompanyLoadError("");
    setCompanyApiFailure(null);
    try {
      setCompany(await getMyCompanyProfile());
    } catch (error) {
      const failure =
        error instanceof CompanyApiRequestError
          ? error.failure
          : normalizeCompanyApiFailure(0, null);
      setCompanyLoadError(getCompanyApiFailurePresentation(failure).message);
    } finally {
      setCompanyLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadCompany());
  }, [loadCompany]);

  async function saveCompany(
    request: CreateCompanyRequest | UpdateCompanyRequest,
    mode: "create" | "update",
  ) {
    if (!savingRef.current.tryStart()) return false;
    setCompanySaving(true);
    setCompanyApiFailure(null);
    try {
      const saved =
        mode === "create"
          ? await createMyCompanyProfile(request as CreateCompanyRequest)
          : await updateMyCompanyProfile(request as UpdateCompanyRequest);
      if (!saved) return false;
      setCompany(saved);
      if (mode === "create") void loadCompany();
      return true;
    } catch (error) {
      const failure =
        error instanceof CompanyApiRequestError
          ? error.failure
          : normalizeCompanyApiFailure(0, null);
      setCompanyApiFailure(failure);
      return false;
    } finally {
      savingRef.current.finish();
      setCompanySaving(false);
    }
  }

  return {
    company,
    sectionProps: {
      initialProfile: company,
      loading: companyLoading,
      error: companyLoadError,
      apiFailure: companyApiFailure,
      saving: companySaving,
      onRetry: () => void loadCompany(),
      onSave: saveCompany,
    },
  };
}
