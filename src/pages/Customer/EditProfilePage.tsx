import SkeletonText from "../../components/common/SkeletonText";
import SkeletonCircle from "../../components/common/SkeletonCircle";
import { useEffect, useState } from "react";
import { Bone, PawPrint } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import EditProfileForm from "../../components/profile/EditProfileForm";
import BackButton from "../../components/BackButton/BackButton";
import type { ProfileFormValues } from "../../utils/validateProfile";
import { customerAuthenticatedFetch } from "../../services/customerAuthenticatedFetch";
import { getSessionToken } from "../../services/auth/authStorage";
import "./CustomerProfilePage.css";

type CustomerProfileResponse = {
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  location?: string | null;
  city?: string | null;
  city_district?: string | null;
};

const locationStorageKey = (email: string) =>
  `pawdigree-customer-location:${email.trim().toLowerCase()}`;

function savedLocationFor(email: string): string {
  try {
    return localStorage.getItem(locationStorageKey(email))?.trim() ?? "";
  } catch {
    return "";
  }
}

function profileLocation(data: CustomerProfileResponse): string {
  for (const value of [data.location, data.city, data.city_district]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export default function EditProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileFormValues | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      const token = getSessionToken();

      if (!token) {
        setError("Please log in to edit your profile.");
        setIsLoading(false);
        return;
      }

      try {
        const response = await customerAuthenticatedFetch(
          "/api/auth/profile/",
          {},
        );

        if (!response.ok) {
          throw new Error(
            response.status === 401 || response.status === 403
              ? "Your session may have expired. Please log in again."
              : "We couldn't load your profile. Please try again.",
          );
        }

        const data: CustomerProfileResponse = await response.json();

        if (!cancelled) {
          const email = data.email ?? "";
          setProfile({
            fullName:
              `${data.first_name} ${data.last_name}`.trim() || data.username,
            email,
            phone: data.phone || "",
            location: profileLocation(data) || savedLocationFor(email),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading your profile.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void fetchProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (values: ProfileFormValues) => {
    const token = getSessionToken();

    if (!token) {
      setError("Please log in again before saving your profile.");
      return;
    }

    const nameParts = values.fullName.trim().split(/\s+/);
    const firstName = nameParts.shift() ?? "";
    const lastName = nameParts.join(" ");

    setIsSaving(true);
    setError("");

    try {
      const response = await customerAuthenticatedFetch("/api/auth/profile/", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email: values.email.trim(),
          phone: values.phone.trim(),
        }),
      });

      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null);

        let message = "We couldn't save your changes. Please try again.";

        if (data && typeof data === "object") {
          const details = data as Record<string, unknown>;

          for (const key of ["email", "phone", "detail", "username"]) {
            const value = details[key];

            if (typeof value === "string" && value) {
              message = value;
              break;
            }

            if (Array.isArray(value) && typeof value[0] === "string") {
              message = value[0];
              break;
            }
          }
        }

        throw new Error(message);
      }

      try {
        localStorage.setItem(
          locationStorageKey(values.email),
          values.location.trim(),
        );
      } catch {
        setError(
          "Your profile was updated, but this browser couldn't save your city for next time.",
        );
        return;
      }
      navigate("/profile");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving your profile.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="customer-dashboard profile-page">
      <header className="profile-hero">
        <div className="profile-hero-decor" aria-hidden="true">
          <Bone className="profile-hero-bone" />
          <PawPrint className="profile-hero-paw" />
          <span className="profile-hero-dot" />
        </div>
        <p className="dashboard-eyebrow">KEEP YOUR DETAILS UP TO DATE</p>
        <h1 className="profile-title">Edit profile</h1>
        <p>Update your personal information and contact details.</p>
      </header>

      <section className="profile-content profile-edit-content">
        <BackButton fallback="/profile" label="Back to profile" />

        {isLoading && <div className="profile-loading" role="status" aria-label="Loading your profile"><span className="skeleton-visually-hidden">Loading your profile...</span><SkeletonCircle size="4rem" /><SkeletonText width="55%" height="1.2rem" /><SkeletonText width="80%" height="0.85rem" /><SkeletonText width="68%" height="0.85rem" /></div>}

        {!isLoading && error && !profile && (
          <p role="alert">
            {error}{" "}
            {error.toLowerCase().includes("log in") && (
              <Link to="/customer-login">Log in</Link>
            )}
          </p>
        )}

        {!isLoading && profile && (
          <>
            {error && <p role="alert">{error}</p>}

            <section className="edit-card">
              <EditProfileForm
                initialValues={profile}
                onSubmit={handleSubmit}
                cancelHref="/profile"
              />

              {isSaving && <p role="status">Saving your changes...</p>}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
