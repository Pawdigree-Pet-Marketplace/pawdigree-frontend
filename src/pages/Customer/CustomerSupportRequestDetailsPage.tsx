import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  LifeBuoy,
  PawPrint,
  RefreshCw,
  Send,
} from "lucide-react";
import SkeletonRows from "../../components/common/SkeletonRows";
import {
  CUSTOMER_SUPPORT_STATUS_LABELS,
  customerSupportCategoryLabel,
  getCustomerSupportRequest,
  listCustomerSupportMessages,
  sendCustomerSupportMessage,
  type CustomerSupportMessage,
  type CustomerSupportRequest,
} from "../../services/customerSupportApi";
import "./CustomerSupportPage.css";

function formatDateTime(dateString: string): string {
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Kampala",
  }).format(new Date(dateString));
}

function statusClassName(status: CustomerSupportRequest["status"]): string {
  return status.toLowerCase().replace("_", "-");
}

function sortMessages(
  messages: CustomerSupportMessage[],
): CustomerSupportMessage[] {
  return [...messages].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}

export default function CustomerSupportRequestDetailsPage() {
  const { requestId = "" } = useParams();

  const [supportRequest, setSupportRequest] =
    useState<CustomerSupportRequest | null>(null);
  const [messages, setMessages] = useState<CustomerSupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [requestData, messagePage] = await Promise.all([
        getCustomerSupportRequest(requestId),
        listCustomerSupportMessages(requestId),
      ]);
      setSupportRequest(requestData);
      setMessages(sortMessages(messagePage.results ?? []));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading this support request.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getCustomerSupportRequest(requestId),
      listCustomerSupportMessages(requestId),
    ])
      .then(([requestData, messagePage]) => {
        if (cancelled) return;
        setSupportRequest(requestData);
        setMessages(sortMessages(messagePage.results ?? []));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading this support request.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requestId]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = replyBody.trim();
    if (!body || supportRequest?.status === "CLOSED") return;

    setSending(true);
    setReplyError("");
    try {
      const sent = await sendCustomerSupportMessage(requestId, body);
      setReplyBody("");
      if (sent && typeof sent === "object" && "body" in sent) {
        setMessages((current) => {
          if (
            sent.message_id &&
            current.some((message) => message.message_id === sent.message_id)
          ) {
            return current;
          }
          return sortMessages([...current, sent]);
        });
      }
      // The backend may reopen a RESOLVED request as IN_PROGRESS on reply.
      try {
        setSupportRequest(await getCustomerSupportRequest(requestId));
      } catch {
        // The reply was sent; keep showing it even if refreshing details fails.
      }
    } catch (err) {
      setReplyError(
        err instanceof Error
          ? err.message
          : "Unable to send your reply. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <main className="customer-support-page">
        <div role="status" aria-label="Loading your support request">
          <span className="skeleton-visually-hidden">
            Loading your support request...
          </span>
          <SkeletonRows count={3} />
        </div>
      </main>
    );
  }

  if (error || !supportRequest) {
    return (
      <main className="customer-support-page">
        <Link to="/customer/support" className="customer-support-back-link">
          <ArrowLeft size={16} />
          Back to support requests
        </Link>
        <div className="customer-support-message-box" role="alert">
          <AlertCircle size={30} />
          <h3>We couldn&apos;t load this support request</h3>
          <p>{error || "This support request could not be found."}</p>
          <button
            type="button"
            className="customer-support-retry-button"
            onClick={() => void load()}
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </main>
    );
  }

  const isClosed = supportRequest.status === "CLOSED";

  return (
    <main className="customer-support-page">
      <section className="customer-support-hero">
        <div className="customer-support-eyebrow">
          <LifeBuoy size={17} />
          <span>Customer Support</span>
        </div>
        <h1>Support Request Details</h1>
        <div className="customer-support-hero-decoration" aria-hidden="true">
          <PawPrint className="customer-support-hero-paw customer-support-hero-paw-one" />
          <PawPrint className="customer-support-hero-paw customer-support-hero-paw-two" />
          <LifeBuoy className="customer-support-hero-icon" />
        </div>
      </section>

      <Link to="/customer/support" className="customer-support-back-link">
        <ArrowLeft size={16} />
        Back to support requests
      </Link>

      <section className="customer-support-details-card">
        <div className="customer-support-card-top">
          <div>
            <span className="customer-support-reference">
              <PawPrint
                className="customer-support-reference-icon"
                size={13}
                aria-hidden="true"
              />
              {supportRequest.ticket_reference}
            </span>
          </div>
          <span
            className={`customer-support-status ${statusClassName(supportRequest.status)}`}
          >
            {CUSTOMER_SUPPORT_STATUS_LABELS[supportRequest.status] ??
              supportRequest.status}
          </span>
        </div>
        <div className="customer-support-details-grid">
          <div className="customer-support-detail">
            <span>Subject</span>
            <strong>{supportRequest.subject}</strong>
          </div>
          <div className="customer-support-detail">
            <span>Category</span>
            <strong>
              {customerSupportCategoryLabel(supportRequest.category)}
            </strong>
          </div>
          <div className="customer-support-detail">
            <span>Submitted</span>
            <strong>{formatDateTime(supportRequest.created_at)}</strong>
          </div>
        </div>
        <div className="customer-support-description">
          <strong>Your description</strong>
          <p>{supportRequest.description}</p>
        </div>
      </section>

      <section className="customer-support-conversation-card">
        <h2>Conversation</h2>
        {messages.length === 0 ? (
          <p>There are no replies yet.</p>
        ) : (
          <div className="customer-support-conversation">
            {messages.map((message) => {
              const isSupport = message.sender_type === "SUPPORT";
              return (
                <article
                  key={message.message_id}
                  className={`customer-support-chat-message ${
                    isSupport ? "is-support" : "is-customer"
                  }`}
                >
                  <span className="customer-support-chat-sender">
                    {isSupport ? "Pawdigree Support" : "You"}
                  </span>
                  <p>{message.body}</p>
                  <span className="customer-support-chat-date">
                    {formatDateTime(message.created_at)}
                  </span>
                </article>
              );
            })}
          </div>
        )}

        <form className="customer-support-reply-form" onSubmit={handleSend}>
          {isClosed && (
            <p className="customer-support-closed-note">
              This request is closed. Replies are disabled.
            </p>
          )}
          {replyError && (
            <div className="customer-support-message-error" role="alert">
              <AlertCircle size={17} />
              <span>{replyError}</span>
            </div>
          )}
          <div className="customer-support-field">
            <label htmlFor="support-reply">Your reply</label>
            <textarea
              id="support-reply"
              value={replyBody}
              onChange={(event) => setReplyBody(event.target.value)}
              disabled={isClosed || sending}
              placeholder="Type your reply..."
            />
          </div>
          <button
            type="submit"
            className="customer-support-primary-button"
            disabled={isClosed || sending || !replyBody.trim()}
          >
            <Send size={16} />
            {sending ? "Sending..." : "Send"}
          </button>
        </form>
      </section>
    </main>
  );
}
