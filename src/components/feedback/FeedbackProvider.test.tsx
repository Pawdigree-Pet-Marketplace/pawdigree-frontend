import { useFeedback } from "./useFeedback";
import { fireEvent, render, screen, waitFor, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { FeedbackProvider } from "./FeedbackProvider";

function Harness({ children }: { children?: ReactNode }) {
  const feedback = useFeedback();
  return <>
    <button type="button" onClick={() => void feedback.confirm({ title: "Delete pet?", description: "This cannot be undone.", destructive: true })}>Open confirmation</button>
    <button type="button" onClick={() => void feedback.confirm({ title: "Save changes?", description: "Continue?", confirmLabel: "Save" })}>Open safe confirmation</button>
    <button type="button" onClick={() => void feedback.alert({ title: "Notice", description: "Something happened.", variant: "success" })}>Open alert</button>
    <button type="button" onClick={() => feedback.toast({ title: "Saved", variant: "success", duration: 0 })}>Add toast</button>
    <button type="button" onClick={() => feedback.toast({ title: "Second", variant: "info", duration: 0 })}>Add second toast</button>
    <button type="button" onClick={() => feedback.openModal({ title: "Custom workflow", content: <label>Reason<input aria-label="Reason" /></label> })}>Open custom modal</button>
    <button type="button" onClick={() => feedback.openModal({ title: "Working", content: <><label>Reason<input aria-label="Reason" /></label><a href="#details">Details</a></>})}>Open busy modal</button>
    <button type="button" onClick={() => feedback.setModalBusy(true)}>Set custom busy</button>
    <button type="button" onClick={() => feedback.closeModal()}>Close custom modal</button>
    {children}
  </>;
}

function renderHarness() {
  return render(<FeedbackProvider><Harness /></FeedbackProvider>);
}

afterEach(() => vi.useRealTimers());

describe("FeedbackProvider", () => {
  it("opens, confirms and cancels a destructive confirmation dialog", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Open confirmation" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete pet?" });
    expect(dialog).toHaveTextContent("This cannot be undone.");
    expect(within(dialog).getByRole("button", { name: "Confirm" })).toHaveClass("paw-feedback-button--danger");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open confirmation" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirm" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("renders a safe confirmation with a primary action", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Open safe confirmation" }));
    expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Save" })).toHaveClass("paw-feedback-button--primary");
  });

  it("queues multiple dialog requests and shows them in order", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Open confirmation" }));
    await user.click(screen.getByRole("button", { name: "Open alert" }));
    expect(screen.getByRole("alertdialog", { name: "Delete pet?" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("alertdialog", { name: "Notice" })).toBeInTheDocument();
  });

  it.each(["success", "error", "warning", "info"] as const)("renders an acknowledged %s alert", async (variant) => {
    const user = userEvent.setup();
    function AlertHarness() {
      const feedback = useFeedback();
      return <button onClick={() => void feedback.alert({ title: `${variant} message`, description: "Details", variant })}>Show</button>;
    }
    render(<FeedbackProvider><AlertHarness /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: "Show" }));
    const dialog = screen.getByRole("alertdialog", { name: `${variant} message` });
    expect(dialog).toHaveClass(`paw-feedback-dialog--${variant}`);
    await user.click(within(dialog).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("creates stacked toasts, allows manual dismissal, and expires timed toasts", async () => {
    vi.useFakeTimers();
    function ToastHarness() {
      const feedback = useFeedback();
      return <>
        <button onClick={() => feedback.toast({ title: "First", duration: 1000 })}>Timed</button>
        <button onClick={() => feedback.toast({ title: "Keep", duration: 0 })}>Persistent</button>
      </>;
    }
    render(<FeedbackProvider><ToastHarness /></FeedbackProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Timed" }));
    fireEvent.click(screen.getByRole("button", { name: "Persistent" }));
    expect(screen.getByRole("status", { name: "First" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Keep" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Keep" }));
    expect(screen.queryByRole("status", { name: "Keep" })).not.toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByRole("status", { name: "First" })).not.toBeInTheDocument();
  });

  it("keeps multiple persistent toasts independently dismissible", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Add toast" }));
    await user.click(screen.getByRole("button", { name: "Add second toast" }));
    expect(screen.getByRole("status", { name: "Saved" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Second" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss Saved" }));
    expect(screen.queryByRole("status", { name: "Saved" })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Second" })).toBeInTheDocument();
  });

  it("renders custom form content and closes it through the API", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Open custom modal" }));
    expect(screen.getByRole("dialog", { name: "Custom workflow" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Reason" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close custom modal" }));
    expect(screen.queryByRole("dialog", { name: "Custom workflow" })).not.toBeInTheDocument();
  });

  it("supports Escape, focus entry, focus trapping, and focus restoration", async () => {
    const user = userEvent.setup();
    renderHarness();
    const trigger = screen.getByRole("button", { name: "Open confirmation" });
    trigger.focus();
    await user.click(trigger);
    const dialog = screen.getByRole("alertdialog", { name: "Delete pet?" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus());
    within(dialog).getByRole("button", { name: "Confirm" }).focus();
    await user.tab();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("guards async confirmation from duplicate submissions and accidental dismissal", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    function AsyncHarness() {
      const feedback = useFeedback();
      return <button onClick={() => void feedback.confirm({ title: "Remove service?", description: "Remove it?", destructive: true, onConfirm })}>Start</button>;
    }
    render(<FeedbackProvider><AsyncHarness /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: "Start" }));
    const dialog = screen.getByRole("alertdialog", { name: "Remove service?" });
    const confirmButton = within(dialog).getByRole("button", { name: "Confirm" });
    await user.click(confirmButton);
    expect(confirmButton).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.click(confirmButton);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.mouseDown(screen.getByRole("alertdialog"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("does not allow a busy custom workflow to close by button or Escape", async () => {
    const user = userEvent.setup();
    renderHarness();
    await user.click(screen.getByRole("button", { name: "Open busy modal" }));
    await user.click(screen.getByRole("button", { name: "Set custom busy" }));
    fireEvent.keyDown(document, { key: "Escape" });
    const dialog = screen.getByRole("dialog", { name: "Working" });
    expect(dialog).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("textbox", { name: "Reason" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Details" }).closest("fieldset")).toHaveAttribute("inert");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Please wait");
    await user.click(screen.getByRole("button", { name: "Close custom modal" }));
    expect(screen.getByRole("dialog", { name: "Working" })).toBeInTheDocument();
  });

  it("keeps an async dialog open and announces the error when confirmation fails", async () => {
    const user = userEvent.setup();
    function ErrorHarness() {
      const feedback = useFeedback();
      return <button onClick={() => void feedback.confirm({ title: "Save?", description: "Try save", onConfirm: async () => { throw new Error("Save failed"); } })}>Start</button>;
    }
    render(<FeedbackProvider><ErrorHarness /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: "Start" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    expect(screen.getByRole("alertdialog", { name: "Save?" })).toBeInTheDocument();
  });
});
