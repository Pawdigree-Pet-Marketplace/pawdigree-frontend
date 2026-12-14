import { useState } from "react";
import { createRefundRequest, type RefundReason, type RefundRequest, type CreateRefundRequestPayload } from "../../services/orders/refundRequestsApi";
import "./RefundRequestModal.css";

interface Props {
  vendorOrderId: number;
  businessName: string;
  onClose: () => void;
  onSuccess: (request: RefundRequest) => void;
}

export default function RefundRequestModal({ vendorOrderId, businessName, onClose, onSuccess }: Props) {
  const [reason, setReason] = useState<RefundReason>("DAMAGED");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payload: CreateRefundRequestPayload = { vendor_order: vendorOrderId, reason, description };
      if (amount.trim()) payload.amount = Number(amount);
      const created = await createRefundRequest(payload);
      onSuccess(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="refund-modal-backdrop" onClick={onClose}>
      <div className="refund-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="refund-modal-close" onClick={onClose} aria-label="Close">✕</button>
        <h2>Request a Refund</h2>
        <p className="refund-modal-subtitle">{businessName} · Vendor order #{vendorOrderId}</p>
        <form onSubmit={handleSubmit}>
          <label className="refund-modal-field">Reason
            <select value={reason} onChange={(e) => setReason(e.target.value as RefundReason)}>
              <option value="DAMAGED">Damaged</option>
              <option value="WRONG_ITEM">Wrong item</option>
              <option value="DEFECTIVE">Defective</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="refund-modal-field">Description
            <textarea value={description} maxLength={300} onChange={(e) => setDescription(e.target.value.slice(0, 300))} required />
            <span className="refund-modal-counter">{description.length}/300</span>
          </label>
          <label className="refund-modal-field">Refund amount (optional)
            <input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <small className="refund-modal-helper">Leave blank to request the full remaining refundable amount.</small>
          </label>
          {error && <p className="refund-modal-error" role="alert">{error}</p>}
          <div className="refund-modal-actions">
            <button type="submit" disabled={submitting}>Submit Request</button>
            <button type="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}