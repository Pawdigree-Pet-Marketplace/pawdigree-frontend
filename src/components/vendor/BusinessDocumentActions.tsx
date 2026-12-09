import { useEffect, useState } from "react";
import { Download, Eye, LoaderCircle } from "lucide-react";
import { useFeedback } from "../feedback";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";
import API_BASE_URL from "../../services/api";
import "./BusinessDocumentActions.css";

export interface BusinessDocumentFile {
  document_id: string;
  document_type: string;
  original_filename?: string;
  content_type?: string;
  size_bytes?: number | null;
  review_status: string;
  version?: number;
  created_at?: string;
  correction_reason?: string | null;
  download_url?: string | null;
  preview_url?: string | null;
  can_replace?: boolean;
}

function resolveUrl(path?: string | null) {
  if (!path) return "";
  try { return new URL(path, API_BASE_URL).toString(); } catch { return path; }
}

function documentName(document: BusinessDocumentFile) {
  return document.original_filename || `${document.document_type.replaceAll("_", " ")} document`;
}

function DocumentPreview({ document }: { document: BusinessDocumentFile }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const feedback = useFeedback();
  const contentType = document.content_type?.toLowerCase() ?? "";
  const previewable = contentType === "application/pdf" || contentType.startsWith("image/");
  const previewLoading = previewable && Boolean(document.preview_url) && loading;

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;
    if (!previewable || !document.preview_url) return;
    const previewUrl = resolveUrl(document.preview_url);
    vendorAuthenticatedFetch(previewUrl)
      .then(async (response) => {
        if (!response.ok) throw new Error("The document preview could not be loaded.");
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setUrl(objectUrl);
      })
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "The document preview could not be loaded."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [document.preview_url, previewable]);

  async function download() {
    const downloadUrl = resolveUrl(document.download_url);
    if (!downloadUrl) { setError("A download is not available for this file."); return; }
    setLoading(true);
    setError("");
    try {
      const response = await vendorAuthenticatedFetch(downloadUrl);
      if (!response.ok) throw new Error("The document could not be downloaded.");
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = window.document.createElement("a");
      link.href = blobUrl;
      link.download = documentName(document);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The document could not be downloaded.");
    } finally { setLoading(false); }
  }

  return <div className="business-document-viewer">
    <div className="business-document-viewer-actions"><span>{documentName(document)}</span><button type="button" onClick={download} disabled={previewLoading}><Download size={16} aria-hidden="true" />Download</button></div>
    {previewLoading && <p className="business-document-loading" role="status"><LoaderCircle size={18} aria-hidden="true" />Loading document…</p>}
    {(error || (previewable && !document.preview_url)) && <p className="business-document-error" role="alert">{error || "A preview is not available for this file."}</p>}
    {!loading && !error && url && (contentType === "application/pdf"
      ? <iframe className="business-document-pdf" src={url} title={`Preview of ${documentName(document)}`} />
      : contentType.startsWith("image/")
        ? <img className="business-document-image" src={url} alt={`Preview of ${documentName(document)}`} />
        : <p className="business-document-unsupported">Preview is not supported for this file type. You can still download it.</p>)}
    {!previewable && !error && <p className="business-document-unsupported">Preview is not supported for this file type. You can still download it.</p>}
    <button className="business-document-close" type="button" onClick={() => feedback.closeModal()}>Close preview</button>
  </div>;
}

export function BusinessDocumentActions({ document }: { document: BusinessDocumentFile }) {
  const feedback = useFeedback();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const name = documentName(document);
  async function download() {
    const url = resolveUrl(document.download_url);
    if (!url) { setDownloadError("A download is not available for this file."); return; }
    setDownloading(true);
    setDownloadError("");
    try {
      const response = await vendorAuthenticatedFetch(url);
      if (!response.ok) throw new Error("The document could not be downloaded.");
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = window.document.createElement("a");
      link.href = objectUrl;
      link.download = name;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch (reason) {
      setDownloadError(reason instanceof Error ? reason.message : "The document could not be downloaded.");
    } finally { setDownloading(false); }
  }
  return <div className="business-document-actions">
    <button type="button" onClick={() => feedback.openModal({ title: "Document preview", description: name, content: <DocumentPreview document={document} /> })}><Eye size={15} aria-hidden="true" /> Preview</button>
    <button type="button" onClick={download} disabled={downloading}><Download size={15} aria-hidden="true" />{downloading ? "Downloading…" : "Download"}</button>
    {downloadError && <span className="business-document-error" role="alert">{downloadError}</span>}
  </div>;
}
