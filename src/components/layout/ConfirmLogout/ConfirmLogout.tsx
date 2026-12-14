import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useFeedback } from "../../feedback";
import { apiRequest } from "../../../services/api";
import { clearAuthSession, getSessionToken } from "../../../services/auth/authStorage";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  redirectTo?: string;
};

export const ConfirmLogout = ({ isOpen, onClose, redirectTo = "/" }: Props) => {
  const navigate = useNavigate();
  const feedback = useFeedback();
  const requestOpen = useRef(false);

  const handleLogout = useCallback(async () => {
    const accessToken = getSessionToken();
    const refreshToken = localStorage.getItem("refresh") || sessionStorage.getItem("refresh");

    try {
      if (accessToken && refreshToken) {
        await apiRequest("/auth/logout/", {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ refresh: refreshToken }),
        });
      }
    } catch (error) {
      // Preserve the existing behavior: a server logout failure does not block local logout.
      console.error("Server logout failed:", error);
    } finally {
      clearAuthSession();
      ["user_email", "user_name", "user_picture", "username", "first_name"].forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
      onClose();
      navigate(redirectTo, { replace: true });
    }
  }, [navigate, onClose, redirectTo]);

  useEffect(() => {
    if (!isOpen) {
      requestOpen.current = false;
      return;
    }
    if (requestOpen.current) return;
    requestOpen.current = true;

    void feedback.confirm({
      title: "Log out?",
      description: "You’ll need to sign in again to access your account.",
      confirmLabel: "Log out",
      cancelLabel: "Cancel",
      destructive: false,
      onConfirm: handleLogout,
    }).then((confirmed) => {
      if (!confirmed) {
        requestOpen.current = false;
        onClose();
      }
    });
  }, [feedback, handleLogout, isOpen, onClose]);

  return null;
};
