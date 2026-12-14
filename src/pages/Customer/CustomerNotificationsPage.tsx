import { Bell, PawPrint } from "lucide-react";
import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import NotificationCenter from "../../components/notifications/NotificationCenter";
import "../NotificationsPage.css";
import "./CustomerNotificationsPage.css";

export default function CustomerNotificationsPage() {
  return (
    <div className="customer-dashboard-layout">
      <CustomerDashboardNav />
      <main className="customer-dashboard-main customer-notifications-main customer-notifications-page">
        <section className="customer-notifications-hero">
          <div className="customer-notifications-hero-content">
            <div className="customer-notifications-eyebrow">
              <PawPrint size={17} aria-hidden="true" />
              <span>Stay in the loop</span>
            </div>
            <h1>Notifications</h1>
            <p className="customer-notifications-hero-description">
              All your latest Pawdigree updates in one place, from bookings
              and orders to adoptions and more.
            </p>
          </div>
          <div className="customer-notifications-hero-decoration" aria-hidden="true">
            <PawPrint className="customer-notifications-hero-paw customer-notifications-hero-paw-one" />
            <PawPrint className="customer-notifications-hero-paw customer-notifications-hero-paw-two" />
            <Bell className="customer-notifications-hero-icon" />
          </div>
        </section>
        <NotificationCenter role="customer" presentation="page" showPageTitle={false} />
      </main>
    </div>
  );
}
