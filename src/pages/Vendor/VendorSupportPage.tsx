import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Headset, MessageCircle, Send, ShieldCheck } from "lucide-react";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import { createVendorSupportRequest, getVendorSupportRequest, listVendorSupportMessages, listVendorSupportRequests, replyToVendorSupportRequest, type SupportStatus, type VendorSupportCategory, type VendorSupportMessage, type VendorSupportRequest } from "../../services/vendorSupportApi";
import "./VendorSupportPage.css";

const categories: { value: VendorSupportCategory; label: string }[] = [
  { value: "ACCOUNT_VERIFICATION", label: "Account verification" }, { value: "PET_LISTINGS", label: "Pet listings" },
  { value: "MERCHANDISE_ORDERS", label: "Merchandise and orders" }, { value: "PAYMENTS_EARNINGS", label: "Payments and earnings" },
  { value: "SERVICES_AVAILABILITY", label: "Services and availability" }, { value: "GENERAL_ENQUIRIES", label: "General enquiry" },
  { value: "TECHNICAL_ISSUES", label: "Technical issue" }, { value: "OTHER", label: "Other" },
];
const statusLabels: Record<SupportStatus, string> = { OPEN: "Open", IN_PROGRESS: "In progress", RESOLVED: "Resolved", CLOSED: "Closed" };
const categoryLabel = (category: VendorSupportCategory) => categories.find((item) => item.value === category)?.label ?? category;
const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function VendorSupportPage() {
  const [requests, setRequests] = useState<VendorSupportRequest[]>([]);
  const [selected, setSelected] = useState<VendorSupportRequest | null>(null);
  const [messages, setMessages] = useState<VendorSupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true); setError("");
    try { setRequests((await listVendorSupportRequests()).results); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your support requests could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadRequests(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadRequests]);

  const openRequest = async (item: VendorSupportRequest) => {
    setSelected(item); setThreadLoading(true); setError(""); setNotice("");
    try {
      const [detail, conversation] = await Promise.all([getVendorSupportRequest(item.request_id), listVendorSupportMessages(item.request_id)]);
      setSelected(detail); setMessages(conversation.results);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This conversation could not be loaded."); setMessages([]); }
    finally { setThreadLoading(false); }
  };

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = event.currentTarget; setSubmitting(true); setError(""); setNotice("");
    const data = new FormData(form);
    try {
      const created = await createVendorSupportRequest({ category: data.get("category") as VendorSupportCategory, subject: String(data.get("subject") ?? "").trim(), description: String(data.get("description") ?? "").trim() });
      setRequests((current) => [created, ...current]); setCreating(false); form.reset();
      await openRequest(created); setNotice(`Request ${created.ticket_reference} has been sent to the Pawdigree support team.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your request could not be submitted."); }
    finally { setSubmitting(false); }
  };

  const submitReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget; const data = new FormData(form); const body = String(data.get("body") ?? "").trim();
    if (!body) return;
    setSubmitting(true); setError("");
    try { await replyToVendorSupportRequest(selected.request_id, body); form.reset(); await openRequest(selected); setNotice("Your message has been added to the conversation."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your reply could not be sent."); }
    finally { setSubmitting(false); }
  };

  return <VendorLayout title="Vendor Support" description="A direct line to the Pawdigree team for questions, concerns and help." businessName="Your vendor account" vendorWorkspace mainVendorDashboard>
    <div className="dashboard-content vendor-support-page">
      <section className="support-welcome"><span className="support-welcome-icon"><Headset size={22} /></span><div><h2>We’re here to help your business</h2><p>Start a conversation with Pawdigree administration and keep every update in one place.</p></div><button type="button" className="support-primary-button" onClick={() => { setSelected(null); setCreating(true); setNotice(""); setError(""); }}>New request</button></section>
      {notice && <p className="support-notice" role="status">{notice}</p>}{error && <p className="support-error" role="alert">{error}</p>}
      <div className="support-workspace">
        <section className="support-request-list" aria-labelledby="support-list-title"><div className="support-section-heading"><div><span>YOUR INBOX</span><h2 id="support-list-title">Support conversations</h2></div><span className="support-count">{requests.length}</span></div>
          {loading ? <p className="support-state" role="status">Loading your conversations…</p> : requests.length === 0 ? <div className="support-empty"><MessageCircle size={25} /><h3>No conversations yet</h3><p>Send us a question or concern and our support team will reply here.</p><button type="button" className="support-text-button" onClick={() => setCreating(true)}>Start a conversation</button></div> : <ul className="support-request-items">{requests.map((item) => <li key={item.request_id}><button type="button" className={`support-request-item${selected?.request_id === item.request_id ? " selected" : ""}`} onClick={() => void openRequest(item)}><span className="support-item-top"><strong>{item.ticket_reference}</strong><span className={`support-status status-${item.status.toLowerCase()}`}>{statusLabels[item.status]}</span></span><span className="support-item-subject">{item.subject}</span><span className="support-item-meta">{categoryLabel(item.category)} · Updated {dateLabel(item.updated_at)}</span></button></li>)}</ul>}
        </section>
        <section className="support-conversation" aria-label={creating ? "New support request" : selected ? `Conversation ${selected.ticket_reference}` : "Support conversation"}>
          {creating ? <><div className="support-conversation-heading"><button type="button" className="support-back-button" onClick={() => setCreating(false)}><ArrowLeft size={17} /> Back to inbox</button><h2>Start a conversation</h2><p>Tell us what’s happening. Your message goes directly to Pawdigree administration.</p></div><form className="support-form" onSubmit={submitRequest}><label>What can we help with?<select name="category" defaultValue="GENERAL_ENQUIRIES">{categories.map((category) => <option value={category.value} key={category.value}>{category.label}</option>)}</select></label><label>Subject<input name="subject" maxLength={150} required placeholder="A short summary of your question" /></label><label>Message<textarea name="description" maxLength={3000} rows={6} required placeholder="Share the details that will help us understand…" /><small>Up to 3,000 characters</small></label><button type="submit" className="support-primary-button" disabled={submitting}><Send size={16} />{submitting ? "Sending…" : "Send to Pawdigree"}</button></form></> : selected ? <><div className="support-conversation-heading"><button type="button" className="support-back-button mobile-only" onClick={() => setSelected(null)}><ArrowLeft size={17} /> All conversations</button><div className="support-thread-title"><div><span>{selected.ticket_reference} · {categoryLabel(selected.category)}</span><h2>{selected.subject}</h2></div><span className={`support-status status-${selected.status.toLowerCase()}`}>{statusLabels[selected.status]}</span></div><p>Started {dateLabel(selected.created_at)}</p></div><div className="support-messages" aria-live="polite">{threadLoading ? <p className="support-state" role="status">Loading conversation…</p> : <><article className="support-message vendor-message"><div className="support-message-author"><strong>Your message</strong><time>{dateLabel(selected.created_at)}</time></div><p>{selected.description}</p></article>{messages.map((message) => <article className={`support-message ${message.sender_type === "SUPPORT" ? "admin-message" : "vendor-message"}`} key={message.message_id}><div className="support-message-author"><strong>{message.sender_type === "SUPPORT" ? <><ShieldCheck size={15} /> Pawdigree Support</> : "You"}</strong><time>{dateLabel(message.created_at)}</time></div><p>{message.body}</p></article>)}</>}</div>{selected.status === "CLOSED" ? <p className="support-closed-note">This conversation is closed and can no longer receive replies.</p> : <form className="support-reply-form" onSubmit={submitReply}><label htmlFor="support-reply">Add to the conversation</label><textarea id="support-reply" name="body" maxLength={2000} rows={3} required placeholder="Write a reply or share more information…" /><div><small>Up to 2,000 characters</small><button type="submit" className="support-primary-button" disabled={submitting}><Send size={15} />{submitting ? "Sending…" : "Send reply"}</button></div></form>}</> : <div className="support-no-selection"><span><MessageCircle size={26} /></span><h2>Your support conversations</h2><p>Select a request to read the full conversation, or start a new one to reach our team.</p><button type="button" className="support-text-button" onClick={() => setCreating(true)}>Start a conversation</button></div>}
        </section>
      </div>
    </div>
  </VendorLayout>;
}
