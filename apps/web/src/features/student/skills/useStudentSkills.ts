import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../../shared/api";
import {
  getMyProfile,
  replaceMySkills,
  searchSkills,
  type SkillCatalogItem,
  type StudentProfile,
  type StudentSkill,
} from "../api";
import { studentError } from "../studentErrors";
import {
  addSkill as addSkillToSelection,
  isSkillSelected,
  removeSkill as removeSkillFromSelection,
  sameSkillSelection,
  updateSkillLevel as setSkillLevel,
  validateSkillSelection,
} from "./skillSelection";

const MAX_RESULTS = 20;

function catalogSkill(item: SkillCatalogItem): StudentSkill {
  return {
    skillId: item.id,
    name: item.name,
    level: null,
    source: "MANUAL",
  };
}

export function useStudentSkills(
  profile: StudentProfile | null,
  onProfileChange: (profile: StudentProfile) => void,
) {
  const [savedSkills, setSavedSkills] = useState<StudentSkill[]>(
    profile?.skills ?? [],
  );
  const [draftSkills, setDraftSkills] = useState<StudentSkill[]>(
    profile?.skills ?? [],
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SkillCatalogItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needsConflictReview, setNeedsConflictReview] = useState(false);
  const [latestProfileLoaded, setLatestProfileLoaded] = useState(false);
  const requestSequence = useRef(0);
  const dirty = !sameSkillSelection(draftSkills, savedSkills);

  useEffect(() => {
    const serverSkills = profile?.skills ?? [];
    setSavedSkills(serverSkills);
    setDraftSkills((current) =>
      sameSkillSelection(current, savedSkills) ? serverSkills : current,
    );
    // A parent profile refresh shares the profile version with profile edits.
    // Preserve dirty skill edits while advancing the server-confirmed snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.version]);

  useEffect(() => {
    const search = query.trim();
    const sequence = ++requestSequence.current;
    setSearchError("");
    if (!search) {
      setSearching(false);
      setResults([]);
      return;
    }

    setResults([]);
    setSearching(true);
    const timer = window.setTimeout(() => {
      void searchSkills(search, MAX_RESULTS)
        .then((items) => {
          if (requestSequence.current === sequence) setResults(items);
        })
        .catch((cause: unknown) => {
          if (requestSequence.current === sequence) {
            setResults([]);
            setSearchError(studentError(cause));
          }
        })
        .finally(() => {
          if (requestSequence.current === sequence) setSearching(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timer);
      if (requestSequence.current === sequence) requestSequence.current += 1;
    };
  }, [query]);

  function addSkill(item: SkillCatalogItem) {
    const result = addSkillToSelection(draftSkills, catalogSkill(item));
    setError(result.error ?? "");
    setNotice("");
    if (!result.error) setDraftSkills(result.skills);
  }

  function removeSkill(skillId: string) {
    setDraftSkills((current) => removeSkillFromSelection(current, skillId));
    setError("");
    setNotice("");
  }

  function updateSkillLevel(skillId: string, level: number | null) {
    const result = setSkillLevel(draftSkills, skillId, level);
    setError(result.error ?? "");
    setNotice("");
    if (!result.error) setDraftSkills(result.skills);
  }

  function resetDraft() {
    setDraftSkills(savedSkills.map((skill) => ({ ...skill })));
    setError("");
    setNotice("");
    setNeedsConflictReview(false);
    setLatestProfileLoaded(false);
  }

  async function loadLatestAfterConflict() {
    setError("");
    setLatestProfileLoaded(false);
    try {
      const latest = await getMyProfile();
      onProfileChange(latest);
      setSavedSkills(latest.skills);
      setLatestProfileLoaded(true);
      setNotice("Latest saved skills are shown for review. Your draft is unchanged.");
    } catch (cause) {
      setError(`Could not load the latest profile. ${studentError(cause)}`);
    }
  }

  function continueWithDraft() {
    setNeedsConflictReview(false);
    setLatestProfileLoaded(false);
    setError("");
    setNotice("Your draft is ready to save against the latest profile version.");
  }

  async function saveSkills() {
    if (!profile || saving || !dirty || needsConflictReview) return;
    const validationError = validateSkillSelection(draftSkills);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await replaceMySkills({
        expectedVersion: profile.version,
        skills: draftSkills.map(({ skillId, level }) => ({ skillId, level })),
      });
      setSavedSkills(updated.skills);
      setDraftSkills(updated.skills);
      setNeedsConflictReview(false);
      onProfileChange(updated);
      setNotice("Skills saved.");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "PROFILE_VERSION_CONFLICT") {
        setNeedsConflictReview(true);
        setError("This profile changed elsewhere. Your draft is kept; review the latest saved skills before continuing.");
        await loadLatestAfterConflict();
        return;
      }
      setError(studentError(cause));
    } finally {
      setSaving(false);
    }
  }

  return {
    savedSkills,
    draftSkills,
    query,
    results,
    searching,
    searchError,
    saving,
    error,
    notice,
    dirty,
    needsConflictReview,
    latestProfileLoaded,
    isSkillSelected: (skillId: string) => isSkillSelected(draftSkills, skillId),
    setQuery,
    addSkill,
    removeSkill,
    updateSkillLevel,
    saveSkills,
    resetDraft,
    loadLatestAfterConflict,
    continueWithDraft,
  };
}
