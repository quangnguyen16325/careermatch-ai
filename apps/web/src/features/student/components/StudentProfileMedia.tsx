import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Trash, UploadSimple } from "@phosphor-icons/react";
import { apiClient, ApiError } from "../../../shared/api";
import { useI18n } from "../../../shared/i18n";
import { Button } from "../../../components/ui/Button";
import type { StudentProfile } from "../api";

type Kind = "avatar" | "cover";
export function StudentProfileImage({
  url,
  alt,
  className,
  children,
}: {
  url?: string | null;
  alt: string;
  className?: string;
  children?: ReactNode;
}) {
  const [source, setSource] = useState<{ url: string; blob: string } | null>(
    null,
  );
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let blob = "";
    void apiClient
      .getBlob(url, controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return;
        blob = URL.createObjectURL(file);
        setSource({ url, blob });
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (blob) URL.revokeObjectURL(blob);
    };
  }, [url]);
  return source && source.url === url ? (
    <img className={className} src={source.blob} alt={alt} />
  ) : (
    <>{children}</>
  );
}

export function StudentProfileMedia({
  profile,
  onChange,
  disabled,
}: {
  profile: StudentProfile;
  onChange: (profile: StudentProfile) => void;
  disabled?: boolean;
}) {
  const { tx } = useI18n();
  const [selection, setSelection] = useState<{
    kind: Kind;
    file: File;
    preview: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  useEffect(
    () => () => {
      if (selection) URL.revokeObjectURL(selection.preview);
    },
    [selection],
  );
  function choose(kind: Kind, file?: File) {
    setError("");
    setMessage("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError(
        tx(
          "Choose a PNG, JPEG or WebP image.",
          "Vui lòng chọn ảnh PNG, JPEG hoặc WebP.",
        ),
      );
      return;
    }
    if (file.size > (kind === "avatar" ? 2 : 4) * 1024 * 1024) {
      setError(
        kind === "avatar"
          ? tx("Avatar must be 2 MB or smaller.", "Ảnh đại diện tối đa 2 MB.")
          : tx("Cover must be 4 MB or smaller.", "Ảnh bìa tối đa 4 MB."),
      );
      return;
    }
    setSelection({ kind, file, preview: URL.createObjectURL(file) });
  }
  async function save(kind: Kind, remove = false) {
    if (locked.current || disabled || (!remove && selection?.kind !== kind))
      return;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      if (!remove && selection) body.append("file", selection.file);
      const result = await apiClient.request<StudentProfile>(
        remove ? "DELETE" : "POST",
        `/students/me/profile/media/${kind}`,
        remove ? {} : { body },
      );
      onChange(result);
      setSelection(null);
      setMessage(
        remove
          ? tx("Image removed.", "Đã xóa ảnh.")
          : tx("Image saved.", "Đã cập nhật ảnh."),
      );
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? tx(
              "Your profile changed. Refresh it before retrying.",
              "Hồ sơ đã thay đổi. Hãy tải lại trước khi thử lại.",
            )
          : tx(
              "Could not save the image. Check the file and connection, then try again.",
              "Chưa thể lưu ảnh. Kiểm tra tệp và kết nối rồi thử lại.",
            ),
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="cm-profile-media"
      aria-labelledby="student-photos-heading"
      aria-busy={busy}
    >
      <h3 id="student-photos-heading">{tx("Profile photos", "Ảnh hồ sơ")}</h3>
      <p className="text-sm text-[var(--cm-muted)]">
        {tx(
          "PNG, JPEG or WebP. Avatar: 2 MB; cover: 4 MB. Images are saved separately from profile details.",
          "PNG, JPEG hoặc WebP. Ảnh đại diện: 2 MB; ảnh bìa: 4 MB. Ảnh được lưu riêng với thông tin hồ sơ.",
        )}
      </p>
      <div className="cm-profile-media__grid">
        {(["avatar", "cover"] as const).map((kind) => (
          <div key={kind} className="cm-profile-media__item">
            <div
              className={`cm-profile-media__preview cm-profile-media__preview--${kind}`}
            >
              {selection?.kind === kind ? (
                <img
                  src={selection.preview}
                  alt={tx("Selected image preview", "Xem trước ảnh đã chọn")}
                />
              ) : (
                <StudentProfileImage
                  url={kind === "avatar" ? profile.avatarUrl : profile.coverUrl}
                  alt={
                    kind === "avatar"
                      ? tx("Profile photo", "Ảnh đại diện")
                      : tx("Profile cover", "Ảnh bìa")
                  }
                >
                  <Camera size={30} aria-hidden="true" />
                </StudentProfileImage>
              )}
            </div>
            <label className="cm-profile-media__label">
              <span>
                {kind === "avatar"
                  ? tx("Avatar", "Ảnh đại diện")
                  : tx("Cover image", "Ảnh bìa")}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={busy || disabled}
                onChange={(event) => {
                  choose(kind, event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <span className="cm-profile-media__choose"><Camera size={17} aria-hidden="true" />{tx("Choose image", "Chọn ảnh")}</span>
            </label>
            {selection?.kind === kind && <p className="cm-profile-media__filename">{selection.file.name}</p>}
            <p className="text-xs text-[var(--cm-muted)]">
              {kind === "avatar"
                ? tx("Square image recommended.", "Nên chọn ảnh vuông.")
                : tx(
                    "Wide image recommended (4:1).",
                    "Nên chọn ảnh ngang (4:1).",
                  )}
            </p>
            <div className="cm-profile-media__actions">
              {selection?.kind === kind && (
                <>
                  <Button
                    size="sm"
                    disabled={busy || disabled}
                    onClick={() => void save(kind)}
                    icon={<UploadSimple size={16} aria-hidden="true" />}
                  >
                    {busy
                      ? tx("Saving…", "Đang lưu…")
                      : tx("Save image", "Lưu ảnh")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setSelection(null)}
                  >
                    {tx("Cancel", "Hủy")}
                  </Button>
                </>
              )}
              {(kind === "avatar" ? profile.avatarUrl : profile.coverUrl) && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || disabled}
                  onClick={() => void save(kind, true)}
                  icon={<Trash size={16} aria-hidden="true" />}
                >
                  {tx("Remove image", "Xóa ảnh")}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-[var(--cm-danger)]">
          {error}
        </p>
      )}
      <p role="status" className="text-sm text-[var(--cm-accent)]">
        {message || (busy ? tx("Uploading image…", "Đang tải ảnh lên…") : "")}
      </p>
    </section>
  );
}
