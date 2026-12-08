import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  OctagonAlert,
  TriangleAlert,
  X,
} from "lucide-react";
import { FeedbackContext } from "./FeedbackContext";
import "./feedback.css";

export type FeedbackVariant = "success" | "error" | "warning" | "info";

export interface ConfirmationOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Run before resolving true. Rejections keep the dialog open and show the error. */
  onConfirm?: () => void | Promise<void>;
}

export interface AlertOptions {
  title: string;
  description: string;
  variant?: FeedbackVariant;
  acknowledgeLabel?: string;
}

export interface CustomModalOptions {
  title: string;
  description?: string;
  content: ReactNode;
  dismissible?: boolean;
}

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: FeedbackVariant;
  duration?: number;
}

interface ToastItem extends ToastOptions { id: number; }
type DialogState =
  | { kind: "confirm"; options: ConfirmationOptions; resolve: (value: boolean) => void }
  | { kind: "alert"; options: AlertOptions; resolve: () => void }
  | { kind: "custom"; options: CustomModalOptions };

const variantIcons = {
  success: CheckCircle2,
  error: OctagonAlert,
  warning: TriangleAlert,
  info: Info,
} satisfies Record<FeedbackVariant, typeof Info>;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const toastId = useRef(0);
  const toastTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const dialogRef = useRef<DialogState | null>(null);
  const dialogQueue = useRef<DialogState[]>([]);
  const busyRef = useRef(false);
  useLayoutEffect(() => { dialogRef.current = dialog; }, [dialog]);

  const enqueueDialog = useCallback((next: DialogState) => {
    if (dialogRef.current) {
      dialogQueue.current.push(next);
      return;
    }
    dialogRef.current = next;
    setDialog(next);
  }, []);

  const settleDialog = useCallback((confirmed: boolean) => {
    if (busyRef.current) return;
    const current = dialogRef.current;
    if (!current) return;
    const next = dialogQueue.current.shift() ?? null;
    dialogRef.current = next;
    setDialog(next);
    setDialogError("");
    if (current.kind === "confirm") current.resolve(confirmed);
    if (current.kind === "alert") current.resolve();
  }, []);

  const confirm = useCallback((options: ConfirmationOptions) => new Promise<boolean>((resolve) => {
    const next: DialogState = { kind: "confirm", options, resolve };
    enqueueDialog(next);
  }), [enqueueDialog]);

  const alert = useCallback((options: AlertOptions) => new Promise<void>((resolve) => {
    const next: DialogState = { kind: "alert", options, resolve };
    enqueueDialog(next);
  }), [enqueueDialog]);

  const toast = useCallback((options: ToastOptions) => {
    const id = ++toastId.current;
    setToasts((current) => [...current, { ...options, id }]);
    const duration = options.duration ?? 5000;
    if (duration > 0) {
      toastTimers.current.set(id, setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
        toastTimers.current.delete(id);
      }, duration));
    }
    return id;
  }, []);

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimers.current.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const openModal = useCallback((options: CustomModalOptions) => {
    const next: DialogState = { kind: "custom", options };
    enqueueDialog(next);
  }, [enqueueDialog]);

  const closeModal = useCallback(() => {
    if (dialogRef.current?.kind === "custom") settleDialog(false);
  }, [settleDialog]);

  const setModalBusy = useCallback((nextBusy: boolean) => {
    if (dialogRef.current?.kind !== "custom") return;
    busyRef.current = nextBusy;
    setBusy(nextBusy);
  }, []);

  useEffect(() => () => {
    toastTimers.current.forEach(clearTimeout);
    toastTimers.current.clear();
    const current = dialogRef.current;
    if (current?.kind === "confirm") current.resolve(false);
    if (current?.kind === "alert") current.resolve();
    dialogQueue.current.forEach((queued) => {
      if (queued.kind === "confirm") queued.resolve(false);
      if (queued.kind === "alert") queued.resolve();
    });
    dialogQueue.current = [];
  }, []);

  const api = useMemo(() => ({ confirm, alert, toast, dismissToast, openModal, closeModal, setModalBusy }),
    [confirm, alert, toast, dismissToast, openModal, closeModal, setModalBusy]);

  const onConfirm = useCallback(async () => {
    if (busyRef.current || dialog?.kind !== "confirm") return;
    if (!dialog.options.onConfirm) {
      settleDialog(true);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setDialogError("");
    try {
      await dialog.options.onConfirm();
      busyRef.current = false;
      setBusy(false);
      settleDialog(true);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "The action could not be completed. Please try again.");
      busyRef.current = false;
      setBusy(false);
    }
  }, [dialog, settleDialog]);
  const handleDialogClose = useCallback(() => settleDialog(false), [settleDialog]);

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      {dialog && <DialogHost dialog={dialog} busy={busy} error={dialogError}
        onConfirm={() => void onConfirm()} onClose={handleDialogClose} />}
    </FeedbackContext.Provider>
  );
}

