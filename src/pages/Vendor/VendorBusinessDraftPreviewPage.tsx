import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import API_BASE_URL from "../../services/api";
import { useVendorBusiness } from "../../services/vendorBusinessStore";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";
import { BusinessDocumentActions, type BusinessDocumentFile } from "../../components/vendor/BusinessDocumentActions";
import "./VendorBusinessDraftPreviewPage.css";

type BusinessDocument = BusinessDocumentFile;

const label = (value?: string | null) => value?.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Not provided";

export default function VendorBusinessDraftPreviewPage() {
  const business = useVendorBusiness();
  const [documents, setDocuments] = useState<BusinessDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isDraft = business?.verification_status?.toLowerCase() === "draft";

  useEffect(() => {
    if (!business) return;
    let cancelled = false;
    vendorAuthenticatedFetch(`${API_BASE_URL}/api/documents/business/${encodeURIComponent(String(business.id))}/`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Uploaded document details could not be loaded.");
        const data = await response.json();
        const list = Array.isArray(data) ? data : data?.results ?? [];
        if (!cancelled) setDocuments(list as BusinessDocument[]);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Uploaded document details could not be loaded.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [business]);

  if (!business) return <VendorLayout title="Business draft" description="Business details are unavailable." vendorWorkspace><p role="alert">Could not load this business.</p></VendorLayout>;

  return <VendorLayout title="Draft preview" description={business.name} vendorWorkspace>
    <main className="vendor-page-content vendor-draft-preview">
      {!isDraft ? <section className="vdp-notice" role="status"><h2>This business is no longer a draft</h2><p>Its current status is {label(business.verification_status)}.</p><Link to="/vendor/business-profile">Return to My Businesses</Link></section> : <>
        <div className="vdp-heading"><div><span className="vdp-badge">Draft · Not submitted</span><h1>{business.name}</h1><p>Review the information saved so far. You can continue editing at any time.</p></div><Link className="vdp-primary" to={`/vendor/business-registration/${encodeURIComponent(String(business.id))}`}>Continue editing</Link></div>
        <section className="vdp-section"><h2>Business details</h2><dl>
          <div><dt>Business type</dt><dd>{label(business.business_type)}</dd></div>
          <div><dt>Description</dt><dd>{business.description || "Not provided"}</dd></div>
          <div><dt>Address</dt><dd>{[business.address, business.city_district].filter(Boolean).join(", ") || "Not provided"}</dd></div>
        </dl></section>
        <section className="vdp-section"><h2>Contact information</h2><dl>
          <div><dt>Phone</dt><dd>{business.contact || "Not provided"}</dd></div>
          <div><dt>Email</dt><dd>{business.email || "Not provided"}</dd></div>
        </dl></section>
        <section className="vdp-section"><h2>Uploaded documents</h2>
          {loading ? <p role="status">Loading document details…</p> : error ? <p role="alert">{error}</p> : documents.length ? <ul className="vdp-documents">{documents.map((document, index) => <li key={document.document_id ?? `${document.document_type}-${index}`}><strong>{document.original_filename || label(document.document_type)}</strong><span>{label(document.document_type)} · {label(document.review_status)}{document.version ? ` · Version ${document.version}` : ""}</span>{document.created_at && <time dateTime={document.created_at}>{new Date(document.created_at).toLocaleDateString()}</time>}{document.correction_reason && <p>{document.correction_reason}</p>}<BusinessDocumentActions document={document} /></li>)}</ul> : <p>No documents have been uploaded yet.</p>}
        </section>
        <div className="vdp-footer"><Link to="/vendor/business-profile">Back to My Businesses</Link><Link className="vdp-primary" to={`/vendor/business-registration/${encodeURIComponent(String(business.id))}`}>Continue editing</Link></div>
      </>}
    </main>
  </VendorLayout>;
}
