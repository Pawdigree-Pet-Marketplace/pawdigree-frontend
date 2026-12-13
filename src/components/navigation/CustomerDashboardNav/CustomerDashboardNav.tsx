import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  PawPrint,
  House,
  ShoppingBag,
  ShoppingCart,
  ClipboardList,
  Stethoscope,
  HeartHandshake,
  Heart,
  BookOpen,
  CalendarDays,
  Menu,
  X,
  LogOut,
  Bell,
  LifeBuoy,
} from "lucide-react";
import logo from "../../../assets/logos/lightmode-logo.svg";
import { customerAuthenticatedFetch } from "../../../services/customerAuthenticatedFetch";
import {
  getSessionToken,
  getAuthStorage,
} from "../../../services/auth/authStorage";
import "./CustomerDashboardNav.css";
import { ConfirmLogout } from "../../layout/ConfirmLogout";
import { getUnreadNotificationCount } from "../../../services/notificationsApi";
import { Link, useLocation } from "react-router-dom";

const navigationItems = [
  { label: "Overview", href: "/customer/dashboard", Icon: House },
  { label: "Notifications", href: "/customer/notifications", Icon: Bell },
  { label: "Browse Pets", href: "/explore-pets", Icon: PawPrint },
  { label: "Pet Catalogue", href: "/pets", Icon: BookOpen },
  { label: "Pet Store", href: "/merchandise", Icon: ShoppingBag },
  { label: "Cart", href: "/customer/cart", Icon: ShoppingCart },
  { label: "Orders", href: "/customer/orders", Icon: ClipboardList },
  { label: "My Bookings", href: "/customer/bookings", Icon: CalendarDays },
  { label: "Pet Services", href: "/services", Icon: Stethoscope },
  { label: "Adoption", href: "/customer/adoption", Icon: HeartHandshake },
  { label: "Support", href: "/customer/support", Icon: LifeBuoy },
  { label: "Favourites", href: "/customer/favourites", Icon: Heart },
];

// The sidebar is re-created by every page that renders it, so its scroll
// position is remembered here and put back each time it appears.
const navScroll = { top: 0 };