function ToastViewport({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="paw-feedback-toasts" aria-label="Notifications">
      {toasts.map(({ id, title, description, variant = "info" }) => {
        const Icon = variantIcons[variant];
        return <div className={`paw-toast paw-toast--${variant}`} key={id} role={variant === "error" ? "alert" : "status"} aria-label={title} aria-live={variant === "error" ? "assertive" : "polite"}>
          <Icon className="paw-toast__icon" size={21} aria-hidden="true" />
          <div className="paw-toast__copy"><strong>{title}</strong>{description && <p>{description}</p>}</div>
          <button className="paw-toast__close" type="button" aria-label={`Dismiss ${title}`} onClick={() => onDismiss(id)}><X size={17} aria-hidden="true" /></button>
        </div>;
      })}
    </div>, document.body,
  );
}

function DialogHost({ dialog, busy, error, onConfirm, onClose }: {
  dialog: DialogState; busy: boolean; error: string; onConfirm: () => void; onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const dismissibleRef = useRef(false);
  const titleId = "paw-feedback-dialog-title";
  const descriptionId = "paw-feedback-dialog-description";
  const isCustom = dialog.kind === "custom";
  const dismissible = dialog.kind === "custom" ? dialog.options.dismissible !== false && !busy : !busy;
  useLayoutEffect(() => { dismissibleRef.current = dismissible; }, [dismissible]);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const frame = requestAnimationFrame(() => {
      const focusable = panel?.querySelector<HTMLElement>("button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex='0']");
      (focusable ?? panel)?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (dismissibleRef.current) onClose();
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex='0']")];
      if (!items.length) { event.preventDefault(); panel.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      previousFocus.current?.focus();
    };
  }, [dialog, onClose]);

  if (typeof document === "undefined") return null;
  let title: string;
  let description: string | undefined;
  let variant: FeedbackVariant = "info";
  if (dialog.kind === "confirm") { title = dialog.options.title; description = dialog.options.description; variant = dialog.options.destructive ? "warning" : "info"; }
  else if (dialog.kind === "alert") { title = dialog.options.title; description = dialog.options.description; variant = dialog.options.variant ?? "info"; }
  else { title = dialog.options.title; description = dialog.options.description; }
  const Icon = dialog.kind === "confirm" && dialog.options.destructive ? OctagonAlert : variantIcons[variant];
  const role = dialog.kind === "confirm" || dialog.kind === "alert" ? "alertdialog" : "dialog";

  return createPortal(<div className="paw-feedback-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && dismissible) onClose(); }}>
    <div ref={panelRef} className={`paw-feedback-dialog paw-feedback-dialog--${variant}`} role={role} aria-modal="true" aria-busy={busy} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} tabIndex={-1}>
      <div className={`paw-feedback-dialog__icon paw-feedback-dialog__icon--${variant}`}><Icon size={25} aria-hidden="true" /></div>
      <h2 id={titleId}>{title}</h2>
      {description && <p id={descriptionId}>{description}</p>}
      {dialog.kind === "custom" && <fieldset className="paw-feedback-dialog__content" disabled={busy} inert={busy}>{dialog.options.content}</fieldset>}
      {error && <p className="paw-feedback-dialog__error" role="alert"><AlertCircle size={17} aria-hidden="true" />{error}</p>}
      {dialog.kind === "confirm" && <div className="paw-feedback-dialog__actions">
        <button type="button" className="paw-feedback-button paw-feedback-button--secondary" disabled={busy} onClick={onClose}>{dialog.options.cancelLabel ?? "Cancel"}</button>
        <button type="button" className={`paw-feedback-button ${dialog.options.destructive ? "paw-feedback-button--danger" : "paw-feedback-button--primary"}`} disabled={busy} aria-busy={busy} onClick={onConfirm}>{busy ? "Please wait…" : dialog.options.confirmLabel ?? "Confirm"}</button>
      </div>}
      {dialog.kind === "alert" && <div className="paw-feedback-dialog__actions"><button type="button" className="paw-feedback-button paw-feedback-button--primary" onClick={onClose}>{dialog.options.acknowledgeLabel ?? "Got it"}</button></div>}
      {isCustom && busy && <p className="paw-feedback-dialog__progress" role="status">Please wait…</p>}
      {isCustom && dismissible && <button className="paw-feedback-dialog__close" type="button" aria-label="Close dialog" onClick={onClose}><X size={19} aria-hidden="true" /></button>}
    </div>
  </div>, document.body);
}
