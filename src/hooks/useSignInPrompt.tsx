import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFeedback } from "../components/feedback";
import { CUSTOMER_LOGIN_PATH, CUSTOMER_SIGNUP_PATH } from "../utils/authRoutes";
import "./signInPrompt.css";

interface SignInPromptOptions {
  // What to say. A short default is used when this is left out.
  message?: string;
  // Where to come back to after logging in. Defaults to the current page.
  from?: { pathname: string; search?: string };
}

/**
 * Returns a function that opens the site's popup for a visitor who is not
 * logged in: it says why, and offers to log in or create an account. The
 * login page sends them back to `from` afterwards.
 */
export function useSignInPrompt() {
  const feedback = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (options: SignInPromptOptions = {}) => {
      const state = {
        from: options.from ?? {
          pathname: location.pathname,
          search: location.search,
        },
      };

      function go(to: string) {
        feedback.closeModal();
        navigate(to, { state });
      }

      feedback.openModal({
        title: "Log in to continue",
        description:
          options.message ??
          "You're not logged in yet. Log in, or create a free account if you're new, to carry on.",
        content: (
          <div className="signin-prompt-actions">
            <button
              type="button"
              className="paw-feedback-button paw-feedback-button--primary"
              onClick={() => go(CUSTOMER_LOGIN_PATH)}
            >
              Log in
            </button>
            <button
              type="button"
              className="paw-feedback-button paw-feedback-button--secondary"
              onClick={() => go(CUSTOMER_SIGNUP_PATH)}
            >
              Create an account
            </button>
          </div>
        ),
      });
    },
    [feedback, navigate, location.pathname, location.search],
  );
}
