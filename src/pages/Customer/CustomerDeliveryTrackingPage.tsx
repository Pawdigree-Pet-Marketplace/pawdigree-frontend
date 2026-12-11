import SkeletonRows from "../../components/common/SkeletonRows";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock3,
  LayoutDashboard,
  MapPin,
  PackageCheck,
  PawPrint,
  Phone,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRound,
} from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import accessoriesFallback from "../../assets/images/accessories.jpg";
import petFallback from "../../assets/images/dogs.jpg";
import type { Product } from "../../data/merchandise";
import API_BASE_URL, { apiRequest } from "../../services/api";
import {
  getCustomerOrderById,
  type CustomerOrder,
  type OrderItem,
  type VendorOrder,
} from "../../services/orders/orderApi";
import { fetchPet } from "../../services/petsApi";
import { primaryImage } from "../../utils/petUtils";

import "./CustomerDeliveryTrackingPage.css";

type TrackingItem = OrderItem & { business_name: string };

const fulfillmentStages = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

const fulfillmentStageLabels: Record<string, string> = {
  PAID: "Order Paid",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

function getTrackingItems(order: CustomerOrder): TrackingItem[] {
  return order.vendor_orders.flatMap((vendorOrder) =>
    vendorOrder.items.map((item) => ({
      ...item,
      business_name: vendorOrder.business_name,
    })),
  );
}

function absoluteImageUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (!API_BASE_URL) return path;

  try {
    return new URL(path, `${new URL(API_BASE_URL).origin}/`).href;
  } catch {
    return undefined;
  }
}

async function getTrackingItemImage(item: OrderItem): Promise<string | undefined> {
  if (item.item_type === "pet" && item.pet_id) {
    const pet = await fetchPet(String(item.pet_id));
    return absoluteImageUrl(primaryImage(pet));
  }

  if (item.item_type === "product" && item.product_id) {
    const product = await apiRequest<Product>(
      `/products/public/${item.product_id}/`,
    );
    const firstImage = product.images
      ?.slice()
      .sort((first, second) => first.display_order - second.display_order)[0]
      ?.image;
    return absoluteImageUrl(product.main_image ?? firstImage);
  }

  return undefined;
}

