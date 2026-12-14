import SkeletonText from "../../components/common/SkeletonText";
import SkeletonRows from "../../components/common/SkeletonRows";
import useViewportActivation from "../../hooks/useViewportActivation";
import { useEffect, useState } from "react";
import { CalendarCheck, DollarSign, Headset, MessageCircle, ShoppingCart, Star, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import { apiRequest } from "../../services/api";
import { useVendorBusinesses, useVendorBusiness } from "../../services/vendorBusinessStore";
import VendorDashboardTour from "../../components/vendor/VendorDashboardTour/VendorDashboardTour";
import { VendorBusinessList } from "../../components/vendor/VendorBusinessSwitcher/VendorBusinessSwitcher";
import {
  fetchVendorDashboardStats,
  fetchVendorDashboardBookings,
  fetchVendorDashboardOrders,
  fetchVendorDashboardPetSales,
  formatDashboardMoney,
  type VendorBookingActivity,
  type VendorDashboardStats,
  type VendorSale,
} from "../../services/vendorDashboardApi";
import "./VendorDashboardPage.css";

type MetricState = "loading" | "loaded" | "error";
const metrics = [
  { icon: DollarSign, label: "Total Sales", key: "sales" },
  { icon: ShoppingCart, label: "Orders", key: "orders" },
  { icon: Wallet, label: "Revenue (Net)", key: "revenue" },
  { icon: CalendarCheck, label: "Pending Bookings", key: "bookings" },
];

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function readableStatus(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}

function VendorDashboardPage() {
  const activeBusiness = useVendorBusiness();
  const { businesses, loading: businessesLoading, error: businessesError } = useVendorBusinesses();
  const [firstName, setFirstName] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [orders, setOrders] = useState<VendorSale[]>([]);
  const [bookings, setBookings] = useState<VendorBookingActivity[]>([]);
  const [dashboardStats, setDashboardStats] = useState<VendorDashboardStats | null>(null);
  const [statsState, setStatsState] = useState<MetricState>("loading");
  const [ordersState, setOrdersState] = useState<MetricState>("loading");
  const [bookingsState, setBookingsState] = useState<MetricState>("loading");
  const { ref: ordersRef, active: ordersActive } = useViewportActivation<HTMLElement>();
  const { ref: bookingsRef, active: bookingsActive } = useViewportActivation<HTMLElement>();
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  const role = localStorage.getItem("role") || sessionStorage.getItem("role");

  useEffect(() => {
    if (!token || role !== "VENDOR") return;
    let cancelled = false;
    void apiRequest<{ first_name?: string; id?: string | number }>("/auth/current-user/", {
      headers: { Authorization: `Bearer ${token}` },
    }).then((user) => {
      if (!cancelled) {
        setFirstName(user.first_name?.trim() ?? "");
        setVendorId(user.id === undefined ? "" : String(user.id));
      }
    }).catch(() => { if (!cancelled) setFirstName(""); });
    return () => { cancelled = true; };
  }, [token, role]);

  useEffect(() => {
    if (!token || role !== "VENDOR") return;
    let cancelled = false;
    void fetchVendorDashboardStats()
      .then((stats) => {
        if (!cancelled) {
          setDashboardStats(stats);
          setStatsState("loaded");
        }
      })
      .catch(() => { if (!cancelled) setStatsState("error"); });

    return () => { cancelled = true; };
  }, [token, role]);

  useEffect(() => {
    if (!ordersActive || !token || role !== "VENDOR") return;
    let cancelled = false;
    void Promise.all([fetchVendorDashboardOrders(), fetchVendorDashboardPetSales()])
      .then(([productOrders, petSales]) => {
        if (!cancelled) {
          setOrders([...productOrders.results, ...petSales.results].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5));
          setOrdersState("loaded");
        }
      })
      .catch(() => { if (!cancelled) setOrdersState("error"); });
    return () => { cancelled = true; };
  }, [ordersActive, token, role]);

  useEffect(() => {
    if (!bookingsActive || !token || role !== "VENDOR") return;
    let cancelled = false;
    void fetchVendorDashboardBookings()
      .then((recent) => { if (!cancelled) { setBookings(recent.results); setBookingsState("loaded"); } })
      .catch(() => { if (!cancelled) setBookingsState("error"); });
    return () => { cancelled = true; };
  }, [bookingsActive, token, role]);
  if (!token || role !== "VENDOR") return null;

  return (
    <VendorLayout
      title={`Welcome back, ${firstName || "there"}`}
      description="Here's how your businesses are doing today"
      businessName={activeBusiness?.name ?? "Your businesses"}
      vendorWorkspace
      mainVendorDashboard
    >
      <div className="dashboard-content">
        <VendorBusinessList businesses={businesses} loading={businessesLoading} error={businessesError} />

        <section className="dashboard-metrics" aria-label="Vendor-wide summary" data-vendor-tour="overview">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const rawValue = metric.key === "sales" ? dashboardStats?.total_sales
              : metric.key === "orders" ? dashboardStats?.orders
                : metric.key === "revenue" ? dashboardStats?.revenue_net
                  : dashboardStats?.pending_bookings;
            const value = statsState === "loading" ? "Loading…"
              : statsState === "error" ? "Could not load"
                : typeof rawValue === "number" ? String(rawValue)
                  : rawValue !== undefined && dashboardStats ? formatDashboardMoney(rawValue, dashboardStats.currency) : "Could not load";
            return <article className="dashboard-metric-card" key={metric.label}>
              <span className={`dashboard-metric-icon ${metric.key}`} aria-hidden="true"><Icon size={18} strokeWidth={1.9} /></span>
              {statsState === "loading" ? <span className="dashboard-metric-loading" role="status" aria-label={`Loading ${metric.label}`}><span className="skeleton-visually-hidden">Loading…</span><SkeletonText width="4rem" height="1.2rem" /></span> : <strong>{value}</strong>}
              <div className="dashboard-metric-bottom"><span>{metric.label}</span></div>
            </article>;
          })}
          {statsState === "error" && <p className="dashboard-activity-state" role="alert">Dashboard statistics could not be loaded. Please try again later.</p>}
        </section>

        <section ref={ordersRef} className="dashboard-panel dashboard-orders-panel" aria-labelledby="recent-orders-title" data-vendor-tour="recent-orders">
          <div className="dashboard-activity-heading"><h2 id="recent-orders-title">RECENT ORDERS</h2><Link to="/vendor/orders">View all</Link></div>
          {!ordersActive ? null : ordersState === "loading" ? <div className="dashboard-activity-loading" role="status" aria-label="Loading recent orders"><span className="skeleton-visually-hidden">Loading recent orders…</span><SkeletonRows count={3} media="none" /></div>
            : ordersState === "error" ? <p className="dashboard-activity-state" role="alert">Orders could not be loaded. Please try again later.</p>
              : orders.length === 0 ? <p className="dashboard-activity-state">No recent orders or pet sales.</p>
                : <div className="dashboard-table-wrapper"><table className="dashboard-orders-table"><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>BUSINESS</th><th>DATE</th><th>STATUS</th></tr></thead>
                  <tbody>{orders.map((item) => <tr key={`order-${item.id}`}><td>#{item.order_id}</td><td>{item.customer?.name || "Customer"}</td><td>{item.business_name}</td><td>{dateLabel(item.created_at)}</td><td>{readableStatus(item.sale_state === "RESERVED" ? "RESERVED" : item.status)}</td></tr>)}</tbody></table></div>}
        </section>

        <section ref={bookingsRef} className="dashboard-panel dashboard-orders-panel" aria-labelledby="recent-bookings-title" data-vendor-tour="recent-bookings">
          <div className="dashboard-activity-heading"><h2 id="recent-bookings-title">RECENT BOOKINGS</h2><Link to="/vendor/orders">View all</Link></div>
          {!bookingsActive ? null : bookingsState === "loading" ? <div className="dashboard-activity-loading" role="status" aria-label="Loading recent bookings"><span className="skeleton-visually-hidden">Loading recent bookings…</span><SkeletonRows count={3} media="none" /></div>
            : bookingsState === "error" ? <p className="dashboard-activity-state" role="alert">Bookings could not be loaded. Please try again later.</p>
              : bookings.length === 0 ? <p className="dashboard-activity-state">No recent bookings.</p>
                : <div className="dashboard-table-wrapper"><table className="dashboard-orders-table"><thead><tr><th>CUSTOMER</th><th>BUSINESS</th><th>SERVICE</th><th>BOOKING TIME</th><th>STATUS</th></tr></thead>
                  <tbody>{bookings.map((item) => <tr key={`booking-${item.booking_id}`}><td>{item.customer?.name || "Customer"}</td><td>{item.business_name}</td><td>{item.service_name}</td><td>{dateLabel(item.start_at)}</td><td>{readableStatus(item.status)}</td></tr>)}</tbody></table></div>}
        </section>

        <section className="dashboard-panel dashboard-capability-panel" aria-labelledby="recent-messages-title" data-vendor-tour="messages">
          <div className="dashboard-activity-heading"><h2 id="recent-messages-title"><MessageCircle size={17} /> RECENT CUSTOMER MESSAGES</h2><Link to="/vendor/messages">View all</Link></div>
          <p className="dashboard-activity-state">General customer conversations are not available in the current services. Adoption information exchanges remain available in the <Link to="/vendor/adoption-applications">adoption applications workflow</Link>.</p>
        </section>

        <section className="dashboard-panel dashboard-capability-panel vendor-support-dashboard-card" aria-labelledby="vendor-support-title">
          <div className="dashboard-activity-heading"><h2 id="vendor-support-title"><Headset size={17} /> PAWDIGREE SUPPORT</h2><Link to="/vendor/support">Open support</Link></div>
          <p className="dashboard-activity-state">Questions or concerns about any of your businesses? Start a conversation with the Pawdigree team and follow every reply from here.</p>
          <Link to="/vendor/support" className="vendor-support-dashboard-link">Go to Support <span aria-hidden="true">→</span></Link>
        </section>

        <section className="dashboard-panel dashboard-capability-panel" aria-labelledby="recent-reviews-title" data-vendor-tour="reviews">
          <div className="dashboard-activity-heading"><h2 id="recent-reviews-title"><Star size={17} /> RECENT REVIEWS</h2><Link to="/vendor/reviews">View all</Link></div>
          <p className="dashboard-activity-state">The current review APIs list reviews for individual items; they do not provide a vendor-wide review feed.</p>
        </section>
      </div>
      <VendorDashboardTour vendorId={vendorId} />
    </VendorLayout>
  );
}

export default VendorDashboardPage;
