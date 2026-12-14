import { createContext } from "react";
import type {
  AlertOptions,
  ConfirmationOptions,
  CustomModalOptions,
  ToastOptions,
} from "./FeedbackProvider";

export interface FeedbackApi {
  confirm: (options: ConfirmationOptions) => Promise<boolean>;
  alert: (options: AlertOptions) => Promise<void>;
  toast: (options: ToastOptions) => number;
  dismissToast: (id: number) => void;
  openModal: (options: CustomModalOptions) => void;
  closeModal: () => void;
  setModalBusy: (busy: boolean) => void;
}

export const FeedbackContext = createContext<FeedbackApi | null>(null);
