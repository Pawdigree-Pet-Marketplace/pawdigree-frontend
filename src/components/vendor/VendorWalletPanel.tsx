import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowDownToLine, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import {
  deletePayoutMethod, fetchPayoutMethods, fetchWallet, fetchWalletEntries, fetchWithdrawal, fetchWithdrawals,
  requestWithdrawal, savePayoutMethod, type PayoutMethod, type WalletBalance, type WalletEntry, type Withdrawal,
} from "../../services/vendorWalletApi";
import "./VendorWalletPanel.css";
import type { VendorBusiness } from "../../services/vendorBusinessStore";

const labels: Record<WalletEntry["entry_type"], string> = { EARNING: "Earning", REFUND_DEDUCTION: "Refund deduction", WITHDRAWAL: "Withdrawal", ADJUSTMENT: "Adjustment" };
const statuses = ["REQUESTED", "APPROVED", "REJECTED", "PAID"] as const;
function amount(value: string, currency: string) { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value)); }
function date(value: string | null) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "—"; }
function errorText(error: unknown) { return error instanceof Error ? error.message : "Something went wrong. Please try again."; }

export default function VendorWalletPanel({ businessId, businesses = [] }: { businessId?: string; businesses?: VendorBusiness[] }) {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [entries, setEntries] = useState<WalletEntry[]>([]);
  const [entryCount, setEntryCount] = useState(0);
  const [methods, setMethods] = useState<PayoutMethod[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [withdrawalCount, setWithdrawalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [businessFilter, setBusinessFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<PayoutMethod | null>(null);
  const [methodForm, setMethodForm] = useState({ kind: "MOBILE_MONEY", provider: "MTN", account_name: "", account_number: "", is_default: false });
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawMethod, setWithdrawMethod] = useState("");
  const [withdrawBusiness, setWithdrawBusiness] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const requestBusinessId = businessId || withdrawBusiness;
  const hasOpenWithdrawal = withdrawals.some((item) => item.business === requestBusinessId && (item.status === "REQUESTED" || item.status === "APPROVED"));

  const reload = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [b, e, m, w] = await Promise.all([
        fetchWallet(businessId), fetchWalletEntries({ business: businessId || businessFilter || undefined, entry_type: typeFilter, status: statusFilter, page }),
        fetchPayoutMethods(), fetchWithdrawals(businessId, withdrawalPage),
      ]);
      setBalance(b); setEntries(e.results); setEntryCount(e.count); setMethods(m); setWithdrawals(w.results); setWithdrawalCount(w.count);
    } catch (reason) { setError(errorText(reason)); }
    finally { setLoading(false); }
  }, [businessId, businessFilter, typeFilter, statusFilter, page, withdrawalPage]);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => { void reload(); }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [reload]);

  async function submitMethod(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      await savePayoutMethod({ ...(editing ? { id: editing.id } : {}), ...methodForm, ...(methodForm.account_number ? {} : { account_number: undefined }) } as Partial<PayoutMethod> & { account_number?: string });
      setEditing(null); setMethodForm({ kind: "MOBILE_MONEY", provider: "MTN", account_name: "", account_number: "", is_default: false }); setNotice("Payout method saved."); await reload();
    } catch (reason) { setNotice(errorText(reason)); }
    finally { setBusy(false); }
  }
  function editMethod(method: PayoutMethod) {
    setEditing(method); setMethodForm({ kind: method.kind, provider: method.provider, account_name: method.account_name, account_number: "", is_default: method.is_default });
  }
  async function removeMethod(id: number) {
    setBusy(true); setNotice(""); try { await deletePayoutMethod(id); setNotice("Payout method removed."); await reload(); } catch (reason) { setNotice(errorText(reason)); } finally { setBusy(false); }
  }
  async function submitWithdrawal(event: FormEvent) {
    event.preventDefault(); if (!requestBusinessId) return;
    setBusy(true); setNotice("");
    try { await requestWithdrawal({ business: requestBusinessId, amount: withdrawAmount, ...(withdrawMethod ? { payout_method: Number(withdrawMethod) } : {}) }); setWithdrawAmount(""); setNotice("Withdrawal request submitted."); await reload(); }
    catch (reason) { setNotice(errorText(reason)); }
    finally { setBusy(false); }
  }
  async function toggleWithdrawal(id: number) {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    try { const detail = await fetchWithdrawal(id); setWithdrawals((current) => current.map((item) => item.id === id ? detail : item)); }
    catch (reason) { setNotice(errorText(reason)); }
  }

  return <section className="dashboard-panel vendor-wallet" aria-labelledby="vendor-wallet-title">
    <div className="vendor-wallet-heading"><div><h2 id="vendor-wallet-title"><Wallet size={18} /> {businessId ? "BUSINESS WALLET" : "VENDOR WALLET"}</h2><p>{businessId ? "This business’s wallet ledger and payouts." : "Combined wallet across all your businesses."}</p></div><button type="button" onClick={() => void reload()} disabled={loading}>Refresh</button></div>
    {error && <p className="vendor-wallet-alert" role="alert">{error}</p>}
    {notice && <p className="vendor-wallet-notice" role="status">{notice}</p>}
    {loading && !balance ? <p className="vendor-wallet-state" role="status">Loading wallet…</p> : balance && <>
      <div className="vendor-wallet-balances">
        {([["total_earned", "Total earned"], ["available", "Available"], ["pending", "Pending"], ["reserved", "Reserved"], ["withdrawn", "Total withdrawn"]] as const).map(([key, label]) => <article key={key}><span>{label}</span><strong>{amount(balance[key], balance.currency)}</strong></article>)}
      </div>
      <div className="vendor-wallet-toolbar"><h3>Transaction history <small>{entryCount} total</small></h3><div>{!businessId && businesses.length > 0 && <label>Business <select value={businessFilter} onChange={(e) => { setBusinessFilter(e.target.value); setPage(1); }}><option value="">All businesses</option>{businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}</select></label>}<label>Type <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}><option value="">All types</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Status <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}><option value="">All statuses</option><option>PENDING</option><option>AVAILABLE</option><option>VOIDED</option></select></label></div></div>
      {entries.length ? <div className="vendor-wallet-table-wrap"><table><thead><tr><th>Transaction</th>{!businessId && <th>Business</th>}<th>Date</th><th>Status</th><th>Amount</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{labels[entry.entry_type]}{entry.description && <small>{entry.description}</small>}</td>{!businessId && <td>{entry.business_name}</td>}<td>{date(entry.created_at)}</td><td>{entry.status}</td><td className={Number(entry.net_amount) < 0 ? "negative" : ""}>{amount(entry.net_amount, balance.currency)}</td></tr>)}</tbody></table></div> : <p className="vendor-wallet-state">No wallet transactions match these filters.</p>}
      <div className="vendor-wallet-pagination"><button disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(entryCount / 10))}</span><button disabled={page >= Math.ceil(entryCount / 10) || loading} onClick={() => setPage(page + 1)}>Next</button></div>
    </>}
    <div className="vendor-wallet-lower">
      <div><div className="vendor-wallet-subheading"><h3>Payout methods</h3><span>{methods.length}/5 saved</span></div>
        {methods.map((method) => <article className="vendor-wallet-method" key={method.id}><div><strong>{method.provider} · {method.kind === "BANK" ? "Bank" : "Mobile Money"}{method.is_default && <em>Default</em>}</strong><span>{method.account_name} · {method.masked_account}</span></div><button aria-label={`Edit ${method.provider} payout method`} onClick={() => editMethod(method)}><Pencil size={15} /></button><button aria-label={`Remove ${method.provider} payout method`} onClick={() => void removeMethod(method.id)} disabled={busy}><Trash2 size={15} /></button></article>)}
        <form className="vendor-wallet-form" onSubmit={submitMethod}><h4>{editing ? "Edit payout method" : "Add payout method"}</h4><div className="vendor-wallet-form-grid"><label>Type<select value={methodForm.kind} onChange={(e) => setMethodForm({ ...methodForm, kind: e.target.value, provider: e.target.value === "BANK" ? "" : "MTN" })}><option value="MOBILE_MONEY">Mobile Money</option><option value="BANK">Bank account</option></select></label><label>{methodForm.kind === "BANK" ? "Bank name" : "Network"}{methodForm.kind === "BANK" ? <input value={methodForm.provider} onChange={(e) => setMethodForm({ ...methodForm, provider: e.target.value })} required /> : <select value={methodForm.provider} onChange={(e) => setMethodForm({ ...methodForm, provider: e.target.value })}><option>MTN</option><option>AIRTEL</option></select>}</label><label>Account name<input value={methodForm.account_name} onChange={(e) => setMethodForm({ ...methodForm, account_name: e.target.value })} required /></label><label>{editing ? "New account number (optional)" : "Phone or account number"}<input value={methodForm.account_number} onChange={(e) => setMethodForm({ ...methodForm, account_number: e.target.value })} required={!editing} autoComplete="off" /></label></div><label className="vendor-wallet-check"><input type="checkbox" checked={methodForm.is_default} disabled={Boolean(editing?.is_default)} onChange={(e) => setMethodForm({ ...methodForm, is_default: e.target.checked })} /> Make default</label><div className="vendor-wallet-actions"><button type="submit" disabled={busy || (!editing && methods.length >= 5)}><Plus size={15} />{busy ? "Saving…" : editing ? "Save changes" : "Add method"}</button>{editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}</div></form>
      </div>
      <div><div className="vendor-wallet-subheading"><h3>Withdrawals</h3></div>
        <form className="vendor-wallet-form" onSubmit={submitWithdrawal}><h4>Request a withdrawal</h4><p>Requested funds are reserved from the selected business until the request is paid or rejected. The backend checks the minimum amount and wallet eligibility.</p>{!businessId && <label>Business<select value={withdrawBusiness} onChange={(event) => setWithdrawBusiness(event.target.value)} required><option value="">Select a business</option>{businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}</select></label>}{hasOpenWithdrawal && <p role="status">This business has a withdrawal in progress. Wait until it is paid or rejected before requesting another.</p>}<label>Amount ({balance?.currency})<input type="number" min="0.01" step="0.01" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} required /></label><label>Payout method<select value={withdrawMethod} onChange={(e) => setWithdrawMethod(e.target.value)}><option value="">Use default method</option>{methods.map((method) => <option key={method.id} value={method.id}>{method.provider} · {method.masked_account}{method.is_default ? " (default)" : ""}</option>)}</select></label><button type="submit" disabled={busy || !requestBusinessId || hasOpenWithdrawal || !methods.length || Number(balance?.available) <= 0}><ArrowDownToLine size={15} />{busy ? "Submitting…" : "Request withdrawal"}</button></form>
        {withdrawals.length ? <><div className="vendor-wallet-withdrawals">{withdrawals.map((item) => <article key={item.id}><button className="vendor-wallet-withdrawal-toggle" onClick={() => void toggleWithdrawal(item.id)}><span><strong>{amount(item.amount, item.currency)}</strong><small>{item.business_name} · {date(item.created_at)}</small></span><em className={`status-${item.status.toLowerCase()}`}>{item.status}</em></button>{expanded === item.id && <div className="vendor-wallet-withdrawal-detail"><p>{item.payout_provider} · {item.masked_account}</p><p>Account name: {item.payout_account_name}</p>{item.rejection_reason && <p>Reason: {item.rejection_reason}</p>}{item.transfer_reference && <p>Transfer reference: {item.transfer_reference}</p>}{item.paid_at && <p>Paid: {date(item.paid_at)}</p>}<small>Statuses: {statuses.join(" · ")}</small></div>}</article>)}</div><div className="vendor-wallet-pagination"><button disabled={withdrawalPage <= 1 || loading} onClick={() => setWithdrawalPage(withdrawalPage - 1)}>Previous</button><span>Page {withdrawalPage} of {Math.max(1, Math.ceil(withdrawalCount / 10))}</span><button disabled={withdrawalPage >= Math.ceil(withdrawalCount / 10) || loading} onClick={() => setWithdrawalPage(withdrawalPage + 1)}>Next</button></div></> : <p className="vendor-wallet-state">No withdrawal requests yet.</p>}
      </div>
    </div>
  </section>;
}
