import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  LifeBuoy,
  MessageSquare,
  PawPrint,
  Plus,
  RefreshCw,
} from "lucide-react";
import SkeletonRows from "../../components/common/SkeletonRows";
import {
  createCustomerSupportRequest,
  CUSTOMER_SUPPORT_CATEGORIES,
  CUSTOMER_SUPPORT_STATUS_LABELS,
  customerSupportCategoryLabel,
  listCustomerSupportRequests,
  type CustomerSupportCategory,
  type CustomerSupportPage as SupportPage,
  type CustomerSupportRequest,
} from "../../services/customerSupportApi";
import "./CustomerSupportPage.css";

function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeZone: "Africa/Kampala",
  }).format(new Date(dateString));
}

function statusClassName(status: CustomerSupportRequest["status"]): string {
  return status.toLowerCase().replace("_", "-");
}

const MAX_DESCRIPTION_WORDS = 300;
const DESCRIPTION_LIMIT_MESSAGE =
  "Maximum of 300 words reached. Please shorten your description to continue.";

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function limitWords(text: string, maxWords: number): string {
  if (countWords(text) <= maxWords) return text;
  return text.trim().split(/\s+/).slice(0, maxWords).join(" ");
}

export default function CustomerSupportPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState<SupportPage<CustomerSupportRequest> | null>(
    null,
  );
  const [pageUrl, setPageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<CustomerSupportCategory | "">("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const loadRequests = async (url: string | null) => {
    setLoading(true);
    setError("");
    try {
      const data = await listCustomerSupportRequests(url);
      setPage({
        count: data.count ?? 0,
        next: data.next ?? null,
        previous: data.previous ?? null,
        results: Array.isArray(data.results) ? data.results : [],
      });
      setPageUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading your support requests.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    listCustomerSupportRequests(null)
      .then((data) => {
        if (cancelled) return;
        setPage({
          count: data.count ?? 0,
          next: data.next ?? null,
          previous: data.previous ?? null,
          results: Array.isArray(data.results) ? data.results : [],
        });
        setPageUrl(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading your support requests.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!category) {
      setFormError("Please select a category.");
      return;
    }
    if (countWords(description) > MAX_DESCRIPTION_WORDS) {
      setFormError(DESCRIPTION_LIMIT_MESSAGE);
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const created = await createCustomerSupportRequest({
        category,
        subject: subject.trim(),
        description: limitWords(description, MAX_DESCRIPTION_WORDS).trim(),
      });
      navigate(`/customer/support/${created.request_id}`, {
        state: {
          message: `Your support request ${created.ticket_reference ? `${created.ticket_reference} ` : ""}has been submitted.`,
        },
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Unable to submit your support request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const requests = page?.results ?? [];
  const descriptionWordCount = countWords(description);
  const atDescriptionLimit = descriptionWordCount >= MAX_DESCRIPTION_WORDS;

  function handleDescriptionChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setDescription(
      limitWords(event.target.value, MAX_DESCRIPTION_WORDS),
    );
  }

  return (
    <main className="customer-support-page">
      <section className="customer-support-hero">
        <div className="customer-support-eyebrow">
          <LifeBuoy size={17} />
          <span>We are here to help</span>
        </div>
        <h1>Customer Support</h1>
        <p>
          Send us a message about your account, orders, bookings or anything
          else, and follow the conversation here.
        </p>
        <div className="customer-support-hero-decoration" aria-hidden="true">
          <PawPrint className="customer-support-hero-paw customer-support-hero-paw-one" />
          <PawPrint className="customer-support-hero-paw customer-support-hero-paw-two" />
          <LifeBuoy className="customer-support-hero-icon" />
        </div>
      </section>

      <section>
        <div className="customer-support-heading">
          <div>
            <h2>My Support Requests</h2>
            <p>View and follow up on your support requests.</p>
          </div>
          <button
            type="button"
            className="customer-support-primary-button"
            onClick={() => setShowForm((open) => !open)}
            aria-expanded={showForm}
          >
            <Plus size={16} />
            Submit a new support request
          </button>
        </div>

        {showForm && (
          <form
            className="customer-support-form-card"
            onSubmit={handleSubmit}
            noValidate={false}
          >
            <h2>Submit a support request</h2>
            {formError && (
              <div className="customer-support-form-error" role="alert">
                <AlertCircle size={17} />
                <span>{formError}</span>
              </div>
            )}
            <div className="customer-support-field">
              <label htmlFor="support-category">Category</label>
              <select
                id="support-category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as CustomerSupportCategory)
                }
                required
              >
                <option value="">Select a category</option>
                {CUSTOMER_SUPPORT_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="customer-support-field">
              <label htmlFor="support-subject">Subject</label>
              <input
                id="support-subject"
                type="text"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
              />
            </div>
            <div className="customer-support-field">
              <label htmlFor="support-description">Description</label>
              <textarea
                id="support-description"
                value={description}
                onChange={handleDescriptionChange}
                aria-describedby="support-description-counter"
                required
              />
              <span
                id="support-description-counter"
                className="customer-support-pagination-count"
                aria-live="polite"
              >
                {descriptionWordCount}/{MAX_DESCRIPTION_WORDS} words
              </span>
              {atDescriptionLimit && (
                <div className="customer-support-form-error" role="alert">
                  <AlertCircle size={17} />
                  <span>{DESCRIPTION_LIMIT_MESSAGE}</span>
                </div>
              )}
            </div>
            <button
              type="submit"
              className="customer-support-primary-button"
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Submit support request"}
            </button>
          </form>
        )}

        {loading && (
          <div
            role="status"
            aria-label="Loading your support requests"
          >
            <span className="skeleton-visually-hidden">
              Loading your support requests...
            </span>
            <SkeletonRows count={3} />
          </div>
        )}

        {!loading && error && (
          <div className="customer-support-message-box" role="alert">
            <AlertCircle size={30} />
            <h3>We couldn&apos;t load your support requests</h3>
            <p>{error}</p>
            <button
              type="button"
              className="customer-support-retry-button"
              onClick={() => void loadRequests(pageUrl)}
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        )}

        {!loading && !error && requests.length === 0 && (
          <div className="customer-support-message-box">
            <div className="customer-support-empty-icon">
              <MessageSquare size={34} />
            </div>
            <h3>No support requests yet</h3>
            <p>
              You haven&apos;t submitted any support requests. If you need
              help, submit a new support request and our team will reply here.
            </p>
          </div>
        )}

        {!loading && !error && requests.length > 0 && (
          <>
            <div className="customer-support-list">
              {requests.map((request) => (
                <article className="customer-support-card" key={request.request_id}>
                  <div className="customer-support-card-top">
                    <div>
                      <span className="customer-support-reference">
                        <PawPrint
                          className="customer-support-reference-icon"
                          size={13}
                          aria-hidden="true"
                        />
                        {request.ticket_reference}
                      </span>
                      <h3>{request.subject}</h3>
                    </div>
                    <span
                      className={`customer-support-status ${statusClassName(request.status)}`}
                    >
                      {CUSTOMER_SUPPORT_STATUS_LABELS[request.status] ??
                        request.status}
                    </span>
                  </div>
                  <div className="customer-support-meta">
                    <span>
                      Category:{" "}
                      <strong>
                        {customerSupportCategoryLabel(request.category)}
                      </strong>
                    </span>
                    <span>
                      Submitted: <strong>{formatDate(request.created_at)}</strong>
                    </span>
                  </div>
                  <Link
                    to={`/customer/support/${request.request_id}`}
                    className="customer-support-view-link"
                  >
                    View request
                    <ArrowRight size={16} />
                  </Link>
                </article>
              ))}
            </div>
            <div className="customer-support-pagination">
              <button
                type="button"
                onClick={() => void loadRequests(page?.previous ?? null)}
                disabled={!page?.previous || loading}
              >
                Previous
              </button>
              <span className="customer-support-pagination-count">
                {page?.count ?? requests.length}{" "}
                {(page?.count ?? requests.length) === 1
                  ? "request"
                  : "requests"}
              </span>
              <button
                type="button"
                onClick={() => void loadRequests(page?.next ?? null)}
                disabled={!page?.next || loading}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