export default function CustomerDashboardNav() {
  const { pathname, search } = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [storedName, setStoredName] = useState(
    localStorage.getItem("username") ||
      sessionStorage.getItem("username") ||
      "Pet Lover",
  );

  const isAdoption = search.includes("listing_type=ADOPTION");

  const isItemActive = (label: string) => {
    const under = (base: string) =>
      pathname === base || pathname.startsWith(base + "/");
    switch (label) {
      case "Overview":
        return pathname === "/customer/dashboard";
      case "Browse Pets":
        return pathname === "/explore-pets" || pathname.startsWith("/pets/");
      case "Pet Catalogue":
        return pathname === "/pets" && !isAdoption;
      case "Pet Store":
        return under("/merchandise");
      case "Cart":
        return (
          under("/customer/cart") ||
          pathname === "/customer/checkout" ||
          pathname === "/customer/payment" ||
          pathname === "/sandbox-pay"
        );
      case "Orders":
        return (
          under("/customer/orders") ||
          under("/customer/order-confirmation") ||
          under("/customer/receipt") ||
          under("/customer/tracking")
        );
      case "My Bookings":
        return under("/customer/bookings");
      case "Pet Services":
        return under("/services");
      case "Adoption":
        return (
          under("/customer/adoption") ||
          under("/adoption-request") ||
          (pathname === "/pets" && isAdoption)
        );
      case "Notifications":
        return under("/customer/notifications");
      case "Support":
        return under("/customer/support");
      case "Favourites":
        return (
          pathname === "/customer/favourites" || pathname === "/favourites"
        );
      default:
        return false;
    }
  };

  const linksRef = useRef<HTMLElement>(null);
  const restoredScroll = useRef(false);

  // Keep the sidebar where the user left it, and make sure the selected item
  // is visible inside the sidebar's own scroll area.
  useLayoutEffect(() => {
    const list = linksRef.current;
    if (!list) return;
    if (!restoredScroll.current) {
      list.scrollTop = navScroll.top;
      restoredScroll.current = true;
    }
    const active = list.querySelector<HTMLElement>('[aria-current="page"]');
    if (active) {
      const box = list.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.top < box.top) list.scrollTop -= box.top - item.top + 8;
      else if (item.bottom > box.bottom)
        list.scrollTop += item.bottom - box.bottom + 8;
    }
    navScroll.top = list.scrollTop;
  }, [pathname, search]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      void getUnreadNotificationCount("customer")
        .then((count) => {
          if (!cancelled) setUnreadNotifications(count.unread);
        })
        .catch(() => undefined);
    };
    const initialRefresh = window.setTimeout(refresh, 0);
    const intervalId = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.clearTimeout(initialRefresh);
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadUsername() {
      const token = getSessionToken();
      if (!token) return;

      try {
        const response = await customerAuthenticatedFetch("/api/auth/profile/");
        if (!response.ok) return;

        const profile: { username?: string } = await response.json();
        const username = profile.username?.trim();
        if (!cancelled && username) {
          setStoredName(username);
          getAuthStorage()?.setItem("username", username);
        }
      } catch {
        // Keep the stored name or fallback if the profile request fails.
      }
    }

    void loadUsername();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  const initial =
    storedName.replace(/^@/, "").trim().charAt(0).toUpperCase() || "P";

  const renderLinks = (mobile = false) => (
    <nav
      ref={mobile ? undefined : linksRef}
      onScroll={
        mobile
          ? undefined
          : (event) => {
              navScroll.top = event.currentTarget.scrollTop;
            }
      }
      className={
        mobile
          ? "customer-dash-links customer-dash-links-mobile"
          : "customer-dash-links"
      }
      aria-label={mobile ? "Mobile customer navigation" : "Customer navigation"}
    >
      {navigationItems.map(({ label, href, Icon }) => {
        const active = isItemActive(label);
        const className = [
          "customer-dash-link",
          active ? "is-active" : "",
          href ? "" : "is-unavailable",
        ]
          .filter(Boolean)
          .join(" ");
        const content = (
          <>
            <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
            {label === "Notifications" && unreadNotifications > 0 && (
              <span
                className="customer-dash-notification-count"
                aria-label={`${unreadNotifications} unread`}
              >
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </>
        );

        return href ? (
          <Link
            key={label}
            to={href}
            onClick={() => {
              if (mobile) setIsMobileMenuOpen(false);
            }}
            aria-current={active ? "page" : undefined}
            className={className}
          >
            {content}
          </Link>
        ) : (
          <span key={label} className={className} aria-disabled="true">
            {content}
          </span>
        );
      })}
    </nav>
  );

  const account = (
    <div className="customer-dash-account-area">
      <Link
        className="customer-dash-account"
        to="/profile"
        aria-label={"Open " + storedName + "'s profile"}
      >
        <span className="customer-dash-avatar" aria-hidden="true">
          {initial}
        </span>
        <span className="customer-dash-account-copy">
          <span className="customer-dash-account-label">Signed in as</span>
          <span className="customer-dash-account-name">{storedName}</span>
        </span>
      </Link>
      <button
        type="button"
        className="customer-dash-logout-option"
        onClick={() => {
          setIsMobileMenuOpen(false);
          setShowLogout(true);
        }}
      >
        <LogOut size={18} aria-hidden="true" />
        <span>Log out</span>
      </button>
    </div>
  );

  return (
    <>
      <aside className="customer-dash-sidebar" aria-label="Dashboard sidebar">
        <Link
          className="customer-dash-brand"
          to="/customer/dashboard"
          aria-label="Pawdigree dashboard overview"
        >
          <img src={logo} alt="Pawdigree" className="customer-dash-logo" />
        </Link>
        {renderLinks()}
        {account}
      </aside>

      <header className="customer-dash-mobile-header">
        <Link
          to="/customer/dashboard"
          aria-label="Pawdigree dashboard overview"
        >
          <img src={logo} alt="Pawdigree" className="customer-dash-logo" />
        </Link>
        <button
          type="button"
          className="customer-dash-menu-toggle"
          aria-label={
            isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={isMobileMenuOpen}
          aria-controls="customer-dash-side-drawer"
          onClick={() => setIsMobileMenuOpen((open) => !open)}
        >
          {isMobileMenuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </header>

      {isMobileMenuOpen && (
        <div
          className="customer-dash-drawer-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          role="presentation"
        >
          <aside
            id="customer-dash-side-drawer"
            className="customer-dash-side-drawer"
            aria-label="Customer navigation menu"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="customer-dash-drawer-heading">
              <img
                src={logo}
                alt="Pawdigree"
                className="customer-dash-drawer-logo"
              />
              <button
                type="button"
                className="customer-dash-drawer-close"
                aria-label="Close navigation menu"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <X size={22} />
              </button>
            </div>
            {renderLinks(true)}
            {account}
          </aside>
        </div>
      )}

      <ConfirmLogout isOpen={showLogout} onClose={() => setShowLogout(false)} />
    </>
  );
}
