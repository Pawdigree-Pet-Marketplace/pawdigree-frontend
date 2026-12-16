import { LogIn } from "lucide-react";
import { Link, type Location } from "react-router-dom";
import type { UserRole } from "../services/auth/authStorage";
import logo from "../assets/logos/lightmode-logo.svg";
import {
  CUSTOMER_LOGIN_PATH,
  CUSTOMER_SIGNUP_PATH,
  VENDOR_LOGIN_PATH,
  VENDOR_SIGNUP_PATH,
} from "../utils/authRoutes";
import "./SignInRequiredPage.css";

/**
 * Shown instead of a protected page when nobody is logged in. It says so
 * plainly and offers to log in or sign up; the login page brings them back.
 */
export default function SignInRequiredPage({
  role,
  from,
}: {
  role: UserRole;
  from: Location;
}) {
  const vendor = role === "VENDOR";
  const state = { from };

  return (
    <main className="signin-required-page">
      <section
        className="signin-required-card"
        aria-labelledby="signin-required-title"
      >
        <Link
          to="/"
          className="signin-required-logo"
          aria-label="Pawdigree home"
        >
          <img src={logo} alt="Pawdigree" />
        </Link>

        <span className="signin-required-icon" aria-hidden="true">
          <LogIn size={28} />
        </span>

        <h1 id="signin-required-title">
          {vendor ? "Log in to your vendor account" : "Log in to continue"}
        </h1>

        <p>
          {vendor
            ? "You're not logged in yet. This page is for Pawdigree vendors. Log in, or register your business if you're new, and we'll bring you straight back."
            : "You're not logged in yet. This page needs a Pawdigree account. Log in, or create a free account if you're new, and we'll bring you straight back."}
        </p>

        <div className="signin-required-actions">
          <Link
            className="signin-required-button"
            to={vendor ? VENDOR_LOGIN_PATH : CUSTOMER_LOGIN_PATH}
            state={state}
          >
            {vendor ? "Vendor log in" : "Log in"}
          </Link>

          <Link
            className="signin-required-button signin-required-button--ghost"
            to={vendor ? VENDOR_SIGNUP_PATH : CUSTOMER_SIGNUP_PATH}
            state={state}
          >
            {vendor ? "Register as a vendor" : "Create an account"}
          </Link>
        </div>

        <Link to="/" className="signin-required-home">
          Back to home
        </Link>
      </section>
    </main>
  );
}
