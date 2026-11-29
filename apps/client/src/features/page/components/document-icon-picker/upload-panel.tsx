import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Loader } from "@mantine/core";
import { IconCloudUpload } from "@tabler/icons-react";
import classes from "./document-icon-picker.module.css";
import {
  IconFileErrorException,
  isSupportedIconFile,
  renderSquarePng,
  validateIconFile,
} from "./image-resize";
import { uploadPageIcon } from "./icon-service";

type UploadStatus = "idle" | "processing" | "uploading";

type UploadPanelProps = {
  onUploaded: (fileName: string, originalName?: string) => void;
};

function getErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof IconFileErrorException) {
    switch (error.code) {
      case "unsupported":
        return t("Only PNG, JPG, WebP and SVG images are supported");
      case "too-large":
        return t("Image must be smaller than 5MB");
      case "load-failed":
        return t("Could not read this image. Try another one.");
      default:
        return t("Image processing failed. Try another one.");
    }
  }

  const responseStatus = (error as { response?: { status?: number } })?.response
    ?.status;
  if (responseStatus === 413) {
    return t("Image must be smaller than 5MB");
  }

  const serverMessage = (
    error as { response?: { data?: { message?: unknown } } }
  )?.response?.data?.message;
  if (typeof serverMessage === "string" && serverMessage.trim()) {
    return serverMessage;
  }

  return t("Upload failed. Please try again.");
}

export function UploadPanel({ onUploaded }: UploadPanelProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = status !== "idle";

  const handleFiles = async (files: FileList | File[] | null | undefined) => {
    const file = Array.from(files ?? [])[0];
    if (!file || busy) {
      return;
    }

    setError(null);

    let uploadedFileName: string | null = null;
    try {
      validateIconFile(file);
      setStatus("processing");
      const png = await renderSquarePng(file);
      setStatus("uploading");
      const record = await uploadPageIcon(png);
      uploadedFileName = record.fileName;
      setStatus("idle");
      setError(null);
    } catch (err) {
      setStatus("idle");
      setError(getErrorMessage(err, t));
      return;
    }

    if (uploadedFileName) {
      const originalName = file.name.replace(/\.[^./\\]+$/, "").trim();
      onUploaded(uploadedFileName, originalName || undefined);
    }
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) {
        return;
      }

      const file = Array.from(items)
        .filter((item) => item.kind === "file")
        .map((item) => item.getAsFile())
        .find((candidate): candidate is File => Boolean(candidate));

      if (!file) {
        return;
      }

      event.preventDefault();
      void handleFiles([file]);
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
    };
    // handleFiles closes over `busy`, so re-bind when it changes.
  }, [busy]);

  const openFileDialog = () => {
    if (!busy) {
      inputRef.current?.click();
    }
  };

  const statusLabel =
    status === "processing"
      ? t("Compressing image…")
      : status === "uploading"
        ? t("Uploading…")
        : t("Upload image");

  return (
    <div className={classes.uploadPanel}>
      <div
        className={classes.uploadZone}
        role="button"
        tabIndex={0}
        data-dragging={dragging ? "true" : undefined}
        aria-busy={busy}
        onClick={openFileDialog}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openFileDialog();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFiles(event.dataTransfer?.files);
        }}
      >
        {busy ? (
          <Loader size="sm" />
        ) : (
          <IconCloudUpload size={28} stroke={1.5} aria-hidden="true" />
        )}
        <div className={classes.uploadTitle}>{statusLabel}</div>
        <div className={classes.uploadHint}>
          {t("Drag and drop an image here, or press Ctrl+V")}
        </div>
        <div className={classes.uploadHint}>
          {t(
            "Supports PNG, JPG, WebP and SVG up to 5MB. Automatically conpressed.",
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        hidden
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      {error && <div className={classes.uploadError}>{error}</div>}

      {!error && (
        <div className={classes.uploadPreview}>
          <span className={classes.grow}>
            {t("Custom icons are stored in the Custom tab. Support right-click and drag operations.")}
          </span>
        </div>
      )}
    </div>
  );
}