function formatPrice(price: string | number) {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? `UGX ${amount.toLocaleString("en-UG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `UGX ${price}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString("en-UG", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

function formatStatus(status: string) {
  return status.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

function VendorFulfillment({ vendorOrder }: { vendorOrder: VendorOrder }) {
  const status = vendorOrder.status.toUpperCase();
  const currentStage = fulfillmentStages.indexOf(status);
  const isTerminal = status === "CANCELLED" || status === "EXPIRED";
  const statusHistory = (vendorOrder.status_history ?? [])
    .filter((event) => Boolean(event.status))
    .slice()
    .sort(
      (first, second) =>
        new Date(first.created_at).getTime() -
        new Date(second.created_at).getTime(),
    );

  const historyByStatus = new Map<string, string>();
  for (const event of statusHistory) {
    const key = event.status.toUpperCase();
    if (!historyByStatus.has(key)) {
      historyByStatus.set(key, event.created_at);
    }
  }
  const wasPaid = historyByStatus.has("PAID");

  function terminalMessage() {
    if (status === "PENDING_PAYMENT") {
      return "Payment has not been completed yet, so fulfilment has not started. Your order will progress once payment is confirmed.";
    }
    if (status === "EXPIRED") {
      return "This part of your order expired and will not be fulfilled.";
    }
    if (status === "CANCELLED") {
      return wasPaid
        ? "This vendor cancelled this part of your order after payment was received."
        : "This part of your order was cancelled before payment was completed.";
    }
    return `${formatStatus(status)} is the latest status provided for this vendor order.`;
  }

  const progressPercent =
    currentStage > 0
      ? (currentStage / (fulfillmentStages.length - 1)) * 100
      : 0;

  return (
    <article className="customer-tracking-vendor">
      <div className="customer-tracking-vendor-heading">
        <div>
          <h3>{vendorOrder.business_name}</h3>
          <p>Vendor order #{vendorOrder.id}</p>
        </div>
        <span
          className={`customer-tracking-current-badge${isTerminal ? " is-terminal" : ""}`}
        >
          {formatStatus(status)}
        </span>
      </div>

      {currentStage >= 0 ? (
        <div className="customer-tracking-stages-wrap">
          <div className="customer-tracking-stage-track" aria-hidden="true">
            <div
              className="customer-tracking-stage-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <ol
            className="customer-tracking-fulfillment-stages"
            aria-label={`${vendorOrder.business_name} fulfillment progress`}
          >
            {fulfillmentStages.map((stage, index) => {
              const complete = index < currentStage;
              const current = index === currentStage;
              const delivered = current && stage === "DELIVERED";
              const stageDate = historyByStatus.get(stage);

              return (
                <li
                  key={stage}
                  className={
                    complete
                      ? "is-complete"
                      : current
                        ? "is-current"
                        : "is-upcoming"
                  }
                  aria-current={current ? "step" : undefined}
                >
                  <span aria-hidden="true">
                    {complete || delivered ? <Check size={14} /> : index + 1}
                  </span>
                  {fulfillmentStageLabels[stage] ?? formatStatus(stage)}
                  {stageDate && <small>{formatDate(stageDate)}</small>}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <p className="customer-tracking-vendor-message">{terminalMessage()}</p>
      )}
    </article>
  );
}

function TrackingItemRow({
  item,
  imageUrl,
}: {
  item: TrackingItem;
  imageUrl?: string;
}) {
  const isPet = item.item_type === "pet";
  const [imageFailed, setImageFailed] = useState(false);
  const displayImage =
    imageUrl && !imageFailed
      ? imageUrl
      : isPet
        ? petFallback
        : accessoriesFallback;
  const isFallbackImage = !imageUrl || imageFailed;

  return (
    <article
      className={`customer-tracking-item-row${isPet ? " is-pet" : " is-merchandise"}`}
    >
      <div className="customer-tracking-thumbnail">
        <img
          src={displayImage}
          alt={
            isFallbackImage
              ? `${item.name} placeholder image`
              : item.name
          }
          onError={() => {
            if (!imageFailed) setImageFailed(true);
          }}
        />
      </div>
      <div className="customer-tracking-item-info">
        <h4>{item.name}</h4>
        <p>{item.business_name}</p>
        <span>
          {isPet
            ? "Pet · Quantity 1"
            : `Merchandise · Qty ${item.quantity ?? 1} · ${formatPrice(item.unit_price)} each`}
        </span>
      </div>
      <div className="customer-tracking-item-price">
        <span>Line subtotal</span>
        <strong>{formatPrice(item.subtotal)}</strong>
      </div>
    </article>
  );
}

export default function CustomerDeliveryTrackingPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const parsedOrderId = Number(orderId);
  const validOrderId =
    Boolean(orderId) && Number.isInteger(parsedOrderId) && parsedOrderId > 0;
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [itemImages, setItemImages] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(validOrderId);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    if (!validOrderId) {
      return () => {
        active = false;
      };
    }

    async function loadOrder() {
      setLoading(true);
      setError("");
      try {
        const result = await getCustomerOrderById(parsedOrderId);
        if (active) setOrder(result);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load this order. Please try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOrder();
    return () => {
      active = false;
    };
  }, [orderId, parsedOrderId, validOrderId]);

  useEffect(() => {
    let active = true;

    if (!order) {
      return () => {
        active = false;
      };
    }
    const loadedOrder = order;

    async function loadItemImages() {
      const entries = await Promise.all(
        getTrackingItems(loadedOrder).map(async (item) => {
          try {
            return [item.id, await getTrackingItemImage(item)] as const;
          } catch {
            return [item.id, undefined] as const;
          }
        }),
      );

      if (active) {
        setItemImages(
          Object.fromEntries(
            entries.filter((entry): entry is readonly [number, string] =>
              Boolean(entry[1]),
            ),
          ),
        );
      }
    }

    void loadItemImages();
    return () => {
      active = false;
    };
  }, [order]);

  const items = order ? getTrackingItems(order) : [];
  const pets = items.filter((item) => item.item_type === "pet");
  const merchandise = items.filter((item) => item.item_type !== "pet");
  const noOrderId = !validOrderId;

  return (
    <div className="customer-tracking-layout">
      <CustomerDashboardNav />
      <main className="customer-tracking-main">
        <header className="customer-tracking-hero">
          <div className="customer-tracking-hero-copy">
            <p className="customer-tracking-eyebrow">PAWDIGREE PET STORE</p>
            <h1>Track Your Order</h1>
            <p>
              View the latest order and vendor fulfilment statuses available
              from Pawdigree.
            </p>
          </div>
          <div className="customer-tracking-hero-art" aria-hidden="true">
            <Truck className="customer-tracking-hero-truck" />
            <PawPrint className="customer-tracking-hero-paw" />
            <Sparkles className="customer-tracking-hero-sparkle" />
          </div>
        </header>

        <div className="customer-tracking-live-note" role="note">
          <Clock3 size={17} aria-hidden="true" />
          <p>
            This timeline uses the vendor status history and current status
            returned by Pawdigree. Courier locations and live delivery
            estimates are not provided.
          </p>
        </div>

        {loading && (
          <section className="customer-tracking-panel customer-tracking-loading" role="status" aria-label="Loading order and fulfillment information"><span className="skeleton-visually-hidden">Loading order and fulfillment information...</span><SkeletonRows count={4} /></section>
        )}

        {!loading && error && (
          <section className="customer-tracking-panel customer-tracking-alert" role="alert">
            <h2>Unable to load this order</h2>
            <p>{error}</p>
            <Link to="/customer/orders">Return to My Orders</Link>
          </section>
        )}

        {!loading && !error && noOrderId && (
          <section className="customer-tracking-panel customer-tracking-state">
            <PackageCheck size={35} aria-hidden="true" />
            <h2>Choose an order to track</h2>
            <p>Open an order from your order history to see its current status.</p>
            <Link to="/customer/orders">View My Orders</Link>
          </section>
        )}

        {!loading && !error && order && (
          <>
            <section className="customer-tracking-panel customer-tracking-order">
              <div className="customer-tracking-section-heading">
                <PackageCheck size={21} aria-hidden="true" />
                <div>
                  <h2>Order #{order.id}</h2>
                  <p>
                    Placed {formatDate(order.created_at)} · Payment status:{" "}
                    <strong>{formatStatus(order.status)}</strong>
                  </p>
                </div>
              </div>

              {order.vendor_orders.length > 0 ? (
                <div className="customer-tracking-vendor-list">
                  {order.vendor_orders.map((vendorOrder) => (
                    <VendorFulfillment
                      key={vendorOrder.id}
                      vendorOrder={vendorOrder}
                    />
                  ))}
                </div>
              ) : (
                <p className="customer-tracking-summary-message">
                  No vendor fulfilment statuses are available for this order.
                </p>
              )}
            </section>

            <div className="customer-tracking-content">
              <div className="customer-tracking-main-column">
                <section className="customer-tracking-panel">
                  <div className="customer-tracking-section-heading">
                    <MapPin size={21} aria-hidden="true" />
                    <div>
                      <h2>Delivery Information</h2>
                      <p>Details recorded with this order.</p>
                    </div>
                  </div>
                  <dl className="customer-tracking-delivery-grid">
                    <div>
                      <dt><UserRound size={15} aria-hidden="true" />Customer</dt>
                      <dd>{order.shipping_name || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt><Phone size={15} aria-hidden="true" />Phone</dt>
                      <dd>{order.shipping_phone || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt>District / City</dt>
                      <dd>{order.shipping_city_district || "Not provided"}</dd>
                    </div>
                    <div className="customer-tracking-address">
                      <dt><MapPin size={15} aria-hidden="true" />Address</dt>
                      <dd>{order.shipping_address || "Not provided"}</dd>
                    </div>
                    <div className="customer-tracking-address">
                      <dt>Delivery instructions</dt>
                      <dd>{order.notes?.trim() || "None provided"}</dd>
                    </div>
                  </dl>
                </section>
              </div>

              <aside className="customer-tracking-panel customer-tracking-summary">
                <h2>Order Summary</h2>
                <p className="customer-tracking-count">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </p>
                <div className="customer-tracking-items">
                  {pets.length > 0 && (
                    <section aria-label="Pet Sales items">
                      <h3>Pet Sales</h3>
                      {pets.map((item) => (
                        <TrackingItemRow
                          key={item.id}
                          item={item}
                          imageUrl={itemImages[item.id]}
                        />
                      ))}
                    </section>
                  )}
                  {merchandise.length > 0 && (
                    <section aria-label="Merchandise items">
                      <h3>Merchandise</h3>
                      {merchandise.map((item) => (
                        <TrackingItemRow
                          key={item.id}
                          item={item}
                          imageUrl={itemImages[item.id]}
                        />
                      ))}
                    </section>
                  )}
                </div>
                <div className="customer-tracking-summary-row">
                  <span>Items subtotal</span>
                  <strong>{formatPrice(order.items_subtotal)}</strong>
                </div>
                <div className="customer-tracking-summary-row">
                  <span>Delivery fee</span>
                  <strong>Not provided</strong>
                </div>
                <div className="customer-tracking-total">
                  <span>Order total</span>
                  <strong>{formatPrice(order.total_amount)}</strong>
                </div>
                <p className="customer-tracking-summary-note">
                  No delivery fee amount is included in the order response.
                </p>
              </aside>
            </div>

            <nav className="customer-tracking-actions" aria-label="Tracking actions">
              {order.status === "PAID" && (
                <Link
                  to={`/customer/receipt/${order.id}`}
                  className="customer-tracking-secondary"
                >
                  Payment Receipt
                </Link>
              )}
              <Link to="/customer/orders" className="customer-tracking-secondary">
                <ArrowRight size={17} aria-hidden="true" />
                My Orders
              </Link>
              <Link to="/merchandise" className="customer-tracking-secondary">
                <ShoppingBag size={17} aria-hidden="true" />
                Continue Shopping
              </Link>
              <Link
                to="/customer/dashboard"
                className="customer-tracking-primary"
              >
                <LayoutDashboard size={17} aria-hidden="true" />
                Customer Dashboard
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
